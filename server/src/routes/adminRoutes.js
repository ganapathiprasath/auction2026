const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/overview', adminController.getOverview);
router.get('/users', adminController.getUsers);
router.patch('/users/:id/suspend', adminController.toggleSuspendUser);
router.get('/auctions', adminController.getAuctions);
router.patch('/auctions/:id/auto-extend', adminController.toggleAutoExtend);
router.patch('/auctions/:id/featured', adminController.toggleFeatured);
router.delete('/auctions/:id', adminController.removeAuction);
router.get('/bids', adminController.getBids);
router.get('/transactions', adminController.getTransactions);
router.get('/reports', adminController.getReports);
router.patch('/reports/:id', adminController.updateReport);
router.post('/categories', adminController.createCategory);
router.delete('/categories/:id', adminController.deleteCategory);

module.exports = router;
