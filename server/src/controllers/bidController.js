const mongoose = require('mongoose');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const User = require('../models/User');
const { createNotification } = require('../services/notificationService');
const { finalizeAuction } = require('../services/auctionLifecycle');
const { sendOutbidEmail } = require('../config/mailer');
const { emitToAuction, emitGlobal } = require('../sockets');

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

exports.placeBid = async (req, res, next) => {
  try {
    const { auctionId, amount } = req.body;

    if (!auctionId || !mongoose.Types.ObjectId.isValid(auctionId)) {
      return res.status(400).json({ message: 'Valid auction ID is required.' });
    }

    const bidAmount = Number(amount);
    if (!Number.isFinite(bidAmount) || bidAmount <= 0) {
      return res.status(400).json({ message: 'Bid amount must be a positive number.' });
    }

    const now = new Date();
    const auction = await Auction.findById(auctionId);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    if (auction.seller.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot bid on your own auction.' });
    }

    if (auction.status === 'upcoming') {
      if (auction.startDate > now) {
        return res.status(400).json({ message: 'This auction has not started yet.' });
      }
      if (auction.endDate > now) {
        await Auction.updateOne({ _id: auction._id, status: 'upcoming' }, { $set: { status: 'active' } });
        auction.status = 'active';
      }
    }

    if (auction.endDate <= now) {
      await finalizeAuction(auction._id);
      return res.status(400).json({ message: 'This auction has already ended.' });
    }

    if (auction.status !== 'active') {
      return res.status(400).json({ message: `Cannot bid on an auction with status "${auction.status}".` });
    }

    const minRequired =
      auction.bidCount === 0
        ? auction.startingPrice
        : auction.currentBid + auction.minimumIncrement;

    if (bidAmount < minRequired) {
      return res.status(400).json({
        message: `Bid must be at least ${formatINR(minRequired)}.`,
        minRequired,
      });
    }

    const previousHighestBidder = auction.highestBidder;

    // Extend only when explicitly enabled by an administrator
    const remainingMs = auction.endDate.getTime() - now.getTime();
    const shouldExtend = Boolean(auction.autoExtend) && remainingMs > 0 && remainingMs <= 2 * 60 * 1000;
    const newEndDate = shouldExtend
      ? new Date(auction.endDate.getTime() + 2 * 60 * 1000)
      : auction.endDate;

    const atomicFilter = {
      _id: auction._id,
      status: 'active',
      seller: { $ne: req.user._id },
      endDate: { $gt: now },
      bidCount: auction.bidCount,
      currentBid: auction.currentBid,
    };

    const updatedAuction = await Auction.findOneAndUpdate(
      atomicFilter,
      {
        $set: {
          currentBid: bidAmount,
          highestBidder: req.user._id,
          ...(shouldExtend ? { endDate: newEndDate } : {}),
        },
        $inc: {
          bidCount: 1,
          ...(shouldExtend ? { extensionCount: 1 } : {}),
        },
      },
      { new: true }
    )
      .populate('category', 'name slug')
      .populate('seller', 'name profilePicture ratingAvg ratingCount')
      .populate('highestBidder', 'name profilePicture');

    if (!updatedAuction) {
      const latest = await Auction.findById(auction._id);
      if (!latest || latest.status !== 'active' || latest.endDate <= new Date()) {
        return res.status(400).json({ message: 'This auction is no longer accepting bids.' });
      }
      const nextMin =
        latest.bidCount === 0
          ? latest.startingPrice
          : latest.currentBid + latest.minimumIncrement;
      return res.status(409).json({
        message: `Another bid was just placed! Current highest bid is ${formatINR(latest.currentBid)}. Minimum bid is now ${formatINR(nextMin)}.`,
        minRequired: nextMin,
        currentBid: latest.currentBid,
      });
    }

    const bid = await Bid.create({
      auction: updatedAuction._id,
      bidder: req.user._id,
      amount: bidAmount,
    });

    const populatedBid = await Bid.findById(bid._id).populate('bidder', 'name profilePicture');

    const notifyPromises = [
      createNotification({
        user: updatedAuction.seller._id || updatedAuction.seller,
        type: 'new_bid',
        title: 'New bid on your auction',
        message: `${req.user.name} placed a bid of ${formatINR(bidAmount)} on "${updatedAuction.title}".`,
        link: `/auctions/${updatedAuction._id}`,
        relatedAuction: updatedAuction._id,
      }),
      createNotification({
        user: req.user._id,
        type: 'highest_bidder',
        title: 'Your bid was successful!',
        message: `Your bid of ${formatINR(bidAmount)} is currently leading on "${updatedAuction.title}".`,
        link: `/auctions/${updatedAuction._id}`,
        relatedAuction: updatedAuction._id,
      }),
    ];

    if (previousHighestBidder && previousHighestBidder.toString() !== req.user._id.toString()) {
      notifyPromises.push(
        createNotification({
          user: previousHighestBidder,
          type: 'outbid',
          title: 'You have been outbid!',
          message: `Someone bid ${formatINR(bidAmount)} on "${updatedAuction.title}". Place a higher bid to stay in the lead.`,
          link: `/auctions/${updatedAuction._id}`,
          relatedAuction: updatedAuction._id,
        })
      );

      User.findById(previousHighestBidder)
        .select('name email notificationPreferences')
        .then((prevUser) => sendOutbidEmail(prevUser, updatedAuction, bidAmount))
        .catch(() => {});
    }

    await Promise.all(notifyPromises);

    const payload = {
      auctionId: updatedAuction._id,
      currentBid: updatedAuction.currentBid,
      bidCount: updatedAuction.bidCount,
      highestBidder: updatedAuction.highestBidder,
      endDate: updatedAuction.endDate,
      extended: shouldExtend,
      bid: populatedBid,
    };

    emitToAuction(updatedAuction._id, 'bid:placed', payload);
    emitGlobal('auction:bidUpdate', {
      auctionId: updatedAuction._id,
      currentBid: updatedAuction.currentBid,
      bidCount: updatedAuction.bidCount,
      highestBidder: updatedAuction.highestBidder,
      endDate: updatedAuction.endDate,
    });

    res.status(201).json({
      bid: populatedBid,
      auction: updatedAuction,
      extended: shouldExtend,
    });
  } catch (err) {
    next(err);
  }
};

exports.getBidsByAuction = async (req, res, next) => {
  try {
    const bids = await Bid.find({ auction: req.params.auctionId })
      .populate('bidder', 'name profilePicture')
      .sort({ amount: -1, createdAt: -1 })
      .limit(100);
    res.json({ bids });
  } catch (err) {
    next(err);
  }
};
