const express = require('express');
const bidController = require('../controllers/bidController');
const { protect } = require('../middleware/auth');
const { bidLimiter } = require('../middleware/security');

const router = express.Router();

router.post('/', protect, bidLimiter, bidController.placeBid);
router.get('/auction/:auctionId', bidController.getBidsByAuction);

module.exports = router;
