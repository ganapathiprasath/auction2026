require('dotenv').config();
const http = require('http');
const { createApp } = require('./app');
const { connectDB } = require('./config/db');
const { initSocket } = require('./sockets');
const { ensureDefaultCategoriesAndAdmin, seedDemoData } = require('./utils/seedData');
const { processAuctionLifecycles } = require('./services/auctionLifecycle');
const { startAuctionScheduler } = require('./jobs/auctionScheduler');

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();
  await ensureDefaultCategoriesAndAdmin();

  if (process.env.AUTO_SEED === 'true' || process.env.USE_MEMORY_DB === 'true') {
    await seedDemoData();
  }

  await processAuctionLifecycles();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);
  startAuctionScheduler(5000);

  server.listen(PORT, () => {
    console.log(`[Server] AuctionHub API & Socket.IO listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
