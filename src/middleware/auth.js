// File: src/middleware/auth.js
// Generated: 2025-10-16 14:40:09 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_f3mo7bpdu7cg


const Jwt = require('../utils/jwt');


const logger = require('../utils/logger');

/**
 * Authentication middleware - Verifies JWT token and attaches user to request
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */


const authenticate = async (req, res, next) => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn('Authentication failed: No token provided', {
        ip: req.ip,
        path: req.path
      });
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please provide a valid token.'
      });
    }

    // Extract token (remove 'Bearer ' prefix)
    const token = authHeader.substring(7);

    if (!token) {
      logger.warn('Authentication failed: Empty token', {
        ip: req.ip,
        path: req.path
      });
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Token is missing.'
      });
    }

    // Verify token
    const decoded = Jwt.verify(token);

    if (!decoded) {
      logger.warn('Authentication failed: Invalid token', {
        ip: req.ip,
        path: req.path
      });
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token. Please login again.'
      });
    }

    // Check if user is active (if provided in token)
    if (decoded.isActive === false) {
      logger.warn('Authentication failed: Inactive user', {
        userId: decoded.id,
        ip: req.ip,
        path: req.path
      });
      return res.status(403).json({
        success: false,
        error: 'Account is inactive. Please contact support.'
      });
    }

    // Attach user info to request object
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      teamIds: Array.isArray(decoded.teamIds) ? decoded.teamIds.map(id => parseInt(id, 10)).filter(id => !isNaN(id)) : [],
      isActive: decoded.isActive !== false
    };

    // Store original token for potential blacklisting on logout
    req.token = token;

    logger.debug('User authenticated successfully', {
      userId: decoded.id,
      role: decoded.role,
      path: req.path
    });

    next();
  } catch (error) {
    logger.error('Authentication middleware error', {
      error: error.message,
      stack: error.stack,
      ip: req.ip,
      path: req.path
    });

    // Handle specific JWT errors
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Token has expired. Please login again.'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid token. Please login again.'
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Authentication failed. Please try again.'
    });
  }
};

/**
 * Authorization middleware - Checks if user has required role
 * @param {...string} allowedRoles - Roles that are allowed to access the route
 * @returns {Function} Express middleware function
 */


const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        logger.warn('Authorization failed: No user in request', {
          ip: req.ip,
          path: req.path
        });
        return res.status(401).json({
          success: false,
          error: 'Authentication required.'
        });
      }

      const userRole = req.user.role;

      if (!allowedRoles.includes(userRole)) {
        logger.warn('Authorization failed: Insufficient permissions', {
          userId: req.user.id,
          userRole: userRole,
          requiredRoles: allowedRoles,
          path: req.path
        });
        return res.status(403).json({
          success: false,
          error: 'You do not have permission to access this resource.'
        });
      }

      logger.debug('User authorized successfully', {
        userId: req.user.id,
        role: userRole,
        path: req.path
      });

      next();
    } catch (error) {
      logger.error('Authorization middleware error', {
        error: error.message,
        stack: error.stack,
        userId: req.user?.id,
        ip: req.ip,
        path: req.path
      });

      return res.status(500).json({
        success: false,
        error: 'Authorization check failed. Please try again.'
      });
    }
  };
};

/**
 * Require authentication middleware - Alias for authenticate
 * Used for routes that require user to be logged in
 */


const requireAuth = authenticate;

/**
 * Optional authentication middleware - Attaches user if token is valid, but doesn't require it
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */


const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // If no token provided, continue without authentication
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.substring(7);

    if (!token) {
      return next();
    }

    // Try to verify token
    const decoded = Jwt.verify(token);

    if (decoded && decoded.isActive !== false) {
      req.user = {
        id: decoded.id,
        email: decoded.email,
        role: decoded.role,
        teamIds: Array.isArray(decoded.teamIds) ? decoded.teamIds.map(id => parseInt(id, 10)).filter(id => !isNaN(id)) : [],
        isActive: decoded.isActive !== false
      };
      req.token = token;

      logger.debug('Optional auth: User authenticated', {
        userId: decoded.id,
        path: req.path
      });
    }

    next();
  } catch (error) {
    // Log error but continue without authentication
    logger.debug('Optional auth: Token verification failed', {
      error: error.message,
      path: req.path
    });
    next();
  }
};

/**
 * Team member authorization - Checks if user is member of specified team
 * @param {string} teamIdParam - Name of the request parameter containing team ID
 * @returns {Function} Express middleware function
 */


const authorizeTeamMember = (teamIdParam = 'teamId') => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        logger.warn('Team authorization failed: No user in request', {
          ip: req.ip,
          path: req.path
        });
        return res.status(401).json({
          success: false,
          error: 'Authentication required.'
        });
      }

      const teamIdRaw = req.params[teamIdParam] || req.query[teamIdParam] || req.body[teamIdParam];

      if (teamIdRaw === undefined || teamIdRaw === null || teamIdRaw === '') {
        logger.warn('Team authorization failed: No team ID provided', {
          userId: req.user.id,
          path: req.path
        });
        return res.status(400).json({
          success: false,
          error: 'Team ID is required.'
        });
      }

      const teamId = parseInt(teamIdRaw, 10);

      if (isNaN(teamId) || teamId <= 0) {
        logger.warn('Team authorization failed: Invalid team ID', {
          userId: req.user.id,
          teamIdRaw: teamIdRaw,
          path: req.path
        });
        return res.status(400).json({
          success: false,
          error: 'Invalid team ID.'
        });
      }

      // Admins have access to all teams
      if (req.user.role === 'admin') {
        return next();
      }

      // Check if user is member of the team
      if (!req.user.teamIds.includes(teamId)) {
        logger.warn('Team authorization failed: User not in team', {
          userId: req.user.id,
          teamId: teamId,
          userTeams: req.user.teamIds,
          path: req.path
        });
        return res.status(403).json({
          success: false,
          error: 'You do not have access to this team.'
        });
      }

      logger.debug('Team member authorized successfully', {
        userId: req.user.id,
        teamId: teamId,
        path: req.path
      });

      next();
    } catch (error) {
      logger.error('Team authorization middleware error', {
        error: error.message,
        stack: error.stack,
        userId: req.user?.id,
        ip: req.ip,
        path: req.path
      });

      return res.status(500).json({
        success: false,
        error: 'Authorization check failed. Please try again.'
      });
    }
  };
};

module.exports = {
  authenticate,
  authorize,
  requireAuth,
  optionalAuth,
  authorizeTeamMember
};
