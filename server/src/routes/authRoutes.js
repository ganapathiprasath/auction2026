const express = require('express');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { authLimiter } = require('../middleware/security');

const router = express.Router();

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.get('/verify-email/:token', authController.verifyEmail);
router.post('/resend-verification', protect, authController.resendVerification);
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.post('/reset-password', authLimiter, authController.resetPassword);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, upload.single('profilePicture'), authController.updateProfile);
router.put('/change-password', protect, authController.changePassword);
router.get('/users/:id', authController.getPublicProfile);

module.exports = router;
