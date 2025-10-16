// File: src/services/auth.service.js
// Generated: 2025-10-16 14:45:03 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_mkp3k8us471r

      const crypto = require('crypto');


const RedisService = require('./redis.service');


const RefreshToken = require('../models/RefreshToken');


const bcrypt = require('bcryptjs');


const jwt = require('../utils/jwt');


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');


const prisma = new PrismaClient();


const redis = new RedisService();

/**
 * Authentication Service
 * Handles user registration, login, token management, and password operations
 */
class AuthServiceService {
  constructor() {
    this.redis = null;
    this.initializeRedis();
  }

  /**
   * Initialize Redis connection
   */
  async initializeRedis() {
    try {
      await redis.initialize();
      this.redis = redis;
      logger.info('Redis initialized for auth service');
    } catch (error) {
      logger.error('Failed to initialize Redis for auth service', { error: error.message });
    }
  }

  /**
   * Register a new user
   * @param {Object} userData - User registration data
   * @param {string} userData.email - User email
   * @param {string} userData.password - User password
   * @param {string} userData.name - User name
   * @param {string} [userData.role] - User role (default: 'user')
   * @returns {Promise<Object>} Created user without password
   */
  async register(userData) {
    try {
      const { email, password, name, role = 'user' } = userData;

      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email: email.toLowerCase() }
      });

      if (existingUser) {
        const error = new Error('User with this email already exists');
        error.statusCode = 400;
        throw error;
      }

      // Hash password
      const passwordHash = await this.hashPassword(password);

      // Create user
      const user = await prisma.user.create({
        data: {
          email: email.toLowerCase(),
          passwordHash,
          name,
          role,
          isEmailVerified: false
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isEmailVerified: true,
          createdAt: true
        }
      });

      logger.info('User registered successfully', { userId: user.id, email: user.email });

      return user;
    } catch (error) {
      logger.error('User registration failed', {
        email: userData.email,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Login user and generate tokens
   * @param {string} email - User email
   * @param {string} password - User password
   * @param {Object} [deviceInfo] - Device information for refresh token
   * @returns {Promise<Object>} Access token, refresh token, and user data
   */
  async login(email, password, deviceInfo = {}) {
    try {
      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() }
      });

      if (!user) {
        const error = new Error('Invalid email or password');
        error.statusCode = 401;
        throw error;
      }

      // Verify password
      const isPasswordValid = await this.verifyPassword(password, user.passwordHash);

      if (!isPasswordValid) {
        logger.warn('Failed login attempt', { email });
        const error = new Error('Invalid email or password');
        error.statusCode = 401;
        throw error;
      }

      // Generate tokens
      const accessToken = jwt.generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role
      });

      const { token: refreshToken, tokenRecord } = await RefreshToken.generateToken(
        user.id,
        deviceInfo
      );

      // Store refresh token in Redis for quick validation
      if (this.redis) {
        await this.redis.storeRefreshToken(user.id, refreshToken, tokenRecord.expiresAt);
      }

      logger.info('User logged in successfully', { userId: user.id, email: user.email });

      return {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          isEmailVerified: user.isEmailVerified
        }
      };
    } catch (error) {
      logger.error('Login failed', { email, error: error.message });
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refreshToken - Refresh token
   * @param {Object} [deviceInfo] - Device information for token rotation
   * @returns {Promise<Object>} New access token and refresh token
   */
  async refreshToken(refreshToken, deviceInfo = {}) {
    try {
      // Verify refresh token with JWT
      const decoded = await jwt.verifyRefreshToken(refreshToken, this.redis);

      // Validate refresh token in database
      const tokenRecord = await RefreshToken.validateToken(refreshToken);

      if (!tokenRecord) {
        const error = new Error('Invalid or expired refresh token');
        error.statusCode = 401;
        throw error;
      }

      // Get user data
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
          id: true,
          email: true,
          role: true,
          isEmailVerified: true
        }
      });

      if (!user) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }

      // Rotate refresh token
      const { newToken, newTokenRecord } = await RefreshToken.rotateToken(
        refreshToken,
        deviceInfo
      );

      // Generate new access token
      const accessToken = jwt.generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role
      });

      // Update Redis with new refresh token
      if (this.redis) {
        await this.redis.storeRefreshToken(user.id, newToken, newTokenRecord.expiresAt);
      }

      logger.info('Token refreshed successfully', { userId: user.id });

      return {
        accessToken,
        refreshToken: newToken
      };
    } catch (error) {
      logger.error('Token refresh failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Logout user by revoking refresh token
   * @param {string} refreshToken - Refresh token to revoke
   * @param {string} accessToken - Access token to blacklist
   * @returns {Promise<void>}
   */
  async logout(refreshToken, accessToken) {
    try {
      // Revoke refresh token
      await RefreshToken.revokeToken(refreshToken);

      // Blacklist access token in Redis
      if (this.redis && accessToken) {
        const decoded = jwt.decodeToken(accessToken);
        if (decoded && decoded.exp) {
          const ttl = decoded.exp - Math.floor(Date.now() / 1000);
          if (ttl > 0) {
            const key = this.redis.buildKey('blacklist', 'token', accessToken);
            await this.redis.client.setex(key, ttl, '1');
          }
        }
      }

      logger.info('User logged out successfully');
    } catch (error) {
      logger.error('Logout failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Logout user from all devices
   * @param {string} userId - User ID
   * @param {string} accessToken - Current access token to blacklist
   * @returns {Promise<void>}
   */
  async logoutAll(userId, accessToken) {
    try {
      // Revoke all user refresh tokens
      await RefreshToken.revokeAllUserTokens(userId);

      // Blacklist current access token
      if (this.redis && accessToken) {
        const decoded = jwt.decodeToken(accessToken);
        if (decoded && decoded.exp) {
          const ttl = decoded.exp - Math.floor(Date.now() / 1000);
          if (ttl > 0) {
            const key = this.redis.buildKey('blacklist', 'token', accessToken);
            await this.redis.client.setex(key, ttl, '1');
          }
        }
      }

      logger.info('User logged out from all devices', { userId });
    } catch (error) {
      logger.error('Logout all failed', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Validate access token
   * @param {string} token - Access token to validate
   * @returns {Promise<Object>} Decoded token payload
   */
  async validateAccessToken(token) {
    try {
      const decoded = await jwt.verifyAccessToken(token, this.redis);
      return decoded;
    } catch (error) {
      logger.error('Token validation failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Check if token is blacklisted
   * @param {string} token - Token to check
   * @returns {Promise<boolean>} True if blacklisted
   */
  async isTokenBlacklisted(token) {
    try {
      if (!this.redis) {
        return false;
      }

      const key = this.redis.buildKey('blacklist', 'token', token);
      const result = await this.redis.client.get(key);
      return result !== null;
    } catch (error) {
      logger.error('Token blacklist check failed', { error: error.message });
      return false;
    }
  }

  /**
   * Hash password using bcrypt
   * @param {string} password - Plain text password
   * @returns {Promise<string>} Hashed password
   */
  async hashPassword(password) {
    try {
      const salt = await bcrypt.genSalt(12);
      const hash = await bcrypt.hash(password, salt);
      return hash;
    } catch (error) {
      logger.error('Password hashing failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Verify password against hash
   * @param {string} password - Plain text password
   * @param {string} hash - Hashed password
   * @returns {Promise<boolean>} True if passwords match
   */
  async verifyPassword(password, hash) {
    try {
      const isMatch = await bcrypt.compare(password, hash);
      return isMatch;
    } catch (error) {
      logger.error('Password verification failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Compare password with hash
   * @param {string} password - Plain text password
   * @param {string} hash - Hashed password
   * @returns {Promise<boolean>} True if passwords match
   */
  async comparePassword(password, hash) {
    try {
      const isMatch = await bcrypt.compare(password, hash);
      return isMatch;
    } catch (error) {
      logger.error('Password comparison failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Change user password
   * @param {string} userId - User ID
   * @param {string} currentPassword - Current password
   * @param {string} newPassword - New password
   * @returns {Promise<void>}
   */
  async changePassword(userId, currentPassword, newPassword) {
    try {
      // Get user with password
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }

      // Verify current password
      const isPasswordValid = await this.verifyPassword(currentPassword, user.passwordHash);

      if (!isPasswordValid) {
        const error = new Error('Current password is incorrect');
        error.statusCode = 401;
        throw error;
      }

      // Hash new password
      const newPasswordHash = await this.hashPassword(newPassword);

      // Update password
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash }
      });

      // Revoke all refresh tokens for security
      await RefreshToken.revokeAllUserTokens(userId);

      logger.info('Password changed successfully', { userId });
    } catch (error) {
      logger.error('Password change failed', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Verify user email
   * @param {string} token - Email verification token
   * @returns {Promise<Object>} Updated user
   */
  async verifyEmail(token) {
    try {
      const user = await prisma.user.findFirst({
        where: {
          emailVerificationToken: token,
          emailVerificationExpires: {
            gt: new Date()
          }
        }
      });

      if (!user) {
        const error = new Error('Invalid or expired verification token');
        error.statusCode = 400;
        throw error;
      }

      // Update user
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: {
          isEmailVerified: true,
          emailVerificationToken: null,
          emailVerificationExpires: null
        },
        select: {
          id: true,
          email: true,
          name: true,
          isEmailVerified: true
        }
      });

      logger.info('Email verified successfully', { userId: user.id });

      return updatedUser;
    } catch (error) {
      logger.error('Email verification failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Request password reset
   * @param {string} email - User email
   * @returns {Promise<string>} Password reset token
   */
  async requestPasswordReset(email) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() }
      });

      if (!user) {
        // Don't reveal if user exists
        logger.warn('Password reset requested for non-existent email', { email });
        return null;
      }

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenHash = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex');

      // Set expiry to 1 hour
      const resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);

      // Update user
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: resetTokenHash,
          passwordResetExpires: resetTokenExpires
        }
      });

      logger.info('Password reset requested', { userId: user.id });

      return resetToken;
    } catch (error) {
      logger.error('Password reset request failed', { email, error: error.message });
      throw error;
    }
  }

  /**
   * Reset password using reset token
   * @param {string} token - Password reset token
   * @param {string} newPassword - New password
   * @returns {Promise<void>}
   */
  async resetPassword(token, newPassword) {
    try {
      const resetTokenHash = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      const user = await prisma.user.findFirst({
        where: {
          passwordResetToken: resetTokenHash,
          passwordResetExpires: {
            gt: new Date()
          }
        }
      });

      if (!user) {
        const error = new Error('Invalid or expired reset token');
        error.statusCode = 400;
        throw error;
      }

      // Hash new password
      const passwordHash = await this.hashPassword(newPassword);

      // Update user
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordResetToken: null,
          passwordResetExpires: null
        }
      });

      // Revoke all refresh tokens
      await RefreshToken.revokeAllUserTokens(user.id);

      logger.info('Password reset successfully', { userId: user.id });
    } catch (error) {
      logger.error('Password reset failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get method required by contract
   * @returns {Promise<Object>} Service instance
   */
  async get() {
    return this;
  }
}

// Create namespace object


const Auth = {
  serviceService: AuthServiceService
};

module.exports = Auth.serviceService;
