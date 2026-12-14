const Auction = require('../models/Auction');
const Report = require('../models/Report');
const User = require('../models/User');

exports.createReport = async (req, res, next) => {
  try {
    const { auctionId, reportedUserId, reason, details } = req.body;
    if ((!auctionId && !reportedUserId) || !reason || !details) {
      return res.status(400).json({
        message: 'Target auction or user, reason, and details are required.',
      });
    }

    let resolvedAuctionId = null;
    let resolvedReportedUserId = reportedUserId || null;

    if (auctionId) {
      const auction = await Auction.findById(auctionId);
      if (!auction) {
        return res.status(404).json({ message: 'Auction not found.' });
      }
      if (auction.seller.toString() === req.user._id.toString()) {
        return res.status(400).json({ message: 'You cannot report your own auction.' });
      }
      resolvedAuctionId = auction._id;
      resolvedReportedUserId = resolvedReportedUserId || auction.seller;
    } else if (reportedUserId) {
      const user = await User.findById(reportedUserId);
      if (!user) {
        return res.status(404).json({ message: 'Reported user not found.' });
      }
      if (user._id.toString() === req.user._id.toString()) {
        return res.status(400).json({ message: 'You cannot report yourself.' });
      }
    }

    const report = await Report.create({
      auction: resolvedAuctionId,
      reportedUser: resolvedReportedUserId,
      reporter: req.user._id,
      reason,
      details: String(details).trim(),
    });

    res.status(201).json({ report, message: 'Report submitted for administrator review.' });
  } catch (err) {
    next(err);
  }
};
