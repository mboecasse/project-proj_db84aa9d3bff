// File: src/middleware/projectAuth.js
// Generated: 2025-10-16 14:39:53 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_03mi0l2th2dl


const TeamMember = require('../models/TeamMember');


const logger = require('../utils/logger');

const { USER_ROLES, ROLE_HIERARCHY } = require('../config/constants');

/**
 * Redis client for caching project membership
 * Import from Redis config if available, otherwise null
 */

let redisClient = null;
try {
  redisClient = require('../config/redis');
} catch (error) {
  logger.warn('Redis client not available, caching disabled for project auth');
}

/**
 * Cache TTL for project membership (5 minutes)
 */


const CACHE_TTL = 300;

/**
 * Get cache key for project membership
 */


const getCacheKey = (projectId, userId) => {
  return `project:membership:${projectId}:${userId}`;
};

/**
 * Get project membership from cache or database
 */


const getProjectMembership = async (projectId, userId) => {
  const cacheKey = getCacheKey(projectId, userId);

  // Try cache first
  if (redisClient) {
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        logger.debug('Project membership cache hit', { projectId, userId });
        return JSON.parse(cached);
      }
    } catch (error) {
      logger.warn('Redis cache read failed', { error: error.message });
    }
  }

  // Query database
  try {
    const membership = await TeamMember.findOne({
      where: {
        projectId,
        userId,
        status: 'active'
      },
      include: ['project', 'user']
    });

    // Cache result
    if (redisClient && membership) {
      try {
        await redisClient.setex(
          cacheKey,
          CACHE_TTL,
          JSON.stringify(membership)
        );
        logger.debug('Project membership cached', { projectId, userId });
      } catch (error) {
        logger.warn('Redis cache write failed', { error: error.message });
      }
    }

    return membership;
  } catch (error) {
    logger.error('Failed to query project membership', {
      projectId,
      userId,
      error: error.message
    });
    throw error;
  }
};

/**
 * Check if user role meets minimum required role
 */


const hasRequiredRole = (userRole, minRole) => {
  const userLevel = ROLE_HIERARCHY[userRole] || 0;
  const minLevel = ROLE_HIERARCHY[minRole] || 0;
  return userLevel >= minLevel;
};

/**
 * Extract project ID from request
 */


const extractProjectId = (req) => {
  return req.params.projectId || req.body.projectId || req.query.projectId;
};

/**
 * Authenticate middleware - verifies user is authenticated
 */


const authenticate = (req, res, next) => {
  if (!req.user || !req.userId) {
    logger.warn('Authentication required', { path: req.path });
    return res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
  }
  next();
};

/**
 * Authorize middleware - checks basic authorization
 */


const authorize = (requiredRole) => {
  return (req, res, next) => {
    if (!req.user || !req.userId) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    if (requiredRole && req.user.role) {
      if (!hasRequiredRole(req.user.role, requiredRole)) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions'
        });
      }
    }

    next();
  };
};

/**
 * Main factory function for project access middleware
 *
 * @param {string} minRole - Minimum required role (from USER_ROLES)
 * @returns {Function} Express middleware
 */


const requireAuth = (minRole = USER_ROLES.MEMBER) => {
  return async (req, res, next) => {
    try {
      // Verify user is authenticated
      if (!req.user || !req.userId) {
        logger.warn('Unauthorized project access attempt - no user', {
          path: req.path
        });
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      // Extract project ID
      const projectId = extractProjectId(req);
      if (!projectId) {
        logger.warn('Project access attempt without project ID', {
          userId: req.userId,
          path: req.path
        });
        return res.status(400).json({
          success: false,
          error: 'Project ID required'
        });
      }

      // Get membership
      const membership = await getProjectMembership(projectId, req.userId);

      if (!membership) {
        logger.warn('Project access denied - not a member', {
          projectId,
          userId: req.userId
        });
        return res.status(403).json({
          success: false,
          error: 'Access denied - not a project member'
        });
      }

      // Check role permission
      if (!hasRequiredRole(membership.role, minRole)) {
        logger.warn('Project access denied - insufficient role', {
          projectId,
          userId: req.userId,
          userRole: membership.role,
          requiredRole: minRole
        });
        return res.status(403).json({
          success: false,
          error: `Access denied - requires ${minRole} role or higher`
        });
      }

      // Attach to request
      req.project = membership.project;
      req.membership = membership;
      req.permissions = {
        role: membership.role,
        canEdit: hasRequiredRole(membership.role, USER_ROLES.MEMBER),
        canManage: hasRequiredRole(membership.role, USER_ROLES.ADMIN),
        isOwner: membership.role === USER_ROLES.OWNER
      };

      logger.info('Project access granted', {
        projectId,
        userId: req.userId,
        role: membership.role
      });

      next();
    } catch (error) {
      logger.error('Project authorization error', {
        error: error.message,
        userId: req.userId,
        projectId: extractProjectId(req)
      });
      next(error);
    }
  };
};

/**
 * Non-blocking middleware that checks project access
 * Sets req.hasAccess boolean without blocking request
 */


const checkProjectAccess = async (req, res, next) => {
  try {
    req.hasAccess = false;
    req.projectRole = null;

    if (!req.user || !req.userId) {
      return next();
    }

    const projectId = extractProjectId(req);
    if (!projectId) {
      return next();
    }

    const membership = await getProjectMembership(projectId, req.userId);

    if (membership) {
      req.hasAccess = true;
      req.projectRole = membership.role;
      req.project = membership.project;
      req.membership = membership;
      req.permissions = {
        role: membership.role,
        canEdit: hasRequiredRole(membership.role, USER_ROLES.MEMBER),
        canManage: hasRequiredRole(membership.role, USER_ROLES.ADMIN),
        isOwner: membership.role === USER_ROLES.OWNER
      };
    }

    next();
  } catch (error) {
    logger.error('Error checking project access', {
      error: error.message,
      userId: req.userId
    });
    // Don't block request on error
    req.hasAccess = false;
    next();
  }
};

/**
 * Shorthand middleware for member access
 */


const requireProjectMember = requireAuth(USER_ROLES.MEMBER);

/**
 * Middleware requiring admin or owner role
 */


const requireProjectAdmin = requireAuth(USER_ROLES.ADMIN);

/**
 * Middleware requiring owner role only
 */


const requireProjectOwner = requireAuth(USER_ROLES.OWNER);

/**
 * Invalidate project membership cache
 */


const invalidateProjectCache = async (projectId, userId) => {
  if (!redisClient) return;

  const cacheKey = getCacheKey(projectId, userId);
  try {
    await redisClient.del(cacheKey);
    logger.debug('Project membership cache invalidated', { projectId, userId });
  } catch (error) {
    logger.warn('Failed to invalidate project cache', {
      error: error.message,
      projectId,
      userId
    });
  }
};

/**
 * Invalidate all project caches for a user
 */


const invalidateUserProjectCaches = async (userId) => {
  if (!redisClient) return;

  try {
    const pattern = `project:membership:*:${userId}`;
    const keys = await redisClient.keys(pattern);

    if (keys.length > 0) {
      await redisClient.del(...keys);
      logger.debug('User project caches invalidated', {
        userId,
        count: keys.length
      });
    }
  } catch (error) {
    logger.warn('Failed to invalidate user project caches', {
      error: error.message,
      userId
    });
  }
};

module.exports = {
  authenticate,
  authorize,
  requireAuth,
  requireProjectMember,
  requireProjectAdmin,
  requireProjectOwner,
  checkProjectAccess,
  invalidateProjectCache,
  invalidateUserProjectCaches
};
