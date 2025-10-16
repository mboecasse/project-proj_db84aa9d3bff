// File: src/routes/notification.routes.js
// Generated: 2025-10-16 14:42:28 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_leu9nh6pyay6


const express = require('express');


const logger = require('../utils/logger');

const { body, query, param, validationResult } = require('express-validator');

const { requireAuth } = require('../middleware/auth');


const router = express.Router();

const {
  getNotifications,
  getUnreadCount,
  getPreferences,
  updatePreferences,
  markAsRead,
  markAllAsRead,
  markMultipleAsRead,
  deleteNotification
} = require('../controllers/notification.controller');

/**
 * Validation error handler
 */


const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    logger.warn('Validation failed', {
      path: req.path,
      errors: errors.array()
    });

    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: errors.array()
    });
  }

  next();
};

/**
 * Validation middleware for notification queries
 */


const validateNotificationQuery = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
  query('type')
    .optional()
    .isIn(['task_assigned', 'task_updated', 'task_completed', 'comment_added', 'project_invite', 'mention'])
    .withMessage('Invalid notification type'),
  query('read')
    .optional()
    .isBoolean()
    .withMessage('Read must be a boolean value')
    .toBoolean(),
  query('sort')
    .optional()
    .isIn(['created_at_desc', 'created_at_asc'])
    .withMessage('Sort must be either created_at_desc or created_at_asc')
];

/**
 * Validation middleware for notification preferences
 */


const validatePreferences = [
  body('emailNotifications')
    .optional()
    .isBoolean()
    .withMessage('emailNotifications must be a boolean'),
  body('pushNotifications')
    .optional()
    .isBoolean()
    .withMessage('pushNotifications must be a boolean'),
  body('notificationTypes')
    .optional()
    .isObject()
    .withMessage('notificationTypes must be an object'),
  body('notificationTypes.task_assigned')
    .optional()
    .isBoolean()
    .withMessage('task_assigned must be a boolean'),
  body('notificationTypes.task_updated')
    .optional()
    .isBoolean()
    .withMessage('task_updated must be a boolean'),
  body('notificationTypes.task_completed')
    .optional()
    .isBoolean()
    .withMessage('task_completed must be a boolean'),
  body('notificationTypes.comment_added')
    .optional()
    .isBoolean()
    .withMessage('comment_added must be a boolean'),
  body('notificationTypes.project_invite')
    .optional()
    .isBoolean()
    .withMessage('project_invite must be a boolean'),
  body('notificationTypes.mention')
    .optional()
    .isBoolean()
    .withMessage('mention must be a boolean')
];

/**
 * Validation middleware for notification ID
 */


const validateNotificationId = [
  param('id')
    .isUUID()
    .withMessage('Invalid notification ID format')
];

/**
 * Validation middleware for bulk mark as read
 */


const validateBulkMarkRead = [
  body('notificationIds')
    .isArray({ min: 1 })
    .withMessage('notificationIds must be a non-empty array'),
  body('notificationIds.*')
    .isUUID()
    .withMessage('Each notification ID must be a valid UUID')
];

/**
 * GET /api/notifications
 * List notifications with pagination and filters
 */
router.get(
  '/',
  requireAuth,
  validateNotificationQuery,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      await getNotifications(req, res, next);
    } catch (error) {
      logger.error('Error in GET /api/notifications', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * GET /api/notifications/unread-count
 * Get count of unread notifications
 */
router.get(
  '/unread-count',
  requireAuth,
  async (req, res, next) => {
    try {
      await getUnreadCount(req, res, next);
    } catch (error) {
      logger.error('Error in GET /api/notifications/unread-count', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * GET /api/notifications/preferences
 * Get user notification preferences
 */
router.get(
  '/preferences',
  requireAuth,
  async (req, res, next) => {
    try {
      await getPreferences(req, res, next);
    } catch (error) {
      logger.error('Error in GET /api/notifications/preferences', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * PUT /api/notifications/preferences
 * Update user notification preferences
 */
router.put(
  '/preferences',
  requireAuth,
  validatePreferences,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      await updatePreferences(req, res, next);
    } catch (error) {
      logger.error('Error in PUT /api/notifications/preferences', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * PUT /api/notifications/read-all
 * Mark all notifications as read
 */
router.put(
  '/read-all',
  requireAuth,
  async (req, res, next) => {
    try {
      await markAllAsRead(req, res, next);
    } catch (error) {
      logger.error('Error in PUT /api/notifications/read-all', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * PUT /api/notifications/read-multiple
 * Mark multiple notifications as read
 */
router.put(
  '/read-multiple',
  requireAuth,
  validateBulkMarkRead,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      await markMultipleAsRead(req, res, next);
    } catch (error) {
      logger.error('Error in PUT /api/notifications/read-multiple', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * PUT /api/notifications/:id/read
 * Mark single notification as read
 */
router.put(
  '/:id/read',
  requireAuth,
  validateNotificationId,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      await markAsRead(req, res, next);
    } catch (error) {
      logger.error('Error in PUT /api/notifications/:id/read', {
        userId: req.userId,
        notificationId: req.params.id,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * DELETE /api/notifications/:id
 * Delete notification
 */
router.delete(
  '/:id',
  requireAuth,
  validateNotificationId,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      await deleteNotification(req, res, next);
    } catch (error) {
      logger.error('Error in DELETE /api/notifications/:id', {
        userId: req.userId,
        notificationId: req.params.id,
        error: error.message
      });
      next(error);
    }
  }
);

module.exports = router;
