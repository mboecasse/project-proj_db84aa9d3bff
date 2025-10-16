// File: tests/setup.js
// Generated: 2025-10-16 14:28:40 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_qbvzp85j5x59


const bcrypt = require('bcryptjs');


const jwt = require('jsonwebtoken');

const { PrismaClient } = require('@prisma/client');

// Initialize Prisma Client for testing


const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL_TEST || process.env.DATABASE_URL
    }
  }
});

// Test database utilities


const testDb = {
  /**
   * Initialize test database connection
   */
  async initialize() {
    try {
      await prisma.$connect();
      // Run migrations if needed
      console.log('Test database connected successfully');
    } catch (error) {
      console.error('Failed to connect to test database:', error);
      throw error;
    }
  },

  /**
   * Clean up database connections
   */
  async cleanup() {
    try {
      await prisma.$disconnect();
      console.log('Test database disconnected');
    } catch (error) {
      console.error('Failed to disconnect from test database:', error);
      throw error;
    }
  },

  /**
   * Reset database by truncating all tables
   */
  async resetDatabase() {
    try {
      // Disable foreign key checks temporarily
      await prisma.$executeRawUnsafe('SET session_replication_role = replica;');

      // Get all table names
      const tables = await prisma.$queryRaw`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
        AND tablename != '_prisma_migrations';
      `;

      // Truncate all tables
      for (const { tablename } of tables) {
        await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${tablename}" CASCADE;`);
      }

      // Re-enable foreign key checks
      await prisma.$executeRawUnsafe('SET session_replication_role = DEFAULT;');

      console.log('Database reset completed');
    } catch (error) {
      console.error('Failed to reset database:', error);
      throw error;
    }
  }
};

// Redis mock


const redisStorage = new Map();

global.redisClient = {
  get: jest.fn(async (key) => {
    return redisStorage.get(key) || null;
  }),

  set: jest.fn(async (key, value) => {
    redisStorage.set(key, value);
    return 'OK';
  }),

  del: jest.fn(async (key) => {
    const existed = redisStorage.has(key);
    redisStorage.delete(key);
    return existed ? 1 : 0;
  }),

  flushall: jest.fn(async () => {
    redisStorage.clear();
    return 'OK';
  }),

  expire: jest.fn(async (key, seconds) => {
    if (redisStorage.has(key)) {
      // In a real implementation, this would set a TTL
      // For testing, we just acknowledge the command
      return 1;
    }
    return 0;
  }),

  exists: jest.fn(async (key) => {
    return redisStorage.has(key) ? 1 : 0;
  }),

  reset() {
    redisStorage.clear();
    this.get.mockClear();
    this.set.mockClear();
    this.del.mockClear();
    this.flushall.mockClear();
    this.expire.mockClear();
    this.exists.mockClear();
  }
};

// WebSocket mock


const emittedEvents = [];


const broadcastedEvents = [];


const connectedClients = new Set();

global.mockWebSocket = {
  emit: jest.fn((event, data) => {
    emittedEvents.push({ event, data, timestamp: new Date() });
  }),

  broadcast: jest.fn((room, event, data) => {
    broadcastedEvents.push({ room, event, data, timestamp: new Date() });
  }),

  clients: connectedClients,

  reset() {
    emittedEvents.length = 0;
    broadcastedEvents.length = 0;
    connectedClients.clear();
    this.emit.mockClear();
    this.broadcast.mockClear();
  },

  getEmittedEvents() {
    return [...emittedEvents];
  },

  getBroadcastedEvents() {
    return [...broadcastedEvents];
  }
};

// Global test utilities

let userCounter = 0;

let projectCounter = 0;

let taskCounter = 0;

/**
 * Create a test user
 */
global.createTestUser = async (overrides = {}) => {
  userCounter++;
  const email = overrides.email || `testuser${userCounter}@example.com`;
  const password = overrides.password || 'TestPassword123!';
  const name = overrides.name || `Test User ${userCounter}`;

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      ...overrides
    }
  });

  // Return user with plain password for testing
  return {
    ...user,
    plainPassword: password
  };
};

/**
 * Generate authentication token
 */
global.generateAuthToken = (userId, expiresIn = '1h') => {
  const payload = {
    userId,
    iat: Math.floor(Date.now() / 1000)
  };

  const secret = process.env.JWT_ACCESS_SECRET || 'test-secret-key';

  return jwt.sign(payload, secret, { expiresIn });
};

/**
 * Create a test project
 */
global.createTestProject = async (userId, overrides = {}) => {
  projectCounter++;
  const name = overrides.name || `Test Project ${projectCounter}`;
  const description = overrides.description || `Description for test project ${projectCounter}`;

  const project = await prisma.project.create({
    data: {
      name,
      description,
      owner_id: userId,
      ...overrides
    }
  });

  return project;
};

/**
 * Create a test task
 */
global.createTestTask = async (projectId, userId, overrides = {}) => {
  taskCounter++;
  const title = overrides.title || `Test Task ${taskCounter}`;
  const description = overrides.description || `Description for test task ${taskCounter}`;
  const status = overrides.status || 'todo';

  const task = await prisma.task.create({
    data: {
      title,
      description,
      status,
      project_id: projectId,
      created_by: userId,
      ...overrides
    }
  });

  return task;
};

/**
 * Create test team members
 */
global.createTestTeam = async (projectId, userIds = []) => {
  const teamMembers = [];

  for (const userId of userIds) {
    const member = await prisma.team_member.create({
      data: {
        project_id: projectId,
        user_id: userId,
        role: 'member'
      }
    });
    teamMembers.push(member);
  }

  return teamMembers;
};

/**
 * Wrap test in transaction that auto-rolls back
 */
global.withTransaction = async (callback) => {
  return await prisma.$transaction(async (tx) => {
    try {
      await callback(tx);
      // Force rollback by throwing
      throw new Error('ROLLBACK_TRANSACTION');
    } catch (error) {
      if (error.message === 'ROLLBACK_TRANSACTION') {
        // Expected rollback
        return;
      }
      throw error;
    }
  });
};

// Setup and teardown hooks
beforeAll(async () => {
  await testDb.initialize();
});

afterAll(async () => {
  await testDb.cleanup();
});

beforeEach(async () => {
  await testDb.resetDatabase();
  global.redisClient.reset();
  global.mockWebSocket.reset();
  userCounter = 0;
  projectCounter = 0;
  taskCounter = 0;
});

afterEach(() => {
  jest.clearAllMocks();
});

// Export test database utilities
module.exports = {
  testDb,
  prisma
};
