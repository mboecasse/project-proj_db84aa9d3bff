// File: src/services/user.service.js
// Generated: 2025-10-16 14:47:21 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_lhq8dapikjrb


const User = require('../models/User');


const bcrypt = require('bcryptjs');


const logger = require('../utils/logger');

const { Op } = require('sequelize');

/**
 * User.serviceService - Handles user profile operations, password management, and queries
 */
class UserServiceService {
  /**
   * Initialize User.serviceService with cache dependency
   * @param {Object} cacheService - CacheService instance for Redis operations
   */
  constructor(cacheService) {
    this.cacheService = cacheService;
    this.CACHE_TTL = 3600; // 1 hour
    this.CACHE_PREFIX = 'user';
  }

  /**
   * Build cache key for user
   * @param {string} userId - User ID
   * @returns {string} Cache key
   */
  _buildCacheKey(userId) {
    return `${this.CACHE_PREFIX}:${userId}`;
  }

  /**
   * Get user by ID with caching
   * @param {string} userId - User ID
   * @returns {Promise<Object>} User object
   */
  async getUserById(userId) {
    try {
      // Try to get from cache
      const cacheKey = this._buildCacheKey(userId);
      const cachedUser = await this.cacheService.get(cacheKey);

      if (cachedUser) {
        logger.debug('User retrieved from cache', { userId });
        return cachedUser;
      }

      // Get from database
      const user = await User.findByPk(userId, {
        attributes: { exclude: ['password', 'passwordResetToken', 'passwordResetExpires'] }
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Cache the user
      await this.cacheService.set(cacheKey, user.toJSON(), this.CACHE_TTL);
      logger.debug('User cached', { userId });

      return user;
    } catch (error) {
      logger.error('Failed to get user by ID', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Get user by email
   * @param {string} email - User email
   * @returns {Promise<Object>} User object
   */
  async getUserByEmail(email) {
    try {
      const user = await User.findOne({
        where: { email },
        attributes: { exclude: ['password', 'passwordResetToken', 'passwordResetExpires'] }
      });

      if (!user) {
        throw new Error('User not found');
      }

      return user;
    } catch (error) {
      logger.error('Failed to get user by email', { email, error: error.message });
      throw error;
    }
  }

  /**
   * Get user by email with password for authentication
   * @param {string} email - User email
   * @returns {Promise<Object>} User object with password
   */
  async getUserByEmailWithPassword(email) {
    try {
      const user = await User.findOne({
        where: { email }
      });

      if (!user) {
        throw new Error('User not found');
      }

      return user;
    } catch (error) {
      logger.error('Failed to get user by email with password', { email, error: error.message });
      throw error;
    }
  }

  /**
   * Get user profile excluding sensitive fields
   * @param {string} userId - User ID
   * @returns {Promise<Object>} User profile
   */
  async getUserProfile(userId) {
    try {
      const user = await this.getUserById(userId);

      // Return profile with only safe fields
      const profile = {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        role: user.role,
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        lastActiveAt: user.lastActiveAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      };

      logger.info('Retrieved user profile', { userId });
      return profile;
    } catch (error) {
      logger.error('Failed to get user profile', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Update user profile with validation and cache invalidation
   * @param {string} userId - User ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<Object>} Updated user
   */
  async updateUserProfile(userId, updateData) {
    try {
      // Allowed fields for update
      const allowedFields = ['username', 'email', 'firstName', 'lastName', 'avatarUrl', 'bio'];

      // Sanitize input to only allowed fields
      const sanitizedData = {};
      for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
          sanitizedData[field] = updateData[field];
        }
      }

      // If email is being updated, check uniqueness
      if (sanitizedData.email) {
        const existingUser = await User.findOne({
          where: {
            email: sanitizedData.email,
            id: { [Op.ne]: userId }
          }
        });

        if (existingUser) {
          throw new Error('Email already in use');
        }
      }

      // Update user
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error('User not found');
      }

      await user.update(sanitizedData);

      // Invalidate cache
      const cacheKey = this._buildCacheKey(userId);
      await this.cacheService.delete(cacheKey);

      logger.info('Updated user profile', { userId, fields: Object.keys(sanitizedData) });

      // Return updated profile
      return this.getUserProfile(userId);
    } catch (error) {
      logger.error('Failed to update user profile', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Update user password with verification
   * @param {string} userId - User ID
   * @param {string} currentPassword - Current password for verification
   * @param {string} newPassword - New password to set
   * @returns {Promise<void>}
   */
  async updatePassword(userId, currentPassword, newPassword) {
    try {
      // Validate new password length
      if (newPassword.length < 8) {
        throw new Error('Password must be at least 8 characters long');
      }

      // Get user with password field
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
      if (!isPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      await user.update({ password: hashedPassword });

      // Invalidate cache
      const cacheKey = this._buildCacheKey(userId);
      await this.cacheService.delete(cacheKey);

      logger.info('Password updated successfully', { userId });
    } catch (error) {
      logger.error('Failed to update password', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Verify user password
   * @param {string} userId - User ID
   * @param {string} password - Password to verify
   * @returns {Promise<boolean>} True if password is valid
   */
  async verifyPassword(userId, password) {
    try {
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const isValid = await bcrypt.compare(password, user.password);
      logger.debug('Password verification', { userId, isValid });

      return isValid;
    } catch (error) {
      logger.error('Failed to verify password', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Search users with filters and pagination
   * @param {Object} filters - Search filters
   * @param {Object} pagination - Pagination options
   * @returns {Promise<Object>} Search results with pagination metadata
   */
  async searchUsers(filters = {}, pagination = {}) {
    try {
      const { query, status, role } = filters;
      const { page = 1, limit = 10 } = pagination;
      const offset = (page - 1) * limit;

      // Build where clause
      const where = {};

      // Search query (case-insensitive)
      if (query) {
        where[Op.or] = [
          { username: { [Op.iLike]: `%${query}%` } },
          { email: { [Op.iLike]: `%${query}%` } },
          { firstName: { [Op.iLike]: `%${query}%` } },
          { lastName: { [Op.iLike]: `%${query}%` } }
        ];
      }

      // Status filter
      if (status) {
        where.status = status;
      }

      // Role filter
      if (role) {
        where.role = role;
      }

      // Execute query with pagination
      const { count, rows: users } = await User.findAndCountAll({
        where,
        attributes: { exclude: ['password', 'passwordResetToken', 'passwordResetExpires'] },
        limit,
        offset,
        order: [['createdAt', 'DESC']]
      });

      const totalPages = Math.ceil(count / limit);

      logger.info('Users searched', { filters, count, page, limit });

      return {
        users,
        pagination: {
          total: count,
          page,
          limit,
          totalPages
        }
      };
    } catch (error) {
      logger.error('Failed to search users', { filters, error: error.message });
      throw error;
    }
  }

  /**
   * Get multiple users by IDs with batch caching
   * @param {Array<string>} userIds - Array of user IDs
   * @returns {Promise<Array>} Array of user objects
   */
  async getUsersByIds(userIds) {
    try {
      if (!userIds || userIds.length === 0) {
        return [];
      }

      // Build cache keys
      const cacheKeys = userIds.map(id => this._buildCacheKey(id));

      // Try to get from cache
      const cachedUsers = await Promise.all(
        cacheKeys.map(key => this.cacheService.get(key))
      );

      // Identify missing users
      const missingUserIds = [];
      const userMap = new Map();

      userIds.forEach((userId, index) => {
        if (cachedUsers[index]) {
          userMap.set(userId, cachedUsers[index]);
        } else {
          missingUserIds.push(userId);
        }
      });

      // Fetch missing users from database
      if (missingUserIds.length > 0) {
        const dbUsers = await User.findAll({
          where: { id: { [Op.in]: missingUserIds } },
          attributes: { exclude: ['password', 'passwordResetToken', 'passwordResetExpires'] }
        });

        // Cache and add to map
        for (const user of dbUsers) {
          const userData = user.toJSON();
          userMap.set(user.id, userData);
          await this.cacheService.set(
            this._buildCacheKey(user.id),
            userData,
            this.CACHE_TTL
          );
        }
      }

      // Return users in original order
      const users = userIds.map(id => userMap.get(id)).filter(Boolean);

      logger.debug('Retrieved users by IDs', { count: users.length, cached: userIds.length - missingUserIds.length });

      return users;
    } catch (error) {
      logger.error('Failed to get users by IDs', { error: error.message });
      throw error;
    }
  }

  /**
   * Get users by project ID
   * @param {string} projectId - Project ID
   * @returns {Promise<Array>} Array of project team members
   */
  async getUsersByProject(projectId) {
    try {
      const users = await User.findAll({
        attributes: { exclude: ['password', 'passwordResetToken', 'passwordResetExpires'] },
        include: [{
          association: 'projects',
          where: { id: projectId },
          through: { attributes: [] }
        }]
      });

      logger.info('Retrieved users by project', { projectId, count: users.length });

      return users;
    } catch (error) {
      logger.error('Failed to get users by project', { projectId, error: error.message });
      throw error;
    }
  }

  /**
   * Deactivate user (soft delete)
   * @param {string} userId - User ID
   * @returns {Promise<void>}
   */
  async deactivateUser(userId) {
    try {
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error('User not found');
      }

      await user.update({ status: 'inactive' });

      // Invalidate cache
      const cacheKey = this._buildCacheKey(userId);
      await this.cacheService.delete(cacheKey);

      logger.info('User deactivated', { userId });
    } catch (error) {
      logger.error('Failed to deactivate user', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Update user last active timestamp
   * @param {string} userId - User ID
   * @returns {Promise<void>}
   */
  async updateLastActive(userId) {
    try {
      const user = await User.findByPk(userId);
      if (!user) {
        return;
      }

      await user.update({ lastActiveAt: new Date() });

      // Invalidate cache
      const cacheKey = this._buildCacheKey(userId);
      await this.cacheService.delete(cacheKey);

      logger.debug('Updated last active timestamp', { userId });
    } catch (error) {
      logger.error('Failed to update last active', { userId, error: error.message });
      // Don't throw - this is a non-critical operation
    }
  }
}

module.exports = UserServiceService;
