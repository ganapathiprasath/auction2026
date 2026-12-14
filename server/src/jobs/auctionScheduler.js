const { processAuctionLifecycles } = require('../services/auctionLifecycle');

let schedulerTimer = null;

function startAuctionScheduler(intervalMs = 5000) {
  if (schedulerTimer) return schedulerTimer;
  schedulerTimer = setInterval(() => {
    processAuctionLifecycles().catch((err) => {
      console.error('[Scheduler] Lifecycle check error:', err.message);
    });
  }, intervalMs);
  return schedulerTimer;
}

function stopAuctionScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

module.exports = {
  startAuctionScheduler,
  stopAuctionScheduler,
};
