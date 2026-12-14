const express = require('express');
const auctionController = require('../controllers/auctionController');
const { protect, optionalAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const router = express.Router();

router.get('/', optionalAuth, auctionController.listAuctions);
router.get('/recommendations', optionalAuth, auctionController.getRecommendations);
router.get('/my-auctions', protect, auctionController.getMyAuctions);
router.get('/my-bids', protect, auctionController.getMyBids);
router.get('/won', protect, auctionController.getWonAuctions);
router.get('/watchlist', protect, auctionController.getWatchlist);
router.post('/:id/watchlist', protect, auctionController.toggleWatchlist);
router.get('/:id', optionalAuth, auctionController.getAuctionById);
router.post('/', protect, upload.array('images', 5), auctionController.createAuction);
router.put('/:id', protect, upload.array('images', 5), auctionController.updateAuction);
router.post('/:id/cancel', protect, auctionController.cancelAuction);

module.exports = router;
