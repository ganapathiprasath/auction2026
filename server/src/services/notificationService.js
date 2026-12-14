const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitToUser } = require('../sockets');

const PREF_KEY_BY_TYPE = {
  new_bid: 'inAppBids',
  outbid: 'inAppBids',
  highest_bidder: 'inAppBids',
  new_auction_published: 'inAppNewAuctions',
  starting_soon: 'inAppReminders',
  ending_soon: 'inAppReminders',
};

async function createNotification({ user, type, title, message, link = '/notifications', relatedAuction = null }) {
  if (!user) return null;

  const prefKey = PREF_KEY_BY_TYPE[type];
  if (prefKey) {
    const userDoc = await User.findById(user).select('notificationPreferences');
    if (userDoc?.notificationPreferences && userDoc.notificationPreferences[prefKey] === false) {
      return null;
    }
  }

  const notification = await Notification.create({
    user,
    type,
    title,
    message,
    link,
    relatedAuction,
  });

  emitToUser(user, 'notification:new', notification);
  return notification;
}

/**
 * Notify users interested in a newly published/activated auction's category (capped to avoid spam).
 */
async function notifyInterestedUsersOfNewAuction(auction, categoryDoc) {
  if (!auction || !categoryDoc) return;
  const slug = categoryDoc.slug;
  const interestedUsers = await User.find({
    _id: { $ne: auction.seller },
    isSuspended: false,
    'notificationPreferences.inAppNewAuctions': { $ne: false },
    $or: [{ interests: slug }, { recentlyViewedCategories: categoryDoc._id }],
  })
    .select('_id')
    .limit(50);

  if (interestedUsers.length === 0) return;

  await Promise.all(
    interestedUsers.map((u) =>
      createNotification({
        user: u._id,
        type: 'new_auction_published',
        title: `New in ${categoryDoc.name}: ${auction.title}`,
        message: `Starting at ₹${Number(auction.startingPrice || 0).toLocaleString('en-IN')}. Check out this newly listed auction!`,
        link: `/auctions/${auction._id}`,
        relatedAuction: auction._id,
      })
    )
  );
}

module.exports = {
  createNotification,
  notifyInterestedUsersOfNewAuction,
};
