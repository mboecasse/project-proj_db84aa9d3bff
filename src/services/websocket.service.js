// File: src/services/websocket.service.js
// Generated: 2025-10-16 14:45:00 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_w76pu1tc92qo


const RedisService = require('./redis.service');


const logger = require('../utils/logger');

/**
 * WebSocket Service
 * Manages real-time event broadcasting, room management, and online presence
 */
class WebSocketService {
  constructor() {
    this.io = null;
    this.redis = new RedisService();
    this.onlineUsers = new Map(); // userId -> Set of socketIds
    this.socketToUser = new Map(); // socketId -> userId
    this.typingIndicators = new Map(); // taskId -> Set of userIds
  }

  /**
   * Initialize WebSocket service with Socket.io instance
   * @param {Object} io - Socket.io server instance
   */
  async initialize(io) {
    try {
      this.io = io;
      await this.redis.initialize();

      this.io.on('connection', (socket) => {
        this.handleConnection(socket);
      });

      logger.info('WebSocket service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize WebSocket service', { error: error.message });
      throw error;
    }
  }

  /**
   * Handle new socket connection
   * @param {Object} socket - Socket instance
   */
  async handleConnection(socket) {
    try {
      // Validate authentication
      if (!socket.user || !socket.user.id) {
        logger.warn('Socket connection without authenticated user', { socketId: socket.id });
        socket.emit('error', { message: 'Authentication required' });
        socket.disconnect();
        return;
      }

      const userId = socket.user.id;

      // Track user connection
      if (!this.onlineUsers.has(userId)) {
        this.onlineUsers.set(userId, new Set());
      }
      this.onlineUsers.get(userId).add(socket.id);
      this.socketToUser.set(socket.id, userId);

      // Store in Redis for distributed systems with error handling
      try {
        await this.redis.client.sadd(`online:${userId}`, socket.id);
      } catch (err) {
        logger.error('Failed to store socket in Redis, reverting in-memory state', {
          error: err.message,
          userId,
          socketId: socket.id
        });
        // Revert in-memory state to maintain consistency
        this.onlineUsers.get(userId).delete(socket.id);
        if (this.onlineUsers.get(userId).size === 0) {
          this.onlineUsers.delete(userId);
        }
        this.socketToUser.delete(socket.id);
        socket.emit('error', { message: 'Failed to establish connection' });
        socket.disconnect();
        return;
      }

      logger.info('User connected', { userId, socketId: socket.id });

      // Broadcast user online status
      this.broadcastUserStatus(userId, 'online');

      // Join project rooms
      socket.on('join:project', (projectId) => {
        this.joinProjectRoom(socket, projectId);
      });

      // Leave project rooms
      socket.on('leave:project', (projectId) => {
        this.leaveProjectRoom(socket, projectId);
      });

      // Handle typing indicators
      socket.on('typing:start', (data) => {
        this.handleTypingIndicator(socket, { ...data, isTyping: true });
      });

      socket.on('typing:stop', (data) => {
        this.handleTypingIndicator(socket, { ...data, isTyping: false });
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        this.handleDisconnect(socket);
      });

      // Send initial connection success
      socket.emit('connected', { userId, socketId: socket.id });
    } catch (error) {
      logger.error('Error handling socket connection', { error: error.message, socketId: socket.id });
      socket.disconnect();
    }
  }

  /**
   * Handle socket disconnection
   * @param {Object} socket - Socket instance
   */
  async handleDisconnect(socket) {
    try {
      const userId = this.socketToUser.get(socket.id);

      if (!userId) {
        return;
      }

      // Remove socket from user's connections
      const userSockets = this.onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);

        // If user has no more connections, mark as offline
        if (userSockets.size === 0) {
          this.onlineUsers.delete(userId);
          this.broadcastUserStatus(userId, 'offline');
        }
      }

      // Remove from Redis with error handling
      try {
        await this.redis.client.srem(`online:${userId}`, socket.id);
      } catch (err) {
        logger.error('Failed to remove socket from Redis', {
          error: err.message,
          userId,
          socketId: socket.id
        });
      }

      // Clean up typing indicators
      this.typingIndicators.forEach((users, taskId) => {
        if (users.has(userId)) {
          users.delete(userId);
          this.broadcastToProject(socket.projectId, 'typing:update', {
            taskId,
            userId,
            isTyping: false
          });
        }
      });

      this.socketToUser.delete(socket.id);

      logger.info('User disconnected', { userId, socketId: socket.id });
    } catch (error) {
      logger.error('Error handling socket disconnect', { error: error.message, socketId: socket.id });
    }
  }

  /**
   * Broadcast event to all users in a project room
   * @param {string} projectId - Project ID
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  broadcastToProject(projectId, event, data) {
    try {
      if (!this.io) {
        logger.warn('WebSocket service not initialized');
        return;
      }

      const room = `project:${projectId}`;
      this.io.to(room).emit(event, data);

      logger.debug('Broadcast to project', { projectId, event, dataKeys: Object.keys(data) });
    } catch (error) {
      logger.error('Failed to broadcast to project', { error: error.message, projectId, event });
    }
  }

  /**
   * Broadcast event to all devices of a specific user
   * @param {string} userId - User ID
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  broadcastToUser(userId, event, data) {
    try {
      if (!this.io) {
        logger.warn('WebSocket service not initialized');
        return;
      }

      const userSockets = this.onlineUsers.get(userId);
      if (!userSockets || userSockets.size === 0) {
        logger.debug('User not online, skipping broadcast', { userId, event });
        return;
      }

      userSockets.forEach(socketId => {
        this.io.to(socketId).emit(event, data);
      });

      logger.debug('Broadcast to user', { userId, event, socketCount: userSockets.size });
    } catch (error) {
      logger.error('Failed to broadcast to user', { error: error.message, userId, event });
    }
  }

  /**
   * Broadcast task update to project members
   * @param {string} taskId - Task ID
   * @param {string} projectId - Project ID
   * @param {string} action - Action type (created, updated, deleted, status_changed)
   * @param {Object} taskData - Task data
   */
  broadcastTaskUpdate(taskId, projectId, action, taskData) {
    try {
      const event = `task:${action}`;
      const data = {
        taskId,
        projectId,
        action,
        task: taskData,
        timestamp: new Date().toISOString()
      };

      this.broadcastToProject(projectId, event, data);

      logger.info('Task update broadcasted', { taskId, projectId, action });
    } catch (error) {
      logger.error('Failed to broadcast task update', { error: error.message, taskId, projectId, action });
    }
  }

  /**
   * Broadcast user online/offline status
   * @param {string} userId - User ID
   * @param {string} status - Status (online, offline, away)
   */
  broadcastUserStatus(userId, status) {
    try {
      if (!this.io) {
        return;
      }

      const data = {
        userId,
        status,
        timestamp: new Date().toISOString()
      };

      // Broadcast to all connected clients
      this.io.emit('user:status', data);

      // Store status in Redis with TTL
      const statusKey = this.redis.buildKey('user_status', userId);
      this.redis.client.setex(statusKey, 300, status).catch(err => {
        logger.error('Failed to store user status in Redis', { error: err.message, userId, status });
      });

      logger.debug('User status broadcasted', { userId, status });
    } catch (error) {
      logger.error('Failed to broadcast user status', { error: error.message, userId, status });
    }
  }

  /**
   * Broadcast notification to user
   * @param {string} userId - User ID
   * @param {Object} notification - Notification data
   */
  broadcastNotification(userId, notification) {
    try {
      const data = {
        ...notification,
        timestamp: notification.timestamp || new Date().toISOString()
      };

      this.broadcastToUser(userId, 'notification:new', data);

      logger.info('Notification broadcasted', { userId, notificationId: notification.id });
    } catch (error) {
      logger.error('Failed to broadcast notification', { error: error.message, userId });
    }
  }

  /**
   * Add socket to project room
   * @param {Object} socket - Socket instance
   * @param {string} projectId - Project ID
   */
  joinProjectRoom(socket, projectId) {
    try {
      const room = `project:${projectId}`;
      socket.join(room);
      socket.projectId = projectId;

      const userId = this.socketToUser.get(socket.id);

      logger.info('Socket joined project room', { socketId: socket.id, userId, projectId });

      // Notify project members
      socket.to(room).emit('user:joined', {
        userId,
        projectId,
        timestamp: new Date().toISOString()
      });

      // Send current online users to the joining socket
      const onlineUsers = this.getOnlineUsers(projectId);
      socket.emit('project:online_users', { projectId, users: onlineUsers });
    } catch (error) {
      logger.error('Failed to join project room', { error: error.message, socketId: socket.id, projectId });
    }
  }

  /**
   * Remove socket from project room
   * @param {Object} socket - Socket instance
   * @param {string} projectId - Project ID
   */
  leaveProjectRoom(socket, projectId) {
    try {
      const room = `project:${projectId}`;
      socket.leave(room);

      const userId = this.socketToUser.get(socket.id);

      logger.info('Socket left project room', { socketId: socket.id, userId, projectId });

      // Notify project members
      socket.to(room).emit('user:left', {
        userId,
        projectId,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to leave project room', { error: error.message, socketId: socket.id, projectId });
    }
  }

  /**
   * Get list of online users in a project
   * @param {string} projectId - Project ID
   * @returns {Array} Array of user IDs
   */
  getOnlineUsers(projectId) {
    try {
      if (!this.io) {
        return [];
      }

      const room = `project:${projectId}`;
      const socketsInRoom = this.io.sockets.adapter.rooms.get(room);

      if (!socketsInRoom) {
        return [];
      }

      const userIds = new Set();
      socketsInRoom.forEach(socketId => {
        const userId = this.socketToUser.get(socketId);
        if (userId) {
          userIds.add(userId);
        }
      });

      return Array.from(userIds);
    } catch (error) {
      logger.error('Failed to get online users', { error: error.message, projectId });
      return [];
    }
  }

  /**
   * Handle typing indicator
   * @param {Object} socket - Socket instance
   * @param {Object} data - Typing data { taskId, isTyping }
   */
  handleTypingIndicator(socket, { taskId, isTyping }) {
    try {
      const userId = this.socketToUser.get(socket.id);
      const projectId = socket.projectId;

      if (!userId || !projectId || !taskId) {
        return;
      }

      // Update typing indicators map
      if (!this.typingIndicators.has(taskId)) {
        this.typingIndicators.set(taskId, new Set());
      }

      const typingUsers = this.typingIndicators.get(taskId);

      if (isTyping) {
        typingUsers.add(userId);
      } else {
        typingUsers.delete(userId);
      }

      // Clean up empty sets
      if (typingUsers.size === 0) {
        this.typingIndicators.delete(taskId);
      }

      // Broadcast to project members (except sender)
      socket.to(`project:${projectId}`).emit('typing:update', {
        taskId,
        userId,
        isTyping,
        timestamp: new Date().toISOString()
      });

      logger.debug('Typing indicator updated', { taskId, userId, isTyping });
    } catch (error) {
      logger.error('Failed to handle typing indicator', { error: error.message, taskId });
    }
  }

  /**
   * Get typing users for a task
   * @param {string} taskId - Task ID
   * @returns {Array} Array of user IDs currently typing
   */
  getTypingUsers(taskId) {
    const typingUsers = this.typingIndicators.get(taskId);
    return typingUsers ? Array.from(typingUsers) : [];
  }

  /**
   * Check if user is online
   * @param {string} userId - User ID
   * @returns {boolean} True if user is online
   */
  isUserOnline(userId) {
    return this.onlineUsers.has(userId) && this.onlineUsers.get(userId).size > 0;
  }

  /**
   * Get socket count for user
   * @param {string} userId - User ID
   * @returns {number} Number of active sockets
   */
  getUserSocketCount(userId) {
    const userSockets = this.onlineUsers.get(userId);
    return userSockets ? userSockets.size : 0;
  }

  /**
   * Disconnect all sockets for a user
   * @param {string} userId - User ID
   */
  disconnectUser(userId) {
    try {
      const userSockets = this.onlineUsers.get(userId);
      if (!userSockets) {
        return;
      }

      userSockets.forEach(socketId => {
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket) {
          socket.disconnect(true);
        }
      });

      logger.info('Disconnected all user sockets', { userId, count: userSockets.size });
    } catch (error) {
      logger.error('Failed to disconnect user', { error: error.message, userId });
    }
  }

  /**
   * Cleanup and disconnect service
   */
  async disconnect() {
    try {
      if (this.io) {
        this.io.disconnectSockets();

}}}}