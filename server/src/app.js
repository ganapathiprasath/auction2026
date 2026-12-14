const express = require('express');
const cors = require('cors');
const path = require('path');

const { applySecurityMiddleware, isOriginAllowed } = require('./middleware/security');
const { getDbStatus } = require('./config/db');
const { isCloudinaryConfigured } = require('./config/cloudinary');
const { isMailerConfigured } = require('./config/mailer');
const { getAiProviderConfig } = require('./services/aiService');

const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const auctionRoutes = require('./routes/auctionRoutes');
const bidRoutes = require('./routes/bidRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const reportRoutes = require('./routes/reportRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');

function createApp() {
  const app = express();

  applySecurityMiddleware(app);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

  app.get('/api/health', (_req, res) => {
    const aiCfg = getAiProviderConfig();
    res.json({
      status: 'ok',
      service: 'AuctionHub API',
      database: getDbStatus(),
      cloudinaryConfigured: isCloudinaryConfigured(),
      mailerConfigured: isMailerConfigured(),
      aiConfigured: aiCfg.configured,
      aiProvider: aiCfg.provider,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/auctions', auctionRoutes);
  app.use('/api/bids', bidRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ai', aiRoutes);

  app.use((_req, res) => {
    res.status(404).json({ message: 'API endpoint not found.' });
  });

  app.use((err, _req, res, _next) => {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages[0] || 'Validation failed.' });
    }
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Duplicate entry detected.' });
    }
    if (err.name === 'MulterError' || (err.message && err.message.includes('Only JPG'))) {
      return res.status(400).json({ message: err.message });
    }
    if (err.message === 'Not allowed by CORS') {
      return res.status(403).json({ message: 'CORS policy blocked this origin.' });
    }
    console.error('[API Error]', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal server error.' });
  });

  return app;
}

module.exports = { createApp };
