// File: src/controllers/notification.controller.js
// Generated: 2025-10-16 14:38:45 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_c5mfgnnr7l5o


const ApiResponse = require('../utils/response');


const logger = require('../utils/logger');


const notificationService = require('../services/notification.service');

// Constants for validation


const MAX_LIMIT = 100;


const DEFAULT_LIMIT = 20;


const DEFAULT_PAGE = 1;

/**
 * Validate and sanitize pagination parameters
 */


const validatePaginationParams = (page, limit) => {
  const parsedPage = parseInt(page);
  const parsedLimit = parseInt(limit);

  const validPage = !isNaN(parsedPage) && parsedPage > 0 ? parsedPage : DEFAULT_PAGE;
  const validLimit = !isNaN(parsedLimit) && parsedLimit > 0 && parsedLimit <= MAX_LIMIT
    ? parsedLimit
    : Math.min(parsedLimit > MAX_LIMIT ? MAX_LIMIT : DEFAULT_LIMIT, MAX_LIMIT);

  return { page: validPage, limit: validLimit };
};

/**
 * Get all notifications for authenticated user
 * @route GET /api/notifications
 */


const getNotifications = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { page = 1, limit = 20, unreadOnly = false } = req.query;

    const { page: validPage, limit: validLimit } = validatePaginationParams(page, limit);

    const options = {
      page: validPage,
      limit: validLimit,
      unreadOnly: unreadOnly === 'true'
    };

    const result = await notificationService.getUserNotifications(userId, options);

    logger.info('Fetched notifications', {
      userId,
      count: result.notifications.length,
      unreadOnly: options.unreadOnly
    });

    return res.json(
      ApiResponse.success(result, 'Notifications retrieved successfully')
    );
  } catch (error) {
    logger.error('Failed to fetch notifications', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Get notification by ID
 * @route GET /api/notifications/:id
 */


const getNotificationById = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const notification = await notificationService.getNotificationById(id, userId);

    if (!notification) {
      return res.status(404).json(
        ApiResponse.error('Notification not found')
      );
    }

    logger.info('Fetched notification by ID', { userId, notificationId: id });

    return res.json(
      ApiResponse.success(notification, 'Notification retrieved successfully')
    );
  } catch (error) {
    logger.error('Failed to fetch notification', {
      userId: req.userId,
      notificationId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Mark notification as read
 * @route PATCH /api/notifications/:id/read
 */


const markAsRead = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const notification = await notificationService.markAsRead(id, userId);

    if (!notification) {
      return res.status(404).json(
        ApiResponse.error('Notification not found')
      );
    }

    logger.info('Marked notification as read', { userId, notificationId: id });

    return res.json(
      ApiResponse.success(notification, 'Notification marked as read')
    );
  } catch (error) {
    logger.error('Failed to mark notification as read', {
      userId: req.userId,
      notificationId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Mark all notifications as read
 * @route PATCH /api/notifications/read-all
 */


const markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.userId;

    const result = await notificationService.markAllAsRead(userId);

    logger.info('Marked all notifications as read', {
      userId,
      count: result.count
    });

    return res.json(
      ApiResponse.success(result, 'All notifications marked as read')
    );
  } catch (error) {
    logger.error('Failed to mark all notifications as read', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Create notification
 * @route POST /api/notifications
 */


const createNotification = async (req, res, next) => {
  try {
    const userId = req.userId;
    const notificationData = req.body;

    const notification = await notificationService.createNotification({
      ...notificationData,
      userId
    });

    logger.info('Created notification', { userId, notificationId: notification.id });

    return res.status(201).json(
      ApiResponse.success(notification, 'Notification created successfully')
    );
  } catch (error) {
    logger.error('Failed to create notification', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update notification
 * @route PUT /api/notifications/:id
 */


const updateNotification = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const updateData = req.body;

    const notification = await notificationService.updateNotification(id, userId, updateData);

    if (!notification) {
      return res.status(404).json(
        ApiResponse.error('Notification not found')
      );
    }

    logger.info('Updated notification', { userId, notificationId: id });

    return res.json(
      ApiResponse.success(notification, 'Notification updated successfully')
    );
  } catch (error) {
    logger.error('Failed to update notification', {
      userId: req.userId,
      notificationId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Delete notification
 * @route DELETE /api/notifications/:id
 */


const deleteNotification = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const deleted = await notificationService.deleteNotification(id, userId);

    if (!deleted) {
      return res.status(404).json(
        ApiResponse.error('Notification not found')
      );
    }

    logger.info('Deleted notification', { userId, notificationId: id });

    return res.json(
      ApiResponse.success(null, 'Notification deleted successfully')
    );
  } catch (error) {
    logger.error('Failed to delete notification', {
      userId: req.userId,
      notificationId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Get unread notification count
 * @route GET /api/notifications/unread/count
 */


const getUnreadCount = async (req, res, next) => {
  try {
    const userId = req.userId;

    const count = await notificationService.getUnreadCount(userId);

    logger.info('Fetched unread notification count', { userId, count });

    return res.json(
      ApiResponse.success({ count }, 'Unread count retrieved successfully')
    );
  } catch (error) {
    logger.error('Failed to fetch unread count', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Get notification preferences
 * @route GET /api/notifications/preferences
 */


const getPreferences = async (req, res, next) => {
  try {
    const userId = req.userId;

    const preferences = await notificationService.getPreferences(userId);

    logger.info('Fetched notification preferences', { userId });

    return res.json(
      ApiResponse.success(preferences, 'Preferences retrieved successfully')
    );
  } catch (error) {
    logger.error('Failed to fetch notification preferences', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update notification preferences
 * @route PUT /api/notifications/preferences
 */


const updatePreferences = async (req, res, next) => {
  try {
    const userId = req.userId;
    const preferences = req.body;

    const updated = await notificationService.updatePreferences(userId, preferences);

    logger.info('Updated notification preferences', { userId });

    return res.json(
      ApiResponse.success(updated, 'Preferences updated successfully')
    );
  } catch (error) {
    logger.error('Failed to update notification preferences', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Clear all read notifications
 * @route DELETE /api/notifications/read
 */


const clearReadNotifications = async (req, res, next) => {
  try {
    const userId = req.userId;

    const result = await notificationService.clearReadNotifications(userId);

    logger.info('Cleared read notifications', {
      userId,
      count: result.count
    });

    return res.json(
      ApiResponse.success(result, 'Read notifications cleared successfully')
    );
  } catch (error) {
    logger.error('Failed to clear read notifications', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

module.exports = {
  getNotifications,
  getNotificationById,
  createNotification,
  updateNotification,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getUnreadCount,
  getPreferences,
  updatePreferences,
  clearReadNotifications
};
