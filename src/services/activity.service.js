// File: src/services/activity.service.js
// Generated: 2025-10-16 14:38:32 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_38nrsu4lgc36


const ActivityLog = require('../models/ActivityLog');


const logger = require('../utils/logger');


const redis = require('../config/redis');

/**
 * Activity Service
 * Handles activity logging and retrieval operations
 * Provides caching layer for frequently accessed activity feeds
 */
class ActivityService {
  /**
   * Log a user activity
   * @param {Object} activityData - Activity data
   * @param {string} activityData.userId - User ID performing the action
   * @param {string} activityData.actionType - Type of action performed
   * @param {string} activityData.resourceType - Type of resource affected
   * @param {string} activityData.resourceId - ID of the resource affected
   * @param {Object} activityData.metadata - Additional metadata
   * @param {string} activityData.ipAddress - IP address of the user
   * @param {string} activityData.userAgent - User agent string
   * @returns {Promise<Object>} Created activity log
   */
  async logActivity(activityData) {
    try {
      const {
        userId,
        actionType,
        resourceType,
        resourceId,
        metadata = {},
        ipAddress,
        userAgent
      } = activityData;

      // Validate required fields
      if (!userId || !actionType) {
        throw new Error('userId and actionType are required');
      }

      // Create activity log
      const activity = await ActivityLog.create({
        userId,
        actionType,
        resourceType,
        resourceId,
        metadata,
        ipAddress,
        userAgent
      });

      logger.info('Activity logged', {
        activityId: activity.id,
        userId,
        actionType,
        resourceType,
        resourceId
      });

      // Invalidate user activity cache
      await this.invalidateUserActivityCache(userId);

      // Invalidate resource activity cache if applicable
      if (resourceType && resourceId) {
        await this.invalidateResourceActivityCache(resourceType, resourceId);
      }

      return activity;
    } catch (error) {
      logger.error('Failed to log activity', {
        error: error.message,
        activityData
      });
      throw error;
    }
  }

  /**
   * Get user activity feed
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @param {number} options.page - Page number (default: 1)
   * @param {number} options.limit - Items per page (default: 20)
   * @param {string} options.actionType - Filter by action type
   * @param {string} options.resourceType - Filter by resource type
   * @param {Date} options.startDate - Filter by start date
   * @param {Date} options.endDate - Filter by end date
   * @returns {Promise<Object>} Activity feed with pagination
   */
  async getUserActivityFeed(userId, options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        actionType,
        resourceType,
        startDate,
        endDate
      } = options;

      const offset = (page - 1) * limit;

      // Build cache key
      const cacheKey = `activity:user:${userId}:${JSON.stringify(options)}`;

      // Try to get from cache
      const cached = await this.getFromCache(cacheKey);
      if (cached) {
        logger.debug('Retrieved user activity feed from cache', { userId, page });
        return cached;
      }

      // Build where clause
      const where = { userId };

      if (actionType) {
        where.actionType = actionType;
      }

      if (resourceType) {
        where.resourceType = resourceType;
      }

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) {
          where.createdAt[Op.gte] = startDate;
        }
        if (endDate) {
          where.createdAt[Op.lte] = endDate;
        }
      }

      // Get activities with count
      const { rows: activities, count: total } = await ActivityLog.findAndCountAll({
        where,
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        include: [
          {
            association: 'user',
            attributes: ['id', 'name', 'email']
          }
        ]
      });

      const result = {
        activities,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      };

      // Cache the result
      await this.setCache(cacheKey, result, 300); // 5 minutes

      logger.info('Retrieved user activity feed', {
        userId,
        page,
        count: activities.length,
        total
      });

      return result;
    } catch (error) {
      logger.error('Failed to get user activity feed', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get resource activity feed
   * @param {string} resourceType - Resource type
   * @param {string} resourceId - Resource ID
   * @param {Object} options - Query options
   * @param {number} options.page - Page number (default: 1)
   * @param {number} options.limit - Items per page (default: 20)
   * @param {string} options.actionType - Filter by action type
   * @returns {Promise<Object>} Activity feed with pagination
   */
  async getResourceActivityFeed(resourceType, resourceId, options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        actionType
      } = options;

      const offset = (page - 1) * limit;

      // Build cache key
      const cacheKey = `activity:resource:${resourceType}:${resourceId}:${JSON.stringify(options)}`;

      // Try to get from cache
      const cached = await this.getFromCache(cacheKey);
      if (cached) {
        logger.debug('Retrieved resource activity feed from cache', {
          resourceType,
          resourceId,
          page
        });
        return cached;
      }

      // Build where clause
      const where = {
        resourceType,
        resourceId
      };

      if (actionType) {
        where.actionType = actionType;
      }

      // Get activities with count
      const { rows: activities, count: total } = await ActivityLog.findAndCountAll({
        where,
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        include: [
          {
            association: 'user',
            attributes: ['id', 'name', 'email']
          }
        ]
      });

      const result = {
        activities,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      };

      // Cache the result
      await this.setCache(cacheKey, result, 300); // 5 minutes

      logger.info('Retrieved resource activity feed', {
        resourceType,
        resourceId,
        page,
        count: activities.length,
        total
      });

      return result;
    } catch (error) {
      logger.error('Failed to get resource activity feed', {
        resourceType,
        resourceId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get activity statistics for a user
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @param {Date} options.startDate - Start date for statistics
   * @param {Date} options.endDate - End date for statistics
   * @returns {Promise<Object>} Activity statistics
   */
  async getUserActivityStats(userId, options = {}) {
    try {
      const { startDate, endDate } = options;

      // Build cache key
      const cacheKey = `activity:stats:user:${userId}:${JSON.stringify(options)}`;

      // Try to get from cache
      const cached = await this.getFromCache(cacheKey);
      if (cached) {
        logger.debug('Retrieved user activity stats from cache', { userId });
        return cached;
      }

      // Build where clause
      const where = { userId };

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) {
          where.createdAt[Op.gte] = startDate;
        }
        if (endDate) {
          where.createdAt[Op.lte] = endDate;
        }
      }

      // Get total count
      const totalActivities = await ActivityLog.count({ where });

      // Get count by action type
      const actionTypeCounts = await ActivityLog.findAll({
        where,
        attributes: [
          'actionType',
          [ActivityLog.sequelize.fn('COUNT', ActivityLog.sequelize.col('id')), 'count']
        ],
        group: ['actionType'],
        raw: true
      });

      // Get count by resource type
      const resourceTypeCounts = await ActivityLog.findAll({
        where: {
          ...where,
          resourceType: { [Op.ne]: null }
        },
        attributes: [
          'resourceType',
          [ActivityLog.sequelize.fn('COUNT', ActivityLog.sequelize.col('id')), 'count']
        ],
        group: ['resourceType'],
        raw: true
      });

      const stats = {
        totalActivities,
        byActionType: actionTypeCounts.reduce((acc, item) => {
          acc[item.actionType] = parseInt(item.count);
          return acc;
        }, {}),
        byResourceType: resourceTypeCounts.reduce((acc, item) => {
          acc[item.resourceType] = parseInt(item.count);
          return acc;
        }, {})
      };

      // Cache the result
      await this.setCache(cacheKey, stats, 600); // 10 minutes

      logger.info('Retrieved user activity stats', { userId, totalActivities });

      return stats;
    } catch (error) {
      logger.error('Failed to get user activity stats', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get recent activities across the system
   * @param {Object} options - Query options
   * @param {number} options.limit - Number of activities to retrieve (default: 50)
   * @param {string} options.actionType - Filter by action type
   * @param {string} options.resourceType - Filter by resource type
   * @returns {Promise<Array>} Recent activities
   */
  async getRecentActivities(options = {}) {
    try {
      const {
        limit = 50,
        actionType,
        resourceType
      } = options;

      // Build cache key
      const cacheKey = `activity:recent:${JSON.stringify(options)}`;

      // Try to get from cache
      const cached = await this.getFromCache(cacheKey);
      if (cached) {
        logger.debug('Retrieved recent activities from cache');
        return cached;
      }

      // Build where clause
      const where = {};

      if (actionType) {
        where.actionType = actionType;
      }

      if (resourceType) {
        where.resourceType = resourceType;
      }

      // Get recent activities
      const activities = await ActivityLog.findAll({
        where,
        limit,
        order: [['createdAt', 'DESC']],
        include: [
          {
            association: 'user',
            attributes: ['id', 'name', 'email']
          }
        ]
      });

      // Cache the result
      await this.setCache(cacheKey, activities, 60); // 1 minute

      logger.info('Retrieved recent activities', { count: activities.length });

      return activities;
    } catch (error) {
      logger.error('Failed to get recent activities', {
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Search activities
   * @param {Object} searchParams - Search parameters
   * @param {string} searchParams.userId - Filter by user ID
   * @param {string} searchParams.actionType - Filter by action type
   * @param {string} searchParams.resourceType - Filter by resource type
   * @param {string} searchParams.resourceId - Filter by resource ID
   * @param {Date} searchParams.startDate - Filter by start date
   * @param {Date} searchParams.endDate - Filter by end date
   * @param {number} searchParams.page - Page number (default: 1)
   * @param {number} searchParams.limit - Items per page (default: 20)
   * @returns {Promise<Object>} Search results with pagination
   */
  async searchActivities(searchParams = {}) {
    try {
      const {
        userId,
        actionType,
        resourceType,
        resourceId,
        startDate,
        endDate,
        page = 1,
        limit = 20
      } = searchParams;

      const offset = (page - 1) * limit;

      // Build where clause
      const where = {};

      if (userId) {
        where.userId = userId;
      }

      if (actionType) {
        where.actionType = actionType;
      }

      if (resourceType) {
        where.resourceType = resourceType;
      }

      if (resourceId) {
        where.resourceId = resourceId;
      }

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) {
          where.createdAt[Op.gte] = startDate;
        }
        if (endDate) {
          where.createdAt[Op.lte] = endDate;
        }
      }

      // Get activities with count
      const { rows: activities, count: total } = await ActivityLog.findAndCountAll({
        where,
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        include: [
          {
            association: 'user',
            attributes: ['id', 'name', 'email']
          }
        ]
      });

      logger.info('Searched activities', {
        searchParams,
        count: activities.length,
        total
      });

      return {
        activities,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Failed to search activities', {
        searchParams,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Delete old activities (cleanup)
   * @param {number} daysToKeep - Number of days to keep activities
   * @returns {Promise<number>} Number of deleted activities
   */
  async cleanupOldActivities(daysToKeep = 90) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const deletedCount = await ActivityLog.destroy({
        where: {
          createdAt: {
            [Op.lt]: cutoffDate
          }
        }
      });

      logger.info('Cleaned up old activities', {
        daysToKeep,
        cutoffDate,
        deletedCount
      });

      // Clear all activity caches after cleanup
      await this.clearAllActivityCaches();

      return deletedCount;
    } catch (error) {
      logger.error('Failed to cleanup old activities', {
        daysToKeep,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get activity by ID
   * @param {string} activityId - Activity ID
   * @returns {Promise<Object>} Activity log
   */
  async getActivityById(activityId) {
    try {
      const activity = await ActivityLog.findByPk(activityId, {
        include: [
          {
            association: 'user',
            attributes: ['id',

}}}}}]])