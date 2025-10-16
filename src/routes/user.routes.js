// File: src/routes/user.routes.js
// Generated: 2025-10-16 14:43:17 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_fb2fzv14061h


const express = require('express');


const logger = require('../utils/logger');


const rateLimit = require('express-rate-limit');


const userController = require('../controllers/user.controller');

const { authenticate } = require('../middleware/auth');

const { body } = require('express-validator');


const router = express.Router();

const {
  validateUserUpdate,
  validatePagination,
  handleValidationErrors
} = require('../middleware/validation');

// Import user controller

// Rate limiting configurations


const passwordChangeRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 requests per hour per user
  message: 'Too many password change attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});


const passwordResetRequestRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 requests per hour per IP
  message: 'Too many password reset requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});


const passwordResetRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 requests per hour per IP
  message: 'Too many password reset attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * User Profile Routes
 * Base path: /api/user
 * All routes except password reset are protected
 */

// ============================================================================
// PROTECTED ROUTES (Require Authentication)
// ============================================================================

/**
 * GET /profile
 * Get current user profile
 * @access Private
 * @cache Redis: user:profile:{userId} (15min TTL)
 */
router.get('/profile', authenticate, userController.getProfile);

/**
 * PUT /profile
 * Update user profile (name, email, bio, etc.)
 * @access Private
 * @validation validateUserUpdate
 * @websocket Emits: user:profile:updated
 */
router.put(
  '/profile',
  authenticate,
  validateUserUpdate,
  handleValidationErrors,
  userController.updateProfile
);

/**
 * DELETE /profile
 * Soft delete user account (sets deleted_at timestamp)
 * @access Private
 * @note Does not permanently delete - sets deleted_at field
 */
router.delete('/profile', authenticate, userController.deleteProfile);

/**
 * PUT /password
 * Change user password
 * @access Private
 * @validation Requires current password for security
 * @ratelimit Apply strict rate limiting on this route
 */
router.put(
  '/password',
  authenticate,
  passwordChangeRateLimiter,
  [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
      .withMessage('Password must contain uppercase, lowercase, number and special character'),
    body('confirmPassword')
      .custom((value, { req }) => value === req.body.newPassword)
      .withMessage('Passwords do not match'),
    handleValidationErrors
  ],
  userController.changePassword
);

/**
 * GET /activity
 * Get user activity feed with pagination
 * @access Private
 * @query page, limit, startDate, endDate
 * @validation validatePagination
 */
router.get(
  '/activity',
  authenticate,
  validatePagination,
  handleValidationErrors,
  userController.getActivityFeed
);

/**
 * GET /activity/stats
 * Get user activity statistics
 * @access Private
 * @returns Aggregated stats: tasks completed, projects created, etc.
 */
router.get('/activity/stats', authenticate, userController.getActivityStats);

/**
 * GET /preferences
 * Get user preferences (notifications, theme, language, etc.)
 * @access Private
 */
router.get('/preferences', authenticate, userController.getPreferences);

/**
 * PUT /preferences
 * Update user preferences
 * @access Private
 * @websocket Emits: user:preferences:updated
 */
router.put(
  '/preferences',
  authenticate,
  [
    body('notifications')
      .optional()
      .isObject()
      .withMessage('Notifications must be an object'),
    body('notifications.email')
      .optional()
      .isBoolean()
      .withMessage('Email notification setting must be boolean'),
    body('notifications.push')
      .optional()
      .isBoolean()
      .withMessage('Push notification setting must be boolean'),
    body('notifications.taskAssigned')
      .optional()
      .isBoolean()
      .withMessage('Task assigned notification setting must be boolean'),
    body('notifications.taskCompleted')
      .optional()
      .isBoolean()
      .withMessage('Task completed notification setting must be boolean'),
    body('theme')
      .optional()
      .isIn(['light', 'dark', 'auto'])
      .withMessage('Theme must be light, dark, or auto'),
    body('language')
      .optional()
      .isString()
      .isLength({ min: 2, max: 5 })
      .withMessage('Language must be a valid locale code'),
    body('timezone')
      .optional()
      .isString()
      .withMessage('Timezone must be a valid timezone string'),
    handleValidationErrors
  ],
  userController.updatePreferences
);

// ============================================================================
// PUBLIC ROUTES (No Authentication Required)
// ============================================================================

/**
 * POST /password/reset-request
 * Request password reset token
 * @access Public
 * @ratelimit Apply strict rate limiting (max 3 requests per hour per IP)
 * @note Sends reset token to user's email
 */
router.post(
  '/password/reset-request',
  passwordResetRequestRateLimiter,
  [
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email is required'),
    handleValidationErrors
  ],
  userController.requestPasswordReset
);

/**
 * POST /password/reset
 * Reset password using token
 * @access Public
 * @ratelimit Apply rate limiting
 * @validation Requires valid reset token and new password
 */
router.post(
  '/password/reset',
  passwordResetRateLimiter,
  [
    body('token')
      .notEmpty()
      .withMessage('Reset token is required'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
      .withMessage('Password must contain uppercase, lowercase, number and special character'),
    body('confirmPassword')
      .custom((value, { req }) => value === req.body.newPassword)
      .withMessage('Passwords do not match'),
    handleValidationErrors
  ],
  userController.resetPassword
);

/**
 * INTEGRATION NOTES:
 *
 * 1. Mount this router in main app at /api/user
 *    Example: app.use('/api/user', userRoutes);
 *
 * 2. Redis Caching Strategy:
 *    - Cache key: user:profile:{userId}
 *    - TTL: 15 minutes
 *    - Invalidate on: profile update, password change, account deletion
 *
 * 3. WebSocket Events to Emit:
 *    - user:profile:updated (when profile is updated)
 *    - user:preferences:updated (when preferences are updated)
 *    - user:password:changed (when password is changed)
 *
 * 4. Rate Limiting Requirements:
 *    - /password/reset-request: 3 requests per hour per IP
 *    - /password/reset: 5 requests per hour per IP
 *    - /password: 10 requests per hour per user
 *
 * 5. Soft Delete Implementation:
 *    - DELETE /profile sets deleted_at timestamp
 *    - Does not remove data from database
 *    - User can be restored by admin
 *    - Queries should filter out deleted users
 *
 * 6. Activity Feed:
 *    - Supports pagination (page, limit)
 *    - Supports date filtering (startDate, endDate)
 *    - Returns activities: task updates, project changes, team actions
 *    - Sorted by most recent first
 *
 * 7. Security Considerations:
 *    - Password change requires current password verification
 *    - Reset tokens expire after 1 hour
 *    - Reset tokens are single-use only
 *    - All password operations are logged
 */

module.exports = router;
