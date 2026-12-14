const express = require('express');
const transactionController = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, transactionController.listTransactions);
router.get('/:id', protect, transactionController.getTransactionById);
router.post('/:id/pay', protect, transactionController.payTransaction);
router.post('/:id/confirm-order', protect, transactionController.confirmOrder);

module.exports = router;
