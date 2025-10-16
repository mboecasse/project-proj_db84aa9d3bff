// File: src/socket/handlers/notification.handler.js
// Generated: 2025-10-16 14:51:31 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_4hdncenhot4c


const NotificationService = require('../../services/notification.service');


const WebSocketService = require('../../services/websocket.service');


const logger = require('../../utils/logger');

// Configuration constants


const MAX_QUEUE_SIZE_PER_USER = 100;


const MAX_OFFLINE_USERS = 10000;


const CLEANUP_INTERVAL_MS = 3600000; // 1 hour


const QUEUE_TTL_MS = 86400000; // 24 hours

// Store for managing user socket connections


const userSockets = new Map(); // userId -> Set of socket IDs


const socketUsers = new Map(); // socket.id -> userId

// Queue for offline notifications with metadata


const offlineNotificationQueue = new Map(); // userId -> { notifications: Array, timestamp: number }

// Mutex for queue operations


const queueLocks = new Map(); // userId -> Promise

/**
 * Acquire lock for queue operations
 */


const acquireQueueLock = async (userId) => {
  while (queueLocks.has(userId)) {
    await queueLocks.get(userId);
  }

  let releaseLock;
  const lockPromise = new Promise(resolve => {
    releaseLock = resolve;
  });

  queueLocks.set(userId, lockPromise);

  return () => {
    queueLocks.delete(userId);
    releaseLock();
  };
};

/**
 * Add notification to queue with size limits
 */


const addToQueue = (userId, notification) => {
  if (offlineNotificationQueue.size >= MAX_OFFLINE_USERS) {
    // Remove oldest entry
    const oldestUser = Array.from(offlineNotificationQueue.entries())
      .sort((a, b) => a[1].timestamp - b[1].timestamp)[0];
    if (oldestUser) {
      offlineNotificationQueue.delete(oldestUser[0]);
      logger.warn('Removed oldest offline queue due to size limit', {
        removedUserId: oldestUser[0]
      });
    }
  }

  if (!offlineNotificationQueue.has(userId)) {
    offlineNotificationQueue.set(userId, {
      notifications: [],
      timestamp: Date.now()
    });
  }

  const queue = offlineNotificationQueue.get(userId);

  // Enforce per-user queue size limit
  if (queue.notifications.length >= MAX_QUEUE_SIZE_PER_USER) {
    queue.notifications.shift(); // Remove oldest notification
    logger.warn('Queue size limit reached, removed oldest notification', {
      userId
    });
  }

  queue.notifications.push(notification);
  queue.timestamp = Date.now();
};

/**
 * Cleanup expired queues and stale connections
 */


const cleanupStaleData = () => {
  const now = Date.now();
  let cleanedQueues = 0;
  let cleanedSockets = 0;

  // Clean up expired offline notification queues
  for (const [userId, queueData] of offlineNotificationQueue.entries()) {
    if (now - queueData.timestamp > QUEUE_TTL_MS) {
      offlineNotificationQueue.delete(userId);
      cleanedQueues++;
    }
  }

  // Clean up orphaned socket mappings
  for (const [socketId, userId] of socketUsers.entries()) {
    if (!userSockets.has(userId) || !userSockets.get(userId).has(socketId)) {
      socketUsers.delete(socketId);
      cleanedSockets++;
    }
  }

  // Clean up empty user socket sets
  for (const [userId, sockets] of userSockets.entries()) {
    if (sockets.size === 0) {
      userSockets.delete(userId);
    }
  }

  if (cleanedQueues > 0 || cleanedSockets > 0) {
    logger.info('Cleanup completed', {
      cleanedQueues,
      cleanedSockets,
      remainingQueues: offlineNotificationQueue.size,
      remainingUsers: userSockets.size
    });
  }
};

// Start periodic cleanup
setInterval(cleanupStaleData, CLEANUP_INTERVAL_MS);

/**
 * Handle new WebSocket connection
 * @param {Object} socket - Socket.io socket instance
 * @param {string} userId - Authenticated user ID
 */


const handleConnection = async (socket, userId) => {
  try {
    logger.info('User connected to notification handler', {
      userId,
      socketId: socket.id
    });

    // Store socket-user mapping
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socket.id);
    socketUsers.set(socket.id, userId);

    // Subscribe to user's personal notification room
    socket.join(`user:${userId}`);
    logger.debug('User joined notification room', {
      userId,
      room: `user:${userId}`
    });

    // Subscribe to user's projects and teams
    try {
      const notificationService = new NotificationService();
      const userProjects = await notificationService.getUserProjects(userId);
      const userTeams = await notificationService.getUserTeams(userId);

      // Join project rooms
      if (userProjects && userProjects.length > 0) {
        userProjects.forEach(projectId => {
          socket.join(`project:${projectId}`);
          logger.debug('User joined project room', {
            userId,
            projectId,
            room: `project:${projectId}`
          });
        });
      }

      // Join team rooms
      if (userTeams && userTeams.length > 0) {
        userTeams.forEach(teamId => {
          socket.join(`team:${teamId}`);
          logger.debug('User joined team room', {
            userId,
            teamId,
            room: `team:${teamId}`
          });
        });
      }
    } catch (error) {
      logger.error('Failed to subscribe to user rooms', {
        userId,
        error: error.message
      });
    }

    // Send queued offline notifications with lock
    const releaseLock = await acquireQueueLock(userId);
    try {
      if (offlineNotificationQueue.has(userId)) {
        const queueData = offlineNotificationQueue.get(userId);
        const queuedNotifications = queueData.notifications;

        logger.info('Delivering queued notifications', {
          userId,
          count: queuedNotifications.length
        });

        queuedNotifications.forEach(notification => {
          socket.emit('notification', notification);
        });

        // Clear queue after delivery
        offlineNotificationQueue.delete(userId);
      }
    } finally {
      releaseLock();
    }

    // Fetch and send unread notification count
    try {
      const notificationService = new NotificationService();
      const unreadCount = await notificationService.getUnreadCount(userId);
      socket.emit('unread_count', { count: unreadCount });
      logger.debug('Sent unread count', { userId, unreadCount });
    } catch (error) {
      logger.error('Failed to fetch unread count', {
        userId,
        error: error.message
      });
    }

    // Update user online status
    try {
      const wsService = new WebSocketService();
      await wsService.broadcastUserStatus(userId, 'online');
    } catch (error) {
      logger.error('Failed to broadcast user status', {
        userId,
        error: error.message
      });
    }

  } catch (error) {
    logger.error('Error handling notification connection', {
      userId,
      socketId: socket.id,
      error: error.message
    });
  }
};

/**
 * Handle WebSocket disconnection
 * @param {Object} socket - Socket.io socket instance
 * @param {string} userId - Authenticated user ID
 */


const handleDisconnection = async (socket, userId) => {
  try {
    logger.info('User disconnected from notification handler', {
      userId,
      socketId: socket.id
    });

    // Remove socket from user's socket set
    if (userSockets.has(userId)) {
      userSockets.get(userId).delete(socket.id);

      // If user has no more active sockets, remove from map
      if (userSockets.get(userId).size === 0) {
        userSockets.delete(userId);

        // Update user status to offline
        try {
          const wsService = new WebSocketService();
          await wsService.broadcastUserStatus(userId, 'offline');
        } catch (error) {
          logger.error('Failed to broadcast offline status', {
            userId,
            error: error.message
          });
        }
      }
    }

    // Remove socket-user mapping
    socketUsers.delete(socket.id);

    logger.debug('Cleaned up socket mappings', {
      userId,
      socketId: socket.id,
      remainingSockets: userSockets.get(userId)?.size || 0
    });

  } catch (error) {
    logger.error('Error handling notification disconnection', {
      userId,
      socketId: socket.id,
      error: error.message
    });
  }
};

/**
 * Handle notification acknowledgment (mark as read)
 * @param {Object} socket - Socket.io socket instance
 * @param {string} notificationId - Notification ID to acknowledge
 * @param {string} userId - Authenticated user ID
 */


const handleNotificationAck = async (socket, notificationId, userId) => {
  try {
    logger.debug('Handling notification acknowledgment', {
      notificationId,
      userId,
      socketId: socket.id
    });

    const notificationService = new NotificationService();
    await notificationService.markAsRead(notificationId, userId);

    // Send updated unread count
    const unreadCount = await notificationService.getUnreadCount(userId);
    socket.emit('unread_count', { count: unreadCount });

    logger.info('Notification marked as read', {
      notificationId,
      userId,
      unreadCount
    });

  } catch (error) {
    logger.error('Failed to acknowledge notification', {
      notificationId,
      userId,
      error: error.message
    });

    socket.emit('notification_ack_error', {
      notificationId,
      error: 'Failed to acknowledge notification'
    });
  }
};

/**
 * Broadcast notification to recipient(s)
 * Delivers to online users or queues for offline users
 * @param {Object} notification - Notification object
 */


const broadcastNotification = async (notification) => {
  try {
    logger.debug('Broadcasting notification', {
      notificationId: notification.id,
      recipientId: notification.recipientId,
      type: notification.type
    });

    const recipientId = notification.recipientId;

    // Check if user is online
    if (userSockets.has(recipientId)) {
      // User is online - deliver immediately to all their sockets
      const sockets = userSockets.get(recipientId);
      const io = global.io; // Assuming io is attached to global

      if (io) {
        io.to(`user:${recipientId}`).emit('notification', notification);
        logger.info('Notification delivered to online user', {
          notificationId: notification.id,
          recipientId,
          socketCount: sockets.size
        });
      }
    } else {
      // User is offline - queue notification with lock
      const releaseLock = await acquireQueueLock(recipientId);
      try {
        addToQueue(recipientId, notification);

        logger.info('Notification queued for offline user', {
          notificationId: notification.id,
          recipientId,
          queueSize: offlineNotificationQueue.get(recipientId).notifications.length
        });
      } finally {
        releaseLock();
      }
    }

  } catch (error) {
    logger.error('Failed to broadcast notification', {
      notificationId: notification.id,
      error: error.message
    });
  }
};

/**
 * Send personal notification to specific user
 * @param {string} userId - User ID to send notification to
 * @param {Object} notification - Notification object
 */


const sendPersonalNotification = async (userId, notification) => {
  try {
    logger.debug('Sending personal notification', {
      userId,
      notificationId: notification.id,
      type: notification.type
    });

    const io = global.io;

    if (!io) {
      logger.error('Socket.io instance not available');
      return;
    }

    // Check if user is online
    if (userSockets.has(userId)) {
      io.to(`user:${userId}`).emit('notification', notification);
      logger.info('Personal notification delivered', {
        userId,
        notificationId: notification.id
      });
    } else {
      // Queue for offline user with lock
      const releaseLock = await acquireQueueLock(userId);
      try {
        addToQueue(userId, notification);

        logger.info('Personal notification queued', {
          userId,
          notificationId: notification.id
        });
      } finally {
        releaseLock();
      }
    }

  } catch (error) {
    logger.error('Failed to send personal notification', {
      userId,
      notificationId: notification.id,
      error: error.message
    });
  }
};

/**
 * Broadcast notification to all members of a project
 * @param {string} projectId - Project ID
 * @param {Object} notification - Notification object
 */


const broadcastToProject = async (projectId, notification) => {
  try {
    logger.debug('Broadcasting to project', {
      projectId,
      notificationId: notification.id,
      type: notification.type
    });

    const io = global.io;

    if (!io) {
      logger.error('Socket.io instance not available');
      return;
    }

    io.to(`project:${projectId}`).emit('notification', notification);

    logger.info('Notification broadcast to project', {
      projectId,
      notificationId: notification.id
    });

  } catch (error) {
    logger.error('Failed to broadcast to project', {
      projectId,
      notificationId: notification.id,
      error: error.message
    });
  }
};

/**
 * Broadcast notification to all members of a team
 * @param {string} teamId - Team ID
 * @param {Object} notification - Notification object
 */


const broadcastToTeam = async (teamId, notification) => {
  try {
    logger.debug('Broadcasting to team', {
      teamId,
      notificationId: notification.id,
      type: notification.type
    });

    const io = global.io;

    if (!io) {
      logger.error('Socket.io instance not available');
      return;
    }

    io.to(`team:${teamId}`).emit('notification', notification);

    logger.info('Notification broadcast to team', {
      teamId,
      notificationId: notification.id
    });

  } catch (error) {
    logger.error('Failed to broadcast to team', {
      teamId,
      notificationId: notification.id,
      error: error.message
    });
  }
};

/**
 * Get online status for user
 * @param {string} userId - User ID to check
 * @returns {boolean} True if user is online
 */


const isUserOnline = (userId) => {
  return userSockets.has(userId);
};

/**
 * Get count of active connections for user
 * @param {string} userId - User ID
 * @returns {number} Number of active socket
