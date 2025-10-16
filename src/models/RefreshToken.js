// File: src/models/RefreshToken.js
// Generated: 2025-10-16 14:29:35 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_mu26pyx34bgt


const crypto = require('crypto');


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');


const prisma = new PrismaClient();

// Automatic cleanup interval (run every 24 hours)


const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

let cleanupInterval = null;

/**
 * RefreshToken Model
 * Handles refresh token generation, validation, rotation, and revocation
 */
class RefreshToken {
  /**
   * Initialize automatic cleanup of expired tokens
   */
  static initializeCleanup() {
    if (cleanupInterval) {
      return;
    }

    // Run cleanup immediately on initialization
    this.cleanupExpiredTokens().catch(error => {
      logger.error('Initial token cleanup failed', { error: error.message });
    });

    // Schedule periodic cleanup
    cleanupInterval = setInterval(() => {
      this.cleanupExpiredTokens().catch(error => {
        logger.error('Scheduled token cleanup failed', { error: error.message });
      });
    }, CLEANUP_INTERVAL_MS);

    logger.info('Initialized automatic token cleanup', {
      intervalMs: CLEANUP_INTERVAL_MS,
    });
  }

  /**
   * Stop automatic cleanup (for graceful shutdown)
   */
  static stopCleanup() {
    if (cleanupInterval) {
      clearInterval(cleanupInterval);
      cleanupInterval = null;
      logger.info('Stopped automatic token cleanup');
    }
  }

  /**
   * Generate a new refresh token for a user
   * @param {string} userId - User ID
   * @param {Object} deviceInfo - Device information (user agent, IP)
   * @returns {Promise<{token: string, tokenRecord: Object}>} Unhashed token and database record
   */
  static async generateToken(userId, deviceInfo = {}) {
    try {
      // Generate cryptographically secure random token
      const tokenBuffer = crypto.randomBytes(64);
      const tokenString = tokenBuffer.toString('hex');

      // Hash token for storage
      const hashedToken = crypto
        .createHash('sha256')
        .update(tokenString)
        .digest('hex');

      // Set expiration: 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Store hashed token in database
      const tokenRecord = await prisma.refreshToken.create({
        data: {
          token: hashedToken,
          userId,
          expiresAt,
          isRevoked: false,
          deviceInfo: deviceInfo || {},
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      });

      logger.info('Generated new refresh token', {
        userId,
        tokenId: tokenRecord.id,
        expiresAt,
      });

      // Return unhashed token to caller
      return {
        token: tokenString,
        tokenRecord,
      };
    } catch (error) {
      logger.error('Failed to generate refresh token', {
        userId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Constant-time string comparison to prevent timing attacks
   * @param {string} a - First string
   * @param {string} b - Second string
   * @returns {boolean} True if strings match
   */
  static timingSafeEqual(a, b) {
    if (a.length !== b.length) {
      return false;
    }

    const bufferA = Buffer.from(a, 'hex');
    const bufferB = Buffer.from(b, 'hex');

    return crypto.timingSafeEqual(bufferA, bufferB);
  }

  /**
   * Validate a refresh token
   * @param {string} tokenString - Unhashed token string
   * @param {string} userId - User ID to validate ownership
   * @returns {Promise<Object>} Token record if valid
   * @throws {Error} If token is invalid, expired, or revoked
   */
  static async validateToken(tokenString, userId) {
    try {
      // Hash incoming token
      const hashedToken = crypto
        .createHash('sha256')
        .update(tokenString)
        .digest('hex');

      // Query for token
      const tokenRecord = await prisma.refreshToken.findFirst({
        where: {
          userId,
          isRevoked: false,
          expiresAt: {
            gt: new Date(),
          },
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      });

      // Use timing-safe comparison to prevent timing attacks
      if (!tokenRecord || !this.timingSafeEqual(tokenRecord.token, hashedToken)) {
        logger.warn('Invalid or expired refresh token', { userId });
        throw new Error('Invalid or expired refresh token');
      }

      logger.info('Validated refresh token', {
        userId,
        tokenId: tokenRecord.id,
      });

      return tokenRecord;
    } catch (error) {
      logger.error('Failed to validate refresh token', {
        userId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Revoke a specific refresh token
   * @param {string} tokenString - Unhashed token string
   * @returns {Promise<boolean>} Success status
   */
  static async revokeToken(tokenString) {
    try {
      // Hash token
      const hashedToken = crypto
        .createHash('sha256')
        .update(tokenString)
        .digest('hex');

      // Update token to revoked
      const result = await prisma.refreshToken.updateMany({
        where: {
          token: hashedToken,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: new Date(),
        },
      });

      if (result.count === 0) {
        logger.warn('Token not found or already revoked');
        return false;
      }

      logger.info('Revoked refresh token', { count: result.count });
      return true;
    } catch (error) {
      logger.error('Failed to revoke refresh token', {
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Revoke all refresh tokens for a user
   * @param {string} userId - User ID
   * @returns {Promise<number>} Count of revoked tokens
   */
  static async revokeAllUserTokens(userId) {
    try {
      const result = await prisma.refreshToken.updateMany({
        where: {
          userId,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: new Date(),
        },
      });

      logger.info('Revoked all user tokens', {
        userId,
        count: result.count,
      });

      return result.count;
    } catch (error) {
      logger.error('Failed to revoke all user tokens', {
        userId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Rotate a refresh token (revoke old, generate new)
   * @param {string} oldTokenString - Current token to rotate
   * @param {string} userId - User ID
   * @param {Object} deviceInfo - Device information
   * @returns {Promise<{token: string, tokenRecord: Object}>} New token
   */
  static async rotateToken(oldTokenString, userId, deviceInfo = {}) {
    try {
      // Validate old token
      const oldTokenRecord = await this.validateToken(oldTokenString, userId);

      // Revoke old token
      await this.revokeToken(oldTokenString);

      // Generate new token
      const newToken = await this.generateToken(userId, deviceInfo);

      logger.info('Rotated refresh token', {
        userId,
        oldTokenId: oldTokenRecord.id,
        newTokenId: newToken.tokenRecord.id,
      });

      return newToken;
    } catch (error) {
      logger.error('Failed to rotate refresh token', {
        userId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Clean up expired tokens from database
   * @returns {Promise<number>} Count of deleted tokens
   */
  static async cleanupExpiredTokens() {
    try {
      const result = await prisma.refreshToken.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
      });

      logger.info('Cleaned up expired tokens', { count: result.count });

      return result.count;
    } catch (error) {
      logger.error('Failed to cleanup expired tokens', {
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get all active tokens for a user
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Array of active token records
   */
  static async getUserTokens(userId) {
    try {
      const tokens = await prisma.refreshToken.findMany({
        where: {
          userId,
          isRevoked: false,
          expiresAt: {
            gt: new Date(),
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      logger.info('Retrieved user tokens', {
        userId,
        count: tokens.length,
      });

      return tokens;
    } catch (error) {
      logger.error('Failed to get user tokens', {
        userId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Revoke a specific token by ID
   * @param {string} tokenId - Token ID
   * @param {string} userId - User ID (for ownership verification)
   * @returns {Promise<boolean>} Success status
   */
  static async revokeTokenById(tokenId, userId) {
    try {
      const result = await prisma.refreshToken.updateMany({
        where: {
          id: tokenId,
          userId,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: new Date(),
        },
      });

      if (result.count === 0) {
        logger.warn('Token not found or already revoked', { tokenId, userId });
        return false;
      }

      logger.info('Revoked token by ID', { tokenId, userId });
      return true;
    } catch (error) {
      logger.error('Failed to revoke token by ID', {
        tokenId,
        userId,
        error: error.message,
      });
      throw error;
    }
  }
}

// Initialize automatic cleanup on module load
RefreshToken.initializeCleanup();

// Graceful shutdown handler
process.on('SIGTERM', () => {
  RefreshToken.stopCleanup();
});

process.on('SIGINT', () => {
  RefreshToken.stopCleanup();
});

module.exports = RefreshToken;
