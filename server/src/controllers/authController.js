const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Notification = require('../models/Notification');
const Transaction = require('../models/Transaction');
const Review = require('../models/Review');
const { signToken } = require('../middleware/auth');
const { saveUploadedFiles } = require('../middleware/upload');
const {
  isMailerConfigured,
  sendVerificationEmail,
  sendPasswordResetEmail,
} = require('../config/mailer');

exports.register = async (req, res, next) => {
  try {
    const { name, email, phone, password, location, interests } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone number, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const rawVerifyToken = crypto.randomBytes(24).toString('hex');
    const hashedVerifyToken = crypto.createHash('sha256').update(rawVerifyToken).digest('hex');

    const parsedInterests = Array.isArray(interests)
      ? interests.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
      : [];

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      passwordHash,
      location: location ? String(location).trim() : '',
      interests: parsedInterests,
      role: 'user',
      isVerified: false,
      emailVerificationToken: hashedVerifyToken,
      emailVerificationExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    sendVerificationEmail(user, rawVerifyToken).catch(() => {});

    const token = signToken(user);
    res.status(201).json({
      token,
      user: user.toSafeObject(),
      message: isMailerConfigured()
        ? 'Account created! A verification link has been sent to your email.'
        : 'Account created successfully.',
      ...(!isMailerConfigured() && process.env.NODE_ENV !== 'production'
        ? { demoVerificationToken: rawVerifyToken }
        : {}),
    });
  } catch (err) {
    next(err);
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const rawToken = req.params.token;
    if (!rawToken) {
      return res.status(400).json({ message: 'Verification token is required.' });
    }

    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiry: { $gt: new Date() },
    }).select('+emailVerificationToken +emailVerificationExpiry');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification link.' });
    }

    user.isVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpiry = undefined;
    await user.save();

    res.json({
      message: 'Email verified successfully!',
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
};

exports.resendVerification = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (user.isVerified) {
      return res.json({ message: 'Your email is already verified.' });
    }

    const rawVerifyToken = crypto.randomBytes(24).toString('hex');
    user.emailVerificationToken = crypto.createHash('sha256').update(rawVerifyToken).digest('hex');
    user.emailVerificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    await sendVerificationEmail(user, rawVerifyToken);

    res.json({
      message: isMailerConfigured()
        ? 'Verification email resent. Please check your inbox.'
        : 'Verification link generated (SMTP not configured; use the preview token below).',
      ...(!isMailerConfigured() && process.env.NODE_ENV !== 'production'
        ? { demoVerificationToken: rawVerifyToken }
        : {}),
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.isSuspended) {
      return res.status(403).json({
        message: user.suspensionReason
          ? `Your account is suspended: ${user.suspensionReason}`
          : 'Your account is suspended. Contact an administrator.',
      });
    }

    const token = signToken(user);
    res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email address is required.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      return res.json({
        message: 'If an account matches that email, a password reset link and code have been sent.',
      });
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    user.resetToken = await bcrypt.hash(resetCode, 8);
    user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    await sendPasswordResetEmail(user, resetCode, resetCode);

    res.json({
      message: isMailerConfigured()
        ? 'Password reset instructions sent to your email (valid for 15 minutes).'
        : 'Password reset code generated. Valid for 15 minutes.',
      ...(!isMailerConfigured() || process.env.ALLOW_DEMO_RESET_CODE === 'true'
        ? { demoResetCode: resetCode }
        : {}),
    });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, resetCode, token, newPassword } = req.body;
    const code = resetCode || token;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ message: 'Email, reset code, and new password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select(
      '+resetToken +resetTokenExpiry'
    );

    if (!user || !user.resetToken || !user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired reset code.' });
    }

    const valid = await bcrypt.compare(String(code).trim(), user.resetToken);
    if (!valid) {
      return res.status(400).json({ message: 'Invalid reset code.' });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [
      totalAuctionsCreated,
      activeAuctions,
      totalBidsPlaced,
      auctionsWon,
      unreadNotifications,
      pendingPayments,
      soldValueAgg,
      bidAuctionIds,
      recentBids,
    ] = await Promise.all([
      Auction.countDocuments({ seller: userId }),
      Auction.countDocuments({ seller: userId, status: 'active' }),
      Bid.countDocuments({ bidder: userId }),
      Auction.countDocuments({ winner: userId, status: 'completed', outcome: 'sold' }),
      Notification.countDocuments({ user: userId, isRead: false }),
      Transaction.countDocuments({ buyer: userId, status: 'Payment Pending' }),
      Auction.aggregate([
        { $match: { seller: userId, status: 'completed', outcome: 'sold' } },
        { $group: { _id: null, total: { $sum: '$winningBid' } } },
      ]),
      Bid.distinct('auction', { bidder: userId }),
      Bid.find({ bidder: userId })
        .populate('auction', 'title currentBid status')
        .sort({ createdAt: -1 })
        .limit(6),
    ]);

    const auctionsLost =
      bidAuctionIds.length > 0
        ? await Auction.countDocuments({
            _id: { $in: bidAuctionIds },
            status: 'completed',
            winner: { $ne: userId },
          })
        : 0;

    res.json({
      user: req.user.toSafeObject(),
      stats: {
        totalAuctionsCreated,
        activeAuctions,
        totalBidsPlaced,
        auctionsWon,
        auctionsLost,
        totalSellingValue: soldValueAgg[0]?.total || 0,
        unreadNotifications,
        pendingPayments,
      },
      recentActivity: recentBids.map((b) => ({
        _id: b._id,
        type: 'bid',
        amount: b.amount,
        auctionId: b.auction?._id,
        auctionTitle: b.auction?.title || 'Auction',
        auctionStatus: b.auction?.status || 'active',
        createdAt: b.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone, bio, location, interests, notificationPreferences } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = String(name).trim();
    if (phone !== undefined) updates.phone = String(phone).trim();
    if (bio !== undefined) updates.bio = String(bio).trim();
    if (location !== undefined) updates.location = String(location).trim();

    if (interests !== undefined) {
      const parsed =
        typeof interests === 'string'
          ? interests.startsWith('[')
            ? JSON.parse(interests)
            : interests.split(',')
          : interests;
      if (Array.isArray(parsed)) {
        updates.interests = parsed.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
      }
    }

    if (notificationPreferences !== undefined) {
      const parsedPrefs =
        typeof notificationPreferences === 'string'
          ? JSON.parse(notificationPreferences)
          : notificationPreferences;
      if (parsedPrefs && typeof parsedPrefs === 'object') {
        updates.notificationPreferences = {
          inAppBids: parsedPrefs.inAppBids !== false,
          inAppNewAuctions: parsedPrefs.inAppNewAuctions !== false,
          inAppReminders: parsedPrefs.inAppReminders !== false,
          emailOutbid: parsedPrefs.emailOutbid !== false,
          emailWin: parsedPrefs.emailWin !== false,
          emailAuctionUpdates: parsedPrefs.emailAuctionUpdates !== false,
        };
      }
    }

    if (req.file) {
      const saved = await saveUploadedFiles([req.file], 'auctionhub/avatars');
      if (saved[0]) {
        updates.profilePicture = saved[0];
      }
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    res.json({ user: updated.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.getPublicProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      'name profilePicture bio location ratingAvg ratingCount isVerified createdAt'
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const [activeListings, wonCount, reviews] = await Promise.all([
      Auction.find({ seller: user._id, status: { $in: ['active', 'upcoming'] } })
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .limit(8),
      Auction.countDocuments({ winner: user._id, status: 'completed' }),
      Review.find({ reviewee: user._id })
        .populate('reviewer', 'name profilePicture')
        .populate('auction', 'title')
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    res.json({
      profile: user,
      wonCount,
      activeListings,
      reviews,
    });
  } catch (err) {
    next(err);
  }
};
