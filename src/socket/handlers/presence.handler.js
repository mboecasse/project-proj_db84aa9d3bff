// File: src/socket/handlers/presence.handler.js
// Generated: 2025-10-16 14:48:15 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ox79aqju7xrs


const RedisService = require('../../services/redis.service');


const WebSocketService = require('../../services/websocket.service');


const logger = require('../../utils/logger');

/**
 * Presence Handler
 * Manages user online status, typing indicators, and real-time presence tracking
 */

// Redis key prefixes


const PRESENCE_PREFIX = 'presence:user:';


const TYPING_PREFIX = 'typing:project:';


const PROJECT_USERS_PREFIX = 'project:users:';


const USER_PROJECTS_PREFIX = 'user:projects:';

// TTL values (in seconds)


const PRESENCE_TTL = 300; // 5 minutes


const TYPING_TTL = 5; // 5 seconds

// Shared Redis instance

let redisInstance = null;

/**
 * Get or create Redis instance
 */


const getRedisInstance = async () => {
  if (!redisInstance) {
    redisInstance = new RedisService();
    await redisInstance.initialize();
  }
  return redisInstance;
};

/**
 * Handle user going online
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} data - { userId, projectIds }
 */


const handleUserOnline = async (socket, data) => {
  try {
    const { userId, projectIds = [] } = data;

    if (!userId) {
      logger.warn('User online event without userId', { socketId: socket.id });
      return;
    }

    const redis = await getRedisInstance();

    // Set user as online in Redis
    const presenceKey = `${PRESENCE_PREFIX}${userId}`;
    const presenceData = {
      userId,
      status: 'online',
      lastSeen: Date.now(),
      socketId: socket.id
    };

    await redis.set(presenceKey, JSON.stringify(presenceData), PRESENCE_TTL);

    // Add user to project rooms
    for (const projectId of projectIds) {
      const projectUsersKey = `${PROJECT_USERS_PREFIX}${projectId}`;
      await redis.sadd(projectUsersKey, userId);
      await redis.expire(projectUsersKey, PRESENCE_TTL);

      // Track user's projects
      const userProjectsKey = `${USER_PROJECTS_PREFIX}${userId}`;
      await redis.sadd(userProjectsKey, projectId);
      await redis.expire(userProjectsKey, PRESENCE_TTL);

      // Join socket room for project
      socket.join(`project:${projectId}`);

      // Broadcast user online status to project members
      WebSocketService.broadcastToProject(projectId, {
        type: 'user:online',
        data: {
          userId,
          status: 'online',
          timestamp: Date.now()
        }
      }, userId);
    }

    logger.info('User went online', { userId, projectIds, socketId: socket.id });

    // Send confirmation to user
    socket.emit('presence:online:success', {
      success: true,
      data: {
        userId,
        status: 'online',
        projectIds
      }
    });

  } catch (error) {
    logger.error('Error handling user online', {
      error: error.message,
      socketId: socket.id,
      data
    });
    socket.emit('presence:error', {
      success: false,
      error: 'Failed to update online status'
    });
  }
};

/**
 * Handle user going offline
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} data - { userId }
 */


const handleUserOffline = async (socket, data) => {
  try {
    const { userId } = data;

    if (!userId) {
      logger.warn('User offline event without userId', { socketId: socket.id });
      return;
    }

    const redis = await getRedisInstance();

    // Get user's projects
    const userProjectsKey = `${USER_PROJECTS_PREFIX}${userId}`;
    const projectIds = await redis.smembers(userProjectsKey);

    // Update user status to offline
    const presenceKey = `${PRESENCE_PREFIX}${userId}`;
    const presenceData = {
      userId,
      status: 'offline',
      lastSeen: Date.now(),
      socketId: null
    };

    await redis.set(presenceKey, JSON.stringify(presenceData), PRESENCE_TTL);

    // Remove user from project rooms
    for (const projectId of projectIds) {
      const projectUsersKey = `${PROJECT_USERS_PREFIX}${projectId}`;
      await redis.srem(projectUsersKey, userId);

      // Leave socket room
      socket.leave(`project:${projectId}`);

      // Broadcast user offline status to project members
      WebSocketService.broadcastToProject(projectId, {
        type: 'user:offline',
        data: {
          userId,
          status: 'offline',
          lastSeen: Date.now()
        }
      }, userId);
    }

    // Clean up user projects tracking
    await redis.del(userProjectsKey);

    logger.info('User went offline', { userId, projectIds, socketId: socket.id });

    // Send confirmation to user
    socket.emit('presence:offline:success', {
      success: true,
      data: {
        userId,
        status: 'offline'
      }
    });

  } catch (error) {
    logger.error('Error handling user offline', {
      error: error.message,
      socketId: socket.id,
      data
    });
    socket.emit('presence:error', {
      success: false,
      error: 'Failed to update offline status'
    });
  }
};

/**
 * Handle user typing indicator
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} data - { userId, projectId, isTyping }
 */


const handleTyping = async (socket, data) => {
  try {
    const { userId, projectId, isTyping } = data;

    if (!userId || !projectId) {
      logger.warn('Typing event missing required fields', { socketId: socket.id, data });
      return;
    }

    const redis = await getRedisInstance();

    const typingKey = `${TYPING_PREFIX}${projectId}`;

    if (isTyping) {
      // Add user to typing set
      await redis.sadd(typingKey, userId);
      await redis.expire(typingKey, TYPING_TTL);
    } else {
      // Remove user from typing set
      await redis.srem(typingKey, userId);
    }

    // Broadcast typing status to project members
    WebSocketService.broadcastToProject(projectId, {
      type: 'user:typing',
      data: {
        userId,
        projectId,
        isTyping,
        timestamp: Date.now()
      }
    }, userId);

    logger.debug('User typing status updated', { userId, projectId, isTyping });

  } catch (error) {
    logger.error('Error handling typing indicator', {
      error: error.message,
      socketId: socket.id,
      data
    });
    socket.emit('presence:error', {
      success: false,
      error: 'Failed to update typing status'
    });
  }
};

/**
 * Get online users for a project
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} data - { projectId }
 */


const handleGetOnlineUsers = async (socket, data) => {
  try {
    const { projectId } = data;

    if (!projectId) {
      logger.warn('Get online users event without projectId', { socketId: socket.id });
      socket.emit('presence:online-users:error', {
        success: false,
        error: 'Project ID is required'
      });
      return;
    }

    const redis = await getRedisInstance();

    // Get all users in project
    const projectUsersKey = `${PROJECT_USERS_PREFIX}${projectId}`;
    const userIds = await redis.smembers(projectUsersKey);

    // Get presence data for each user
    const onlineUsers = [];
    for (const userId of userIds) {
      const presenceKey = `${PRESENCE_PREFIX}${userId}`;
      const presenceDataStr = await redis.get(presenceKey);

      if (presenceDataStr) {
        const presenceData = JSON.parse(presenceDataStr);
        if (presenceData.status === 'online') {
          onlineUsers.push({
            userId: presenceData.userId,
            status: presenceData.status,
            lastSeen: presenceData.lastSeen
          });
        }
      }
    }

    logger.info('Retrieved online users for project', {
      projectId,
      count: onlineUsers.length
    });

    socket.emit('presence:online-users:success', {
      success: true,
      data: {
        projectId,
        users: onlineUsers,
        count: onlineUsers.length
      }
    });

  } catch (error) {
    logger.error('Error getting online users', {
      error: error.message,
      socketId: socket.id,
      data
    });
    socket.emit('presence:online-users:error', {
      success: false,
      error: 'Failed to retrieve online users'
    });
  }
};

/**
 * Get typing users for a project
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} data - { projectId }
 */


const handleGetTypingUsers = async (socket, data) => {
  try {
    const { projectId } = data;

    if (!projectId) {
      logger.warn('Get typing users event without projectId', { socketId: socket.id });
      socket.emit('presence:typing-users:error', {
        success: false,
        error: 'Project ID is required'
      });
      return;
    }

    const redis = await getRedisInstance();

    // Get typing users from Redis
    const typingKey = `${TYPING_PREFIX}${projectId}`;
    const typingUsers = await redis.smembers(typingKey);

    logger.debug('Retrieved typing users for project', {
      projectId,
      count: typingUsers.length
    });

    socket.emit('presence:typing-users:success', {
      success: true,
      data: {
        projectId,
        users: typingUsers,
        count: typingUsers.length
      }
    });

  } catch (error) {
    logger.error('Error getting typing users', {
      error: error.message,
      socketId: socket.id,
      data
    });
    socket.emit('presence:typing-users:error', {
      success: false,
      error: 'Failed to retrieve typing users'
    });
  }
};

/**
 * Handle heartbeat to keep user online
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} data - { userId }
 */


const handleHeartbeat = async (socket, data) => {
  try {
    const { userId } = data;

    if (!userId) {
      return;
    }

    const redis = await getRedisInstance();

    // Update user's last seen timestamp
    const presenceKey = `${PRESENCE_PREFIX}${userId}`;
    const presenceDataStr = await redis.get(presenceKey);

    if (presenceDataStr) {
      const presenceData = JSON.parse(presenceDataStr);
      presenceData.lastSeen = Date.now();

      await redis.set(presenceKey, JSON.stringify(presenceData), PRESENCE_TTL);

      // Extend TTL for user's projects
      const userProjectsKey = `${USER_PROJECTS_PREFIX}${userId}`;
      await redis.expire(userProjectsKey, PRESENCE_TTL);

      const projectIds = await redis.smembers(userProjectsKey);
      for (const projectId of projectIds) {
        const projectUsersKey = `${PROJECT_USERS_PREFIX}${projectId}`;
        await redis.expire(projectUsersKey, PRESENCE_TTL);
      }
    }

  } catch (error) {
    logger.error('Error handling heartbeat', {
      error: error.message,
      socketId: socket.id,
      userId: data?.userId
    });
  }
};

/**
 * Handle socket disconnect
 * @param {Object} socket - Socket.io socket instance
 */


const handleDisconnect = async (socket) => {
  try {
    const userId = WebSocketService.getUserIdFromSocket(socket);

    if (!userId) {
      logger.debug('Socket disconnected without userId', { socketId: socket.id });
      return;
    }

    await handleUserOffline(socket, { userId });

  } catch (error) {
    logger.error('Error handling disconnect', {
      error: error.message,
      socketId: socket.id
    });
  }
};

/**
 * Register all presence event handlers
 * @param {Object} socket - Socket.io socket instance
 */


const registerPresenceHandlers = (socket) => {
  socket.on('presence:online', (data) => handleUserOnline(socket, data));
  socket.on('presence:offline', (data) => handleUserOffline(socket, data));
  socket.on('presence:typing', (data) => handleTyping(socket, data));
  socket.on('presence:get-online-users', (data) => handleGetOnlineUsers(socket, data));
  socket.on('presence:get-typing-users', (data) => handleGetTypingUsers(socket, data));
  socket.on('presence:heartbeat', (data) => handleHeartbeat(socket, data));
  socket.on('disconnect', () => handleDisconnect(socket));

  logger.debug('Presence handlers registered', { socketId: socket.id });
};

module.exports = {
  registerPresenceHandlers,
  handleUserOnline,
  handleUserOffline,
  handleTyping,
  handleGetOnlineUsers,
  handleGetTypingUsers,
  handleHeartbeat,
  handleDisconnect
};
