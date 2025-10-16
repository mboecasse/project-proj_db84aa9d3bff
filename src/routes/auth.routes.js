// File: src/routes/auth.routes.js
// Generated: 2025-10-16 14:42:25 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_vvdlugc2ptf6


const authController = require('../controllers/auth.controller');


const express = require('express');


const logger = require('../utils/logger');

const { authenticate, optionalAuth } = require('../middleware/auth');

const { rateLimitStrict, rateLimitModerate } = require('../middleware/rateLimit');

const { validateUserRegistration, validateUserLogin, validateEmail, validatePasswordReset } = require('../middleware/validation');


const router = express.Router();

/**
 * @route   POST /register
 * @desc    Register new user
 * @access  Public
 */
router.post('/register', rateLimitStrict, validateUserRegistration, async (req, res, next) => {
  try {
    await authController.register(req, res, next);
  } catch (error) {
    logger.error('Error in POST /register', { error: error.message });
    next(error);
  }
});

/**
 * @route   POST /login
 * @desc    Login user and return tokens
 * @access  Public
 */
router.post('/login', rateLimitStrict, validateUserLogin, async (req, res, next) => {
  try {
    await authController.login(req, res, next);
  } catch (error) {
    logger.error('Error in POST /login', { error: error.message });
    next(error);
  }
});

/**
 * @route   POST /logout
 * @desc    Logout user and invalidate refresh token
 * @access  Private
 */
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    await authController.logout(req, res, next);
  } catch (error) {
    logger.error('Error in POST /logout', { error: error.message, userId: req.userId });
    next(error);
  }
});

/**
 * @route   POST /refresh-token
 * @desc    Refresh access token using refresh token
 * @access  Public
 */
router.post('/refresh-token', rateLimitModerate, async (req, res, next) => {
  try {
    await authController.refreshToken(req, res, next);
  } catch (error) {
    logger.error('Error in POST /refresh-token', { error: error.message });
    next(error);
  }
});

/**
 * @route   POST /forgot-password
 * @desc    Request password reset email
 * @access  Public
 */
router.post('/forgot-password', rateLimitStrict, validateEmail, async (req, res, next) => {
  try {
    await authController.forgotPassword(req, res, next);
  } catch (error) {
    logger.error('Error in POST /forgot-password', { error: error.message });
    next(error);
  }
});

/**
 * @route   POST /reset-password/:token
 * @desc    Reset password using reset token
 * @access  Public
 */
router.post('/reset-password/:token', rateLimitStrict, validatePasswordReset, async (req, res, next) => {
  try {
    await authController.resetPassword(req, res, next);
  } catch (error) {
    logger.error('Error in POST /reset-password/:token', { error: error.message });
    next(error);
  }
});

/**
 * @route   GET /verify-email/:token
 * @desc    Verify email address using verification token
 * @access  Public
 */
router.get('/verify-email/:token', async (req, res, next) => {
  try {
    await authController.verifyEmail(req, res, next);
  } catch (error) {
    logger.error('Error in GET /verify-email/:token', { error: error.message });
    next(error);
  }
});

/**
 * @route   POST /resend-verification
 * @desc    Resend email verification link
 * @access  Private
 */
router.post('/resend-verification', authenticate, async (req, res, next) => {
  try {
    await authController.resendVerification(req, res, next);
  } catch (error) {
    logger.error('Error in POST /resend-verification', { error: error.message, userId: req.userId });
    next(error);
  }
});

/**
 * @route   POST /change-password
 * @desc    Change password for authenticated user
 * @access  Private
 */
router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    await authController.changePassword(req, res, next);
  } catch (error) {
    logger.error('Error in POST /change-password', { error: error.message, userId: req.userId });
    next(error);
  }
});

/**
 * @route   GET /me
 * @desc    Get current authenticated user profile
 * @access  Private
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    await authController.getCurrentUser(req, res, next);
  } catch (error) {
    logger.error('Error in GET /me', { error: error.message, userId: req.userId });
    next(error);
  }
});

/**
 * @route   PUT /me
 * @desc    Update current authenticated user profile
 * @access  Private
 */
router.put('/me', authenticate, async (req, res, next) => {
  try {
    await authController.updateCurrentUser(req, res, next);
  } catch (error) {
    logger.error('Error in PUT /me', { error: error.message, userId: req.userId });
    next(error);
  }
});

/**
 * @route   DELETE /me
 * @desc    Delete current authenticated user account
 * @access  Private
 */
router.delete('/me', authenticate, async (req, res, next) => {
  try {
    await authController.deleteCurrentUser(req, res, next);
  } catch (error) {
    logger.error('Error in DELETE /me', { error: error.message, userId: req.userId });
    next(error);
  }
});

module.exports = router;
