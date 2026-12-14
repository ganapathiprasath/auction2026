const express = require('express');
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, reportController.createReport);

module.exports = router;
