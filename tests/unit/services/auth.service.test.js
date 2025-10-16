// File: tests/unit/services/auth.service.test.js
// Generated: 2025-10-16 14:48:48 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_3mvet7fbtbwq


const AuthService = require('../../../src/services/auth.service');


const bcrypt = require('bcryptjs');


const jwt = require('jsonwebtoken');


const logger = require('../../../src/utils/logger');


const redisService = require('../../../src/services/redis.service');

const { PrismaClient } = require('@prisma/client');

jest.mock('@prisma/client');
jest.mock('bcryptjs');
jest.mock('jsonwebtoken');
jest.mock('../../../src/services/redis.service');
jest.mock('../../../src/utils/logger');

describe('AuthService', () => {
  let authService;
  let mockPrismaClient;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();

    // Setup mock Prisma client
    mockPrismaClient = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    PrismaClient.mockImplementation(() => mockPrismaClient);

    // Mock Redis service
    redisService.get = jest.fn();
    redisService.set = jest.fn();
    redisService.del = jest.fn();

    // Mock logger
    logger.info = jest.fn();
    logger.error = jest.fn();
    logger.warn = jest.fn();

    // Create new instance
    authService = new AuthService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('register', () => {
    const validUserData = {
      email: 'test@example.com',
      password: 'Password123!',
      name: 'Test User',
    };

    it('should successfully register a new user with hashed password', async () => {
      const hashedPassword = 'hashed_password_123';
      const mockUser = {
        id: 1,
        email: validUserData.email,
        name: validUserData.name,
        passwordHash: hashedPassword,
        role: 'USER',
        isEmailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue(hashedPassword);
      mockPrismaClient.user.create.mockResolvedValue(mockUser);

      const result = await authService.register(validUserData);

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: validUserData.email },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith(validUserData.password, 12);
      expect(mockPrismaClient.user.create).toHaveBeenCalledWith({
        data: {
          email: validUserData.email,
          passwordHash: hashedPassword,
          name: validUserData.name,
        },
      });
      expect(result).toHaveProperty('id', mockUser.id);
      expect(result).toHaveProperty('email', mockUser.email);
      expect(result).toHaveProperty('name', mockUser.name);
      expect(result.passwordHash).toBeUndefined();
      expect(logger.info).toHaveBeenCalledWith('User registered successfully', {
        userId: mockUser.id,
        email: mockUser.email,
      });
    });

    it('should throw error if email already exists', async () => {
      const existingUser = {
        id: 1,
        email: validUserData.email,
        name: 'Existing User',
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(existingUser);

      await expect(authService.register(validUserData)).rejects.toThrow(
        'Email already registered'
      );

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: validUserData.email },
      });
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(mockPrismaClient.user.create).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if password hashing fails', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockRejectedValue(new Error('Hashing failed'));

      await expect(authService.register(validUserData)).rejects.toThrow(
        'Hashing failed'
      );

      expect(mockPrismaClient.user.create).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if user creation fails', async () => {
      const hashedPassword = 'hashed_password_123';

      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue(hashedPassword);
      mockPrismaClient.user.create.mockRejectedValue(new Error('Database error'));

      await expect(authService.register(validUserData)).rejects.toThrow(
        'Database error'
      );

      expect(logger.error).toHaveBeenCalled();
    });

    it('should not include password hash in returned user object', async () => {
      const hashedPassword = 'hashed_password_123';
      const mockUser = {
        id: 1,
        email: validUserData.email,
        name: validUserData.name,
        passwordHash: hashedPassword,
        role: 'USER',
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue(hashedPassword);
      mockPrismaClient.user.create.mockResolvedValue(mockUser);

      const result = await authService.register(validUserData);

      expect(result.passwordHash).toBeUndefined();
      expect(result.password).toBeUndefined();
    });

    it('should verify password is not stored in plain text in database', async () => {
      const hashedPassword = 'hashed_password_123';
      const mockUser = {
        id: 1,
        email: validUserData.email,
        name: validUserData.name,
        passwordHash: hashedPassword,
        role: 'USER',
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue(hashedPassword);
      mockPrismaClient.user.create.mockResolvedValue(mockUser);

      await authService.register(validUserData);

      const createCall = mockPrismaClient.user.create.mock.calls[0][0];
      expect(createCall.data.password).toBeUndefined();
      expect(createCall.data.passwordHash).toBe(hashedPassword);
      expect(createCall.data.passwordHash).not.toBe(validUserData.password);
      expect(bcrypt.hash).toHaveBeenCalledWith(validUserData.password, 12);
    });

    it('should ensure hashed password differs from plain text password', async () => {
      const hashedPassword = '$2a$12$abcdefghijklmnopqrstuvwxyz123456';
      const mockUser = {
        id: 1,
        email: validUserData.email,
        name: validUserData.name,
        passwordHash: hashedPassword,
        role: 'USER',
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue(hashedPassword);
      mockPrismaClient.user.create.mockResolvedValue(mockUser);

      await authService.register(validUserData);

      const createCall = mockPrismaClient.user.create.mock.calls[0][0];
      expect(createCall.data.passwordHash).not.toBe(validUserData.password);
      expect(createCall.data.passwordHash).toMatch(/^\$2[aby]\$\d+\$/);
    });
  });

  describe('login', () => {
    const loginCredentials = {
      email: 'test@example.com',
      password: 'Password123!',
    };

    const mockUser = {
      id: 1,
      email: loginCredentials.email,
      name: 'Test User',
      passwordHash: 'hashed_password',
      role: 'USER',
      isEmailVerified: true,
    };

    it('should successfully login with valid credentials', async () => {
      const accessToken = 'access_token_123';
      const refreshToken = 'refresh_token_456';

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(true);
      jwt.sign.mockReturnValueOnce(accessToken).mockReturnValueOnce(refreshToken);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 1,
        token: refreshToken,
        userId: mockUser.id,
      });

      const result = await authService.login(loginCredentials);

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: loginCredentials.email },
      });
      expect(bcrypt.compare).toHaveBeenCalledWith(
        loginCredentials.password,
        mockUser.passwordHash
      );
      expect(jwt.sign).toHaveBeenCalledTimes(2);
      expect(result).toHaveProperty('accessToken', accessToken);
      expect(result).toHaveProperty('refreshToken', refreshToken);
      expect(result).toHaveProperty('user');
      expect(result.user.passwordHash).toBeUndefined();
      expect(result.user.password).toBeUndefined();
      expect(logger.info).toHaveBeenCalledWith('User logged in successfully', {
        userId: mockUser.id,
        email: mockUser.email,
      });
    });

    it('should throw error if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      await expect(authService.login(loginCredentials)).rejects.toThrow(
        'Invalid credentials'
      );

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: loginCredentials.email },
      });
      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(jwt.sign).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if password is incorrect', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(false);

      await expect(authService.login(loginCredentials)).rejects.toThrow(
        'Invalid credentials'
      );

      expect(bcrypt.compare).toHaveBeenCalledWith(
        loginCredentials.password,
        mockUser.passwordHash
      );
      expect(jwt.sign).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalled();
    });

    it('should not include sensitive data in returned user object', async () => {
      const accessToken = 'access_token_123';
      const refreshToken = 'refresh_token_456';

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(true);
      jwt.sign.mockReturnValueOnce(accessToken).mockReturnValueOnce(refreshToken);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 1,
        token: refreshToken,
        userId: mockUser.id,
      });

      const result = await authService.login(loginCredentials);

      expect(result.user.passwordHash).toBeUndefined();
      expect(result.user.password).toBeUndefined();
    });

    it('should generate both access and refresh tokens', async () => {
      const accessToken = 'access_token_123';
      const refreshToken = 'refresh_token_456';

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(true);
      jwt.sign.mockReturnValueOnce(accessToken).mockReturnValueOnce(refreshToken);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 1,
        token: refreshToken,
        userId: mockUser.id,
      });

      const result = await authService.login(loginCredentials);

      expect(jwt.sign).toHaveBeenCalledTimes(2);
      expect(result.accessToken).toBe(accessToken);
      expect(result.refreshToken).toBe(refreshToken);
    });

    it('should store refresh token in database', async () => {
      const accessToken = 'access_token_123';
      const refreshToken = 'refresh_token_456';

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(true);
      jwt.sign.mockReturnValueOnce(accessToken).mockReturnValueOnce(refreshToken);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 1,
        token: refreshToken,
        userId: mockUser.id,
      });

      await authService.login(loginCredentials);

      expect(mockPrismaClient.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          token: refreshToken,
          userId: mockUser.id,
        }),
      });
    });
  });

  describe('refreshToken', () => {
    const validRefreshToken = 'valid_refresh_token_123';
    const mockDecodedToken = {
      userId: 1,
      email: 'test@example.com',
    };
    const mockUser = {
      id: 1,
      email: 'test@example.com',
      name: 'Test User',
      role: 'USER',
    };

    it('should successfully refresh access token with valid refresh token', async () => {
      const newAccessToken = 'new_access_token_123';

      jwt.verify.mockReturnValue(mockDecodedToken);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue({
        id: 1,
        token: validRefreshToken,
        userId: mockUser.id,
        expiresAt: new Date(Date.now() + 86400000),
      });
      redisService.get.mockResolvedValue(null);
      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      jwt.sign.mockReturnValue(newAccessToken);

      const result = await authService.refreshToken(validRefreshToken);

      expect(jwt.verify).toHaveBeenCalled();
      expect(mockPrismaClient.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { token: validRefreshToken },
      });
      expect(result).toHaveProperty('accessToken', newAccessToken);
      expect(logger.info).toHaveBeenCalledWith('Access token refreshed', {
        userId: mockUser.id,
      });
    });

    it('should throw error if refresh token is invalid', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(authService.refreshToken(validRefreshToken)).rejects.toThrow(
        'Invalid token'
      );

      expect(mockPrismaClient.refreshToken.findUnique).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if refresh token not found in database', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(null);

      await expect(authService.refreshToken(validRefreshToken)).rejects.toThrow(
        'Invalid refresh token'
      );

      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if refresh token is expired', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue({
        id: 1,
        token: validRefreshToken,
        userId: mockUser.id,
        expiresAt: new Date(Date.now() - 86400000),
      });

      await expect(authService.refreshToken(validRefreshToken)).rejects.toThrow(
        'Refresh token expired'
      );

      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if refresh token is blacklisted', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue({
        id: 1,
        token: validRefreshToken,
        userId: mockUser.id,
        expiresAt: new Date(Date.now() + 86400000),
      });
      redisService.get.mockResolvedValue('blacklisted');

      await expect(authService.refreshToken(validRefreshToken)).rejects.toThrow(
        'Token has been revoked'
      );

      expect(logger.error).toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    const validRefreshToken = 'valid_refresh_token_123';
    const mockDecodedToken = {
      userId: 1,
      email: 'test@example.com',
    };

    it('should successfully logout and invalidate refresh token', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      mockPrismaClient.refreshToken.delete.mockResolvedValue({
        id: 1,
        token: validRefreshToken,
      });
      redisService.set.mockResolvedValue('OK');

      await authService.logout(validRefreshToken);

      expect(jwt.verify).toHaveBeenCalled();
      expect(mockPrismaClient.refreshToken.delete).toHaveBeenCalledWith({
        where: { token: validRefreshToken },
      });
      expect(redisService.set).toHaveBeenCalled();
      expect(logger.info).toHaveBeenCalledWith('User logged out', {
        userId: mockDecodedToken.userId,
      });
    });

    it('should throw error if refresh token is invalid', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(authService.logout(validRefreshToken)).rejects.toThrow(
        'Invalid token'
      );

      expect(mockPrismaClient.refreshToken.delete).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalled();
    });

    it('should blacklist token in Redis', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      mockPrismaClient.refreshToken.delete.mockResolvedValue({
        id: 1,
        token: validRefreshToken,
      });
      redisService.set.mockResolvedValue('OK');

      await authService.logout(validRefreshToken);

      expect(redisService.set).toHaveBeenCalledWith(
        expect.stringContaining('blacklist:'),
        expect.any(String),
        expect.any(Number)
      );
    });
  });

  describe('logoutAll', () => {
    const userId = 1;

    it('should successfully logout from all devices', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 3 });

      await authService.logoutAll(userId);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId },
      });
      expect(logger.info).toHaveBeenCalledWith('User logged out from all devices', {
        userId,
        tokensDeleted: 3,
      });
    });

    it('should handle case when no tokens exist', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      await authService.logoutAll(userId);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId },
      });
      expect(logger.info).toHaveBeenCalled();
    });

    it('should throw error if database operation fails', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockRejectedValue(
        new Error('Database error')
      );

      await expect(authService.logoutAll(userId)).rejects.toThrow('Database error');

      expect(logger.error).toHaveBeenCalled();
    });
  });

  describe('validateAccessToken', () => {
    const validAccessToken = 'valid_access_token_123';
    const mockDecodedToken = {
      userId: 1,
      email: 'test@example.com',
    };

    it('should successfully validate a valid access token', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      redisService.get.mockResolvedValue(null);

      const result = await authService.validateAccessToken(validAccessToken);

      expect(jwt.verify).toHaveBeenCalled();
      expect(result).toEqual(mockDecodedToken);
    });

    it('should throw error if access token is invalid', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(
        authService.validateAccessToken(validAccessToken)
      ).rejects.toThrow('Invalid token');

      expect(logger.error).toHaveBeenCalled();
    });

    it('should throw error if access token is blacklisted', async () => {
      jwt.verify.mockReturnValue(mockDecodedToken);
      redisService.get.mockResolvedValue('blacklisted');

      await expect(
        authService.validateAccessToken(validAccessToken)
      ).rejects.toThrow('Token has been revoked');

      expect(logger.error).toHaveBeenCalled();
    });
  });

  describe('isTokenBlacklisted', () => {
    const token = 'test_token_123';

    it('should return true if token is blacklisted', async () => {
      redisService.get.mockResolvedValue('blacklisted');

      const result = await authService.isTokenBlacklisted(token);

      expect(result).toBe(true);
      expect(redisService.get).toHaveBeenCalledWith(
        expect.stringContaining('blacklist:')
      );
    });

    it('should return false if token is not blacklisted', async () => {
      redisService.get.mockResolvedValue(null);

      const result = await authService.isTokenBlacklisted(token);

      expect(result).toBe(false);
      expect(redisService.get).toHaveBeenCalledWith(
        expect.stringContaining('blacklist:')
      );
    });

    it('should handle Redis errors gracefully', async () => {
      redisService.get.mockRejectedValue(new Error('Redis connection error'));

      await expect(authService.isTokenBlacklisted(token)).rejects.toThrow(
        'Redis connection error'
      );

      expect(logger.error).toHaveBeenCalled();
    });
  });
});
