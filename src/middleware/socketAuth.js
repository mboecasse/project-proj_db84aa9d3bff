// File: src/middleware/socketAuth.js
// Generated: 2025-10-16 14:40:27 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_lv4gl6ic22b0


const Jwt = require('../utils/jwt');

/**
 * Socket.io authentication middleware
 * Verifies JWT token and attaches user information to socket
 *
 * @param {Object} socket - Socket.io socket instance
 * @param {Function} next - Callback to continue or reject connection
 */


const authenticate = async (socket, next) => {
  try {
    // Extract token from multiple possible sources (priority order)
    let token = null;

    // 1. Check auth object (preferred method)
    if (socket.handshake.auth && socket.handshake.auth.token) {
      token = socket.handshake.auth.token;
    }
    // 2. Check authorization header
    else if (socket.handshake.headers && socket.handshake.headers.authorization) {
      const authHeader = socket.handshake.headers.authorization;
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    // Reject if no token found
    if (!token) {
      const error = new Error('Authentication token required');
      error.data = {
        type: 'AUTH_ERROR',
        code: 'NO_TOKEN'
      };
      return next(error);
    }

    // Verify token (may throw errors for expired/invalid tokens)
    const decoded = Jwt.verifyToken(token);

    // Validate decoded token structure
    if (!decoded || typeof decoded !== 'object') {
      const error = new Error('Invalid authentication token');
      error.data = {
        type: 'AUTH_ERROR',
        code: 'INVALID_TOKEN'
      };
      return next(error);
    }

    // Validate required fields
    if (!decoded.userId || !decoded.email) {
      const error = new Error('Invalid token payload: missing required fields');
      error.data = {
        type: 'AUTH_ERROR',
        code: 'INVALID_TOKEN_PAYLOAD'
      };
      return next(error);
    }

    // Attach user information to socket
    socket.userId = decoded.userId;
    socket.userEmail = decoded.email;
    socket.user = {
      userId: decoded.userId,
      email: decoded.email,
      iat: decoded.iat,
      exp: decoded.exp
    };

    // Continue with connection
    next();

  } catch (error) {
    // Handle specific JWT errors
    if (error.name === 'TokenExpiredError') {
      const authError = new Error('Authentication token has expired');
      authError.data = {
        type: 'AUTH_ERROR',
        code: 'EXPIRED_TOKEN'
      };
      return next(authError);
    }

    if (error.name === 'JsonWebTokenError') {
      const authError = new Error('Invalid or malformed token');
      authError.data = {
        type: 'AUTH_ERROR',
        code: 'INVALID_TOKEN'
      };
      return next(authError);
    }

    // Handle general verification failures
    const authError = new Error('Token verification failed');
    authError.data = {
      type: 'AUTH_ERROR',
      code: 'VERIFICATION_FAILED'
    };
    return next(authError);
  }
};


const authorize = authenticate;


const requireAuth = authenticate;

module.exports = { authenticate, authorize, requireAuth };
