const mongoose = require('mongoose');
const aiService = require('../services/aiService');

exports.getStatus = (_req, res) => {
  const cfg = aiService.getAiProviderConfig();
  res.json({
    aiConfigured: cfg.configured,
    provider: cfg.provider,
    model: cfg.model,
  });
};

exports.generateListing = async (req, res, next) => {
  try {
    const { title, notes, condition, categoryName } = req.body;
    if (!title || String(title).trim().length < 2) {
      return res.status(400).json({ message: 'Please enter a short product title first (at least 2 characters).' });
    }

    const result = await aiService.generateAuctionListing({
      title: String(title).trim(),
      notes: notes ? String(notes).trim() : '',
      condition: condition || 'Good',
      categoryName: categoryName || '',
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.getAuctionInsights = async (req, res, next) => {
  try {
    const { auctionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(auctionId)) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const result = await aiService.getAuctionInsights(auctionId);
    if (!result) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.chat = async (req, res, next) => {
  try {
    const { message, history } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: 'Message is required.' });
    }

    const result = await aiService.chatWithMarketplaceAssistant({
      message: String(message).trim().slice(0, 600),
      history: Array.isArray(history) ? history : [],
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};
