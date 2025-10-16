// File: src/socket/handlers/connection.handler.js
// Generated: 2025-10-16 14:47:45 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_mrx94rvwu3u1


const jwt = require('jsonwebtoken');


const logger = require('../../utils/logger');


const redisService = require('../../services/redis.service');

// Store active connections: Map<userId, Set<socketId>>


const activeConnections = new Map();

// Heartbeat interval (30 seconds)


const HEARTBEAT_INTERVAL = 30000;
// Heartbeat timeout (60 seconds)


const HEARTBEAT_TIMEOUT = 60000;

/**
 * Validate JWT secret is configured
 * @throws {Error} If JWT_ACCESS_SECRET is not configured
 */


const validateJwtSecret = () => {
  if (!process.env.JWT_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET environment variable is not configured');
  }
};

// Validate JWT secret on module load
validateJwtSecret();

/**
 * Extract JWT token from socket handshake
 * @param {Object} socket - Socket.io socket instance
 * @returns {string|null} JWT token or null
 */


const extractToken = (socket) => {
  // Try query parameter
  if (socket.handshake.query && socket.handshake.query.token) {
    return socket.handshake.query.token;
  }

  // Try auth object
  if (socket.handshake.auth && socket.handshake.auth.token) {
    return socket.handshake.auth.token;
  }

  // Try authorization header
  if (socket.handshake.headers && socket.handshake.headers.authorization) {
    const authHeader = socket.handshake.headers.authorization;
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    return authHeader;
  }

  return null;
};

/**
 * Verify JWT token and extract user ID
 * @param {string} token - JWT token
 * @returns {Promise<string>} User ID
 */


const verifyToken = async (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    return decoded.userId || decoded.id || decoded.sub;
  } catch (error) {
    logger.error('Token verification failed', { error: error.message });
    throw new Error('Invalid token');
  }
};

/**
 * Fetch and join user's project/team rooms
 * @param {Object} socket - Socket.io socket instance
 * @param {string} userId - User ID
 * @param {Object} websocketService - WebSocket service instance
 */


const joinUserRooms = async (socket, userId, websocketService) => {
  try {
    // Get user's rooms from Redis
    const rooms = await redisService.getSet(`user:${userId}:rooms`);

    if (rooms && rooms.length > 0) {
      for (const room of rooms) {
        socket.join(room);
        logger.debug('User joined room', { userId, room, socketId: socket.id });
      }
    }

    // Join personal user room
    const userRoom = `user:${userId}`;
    socket.join(userRoom);
    logger.debug('User joined personal room', { userId, room: userRoom, socketId: socket.id });
  } catch (error) {
    logger.error('Failed to join user rooms', { userId, error: error.message });
  }
};

/**
 * Store connection in Redis
 * @param {string} userId - User ID
 * @param {string} socketId - Socket ID
 */


const storeConnection = async (userId, socketId) => {
  try {
    // Add to online users set
    await redisService.addToSet('online_users', userId);

    // Store socket ID in user's sockets hash
    const timestamp = Date.now();
    await redisService.setHash(`user:${userId}:sockets`, socketId, timestamp.toString());

    logger.debug('Connection stored in Redis', { userId, socketId });
  } catch (error) {
    logger.error('Failed to store connection in Redis', { userId, socketId, error: error.message });
  }
};

/**
 * Remove connection from Redis
 * @param {string} userId - User ID
 * @param {string} socketId - Socket ID
 * @returns {Promise<boolean>} True if user has no more connections
 */


const removeConnection = async (userId, socketId) => {
  try {
    // Remove socket ID from user's sockets hash
    await redisService.deleteHashField(`user:${userId}:sockets`, socketId);

    // Check if user has any remaining connections
    const remainingSockets = await redisService.getHashKeys(`user:${userId}:sockets`);

    if (!remainingSockets || remainingSockets.length === 0) {
      // No more connections, remove from online users
      await redisService.removeFromSet('online_users', userId);
      await redisService.delete(`user:${userId}:sockets`);
      logger.debug('User fully disconnected', { userId });
      return true;
    }

    logger.debug('Connection removed, user still has active connections', {
      userId,
      socketId,
      remainingCount: remainingSockets.length
    });
    return false;
  } catch (error) {
    logger.error('Failed to remove connection from Redis', { userId, socketId, error: error.message });
    return false;
  }
};

/**
 * Setup heartbeat mechanism for socket
 * @param {Object} socket - Socket.io socket instance
 */


const setupHeartbeat = (socket) => {
  socket.lastPong = Date.now();

  // Send ping every 30 seconds
  const pingInterval = setInterval(() => {
    socket.emit('ping');
  }, HEARTBEAT_INTERVAL);

  // Listen for pong responses
  socket.on('pong', () => {
    socket.lastPong = Date.now();
    logger.debug('Received pong', { socketId: socket.id, userId: socket.userId });
  });

  // Check for timeout every 30 seconds
  const timeoutInterval = setInterval(() => {
    const now = Date.now();
    const timeSinceLastPong = now - socket.lastPong;

    if (timeSinceLastPong > HEARTBEAT_TIMEOUT) {
      logger.warn('Socket heartbeat timeout', {
        socketId: socket.id,
        userId: socket.userId,
        timeSinceLastPong
      });
      socket.disconnect(true);
    }
  }, HEARTBEAT_INTERVAL);

  // Store intervals for cleanup
  socket.heartbeatIntervals = {
    ping: pingInterval,
    timeout: timeoutInterval
  };
};

/**
 * Clear heartbeat intervals
 * @param {Object} socket - Socket.io socket instance
 */


const clearHeartbeat = (socket) => {
  if (socket.heartbeatIntervals) {
    clearInterval(socket.heartbeatIntervals.ping);
    clearInterval(socket.heartbeatIntervals.timeout);
  }
};

/**
 * Handle room join requests
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} websocketService - WebSocket service instance
 */


const setupRoomJoinHandler = (socket, websocketService) => {
  socket.on('join:room', async ({ roomType, roomId }, callback) => {
    try {
      const userId = socket.userId;

      if (!roomType || !roomId) {
        const error = 'Room type and room ID are required';
        logger.warn('Invalid room join request', { userId, socketId: socket.id });
        if (callback) callback({ success: false, error });
        return;
      }

      // Validate room access (basic validation - extend as needed)
      const room = `${roomType}:${roomId}`;

      // Join the room
      socket.join(room);

      // Store room membership in Redis
      await redisService.addToSet(`user:${userId}:rooms`, room);

      logger.info('User joined room', { userId, room, socketId: socket.id });

      // Send success callback
      if (callback) {
        callback({ success: true, room });
      }

      // Notify others in the room
      socket.to(room).emit('user:joined', {
        userId,
        room,
        timestamp: Date.now()
      });
    } catch (error) {
      logger.error('Failed to join room', {
        userId: socket.userId,
        socketId: socket.id,
        error: error.message
      });
      if (callback) {
        callback({ success: false, error: 'Failed to join room' });
      }
    }
  });
};

/**
 * Handle socket connection
 * @param {Object} io - Socket.io server instance
 * @param {Object} websocketService - WebSocket service instance
 */


const handleConnection = (io, websocketService) => {
  io.on('connection', async (socket) => {
    try {
      // Extract and verify token
      const token = extractToken(socket);

      if (!token) {
        logger.warn('Connection attempt without token', { socketId: socket.id });
        socket.disconnect(true);
        return;
      }

      // Verify token and get user ID
      let userId;
      try {
        userId = await verifyToken(token);
      } catch (error) {
        logger.warn('Connection attempt with invalid token', {
          socketId: socket.id,
          error: error.message
        });
        socket.disconnect(true);
        return;
      }

      // Attach user ID to socket
      socket.userId = userId;

      // Store connection in Map
      if (!activeConnections.has(userId)) {
        activeConnections.set(userId, new Set());
      }
      activeConnections.get(userId).add(socket.id);

      // Store connection in Redis
      await storeConnection(userId, socket.id);

      // Join user's rooms
      await joinUserRooms(socket, userId, websocketService);

      // Setup heartbeat
      setupHeartbeat(socket);

      // Setup room join handler
      setupRoomJoinHandler(socket, websocketService);

      // Broadcast user online status to others
      socket.broadcast.emit('user:online', {
        userId,
        timestamp: Date.now()
      });

      // Send connection acknowledgment
      socket.emit('connection:ack', {
        success: true,
        userId,
        socketId: socket.id,
        timestamp: Date.now()
      });

      logger.info('User connected', {
        userId,
        socketId: socket.id,
        activeConnections: activeConnections.get(userId).size
      });

      // Handle disconnection
      socket.on('disconnect', async (reason) => {
        try {
          // Clear heartbeat intervals
          clearHeartbeat(socket);

          // Remove from active connections Map
          const userSockets = activeConnections.get(userId);
          if (userSockets) {
            userSockets.delete(socket.id);
            if (userSockets.size === 0) {
              activeConnections.delete(userId);
            }
          }

          // Remove from Redis and check if fully disconnected
          const fullyDisconnected = await removeConnection(userId, socket.id);

          if (fullyDisconnected) {
            // User has no more active connections
            socket.broadcast.emit('user:offline', {
              userId,
              timestamp: Date.now()
            });
            logger.info('User disconnected (all connections closed)', {
              userId,
              socketId: socket.id,
              reason
            });
          } else {
            logger.info('User disconnected (other connections remain)', {
              userId,
              socketId: socket.id,
              reason,
              remainingConnections: activeConnections.get(userId)?.size || 0
            });
          }
        } catch (error) {
          logger.error('Error handling disconnection', {
            userId,
            socketId: socket.id,
            error: error.message
          });
        }
      });

    } catch (error) {
      logger.error('Error handling connection', {
        socketId: socket.id,
        error: error.message
      });
      socket.disconnect(true);
    }
  });
};

/**
 * Get active connections for a user
 * @param {string} userId - User ID
 * @returns {Set<string>} Set of socket IDs
 */


const getActiveConnections = (userId) => {
  return activeConnections.get(userId) || new Set();
};

/**
 * Get all active user IDs
 * @returns {Array<string>} Array of user IDs
 */


const getActiveUserIds = () => {
  return Array.from(activeConnections.keys());
};

/**
 * Check if user is connected
 * @param {string} userId - User ID
 * @returns {boolean} True if user has active connections
 */


const isUserConnected = (userId) => {
  return activeConnections.has(userId) && activeConnections.get(userId).size > 0;
};

module.exports = {
  handleConnection,
  getActiveConnections,
  getActiveUserIds,
  isUserConnected
};
