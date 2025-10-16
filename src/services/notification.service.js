// File: src/services/notification.service.js
// Generated: 2025-10-16 14:48:09 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_qo2fdvj3ef1h


const logger = require('../utils/logger');

const { Notification, NotificationType } = require('../models/Notification');

// Import WebSocket and Email services

let WebSocketService;

let emailService;

try {
  WebSocketService = require('./websocket.service');
  emailService = require('./email.service');
} catch (error) {
  logger.warn('Failed to import optional services', { error: error.message });
}

/**
 * NotificationService
 * Handles creation, storage, and delivery of notifications via WebSocket and email
 */
class NotificationService {
  constructor() {
    this.wsService = null;
  }

  /**
   * Initialize the service with WebSocket instance
   * @param {Object} wsServiceInstance - WebSocket service instance
   */
  initialize(wsServiceInstance) {
    this.wsService = wsServiceInstance;
    logger.info('NotificationService initialized with WebSocket service');
  }

  /**
   * Create and deliver a notification
   * @param {Object} data - Notification data
   * @returns {Promise<Object>} Created notification
   */
  async createNotification(data) {
    try {
      const {
        type,
        recipientId,
        message,
        title,
        taskId,
        projectId,
        senderId,
        metadata
      } = data;

      // Validate required fields
      if (!type || !recipientId || !message) {
        throw new Error('Missing required notification fields: type, recipientId, message');
      }

      // Validate notification type
      if (!Object.values(NotificationType).includes(type)) {
        throw new Error(`Invalid notification type: ${type}`);
      }

      // Create notification in database
      const notification = await Notification.create({
        type,
        recipientId,
        message,
        title: title || this._generateTitle(type),
        taskId,
        projectId,
        senderId,
        metadata: metadata || {}
      });

      logger.info('Notification created', {
        notificationId: notification.id,
        type,
        recipientId
      });

      // Deliver notification via WebSocket and email
      await this.deliverNotification(notification);

      return notification;
    } catch (error) {
      logger.error('Failed to create notification', {
        error: error.message,
        data
      });
      throw error;
    }
  }

  /**
   * Deliver notification through multiple channels (WebSocket + email)
   * @param {Object} notification - Notification object
   */
  async deliverNotification(notification) {
    try {
      const deliveryPromises = [];

      // Deliver via WebSocket if service is available
      if (this.wsService && typeof this.wsService.broadcastNotification === 'function') {
        try {
          this.wsService.broadcastNotification(notification.recipientId, notification);
          logger.debug('Notification sent via WebSocket', {
            notificationId: notification.id,
            recipientId: notification.recipientId
          });
        } catch (wsError) {
          logger.warn('WebSocket notification delivery failed', {
            notificationId: notification.id,
            error: wsError.message
          });
        }
      }

      // Deliver via email based on notification type
      const emailPromise = this._sendEmailNotification(notification);
      if (emailPromise) {
        deliveryPromises.push(emailPromise);
      }

      // Wait for all delivery methods (non-blocking)
      if (deliveryPromises.length > 0) {
        await Promise.allSettled(deliveryPromises);
      }

      logger.info('Notification delivered', {
        notificationId: notification.id,
        channels: deliveryPromises.length + (this.wsService ? 1 : 0)
      });
    } catch (error) {
      logger.error('Failed to deliver notification', {
        notificationId: notification.id,
        error: error.message
      });
      // Don't throw - notification is already created
    }
  }

  /**
   * Send email notification based on type
   * @param {Object} notification - Notification object
   * @returns {Promise|null}
   */
  async _sendEmailNotification(notification) {
    if (!emailService) {
      logger.debug('Email service not available, skipping email notification');
      return null;
    }

    try {
      const { type, recipientId, metadata } = notification;

      // Map notification types to email functions
      switch (type) {
        case NotificationType.TASK_ASSIGNED:
          if (emailService.sendTaskAssignmentEmail && metadata.task && metadata.assignee && metadata.assigner) {
            return emailService.sendTaskAssignmentEmail(
              metadata.task,
              metadata.assignee,
              metadata.assigner
            );
          }
          break;

        case NotificationType.PROJECT_INVITATION:
          if (emailService.sendProjectInvitationEmail && metadata.project && metadata.invitee && metadata.inviter) {
            return emailService.sendProjectInvitationEmail(
              metadata.project,
              metadata.invitee,
              metadata.inviter
            );
          }
          break;

        case NotificationType.TASK_DUE_SOON:
          if (emailService.sendDeadlineReminderEmail && metadata.task && metadata.user && metadata.hoursUntilDeadline) {
            return emailService.sendDeadlineReminderEmail(
              metadata.task,
              metadata.user,
              metadata.hoursUntilDeadline
            );
          }
          break;

        case NotificationType.COMMENT_ADDED:
          if (emailService.sendTaskCommentNotification && metadata.task && metadata.comment && metadata.user) {
            return emailService.sendTaskCommentNotification(
              metadata.task,
              metadata.comment,
              metadata.user
            );
          }
          break;

        case NotificationType.PROJECT_UPDATE:
          if (emailService.sendProjectUpdateNotification && metadata.project && metadata.update && metadata.user) {
            return emailService.sendProjectUpdateNotification(
              metadata.project,
              metadata.update,
              metadata.user
            );
          }
          break;

        default:
          logger.debug('No email handler for notification type', { type });
          return null;
      }
    } catch (error) {
      logger.warn('Email notification failed', {
        notificationId: notification.id,
        error: error.message
      });
      return null;
    }
  }

  /**
   * Generate default title based on notification type
   * @param {string} type - Notification type
   * @returns {string} Default title
   */
  _generateTitle(type) {
    const titleMap = {
      [NotificationType.TASK_ASSIGNED]: 'New Task Assignment',
      [NotificationType.TASK_UPDATED]: 'Task Updated',
      [NotificationType.TASK_COMPLETED]: 'Task Completed',
      [NotificationType.TASK_DUE_SOON]: 'Task Due Soon',
      [NotificationType.COMMENT_ADDED]: 'New Comment',
      [NotificationType.PROJECT_INVITATION]: 'Project Invitation',
      [NotificationType.PROJECT_UPDATE]: 'Project Update',
      [NotificationType.MENTION]: 'You were mentioned',
      [NotificationType.SYSTEM]: 'System Notification'
    };

    return titleMap[type] || 'Notification';
  }

  /**
   * Get user notifications with pagination
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Paginated notifications
   */
  async getUserNotifications(userId, options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        unreadOnly = false,
        type = null
      } = options;

      const skip = (page - 1) * limit;

      // Build filter
      const filter = { recipientId: userId };
      if (unreadOnly) {
        filter.isRead = false;
      }
      if (type) {
        filter.type = type;
      }

      // Get notifications with pagination
      const notifications = await Notification.findByRecipient(
        userId,
        {
          skip,
          limit,
          filter
        }
      );

      // Get total count for pagination
      const total = await Notification.countByRecipient(userId, filter);
      const unreadCount = await this.getUnreadCount(userId);

      logger.info('Retrieved user notifications', {
        userId,
        page,
        limit,
        count: notifications.length,
        total
      });

      return {
        notifications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        },
        unreadCount
      };
    } catch (error) {
      logger.error('Failed to get user notifications', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Mark notification as read
   * @param {string} notificationId - Notification ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Updated notification
   */
  async markAsRead(notificationId, userId) {
    try {
      const notification = await Notification.findById(notificationId);

      if (!notification) {
        throw new Error('Notification not found');
      }

      // Verify user owns the notification
      if (notification.recipientId !== userId) {
        throw new Error('Unauthorized to mark this notification as read');
      }

      // Mark as read
      const updatedNotification = await Notification.markAsRead(notificationId);

      logger.info('Notification marked as read', {
        notificationId,
        userId
      });

      return updatedNotification;
    } catch (error) {
      logger.error('Failed to mark notification as read', {
        notificationId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Mark all notifications as read for a user
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Update result
   */
  async markAllAsRead(userId) {
    try {
      const result = await Notification.markAllAsRead(userId);

      logger.info('All notifications marked as read', {
        userId,
        count: result.count
      });

      return result;
    } catch (error) {
      logger.error('Failed to mark all notifications as read', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get unread notification count for user
   * @param {string} userId - User ID
   * @returns {Promise<number>} Unread count
   */
  async getUnreadCount(userId) {
    try {
      const count = await Notification.countUnread(userId);

      logger.debug('Retrieved unread count', {
        userId,
        count
      });

      return count;
    } catch (error) {
      logger.error('Failed to get unread count', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Delete notification
   * @param {string} notificationId - Notification ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Deletion result
   */
  async deleteNotification(notificationId, userId) {
    try {
      const notification = await Notification.findById(notificationId);

      if (!notification) {
        throw new Error('Notification not found');
      }

      // Verify user owns the notification
      if (notification.recipientId !== userId) {
        throw new Error('Unauthorized to delete this notification');
      }

      await Notification.delete(notificationId);

      logger.info('Notification deleted', {
        notificationId,
        userId
      });

      return { success: true, message: 'Notification deleted successfully' };
    } catch (error) {
      logger.error('Failed to delete notification', {
        notificationId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Bulk create notifications for multiple users
   * @param {Array} notifications - Array of notification data
   * @returns {Promise<Array>} Created notifications
   */
  async bulkCreateNotifications(notifications) {
    try {
      const createdNotifications = [];

      for (const notificationData of notifications) {
        try {
          const notification = await this.createNotification(notificationData);
          createdNotifications.push(notification);
        } catch (error) {
          logger.warn('Failed to create bulk notification', {
            recipientId: notificationData.recipientId,
            error: error.message
          });
        }
      }

      logger.info('Bulk notifications created', {
        total: notifications.length,
        successful: createdNotifications.length
      });

      return createdNotifications;
    } catch (error) {
      logger.error('Failed to create bulk notifications', {
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Delete old read notifications (cleanup)
   * @param {number} daysOld - Delete notifications older than this many days
   * @returns {Promise<Object>} Deletion result
   */
  async cleanupOldNotifications(daysOld = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await Notification.deleteOldRead(cutoffDate);

      logger.info('Old notifications cleaned up', {
        daysOld,
        deletedCount: result.count
      });

      return result;
    } catch (error) {
      logger.error('Failed to cleanup old notifications', {
        daysOld,
        error: error.message
      });
      throw error;
    }
  }
}

module.exports = NotificationService;
