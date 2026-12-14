const express = require('express');
const aiController = require('../controllers/aiController');
const { protect, optionalAuth } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/security');

const router = express.Router();

router.get('/status', aiController.getStatus);
router.post('/generate-listing', protect, aiLimiter, aiController.generateListing);
router.post('/auction-insights/:auctionId', optionalAuth, aiLimiter, aiController.getAuctionInsights);
router.post('/chat', optionalAuth, aiLimiter, aiController.chat);

module.exports = router;
