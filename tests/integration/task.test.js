// File: tests/integration/task.test.js
// Generated: 2025-10-16 14:45:24 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ttngft5x71om


const Redis = require('ioredis');


const app = require('../../src/app');


const jwt = require('jsonwebtoken');


const logger = require('../../src/utils/logger');


const request = require('supertest');

const { PrismaClient } = require('@prisma/client');

const { Server } = require('socket.io');

const { createServer } = require('http');


const prisma = new PrismaClient();


const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

describe('Task Integration Tests', () => {
  let server;
  let io;
  let testUser1;
  let testUser2;
  let testProject;
  let authToken1;
  let authToken2;

  // Setup: Initialize DB, Redis, WebSocket server, create test users/project
  beforeAll(async () => {
    // Clean up database
    await prisma.comment.deleteMany({});
    await prisma.task.deleteMany({});
    await prisma.projectMember.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.user.deleteMany({});

    // Create test users
    testUser1 = await prisma.user.create({
      data: {
        email: 'testuser1@example.com',
        password: '$2a$10$XQKvZ9Z9Z9Z9Z9Z9Z9Z9Z.Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z', // hashed 'password123'
        name: 'Test User 1',
        role: 'USER'
      }
    });

    testUser2 = await prisma.user.create({
      data: {
        email: 'testuser2@example.com',
        password: '$2a$10$XQKvZ9Z9Z9Z9Z9Z9Z9Z9Z.Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z9Z',
        name: 'Test User 2',
        role: 'USER'
      }
    });

    // Generate auth tokens
    authToken1 = jwt.sign(
      { userId: testUser1.id, email: testUser1.email },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    authToken2 = jwt.sign(
      { userId: testUser2.id, email: testUser2.email },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    // Create test project
    testProject = await prisma.project.create({
      data: {
        name: 'Test Project',
        description: 'Integration test project',
        ownerId: testUser1.id,
        members: {
          create: [
            { userId: testUser1.id, role: 'OWNER' },
            { userId: testUser2.id, role: 'MEMBER' }
          ]
        }
      }
    });

    // Setup WebSocket server
    server = createServer(app);
    io = new Server(server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });

    await new Promise((resolve) => {
      server.listen(0, () => {
        logger.info('Test server started', { port: server.address().port });
        resolve();
      });
    });

    // Clear Redis cache
    await redis.flushall();
  });

  afterAll(async () => {
    // Cleanup
    await prisma.comment.deleteMany({});
    await prisma.task.deleteMany({});
    await prisma.projectMember.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
    await redis.quit();

    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }

    if (io) {
      io.close();
    }
  });

  afterEach(async () => {
    // Clean up tasks after each test
    await prisma.comment.deleteMany({});
    await prisma.task.deleteMany({});
  });

  describe('POST /api/tasks', () => {
    it('should create a new task successfully', async () => {
      const taskData = {
        title: 'New Task',
        description: 'Task description',
        projectId: testProject.id,
        priority: 'HIGH',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      };

      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken1}`)
        .send(taskData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.title).toBe(taskData.title);
      expect(response.body.data.description).toBe(taskData.description);
      expect(response.body.data.status).toBe('TODO');
      expect(response.body.data.priority).toBe('HIGH');
      expect(response.body.data.createdById).toBe(testUser1.id);
    });

    it('should fail to create task without authentication', async () => {
      const taskData = {
        title: 'New Task',
        description: 'Task description',
        projectId: testProject.id
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(taskData)
        .expect(401);

      expect(response.body.success).toBe(false);
    });

    it('should fail to create task with invalid project', async () => {
      const taskData = {
        title: 'New Task',
        description: 'Task description',
        projectId: 'invalid-project-id'
      };

      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken1}`)
        .send(taskData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should fail to create task with missing required fields', async () => {
      const taskData = {
        description: 'Task description',
        projectId: testProject.id
      };

      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken1}`)
        .send(taskData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should create task with assignee', async () => {
      const taskData = {
        title: 'Assigned Task',
        description: 'Task with assignee',
        projectId: testProject.id,
        assigneeId: testUser2.id
      };

      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken1}`)
        .send(taskData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.assigneeId).toBe(testUser2.id);
    });
  });

  describe('GET /api/tasks/:id', () => {
    let testTask;

    beforeEach(async () => {
      testTask = await prisma.task.create({
        data: {
          title: 'Test Task',
          description: 'Test description',
          projectId: testProject.id,
          createdById: testUser1.id,
          status: 'TODO',
          priority: 'MEDIUM'
        }
      });
    });

    it('should retrieve task by id successfully', async () => {
      const response = await request(app)
        .get(`/api/tasks/${testTask.id}`)
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testTask.id);
      expect(response.body.data.title).toBe(testTask.title);
      expect(response.body.data.description).toBe(testTask.description);
    });

    it('should fail to retrieve non-existent task', async () => {
      const response = await request(app)
        .get('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should fail to retrieve task without authentication', async () => {
      await request(app)
        .get(`/api/tasks/${testTask.id}`)
        .expect(401);
    });

    it('should include assignee and creator information', async () => {
      const taskWithAssignee = await prisma.task.create({
        data: {
          title: 'Task with Assignee',
          description: 'Test',
          projectId: testProject.id,
          createdById: testUser1.id,
          assigneeId: testUser2.id,
          status: 'TODO',
          priority: 'LOW'
        }
      });

      const response = await request(app)
        .get(`/api/tasks/${taskWithAssignee.id}`)
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.data).toHaveProperty('createdBy');
      expect(response.body.data).toHaveProperty('assignee');
      expect(response.body.data.assignee.id).toBe(testUser2.id);
    });
  });

  describe('GET /api/tasks', () => {
    beforeEach(async () => {
      // Create multiple tasks
      await prisma.task.createMany({
        data: [
          {
            title: 'Task 1',
            description: 'Description 1',
            projectId: testProject.id,
            createdById: testUser1.id,
            status: 'TODO',
            priority: 'HIGH'
          },
          {
            title: 'Task 2',
            description: 'Description 2',
            projectId: testProject.id,
            createdById: testUser1.id,
            status: 'IN_PROGRESS',
            priority: 'MEDIUM',
            assigneeId: testUser2.id
          },
          {
            title: 'Task 3',
            description: 'Description 3',
            projectId: testProject.id,
            createdById: testUser2.id,
            status: 'DONE',
            priority: 'LOW'
          }
        ]
      });
    });

    it('should list all tasks with pagination', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .query({ projectId: testProject.id, page: 1, limit: 10 })
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body).toHaveProperty('pagination');
    });

    it('should filter tasks by status', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .query({ projectId: testProject.id, status: 'TODO' })
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.forEach(task => {
        expect(task.status).toBe('TODO');
      });
    });

    it('should filter tasks by priority', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .query({ projectId: testProject.id, priority: 'HIGH' })
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.forEach(task => {
        expect(task.priority).toBe('HIGH');
      });
    });

    it('should filter tasks by assignee', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .query({ projectId: testProject.id, assigneeId: testUser2.id })
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.forEach(task => {
        expect(task.assigneeId).toBe(testUser2.id);
      });
    });

    it('should search tasks by title', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .query({ projectId: testProject.id, search: 'Task 1' })
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0].title).toContain('Task 1');
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .query({ projectId: testProject.id, page: 1, limit: 2 })
        .set('Authorization', `Bearer ${authToken1}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeLessThanOrEqual(2);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(2);
    });
  });

  describe('PUT /api/tasks/:id', () => {
    let testTask;

    beforeEach(async () => {
      testTask = await prisma.task.create({
        data: {
          title: 'Original Task',
          description: 'Original description',
          projectId: testProject.id,
          createdById: testUser1.id,
          status: 'TODO',
          priority: 'MEDIUM'
        }
      });
    });

    it('should update task successfully', async () => {
      const updates = {
        title: 'Updated Task',
        description: 'Updated description',
        priority: 'HIGH'
      };

      const response = await request(app)
        .put(`/api/tasks/${testTask.id}`)
        .set('Authorization', `Bearer ${authToken1}`)
        .send(updates)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(updates.title);
      expect(response.body.data.description).toBe(updates.description);
      expect(response.body.data.priority).toBe(updates.priority);
    });

    it('should fail to update non-existent task', async () => {
      const response = await request(app)
        .put('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken1}`)
        .send({ title: 'Updated' })
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should fail to update task without authentication', async () => {
      await request(app)
        .put(`/api/tasks/${testTask.id}`)
        .send({ title: 'Updated' })
        .expect(401);
    });

    it('should update task due date', async () => {
      const newDueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

      const response = await request(app

}}}))))