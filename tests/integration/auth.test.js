// File: tests/integration/auth.test.js
// Generated: 2025-10-16 14:46:14 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ys3semracs25


const Redis = require('ioredis');


const authRoutes = require('../../src/routes/auth.routes');


const bcrypt = require('bcryptjs');


const emailService = require('../../src/services/email.service');


const express = require('express');


const jwt = require('jsonwebtoken');


const logger = require('../../src/utils/logger');


const request = require('supertest');

const { PrismaClient } = require('@prisma/client');

// Validate JWT secrets
if (!process.env.JWT_ACCESS_SECRET) {
  throw new Error('JWT_ACCESS_SECRET environment variable is required');
}
if (!process.env.JWT_REFRESH_SECRET) {
  throw new Error('JWT_REFRESH_SECRET environment variable is required');
}

// Initialize test app


const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

// Initialize Prisma and Redis clients


const prisma = new PrismaClient();


const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  db: process.env.REDIS_TEST_DB || 1
});

// Mock email service
jest.mock('../../src/services/email.service', () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true)
}));

/**
 * Helper: Create test user in database
 */


const createTestUser = async (userData = {}) => {
  const defaultData = {
    email: `test${Date.now()}@example.com`,
    username: `testuser${Date.now()}`,
    password: 'Test@123456',
    ...userData
  };

  const hashedPassword = await bcrypt.hash(defaultData.password, 10);

  const user = await prisma.user.create({
    data: {
      email: defaultData.email,
      username: defaultData.username,
      password: hashedPassword
    }
  });

  return { ...user, plainPassword: defaultData.password };
};

/**
 * Helper: Create authenticated user and return tokens
 */


const createAuthenticatedUser = async () => {
  const user = await createTestUser();

  const accessToken = jwt.sign(
    { userId: user.id },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' }
  );

  const refreshToken = jwt.sign(
    { userId: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
  );

  await redis.set(`session:${user.id}`, refreshToken, 'EX', 7 * 24 * 60 * 60);

  return { user, accessToken, refreshToken };
};

/**
 * Helper: Generate password reset token
 */


const generatePasswordResetToken = async (userId) => {
  const token = jwt.sign(
    { userId, type: 'password-reset' },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' }
  );

  await redis.set(`password-reset:${userId}`, token, 'EX', 3600);

  return token;
};

/**
 * Helper: Generate expired refresh token
 */


const generateExpiredRefreshToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '-1s' }
  );
};

describe('Authentication Integration Tests', () => {

  beforeAll(async () => {
    try {
      await prisma.$connect();
      await redis.ping();
      logger.info('Test database and Redis connections established');
    } catch (error) {
      logger.error('Failed to connect to test database or Redis', { error: error.message });
      throw error;
    }
  });

  afterAll(async () => {
    try {
      await prisma.$disconnect();
      await redis.quit();
      logger.info('Test database and Redis connections closed');
    } catch (error) {
      logger.error('Failed to close test connections', { error: error.message });
    }
  });

  beforeEach(async () => {
    try {
      await prisma.user.deleteMany({});
      const keys = await redis.keys('*');
      if (keys.length > 0) {
        await redis.del(...keys);
      }
      jest.clearAllMocks();
      logger.info('Test data cleared');
    } catch (error) {
      logger.error('Failed to clear test data', { error: error.message });
      throw error;
    }
  });

  describe('POST /api/auth/register', () => {

    it('should register user with valid credentials', async () => {
      const userData = {
        email: 'newuser@example.com',
        username: 'newuser',
        password: 'ValidPass@123'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.user.email).toBe(userData.email);
      expect(response.body.data.user.username).toBe(userData.username);
      expect(response.body.data.user.password).toBeUndefined();
      expect(response.body.data.token).toBeDefined();

      const userInDb = await prisma.user.findUnique({
        where: { email: userData.email }
      });
      expect(userInDb).toBeDefined();
      expect(userInDb.email).toBe(userData.email);
    });

    it('should return 201 with user object and JWT token', async () => {
      const userData = {
        email: 'tokentest@example.com',
        username: 'tokentest',
        password: 'Token@123456'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      expect(response.body.data.token).toBeDefined();

      const decoded = jwt.verify(response.body.data.token, process.env.JWT_ACCESS_SECRET);
      expect(decoded.userId).toBeDefined();
      expect(decoded.exp).toBeDefined();
    });

    it('should reject duplicate email with 409', async () => {
      const userData = {
        email: 'duplicate@example.com',
        username: 'user1',
        password: 'Pass@123456'
      };

      await createTestUser(userData);

      const response = await request(app)
        .post('/api/auth/register')
        .send({ ...userData, username: 'user2' })
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('email');
    });

    it('should reject weak password with 400', async () => {
      const userData = {
        email: 'weakpass@example.com',
        username: 'weakpass',
        password: '123'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });

    it('should reject missing required fields with 400', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ email: 'incomplete@example.com' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {

    it('should login with correct credentials and return JWT + refreshToken', async () => {
      const user = await createTestUser({
        email: 'login@example.com',
        password: 'Login@123456'
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: user.plainPassword
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBeDefined();
      expect(response.body.data.refreshToken).toBeDefined();
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.user.password).toBeUndefined();
    });

    it('should verify token structure contains userId and exp', async () => {
      const user = await createTestUser({
        email: 'tokenstructure@example.com',
        password: 'Token@123456'
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: user.plainPassword
        })
        .expect(200);

      const decoded = jwt.verify(response.body.data.token, process.env.JWT_ACCESS_SECRET);
      expect(decoded.userId).toBe(user.id);
      expect(decoded.exp).toBeDefined();
      expect(typeof decoded.exp).toBe('number');
    });

    it('should store session in Redis', async () => {
      const user = await createTestUser({
        email: 'redissession@example.com',
        password: 'Redis@123456'
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: user.plainPassword
        })
        .expect(200);

      const sessionKey = `session:${user.id}`;
      const sessionData = await redis.get(sessionKey);
      expect(sessionData).toBeDefined();
      expect(sessionData).toBe(response.body.data.refreshToken);
    });

    it('should reject incorrect password with 401', async () => {
      const user = await createTestUser({
        email: 'wrongpass@example.com',
        password: 'Correct@123456'
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: 'Wrong@123456'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });

    it('should reject non-existent user with 401', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'Pass@123456'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });

    it('should test account lockout after failed attempts', async () => {
      const user = await createTestUser({
        email: 'lockout@example.com',
        password: 'Lockout@123456'
      });

      const maxAttempts = 5;
      for (let i = 0; i < maxAttempts; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({
            email: user.email,
            password: 'WrongPassword@123'
          });
      }

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: user.plainPassword
        })
        .expect(429);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('locked');
    });
  });

  describe('POST /api/auth/refresh', () => {

    it('should refresh access token with valid refreshToken', async () => {
      const { user, refreshToken } = await createAuthenticatedUser();

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBeDefined();
      expect(response.body.data.token).not.toBe(refreshToken);
    });

    it('should return new token with same userId', async () => {
      const { user, refreshToken } = await createAuthenticatedUser();

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      const decoded = jwt.verify(response.body.data.token, process.env.JWT_ACCESS_SECRET);
      expect(decoded.userId).toBe(user.id);
    });

    it('should reject expired refreshToken with 401', async () => {
      const user = await createTestUser();
      const expiredToken = generateExpiredRefreshToken(user.id);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: expiredToken })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });

    it('should reject invalid refreshToken with 401', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid.token.here' })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('POST /api/auth/logout', () => {

    it('should clear session from Redis', async () => {
      const { user, accessToken } = await createAuthenticatedUser();

      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const sessionKey = `session:${user.id}`;
      const sessionData = await redis.get(sessionKey);
      expect(sessionData).toBeNull();
    });

    it('should invalidate token and return 200', async () => {
      const { user, accessToken } = await createAuthenticatedUser();

      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBeDefined();

      const sessionKey = `session:${user.id}`;
      const sessionExists = await redis.exists(sessionKey);
      expect(sessionExists).toBe(0);
    });
  });

  describe('POST /api/auth/password-reset-request', () => {

    it('should generate reset token and store in Redis', async () => {
      const user = await createTestUser({
        email: 'resetrequest@example.com'
      });

      const response = await request(app)
        .post('/api/auth/password-reset-request')
        .send({ email: user.email })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBeDefined();

      const resetKey = `password-reset:${user.id}`;
      const resetToken = await redis.get(resetKey);
      expect(resetToken).toBeDefined();
    });

    it('should send reset email', async () => {
      const user = await createTestUser({
        email: 'resetemail@example.com'
      });

      await request(app)
        .post('/api/auth/password-reset-request')
        .send({ email: user.email })
        .expect(200);

      expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        user.email,
        expect.any(String)
      );
    });

    it('should return 200 with message', async () => {
      const user = await createTestUser({
        email: 'resetmessage@example.com'
      });

      const response = await request(app)
        .post('/api/auth/password-reset-request')
        .send({ email: user.email })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('reset');
    });

    it('should handle non-existent email gracefully', async () => {
      const response = await request(app)
        .post('/api/auth/password-reset-request')
        .send({ email: 'nonexistent@example.com' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBeDefined();
    });
  });

  describe('POST /api/auth/password-reset-confirm', () => {

    it('should reset password with valid token', async () => {
      const user = await createTestUser({
        email: 'resetconfirm@example.com'
      });

      const resetToken = await generatePasswordResetToken(user.id);
      const newPassword = 'NewPass@123456';

      const response = await request(app)
        .post('/api/auth/password-reset-confirm')
        .send({
          token: resetToken,
          newPassword
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBeDefined();
    });

    it('should verify login with new password works', async () => {
      const user = await createTestUser({
        email: 'newpasslogin@example.com'
      });

      const resetToken = await generatePasswordResetToken(user.id);
      const newPassword = 'NewPassword@123456';

      await request(app)
        .post('/api/auth/password-reset-confirm')
        .send({
          token: resetToken,
          newPassword
        })
        .expect(200);

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: newPassword
        })
        .expect(200);

      expect(loginResponse.body.success).toBe(true);
      expect(loginResponse.body.data.token).toBeDefined();
    });

    it('should remove reset token from Redis', async () => {
      const user = await createTestUser({
        email: 'removetoken@example.com'
      });

      const resetToken = await generatePasswordResetToken(user.id);
      const newPassword = 'RemoveToken@123456';

      await request(app)
        .post('/api/auth/password-reset-confirm')
        .send({
          token: resetToken,
          newPassword
        })
        .expect(200);

      const resetKey = `password-reset:${user.id}`;
      const tokenExists = await redis.exists(resetKey);
      expect(tokenExists).toBe(0);
    });

    it('should reject expired token with 401', async () => {
      const user = await createTestUser();

      const expiredToken = jwt.sign(
        { userId: user.id, type: 'password-reset' },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: '-1s' }
      );

      const response = await request(app)
        .post('/api/auth/password-reset-confirm')
        .send({
          token: expiredToken,
          newPassword: 'NewPass@123456'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });

    it('should reject invalid token with 401', async () => {
      const response = await request(app)
        .post('/api/auth/password-reset-confirm')
        .send({
          token: 'invalid.token.here',
          newPassword: 'NewPass@123456'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('Rate Limiting & Security', () => {

    it('should test rate limiting on login endpoint', async () => {
      const user = await createTestUser({
        email: 'ratelimit@example.com',
        password: 'RateLimit@123'
      });

      const maxRequests = 10;
      const requests = [];

      for (let i = 0; i < maxRequests + 1; i++) {
        requests.push(
          request(app)
            .post('/api/auth/login')
            .send({
              email: user.email,
              password: user.plainPassword
            })
        );
      }

      const responses = await Promise.all(requests);
      const rateLimitedResponse = responses[responses.length - 1];

      expect(rateLimitedResponse.status).toBe(429);
      expect(rateLimitedResponse.body.error).toContain('rate limit');
    });

    it('should handle concurrent sessions', async () => {
      const user = await createTestUser({
        email: 'concurrent@example.com',
        password: 'Concurrent@123'
      });

      const loginPromises = Array(3).fill(null).map(() =>
        request(app)
          .post('/api/auth/login')
          .send({
            email: user.email,
            password: user.plainPassword
          })
      );

      const responses = await Promise.all(loginPromises);

      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.data.token).toBeDefined();
      });

      const sessionKey = `session:${user.id}`;
      const sessionData = await redis.get(sessionKey);
      expect(sessionData).toBeDefined();
    });
  });
});

module.exports = {};
