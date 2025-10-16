// File: src/config/socket.js
// Generated: 2025-10-16 14:29:38 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ok3653d8txap


const jwt = require('jsonwebtoken');


const logger = require('../utils/logger');


const socketIo = require('socket.io');

const { PrismaClient } = require('@prisma/client');

const { createAdapter } = require('@socket.io/redis-adapter');

const { createClient } = require('redis');


const prisma = new PrismaClient();

/**
 * Initialize Socket.io server with Redis adapter and authentication
 * @param {Object} httpServer - HTTP server instance
 * @returns {Object} Socket.io server instance
 */


const initializeSocket = async (httpServer) => {
  try {
    // Initialize Socket.io with CORS configuration
    const io = socketIo(httpServer, {
      cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true
      },
      pingTimeout: 60000,
      pingInterval: 25000
    });

    // Setup Redis adapter for multi-instance scaling
    if (process.env.REDIS_URL) {
      try {
        const pubClient = createClient({ url: process.env.REDIS_URL });
        const subClient = pubClient.duplicate();

        await Promise.all([pubClient.connect(), subClient.connect()]);

        io.adapter(createAdapter(pubClient, subClient));

        logger.info('Redis adapter initialized for Socket.io', {
          redisUrl: process.env.REDIS_URL.replace(/\/\/.*@/, '//<credentials>@')
        });

        // Handle Redis connection errors
        pubClient.on('error', (error) => {
          logger.error('Redis pub client error', { error: error.message });
        });

        subClient.on('error', (error) => {
          logger.error('Redis sub client error', { error: error.message });
        });
      } catch (error) {
        logger.error('Failed to initialize Redis adapter', { error: error.message });
        logger.warn('Socket.io running without Redis adapter - not suitable for production scaling');
      }
    } else {
      logger.warn('REDIS_URL not configured - Socket.io running in single-instance mode');
    }

    // JWT Authentication Middleware
    io.use(async (socket, next) => {
      try {
        // Extract token from handshake
        let token = socket.handshake.auth.token;

        if (!token && socket.handshake.headers.authorization) {
          const authHeader = socket.handshake.headers.authorization;
          if (authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
          }
        }

        if (!token) {
          logger.warn('Socket connection rejected - no token provided', {
            socketId: socket.id
          });
          return next(new Error('Authentication token required'));
        }

        // Verify JWT token
        const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

        if (!decoded || !decoded.userId) {
          logger.warn('Socket connection rejected - invalid token payload', {
            socketId: socket.id
          });
          return next(new Error('Invalid authentication token'));
        }

        // Verify user exists in database
        const user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: { id: true, email: true, name: true }
        });

        if (!user) {
          logger.warn('Socket connection rejected - user not found', {
            socketId: socket.id,
            userId: decoded.userId
          });
          return next(new Error('User not found'));
        }

        // Attach user info to socket
        socket.userId = user.id;
        socket.userEmail = user.email;
        socket.userName = user.name;

        logger.info('Socket authenticated successfully', {
          socketId: socket.id,
          userId: user.id,
          email: user.email
        });

        next();
      } catch (error) {
        if (error.name === 'JsonWebTokenError') {
          logger.warn('Socket connection rejected - invalid token', {
            socketId: socket.id,
            error: error.message
          });
          return next(new Error('Invalid authentication token'));
        }

        if (error.name === 'TokenExpiredError') {
          logger.warn('Socket connection rejected - token expired', {
            socketId: socket.id
          });
          return next(new Error('Authentication token expired'));
        }

        logger.error('Socket authentication error', {
          socketId: socket.id,
          error: error.message
        });
        next(new Error('Authentication failed'));
      }
    });

    // Connection handler
    io.on('connection', async (socket) => {
      try {
        logger.info('Client connected', {
          socketId: socket.id,
          userId: socket.userId,
          email: socket.userEmail
        });

        // Auto-join user-specific room
        const userRoom = `user:${socket.userId}`;
        await socket.join(userRoom);

        logger.debug('User joined personal room', {
          socketId: socket.id,
          userId: socket.userId,
          room: userRoom
        });

        // Broadcast user online status
        socket.broadcast.emit('user:online', {
          userId: socket.userId,
          userName: socket.userName,
          timestamp: new Date().toISOString()
        });

        // Handle join project room
        socket.on('join:project', async (data) => {
          try {
            const { projectId } = data;

            if (!projectId) {
              socket.emit('error', { message: 'Project ID required' });
              return;
            }

            // Verify user has access to project
            const projectMember = await prisma.projectMember.findFirst({
              where: {
                projectId: projectId,
                userId: socket.userId
              },
              include: {
                project: {
                  select: { id: true, name: true }
                }
              }
            });

            if (!projectMember) {
              logger.warn('User attempted to join unauthorized project', {
                socketId: socket.id,
                userId: socket.userId,
                projectId
              });
              socket.emit('error', { message: 'Access denied to project' });
              return;
            }

            const projectRoom = `project:${projectId}`;
            await socket.join(projectRoom);

            logger.info('User joined project room', {
              socketId: socket.id,
              userId: socket.userId,
              projectId,
              room: projectRoom
            });

            socket.emit('joined:project', {
              projectId,
              projectName: projectMember.project.name,
              room: projectRoom
            });

            // Notify other project members
            socket.to(projectRoom).emit('user:joined:project', {
              userId: socket.userId,
              userName: socket.userName,
              projectId,
              timestamp: new Date().toISOString()
            });
          } catch (error) {
            logger.error('Error joining project room', {
              socketId: socket.id,
              userId: socket.userId,
              error: error.message,
              data
            });
            socket.emit('error', { message: 'Failed to join project' });
          }
        });

        // Handle join task room
        socket.on('join:task', async (data) => {
          try {
            const { taskId } = data;

            if (!taskId) {
              socket.emit('error', { message: 'Task ID required' });
              return;
            }

            // Verify user has access to task (through project membership)
            const task = await prisma.task.findUnique({
              where: { id: taskId },
              include: {
                project: {
                  include: {
                    members: {
                      where: { userId: socket.userId }
                    }
                  }
                }
              }
            });

            if (!task || task.project.members.length === 0) {
              logger.warn('User attempted to join unauthorized task', {
                socketId: socket.id,
                userId: socket.userId,
                taskId
              });
              socket.emit('error', { message: 'Access denied to task' });
              return;
            }

            const taskRoom = `task:${taskId}`;
            await socket.join(taskRoom);

            logger.info('User joined task room', {
              socketId: socket.id,
              userId: socket.userId,
              taskId,
              room: taskRoom
            });

            socket.emit('joined:task', {
              taskId,
              taskTitle: task.title,
              room: taskRoom
            });

            // Notify other task watchers
            socket.to(taskRoom).emit('user:joined:task', {
              userId: socket.userId,
              userName: socket.userName,
              taskId,
              timestamp: new Date().toISOString()
            });
          } catch (error) {
            logger.error('Error joining task room', {
              socketId: socket.id,
              userId: socket.userId,
              error: error.message,
              data
            });
            socket.emit('error', { message: 'Failed to join task' });
          }
        });

        // Handle leave project room
        socket.on('leave:project', async (data) => {
          try {
            const { projectId } = data;

            if (!projectId) {
              return;
            }

            const projectRoom = `project:${projectId}`;
            await socket.leave(projectRoom);

            logger.info('User left project room', {
              socketId: socket.id,
              userId: socket.userId,
              projectId,
              room: projectRoom
            });

            socket.to(projectRoom).emit('user:left:project', {
              userId: socket.userId,
              userName: socket.userName,
              projectId,
              timestamp: new Date().toISOString()
            });
          } catch (error) {
            logger.error('Error leaving project room', {
              socketId: socket.id,
              userId: socket.userId,
              error: error.message,
              data
            });
          }
        });

        // Handle leave task room
        socket.on('leave:task', async (data) => {
          try {
            const { taskId } = data;

            if (!taskId) {
              return;
            }

            const taskRoom = `task:${taskId}`;
            await socket.leave(taskRoom);

            logger.info('User left task room', {
              socketId: socket.id,
              userId: socket.userId,
              taskId,
              room: taskRoom
            });

            socket.to(taskRoom).emit('user:left:task', {
              userId: socket.userId,
              userName: socket.userName,
              taskId,
              timestamp: new Date().toISOString()
            });
          } catch (error) {
            logger.error('Error leaving task room', {
              socketId: socket.id,
              userId: socket.userId,
              error: error.message,
              data
            });
          }
        });

        // Handle disconnect
        socket.on('disconnect', (reason) => {
          logger.info('Client disconnected', {
            socketId: socket.id,
            userId: socket.userId,
            email: socket.userEmail,
            reason
          });

          // Broadcast user offline status
          socket.broadcast.emit('user:offline', {
            userId: socket.userId,
            userName: socket.userName,
            timestamp: new Date().toISOString()
          });
        });

        // Handle errors
        socket.on('error', (error) => {
          logger.error('Socket error', {
            socketId: socket.id,
            userId: socket.userId,
            error: error.message
          });
        });
      } catch (error) {
        logger.error('Error in connection handler', {
          socketId: socket.id,
          error: error.message
        });
        socket.disconnect(true);
      }
    });

    logger.info('Socket.io server initialized successfully');

    return io;
  } catch (error) {
    logger.error('Failed to initialize Socket.io server', {
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
};

/**
 * Emit notification to specific user
 * @param {Object} io - Socket.io server instance
 * @param {String} userId - User ID
 * @param {String} event - Event name
 * @param {Object} data - Event data
 */


const emitToUser = (io, userId, event, data) => {
  try {
    const userRoom = `user:${userId}`;
    io.to(userRoom).emit(event, data);

    logger.debug('Emitted event to user', {
      userId,
      event,
      room: userRoom
    });
  } catch (error) {
    logger.error('Failed to emit to user', {
      userId,
      event,
      error: error.message
    });
  }
};

/**
 * Emit notification to project members
 * @param {Object} io - Socket.io server instance
 * @param {String} projectId - Project ID
 * @param {String} event - Event name
 * @param {Object} data - Event data
 */


const emitToProject = (io, projectId, event, data) => {
  try {
    const projectRoom = `project:${projectId}`;
    io.to(projectRoom).emit(event, data);

    logger.debug('Emitted event to project', {
      projectId,
      event,
      room: projectRoom
    });
  } catch (error) {
    logger.error('Failed to emit to project', {
      projectId,
      event,
      error: error.message
    });
  }
};

/**
 * Emit notification to task watchers
 * @param {Object} io - Socket.io server instance
 * @param {String} taskId - Task ID
 * @param {String} event - Event name
 * @param {Object} data - Event data
 */


const emitToTask = (io, taskId, event, data) => {
  try {
    const taskRoom = `task:${taskId}`;
    io.to(taskRoom).emit(event, data);

    logger.debug('Emitted event to task', {
      taskId,
      event,
      room: taskRoom
    });
  } catch (error) {
    logger.error('Failed to emit to task', {
      taskId,
      event,
      error: error.message
    });
  }
};

module.exports = {
  initializeSocket,
  emitToUser,
  emitToProject,
  emitToTask
};
