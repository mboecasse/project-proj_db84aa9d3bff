// File: src/models/Notification.js
// Generated: 2025-10-16 14:29:38 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_z9z6cdxd76x6


const { PrismaClient } = require('@prisma/client');


const prisma = new PrismaClient();

/**
 * Notification types enum
 */


const NotificationType = {
  TASK_ASSIGNED: 'TASK_ASSIGNED',
  TASK_UPDATED: 'TASK_UPDATED',
  TASK_COMPLETED: 'TASK_COMPLETED',
  TASK_DELETED: 'TASK_DELETED',
  TASK_COMMENT: 'TASK_COMMENT',
  PROJECT_INVITATION: 'PROJECT_INVITATION',
  PROJECT_UPDATED: 'PROJECT_UPDATED',
  TEAM_MEMBER_ADDED: 'TEAM_MEMBER_ADDED',
  TEAM_MEMBER_REMOVED: 'TEAM_MEMBER_REMOVED',
  MENTION: 'MENTION',
  DEADLINE_REMINDER: 'DEADLINE_REMINDER',
  STATUS_CHANGED: 'STATUS_CHANGED',
  PRIORITY_CHANGED: 'PRIORITY_CHANGED'
};

/**
 * Notification Model Class
 * Provides methods for notification CRUD operations
 */
class Notification {
  /**
   * Create a new notification
   * @param {Object} data - Notification data
   * @returns {Promise<Object>} Created notification
   */
  static async create(data) {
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

    return await prisma.notification.create({
      data: {
        type,
        recipientId,
        message,
        title: title || null,
        taskId: taskId || null,
        projectId: projectId || null,
        senderId: senderId || null,
        metadata: metadata || null,
        isRead: false,
        readAt: null
      },
      include: {
        recipient: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        sender: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        task: {
          select: {
            id: true,
            title: true,
            status: true
          }
        },
        project: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
  }

  /**
   * Find notification by ID
   * @param {string} id - Notification ID
   * @returns {Promise<Object|null>} Notification or null
   */
  static async findById(id) {
    return await prisma.notification.findUnique({
      where: { id },
      include: {
        recipient: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        sender: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        task: {
          select: {
            id: true,
            title: true,
            status: true
          }
        },
        project: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
  }

  /**
   * Find notifications by recipient ID
   * @param {string} recipientId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} List of notifications
   */
  static async findByRecipient(recipientId, options = {}) {
    const {
      limit = 50,
      offset = 0,
      isRead = null,
      type = null,
      orderBy = 'createdAt',
      order = 'desc'
    } = options;

    const where = {
      recipientId
    };

    if (isRead !== null) {
      where.isRead = isRead;
    }

    if (type) {
      where.type = type;
    }

    return await prisma.notification.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: {
        [orderBy]: order
      },
      include: {
        sender: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        task: {
          select: {
            id: true,
            title: true,
            status: true
          }
        },
        project: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
  }

  /**
   * Mark notification as read
   * @param {string} id - Notification ID
   * @returns {Promise<Object>} Updated notification
   */
  static async markAsRead(id) {
    return await prisma.notification.update({
      where: { id },
      data: {
        isRead: true,
        readAt: new Date()
      },
      include: {
        recipient: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        sender: {
          select: {
            id: true,
            email: true,
            name: true
          }
        }
      }
    });
  }

  /**
   * Mark multiple notifications as read
   * @param {Array<string>} ids - Array of notification IDs
   * @returns {Promise<Object>} Update result
   */
  static async markMultipleAsRead(ids) {
    return await prisma.notification.updateMany({
      where: {
        id: {
          in: ids
        }
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });
  }

  /**
   * Mark all notifications as read for a user
   * @param {string} recipientId - User ID
   * @returns {Promise<Object>} Update result
   */
  static async markAllAsRead(recipientId) {
    return await prisma.notification.updateMany({
      where: {
        recipientId,
        isRead: false
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });
  }

  /**
   * Delete notification by ID
   * @param {string} id - Notification ID
   * @returns {Promise<Object>} Deleted notification
   */
  static async delete(id) {
    return await prisma.notification.delete({
      where: { id }
    });
  }

  /**
   * Delete multiple notifications
   * @param {Array<string>} ids - Array of notification IDs
   * @returns {Promise<Object>} Delete result
   */
  static async deleteMultiple(ids) {
    return await prisma.notification.deleteMany({
      where: {
        id: {
          in: ids
        }
      }
    });
  }

  /**
   * Get unread notification count for a user
   * @param {string} recipientId - User ID
   * @returns {Promise<number>} Count of unread notifications
   */
  static async getUnreadCount(recipientId) {
    return await prisma.notification.count({
      where: {
        recipientId,
        isRead: false
      }
    });
  }

  /**
   * Delete old read notifications
   * @param {number} daysOld - Number of days to keep
   * @returns {Promise<Object>} Delete result
   */
  static async deleteOldReadNotifications(daysOld = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    return await prisma.notification.deleteMany({
      where: {
        isRead: true,
        readAt: {
          lt: cutoffDate
        }
      }
    });
  }

  /**
   * Get notification statistics for a user
   * @param {string} recipientId - User ID
   * @returns {Promise<Object>} Statistics object
   */
  static async getStatistics(recipientId) {
    const [total, unread, byType] = await Promise.all([
      prisma.notification.count({
        where: { recipientId }
      }),
      prisma.notification.count({
        where: { recipientId, isRead: false }
      }),
      prisma.notification.groupBy({
        by: ['type'],
        where: { recipientId },
        _count: {
          type: true
        }
      })
    ]);

    return {
      total,
      unread,
      read: total - unread,
      byType: byType.reduce((acc, item) => {
        acc[item.type] = item._count.type;
        return acc;
      }, {})
    };
  }

  /**
   * Find notifications by task ID
   * @param {string} taskId - Task ID
   * @returns {Promise<Array>} List of notifications
   */
  static async findByTask(taskId) {
    return await prisma.notification.findMany({
      where: { taskId },
      orderBy: {
        createdAt: 'desc'
      },
      include: {
        recipient: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        sender: {
          select: {
            id: true,
            email: true,
            name: true
          }
        }
      }
    });
  }

  /**
   * Find notifications by project ID
   * @param {string} projectId - Project ID
   * @returns {Promise<Array>} List of notifications
   */
  static async findByProject(projectId) {
    return await prisma.notification.findMany({
      where: { projectId },
      orderBy: {
        createdAt: 'desc'
      },
      include: {
        recipient: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        sender: {
          select: {
            id: true,
            email: true,
            name: true
          }
        }
      }
    });
  }

  /**
   * Bulk create notifications
   * @param {Array<Object>} notifications - Array of notification data
   * @returns {Promise<Object>} Create result
   */
  static async bulkCreate(notifications) {
    return await prisma.notification.createMany({
      data: notifications.map(notification => ({
        type: notification.type,
        recipientId: notification.recipientId,
        message: notification.message,
        title: notification.title || null,
        taskId: notification.taskId || null,
        projectId: notification.projectId || null,
        senderId: notification.senderId || null,
        metadata: notification.metadata || null,
        isRead: false,
        readAt: null
      }))
    });
  }
}

module.exports = {
  Notification,
  NotificationType
};
