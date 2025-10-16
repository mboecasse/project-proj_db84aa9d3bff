// File: src/models/ActivityLog.js
// Generated: 2025-10-16 14:30:03 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_235128chtt3y


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');


const prisma = new PrismaClient();

/**
 * ActivityLog Model
 * Tracks all user actions in the system for audit and compliance purposes
 * Logs are immutable (write-only, no updates or deletes except admin purge)
 */

/**
 * Action types enumeration
 */


const ACTION_TYPES = {
  // Authentication actions
  USER_LOGIN: 'USER_LOGIN',
  USER_LOGOUT: 'USER_LOGOUT',
  USER_REGISTERED: 'USER_REGISTERED',

  // Project actions
  PROJECT_CREATED: 'PROJECT_CREATED',
  PROJECT_UPDATED: 'PROJECT_UPDATED',
  PROJECT_DELETED: 'PROJECT_DELETED',

  // Task actions
  TASK_CREATED: 'TASK_CREATED',
  TASK_UPDATED: 'TASK_UPDATED',
  TASK_DELETED: 'TASK_DELETED',
  TASK_STATUS_CHANGED: 'TASK_STATUS_CHANGED',
  TASK_ASSIGNED: 'TASK_ASSIGNED',

  // Comment actions
  COMMENT_ADDED: 'COMMENT_ADDED',
  COMMENT_UPDATED: 'COMMENT_UPDATED',
  COMMENT_DELETED: 'COMMENT_DELETED',

  // Team actions
  TEAM_MEMBER_ADDED: 'TEAM_MEMBER_ADDED',
  TEAM_MEMBER_REMOVED: 'TEAM_MEMBER_REMOVED'
};

/**
 * Entity types enumeration
 */


const ENTITY_TYPES = {
  USER: 'USER',
  PROJECT: 'PROJECT',
  TASK: 'TASK',
  COMMENT: 'COMMENT',
  TEAM: 'TEAM'
};

/**
 * Validate user ID
 * @param {string} userId - User ID to validate
 * @throws {Error} If userId is invalid
 */


const validateUserId = (userId) => {
  if (!userId || typeof userId !== 'string') {
    throw new Error('Invalid userId: must be a non-empty string');
  }

  // Check for basic injection patterns
  if (userId.includes('<') || userId.includes('>') || userId.includes('script') || userId.includes('--')) {
    throw new Error('Invalid userId: contains potentially malicious characters');
  }

  // Validate format (assuming UUID or similar alphanumeric format)
  if (!/^[a-zA-Z0-9_-]+$/.test(userId)) {
    throw new Error('Invalid userId: must contain only alphanumeric characters, hyphens, and underscores');
  }

  // Check reasonable length
  if (userId.length > 100) {
    throw new Error('Invalid userId: exceeds maximum length');
  }
};

/**
 * Sanitize metadata to remove sensitive information
 * @param {object} metadata - Raw metadata object
 * @returns {object} Sanitized metadata
 */


const sanitizeMetadata = (metadata) => {
  if (!metadata || typeof metadata !== 'object') {
    return {};
  }

  const sanitized = { ...metadata };
  const sensitiveKeys = ['password', 'token', 'secret', 'apiKey', 'accessToken', 'refreshToken', 'creditCard', 'ssn', 'privateKey'];

  // Recursively remove sensitive keys
  const removeSensitiveData = (obj) => {
    if (!obj || typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => removeSensitiveData(item));
    }

    const cleaned = {};
    for (const [key, value] of Object.entries(obj)) {
      const lowerKey = key.toLowerCase();
      const isSensitive = sensitiveKeys.some(sensitiveKey =>
        lowerKey.includes(sensitiveKey.toLowerCase())
      );

      if (isSensitive) {
        cleaned[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        cleaned[key] = removeSensitiveData(value);
      } else {
        cleaned[key] = value;
      }
    }
    return cleaned;
  };

  return removeSensitiveData(sanitized);
};

/**
 * Log an activity action
 * @param {string} userId - ID of the user performing the action
 * @param {string} actionType - Type of action (from ACTION_TYPES)
 * @param {string|null} entityType - Type of entity affected (from ENTITY_TYPES)
 * @param {string|null} entityId - ID of the affected entity
 * @param {object} metadata - Additional action-specific data
 * @param {string|null} ipAddress - IP address of the user
 * @param {string|null} userAgent - User agent string
 * @returns {Promise<object>} Created activity log entry
 */


const log = async (userId, actionType, entityType = null, entityId = null, metadata = {}, ipAddress = null, userAgent = null) => {
  try {
    // Validate user ID
    validateUserId(userId);

    // Validate action type
    if (!Object.values(ACTION_TYPES).includes(actionType)) {
      logger.warn('Invalid action type attempted', { actionType, userId });
      throw new Error(`Invalid action type: ${actionType}`);
    }

    // Validate entity type if provided
    if (entityType && !Object.values(ENTITY_TYPES).includes(entityType)) {
      logger.warn('Invalid entity type attempted', { entityType, userId });
      throw new Error(`Invalid entity type: ${entityType}`);
    }

    // Sanitize metadata to prevent logging sensitive data
    const sanitizedMetadata = sanitizeMetadata(metadata);

    const activityLog = await prisma.activityLog.create({
      data: {
        userId,
        actionType,
        entityType,
        entityId,
        metadata: sanitizedMetadata,
        ipAddress: ipAddress ? ipAddress.substring(0, 45) : null, // Truncate for IPv6
        userAgent: userAgent ? userAgent.substring(0, 500) : null // Limit length
      }
    });

    logger.debug('Activity logged', {
      logId: activityLog.id,
      userId,
      actionType,
      entityType,
      entityId
    });

    return activityLog;
  } catch (error) {
    // Log the error but don't throw - logging failures shouldn't break main operations
    logger.error('Failed to log activity', {
      error: error.message,
      userId,
      actionType,
      entityType,
      entityId
    });
    // Return null to indicate logging failure without disrupting the main operation
    return null;
  }
};

/**
 * Get activity logs by user
 * @param {string} userId - User ID
 * @param {number} limit - Maximum number of records to return
 * @param {number} offset - Number of records to skip
 * @returns {Promise<Array>} Array of activity logs
 */


const getByUser = async (userId, limit = 50, offset = 0) => {
  try {
    validateUserId(userId);

    const logs = await prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      }
    });

    logger.debug('Retrieved activity logs by user', { userId, count: logs.length });

    return logs;
  } catch (error) {
    logger.error('Failed to retrieve activity logs by user', {
      error: error.message,
      userId
    });
    throw error;
  }
};

/**
 * Get activity logs by entity
 * @param {string} entityType - Type of entity
 * @param {string} entityId - Entity ID
 * @returns {Promise<Array>} Array of activity logs
 */


const getByEntity = async (entityType, entityId) => {
  try {
    if (!Object.values(ENTITY_TYPES).includes(entityType)) {
      throw new Error(`Invalid entity type: ${entityType}`);
    }

    const logs = await prisma.activityLog.findMany({
      where: {
        entityType,
        entityId
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            username: true
          }
        }
      }
    });

    logger.debug('Retrieved activity logs by entity', {
      entityType,
      entityId,
      count: logs.length
    });

    return logs;
  } catch (error) {
    logger.error('Failed to retrieve activity logs by entity', {
      error: error.message,
      entityType,
      entityId
    });
    throw error;
  }
};

/**
 * Get activity logs by action type
 * @param {string} actionType - Action type
 * @param {Date|null} startDate - Start date for filtering
 * @param {Date|null} endDate - End date for filtering
 * @returns {Promise<Array>} Array of activity logs
 */


const getByActionType = async (actionType, startDate = null, endDate = null) => {
  try {
    if (!Object.values(ACTION_TYPES).includes(actionType)) {
      throw new Error(`Invalid action type: ${actionType}`);
    }

    const where = { actionType };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    const logs = await prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            username: true
          }
        }
      }
    });

    logger.debug('Retrieved activity logs by action type', {
      actionType,
      count: logs.length
    });

    return logs;
  } catch (error) {
    logger.error('Failed to retrieve activity logs by action type', {
      error: error.message,
      actionType
    });
    throw error;
  }
};

/**
 * Get audit trail with flexible filtering
 * @param {object} filters - Filter criteria
 * @param {string} filters.userId - User ID
 * @param {string} filters.actionType - Action type
 * @param {string} filters.entityType - Entity type
 * @param {string} filters.entityId - Entity ID
 * @param {Date} filters.startDate - Start date
 * @param {Date} filters.endDate - End date
 * @param {number} filters.limit - Maximum records
 * @param {number} filters.offset - Records to skip
 * @returns {Promise<object>} Object with rows and count
 */


const getAuditTrail = async (filters = {}) => {
  try {
    const {
      userId,
      actionType,
      entityType,
      entityId,
      startDate,
      endDate,
      limit = 100,
      offset = 0
    } = filters;

    const where = {};

    if (userId) {
      validateUserId(userId);
      where.userId = userId;
    }

    if (actionType) {
      if (!Object.values(ACTION_TYPES).includes(actionType)) {
        throw new Error(`Invalid action type: ${actionType}`);
      }
      where.actionType = actionType;
    }

    if (entityType) {
      if (!Object.values(ENTITY_TYPES).includes(entityType)) {
        throw new Error(`Invalid entity type: ${entityType}`);
      }
      where.entityType = entityType;
    }

    if (entityId) {
      where.entityId = entityId;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    const [rows, count] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true
            }
          }
        }
      }),
      prisma.activityLog.count({ where })
    ]);

    logger.debug('Retrieved audit trail', {
      filters,
      count: rows.length,
      total: count
    });

    return { rows, count };
  } catch (error) {
    logger.error('Failed to retrieve audit trail', {
      error: error.message,
      filters
    });
    throw error;
  }
};

/**
 * Get activity logs for a specific project (includes project and task actions)
 * @param {string} projectId - Project ID
 * @param {number} limit - Maximum records
 * @param {number} offset - Records to skip
 * @returns {Promise<Array>} Array of activity logs
 */


const getProjectAuditTrail = async (projectId, limit = 100, offset = 0) => {
  try {
    const logs = await prisma.activityLog.findMany({
      where: {
        OR: [
          {
            entityType: ENTITY_TYPES.PROJECT,
            entityId: projectId
          },
          {
            entityType: ENTITY_TYPES.TASK,
            metadata: {
              path: ['projectId'],
              equals: projectId
            }
          }
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        user: {
          select: {
            id: true,
            username: true
          }
        }
      }
    });

    logger.debug('Retrieved project audit trail', {
      projectId,
      count: logs.length
    });

    return logs;
  } catch (error) {
    logger.error('Failed to retrieve project audit trail', {
      error: error.message,
      projectId
    });
    throw error;
  }
};

/**
 * Archive old activity logs (for data retention compliance)
 * @param {Date} beforeDate - Archive logs created before this date
 * @returns {Promise<number>} Number of archived logs
 */


const archiveOldLogs = async (beforeDate) => {
  try {
    const result = await prisma.activityLog.deleteMany({
      where: {
        createdAt: {
          lt: new Date(beforeDate)
        }
      }
    });

    logger.info('Archived old activity logs', {
      beforeDate,
      count: result.count
    });

    return result.count;
  } catch (error) {
    logger.error('Failed to archive old activity logs', {
      error: error.message,
      beforeDate
    });
    throw error;
  }
};

/**
 * Get activity statistics for a user
 * @param {string} userId - User ID
 * @param {Date|null} startDate - Start date for filtering
 * @param {Date|null} endDate - End date for filtering
 * @returns {Promise<object>} Statistics object
 */


const getUserStats = async (userId, startDate = null, endDate = null) => {
  try {
    validateUserId(userId);

    const where = { userId };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);

}}}}