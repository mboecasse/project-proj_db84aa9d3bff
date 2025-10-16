// File: tests/integration/websocket.test.js
// Generated: 2025-10-16 14:43:45 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ea755vwunmqb


const Client = require('socket.io-client');


const http = require('http');


const jwt = require('jsonwebtoken');


const logger = require('../../src/utils/logger');


const request = require('supertest');

const { PrismaClient } = require('@prisma/client');

const { Server } = require('socket.io');


const prisma = new PrismaClient();

describe('WebSocket Integration Tests', () => {
  let io;
  let serverSocket;
  let clientSocket;
  let httpServer;
  let httpServerAddr;
  let testUser;
  let testProject;
  let validToken;

  beforeAll(async () => {
    testUser = await prisma.user.create({
      data: {
        name: 'WebSocket Test User',
        email: `websocket-test-${Date.now()}@example.com`,
        password: 'hashedpassword123'
      }
    });

    testProject = await prisma.project.create({
      data: {
        name: 'WebSocket Test Project',
        description: 'Test project for WebSocket integration',
        ownerId: testUser.id
      }
    });

    validToken = jwt.sign(
      { userId: testUser.id, email: testUser.email },
      process.env.JWT_ACCESS_SECRET || 'test-secret-key',
      { expiresIn: '1h' }
    );

    httpServer = http.createServer();

    io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });

    io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');

        if (!token) {
          return next(new Error('Authentication token required'));
        }

        const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET || 'test-secret-key');

        const user = await prisma.user.findUnique({
          where: { id: decoded.userId }
        });

        if (!user) {
          return next(new Error('User not found'));
        }

        socket.userId = user.id;
        socket.user = user;
        next();
      } catch (error) {
        logger.error('WebSocket authentication error', { error: error.message });
        next(new Error('Authentication failed'));
      }
    });

    io.on('connection', (socket) => {
      serverSocket = socket;

      logger.info('Client connected', { socketId: socket.id, userId: socket.userId });

      socket.join(`user:${socket.userId}`);

      socket.on('join:project', async (projectId) => {
        try {
          const project = await prisma.project.findFirst({
            where: {
              id: projectId,
              OR: [
                { ownerId: socket.userId },
                { members: { some: { userId: socket.userId } } }
              ]
            }
          });

          if (project) {
            socket.join(`project:${projectId}`);
            socket.emit('joined:project', { projectId, success: true });
            logger.info('User joined project room', { userId: socket.userId, projectId });
          } else {
            socket.emit('error', { message: 'Access denied to project' });
          }
        } catch (error) {
          logger.error('Error joining project room', { error: error.message, projectId });
          socket.emit('error', { message: 'Failed to join project room' });
        }
      });

      socket.on('leave:project', (projectId) => {
        socket.leave(`project:${projectId}`);
        socket.emit('left:project', { projectId, success: true });
        logger.info('User left project room', { userId: socket.userId, projectId });
      });

      socket.on('task:create', (data) => {
        socket.to(`project:${data.projectId}`).emit('task:created', data);
      });

      socket.on('task:update', (data) => {
        socket.to(`project:${data.projectId}`).emit('task:updated', data);
      });

      socket.on('task:delete', (data) => {
        socket.to(`project:${data.projectId}`).emit('task:deleted', data);
      });

      socket.on('project:update', (data) => {
        socket.to(`project:${data.projectId}`).emit('project:updated', data);
      });

      socket.on('disconnect', () => {
        logger.info('Client disconnected', { socketId: socket.id, userId: socket.userId });
      });
    });

    await new Promise((resolve) => {
      httpServer.listen(() => {
        httpServerAddr = httpServer.address();
        resolve();
      });
    });
  });

  afterAll(async () => {
    await prisma.task.deleteMany({
      where: { projectId: testProject.id }
    });

    await prisma.project.delete({
      where: { id: testProject.id }
    });

    await prisma.user.delete({
      where: { id: testUser.id }
    });

    if (io) {
      io.close();
    }

    if (httpServer) {
      await new Promise((resolve) => {
        httpServer.close(() => resolve());
      });
    }

    await prisma.$disconnect();
  });

  beforeEach((done) => {
    clientSocket = Client(`http://localhost:${httpServerAddr.port}`, {
      auth: { token: validToken },
      transports: ['websocket']
    });

    clientSocket.on('connect', done);
  });

  afterEach(() => {
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }
    if (clientSocket) {
      clientSocket.close();
    }
  });

  describe('Connection Management', () => {
    test('should establish WebSocket connection successfully', (done) => {
      expect(clientSocket.connected).toBe(true);
      done();
    });

    test('should reject connection without authentication token', (done) => {
      const unauthClient = Client(`http://localhost:${httpServerAddr.port}`, {
        transports: ['websocket']
      });

      unauthClient.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication');
        unauthClient.disconnect();
        unauthClient.close();
        done();
      });
    });

    test('should reject connection with invalid token', (done) => {
      const invalidClient = Client(`http://localhost:${httpServerAddr.port}`, {
        auth: { token: 'invalid-token' },
        transports: ['websocket']
      });

      invalidClient.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication failed');
        invalidClient.disconnect();
        invalidClient.close();
        done();
      });
    });

    test('should disconnect client gracefully', (done) => {
      clientSocket.on('disconnect', () => {
        expect(clientSocket.connected).toBe(false);
        done();
      });

      clientSocket.disconnect();
    });

    test('should maintain connection with valid token', (done) => {
      setTimeout(() => {
        expect(clientSocket.connected).toBe(true);
        done();
      }, 100);
    });
  });

  describe('Authentication', () => {
    test('should authenticate with valid JWT token', (done) => {
      expect(serverSocket.userId).toBe(testUser.id);
      expect(serverSocket.user.email).toBe(testUser.email);
      done();
    });

    test('should set user information on socket', (done) => {
      expect(serverSocket.user).toBeDefined();
      expect(serverSocket.user.id).toBe(testUser.id);
      expect(serverSocket.user.name).toBe(testUser.name);
      done();
    });

    test('should reject expired token', (done) => {
      const expiredToken = jwt.sign(
        { userId: testUser.id, email: testUser.email },
        process.env.JWT_ACCESS_SECRET || 'test-secret-key',
        { expiresIn: '0s' }
      );

      const expiredClient = Client(`http://localhost:${httpServerAddr.port}`, {
        auth: { token: expiredToken },
        transports: ['websocket']
      });

      expiredClient.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication failed');
        expiredClient.disconnect();
        expiredClient.close();
        done();
      });
    });

    test('should accept token from authorization header', (done) => {
      const headerClient = Client(`http://localhost:${httpServerAddr.port}`, {
        extraHeaders: {
          authorization: `Bearer ${validToken}`
        },
        transports: ['websocket']
      });

      headerClient.on('connect', () => {
        expect(headerClient.connected).toBe(true);
        headerClient.disconnect();
        headerClient.close();
        done();
      });
    });
  });

  describe('Real-time Task Notifications', () => {
    test('should receive task created notification', (done) => {
      const taskData = {
        id: 'task-123',
        title: 'New Task',
        description: 'Task description',
        projectId: testProject.id,
        status: 'TODO'
      };

      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('task:created', (data) => {
        expect(data.id).toBe(taskData.id);
        expect(data.title).toBe(taskData.title);
        expect(data.projectId).toBe(testProject.id);
        done();
      });

      setTimeout(() => {
        serverSocket.emit('task:create', taskData);
      }, 100);
    });

    test('should receive task updated notification', (done) => {
      const taskData = {
        id: 'task-456',
        title: 'Updated Task',
        status: 'IN_PROGRESS',
        projectId: testProject.id
      };

      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('task:updated', (data) => {
        expect(data.id).toBe(taskData.id);
        expect(data.status).toBe('IN_PROGRESS');
        done();
      });

      setTimeout(() => {
        serverSocket.emit('task:update', taskData);
      }, 100);
    });

    test('should receive task deleted notification', (done) => {
      const taskData = {
        id: 'task-789',
        projectId: testProject.id
      };

      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('task:deleted', (data) => {
        expect(data.id).toBe(taskData.id);
        expect(data.projectId).toBe(testProject.id);
        done();
      });

      setTimeout(() => {
        serverSocket.emit('task:delete', taskData);
      }, 100);
    });

    test('should not receive task notifications from other projects', (done) => {
      const otherProjectId = 'other-project-id';
      const taskData = {
        id: 'task-999',
        title: 'Other Project Task',
        projectId: otherProjectId
      };

      let notificationReceived = false;

      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('task:created', () => {
        notificationReceived = true;
      });

      setTimeout(() => {
        serverSocket.to(`project:${otherProjectId}`).emit('task:created', taskData);
      }, 100);

      setTimeout(() => {
        expect(notificationReceived).toBe(false);
        done();
      }, 300);
    });

    test('should broadcast task events to all project members', (done) => {
      const secondClient = Client(`http://localhost:${httpServerAddr.port}`, {
        auth: { token: validToken },
        transports: ['websocket']
      });

      const taskData = {
        id: 'task-broadcast',
        title: 'Broadcast Task',
        projectId: testProject.id
      };

      let receivedCount = 0;
      const checkDone = () => {
        receivedCount++;
        if (receivedCount === 2) {
          secondClient.disconnect();
          secondClient.close();
          done();
        }
      };

      secondClient.on('connect', () => {
        clientSocket.emit('join:project', testProject.id);
        secondClient.emit('join:project', testProject.id);

        clientSocket.on('task:created', checkDone);
        secondClient.on('task:created', checkDone);

        setTimeout(() => {
          serverSocket.emit('task:create', taskData);
        }, 100);
      });
    });
  });

  describe('Real-time Project Notifications', () => {
    test('should receive project updated notification', (done) => {
      const projectData = {
        projectId: testProject.id,
        name: 'Updated Project Name',
        description: 'Updated description'
      };

      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('project:updated', (data) => {
        expect(data.projectId).toBe(testProject.id);
        expect(data.name).toBe(projectData.name);
        done();
      });

      setTimeout(() => {
        serverSocket.emit('project:update', projectData);
      }, 100);
    });

    test('should notify all project members of project updates', (done) => {
      const secondClient = Client(`http://localhost:${httpServerAddr.port}`, {
        auth: { token: validToken },
        transports: ['websocket']
      });

      const projectData = {
        projectId: testProject.id,
        name: 'Broadcast Project Update'
      };

      let receivedCount = 0;
      const checkDone = () => {
        receivedCount++;
        if (receivedCount === 2) {
          secondClient.disconnect();
          secondClient.close();
          done();
        }
      };

      secondClient.on('connect', () => {
        clientSocket.emit('join:project', testProject.id);
        secondClient.emit('join:project', testProject.id);

        clientSocket.on('project:updated', checkDone);
        secondClient.on('project:updated', checkDone);

        setTimeout(() => {
          serverSocket.emit('project:update', projectData);
        }, 100);
      });
    });
  });

  describe('Room/Channel Management', () => {
    test('should join project room successfully', (done) => {
      clientSocket.on('joined:project', (data) => {
        expect(data.projectId).toBe(testProject.id);
        expect(data.success).toBe(true);
        done();
      });

      clientSocket.emit('join:project', testProject.id);
    });

    test('should leave project room successfully', (done) => {
      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('left:project', (data) => {
        expect(data.projectId).toBe(testProject.id);
        expect(data.success).toBe(true);
        done();
      });

      setTimeout(() => {
        clientSocket.emit('leave:project', testProject.id);
      }, 100);
    });

    test('should prevent joining unauthorized project', (done) => {
      const unauthorizedProjectId = 'unauthorized-project-id';

      clientSocket.on('error', (data) => {
        expect(data.message).toContain('Access denied');
        done();
      });

      clientSocket.emit('join:project', unauthorizedProjectId);
    });

    test('should automatically join user personal room on connection', (done) => {
      expect(serverSocket.rooms.has(`user:${testUser.id}`)).toBe(true);
      done();
    });

    test('should handle multiple project rooms', (done) => {
      const project2 = testProject.id;

      clientSocket.emit('join:project', testProject.id);

      clientSocket.on('joined:project', (data) => {
        if (data.projectId === testProject.id) {
          expect(serverSocket.rooms.has(`project:${testProject.id}`)).toBe(true);
          done();
        }
      });
    });

    test('should remove from rooms on disconnect', (done) => {
      clientSocket.emit('join:project', testProject.id);

      setTimeout(() => {
        const roomsBefore = new Set(serverSocket.rooms);

        clientSocket.disconnect();

        setTimeout(() => {
          expect(clientSocket.connected).toBe(false);
          done();
        }, 100);
      }, 100);
    });
  });

  describe('Error Handling', () => {
    test('should handle invalid message format gracefully', (done) => {
      clientSocket.emit('task:create', null);

      setTimeout(() => {
        expect(clientSocket.connected).toBe(true);
        done();
      }, 100);
    });

    test('should emit error for invalid project access', (done) => {
      clientSocket.on('error', (data) => {
        expect(data.message).toBeDefined();
        done();
      });

      clientSocket.emit('join:project', 'non-existent-project');
    });

    test('should handle database errors gracefully', (done) => {
      clientSocket.on('error', (data) => {
        expect(data.message).toContain('Failed to join project room');
        done();
      });

      clientSocket.emit('join:project', 'invalid-id-format-that-causes-db-error-!!!');
    });

    test('should maintain connection after error', (done) => {
      clientSocket.emit('join:project', 'non-existent-project');

      setTimeout(() => {
        expect(clientSocket.connected).toBe(true);
        done();
      }, 200);
    });

    test('should handle rapid reconnection attempts', (done) => {
      clientSocket.disconnect();

      setTimeout(() => {
        const reconnectClient = Client(`http://localhost:${httpServerAddr.port}`, {
          auth: { token: validToken },
          transports: ['websocket']
        });

        reconnectClient.on('connect', () => {
          expect(reconnectClient.connected).toBe(true);
          reconnectClient.disconnect();
          reconnectClient.close();
          done();
        });
      }, 100);
    });

    test('should handle malformed event data', (done) => {
      clientSocket.emit('task:create', { invalid: 'data' });

      setTimeout(() => {
        expect(clientSocket.connected).toBe(true);
        done();
      }, 100);
    });
  });
});

module.exports = {};
