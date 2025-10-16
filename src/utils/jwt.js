// File: src/utils/jwt.js
// Generated: 2025-10-16 14:29:52 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_snv1oy8071wz


const jwt = require('jsonwebtoken');


const logger = require('./logger');

/**
 * Custom error for expired tokens
 */
class TokenExpiredError extends Error {
  constructor(message = 'Token has expired') {
    super(message);
    this.name = 'TokenExpiredError';
    this.statusCode = 401;
  }
}

/**
 * Custom error for invalid tokens
 */
class InvalidTokenError extends Error {
  constructor(message = 'Invalid token') {
    super(message);
    this.name = 'InvalidTokenError';
    this.statusCode = 401;
  }
}

/**
 * Generate access token for authenticated user
 *
 * @param {Object} payload - Token payload
 * @param {string} payload.userId - User ID
 * @param {string} payload.email - User email
 * @param {string} payload.role - User role
 * @returns {string} JWT access token
 * @throws {Error} If token generation fails
 */


const generateAccessToken = (payload) => {
  try {
    const { userId, email, role } = payload;

    if (!userId || !email) {
      throw new Error('userId and email are required for access token');
    }

    const tokenPayload = {
      userId,
      email,
      role: role || 'user'
    };

    const secret = process.env.JWT_ACCESS_SECRET;
    const expiry = process.env.JWT_ACCESS_EXPIRY || '15m';

    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET is not defined in environment variables');
    }

    const token = jwt.sign(tokenPayload, secret, {
      expiresIn: expiry,
      algorithm: 'HS256'
    });

    logger.debug('Generated access token', { userId, expiry });

    return token;
  } catch (error) {
    logger.error('Failed to generate access token', {
      error: error.message,
      payload: { userId: payload?.userId, email: payload?.email }
    });
    throw error;
  }
};

/**
 * Generate refresh token for token renewal
 *
 * @param {Object} payload - Token payload
 * @param {string} payload.userId - User ID
 * @returns {string} JWT refresh token
 * @throws {Error} If token generation fails
 */


const generateRefreshToken = (payload) => {
  try {
    const { userId } = payload;

    if (!userId) {
      throw new Error('userId is required for refresh token');
    }

    const tokenPayload = {
      userId,
      tokenType: 'refresh'
    };

    const secret = process.env.JWT_REFRESH_SECRET;
    const expiry = process.env.JWT_REFRESH_EXPIRY || '7d';

    if (!secret) {
      throw new Error('JWT_REFRESH_SECRET is not defined in environment variables');
    }

    const token = jwt.sign(tokenPayload, secret, {
      expiresIn: expiry,
      algorithm: 'HS256'
    });

    logger.debug('Generated refresh token', { userId, expiry });

    return token;
  } catch (error) {
    logger.error('Failed to generate refresh token', {
      error: error.message,
      userId: payload?.userId
    });
    throw error;
  }
};

/**
 * Verify and decode access token
 *
 * @param {string} token - JWT access token
 * @param {Object} redisClient - Redis client for blacklist checking (optional)
 * @returns {Promise<Object>} Decoded token payload
 * @throws {TokenExpiredError} If token has expired
 * @throws {InvalidTokenError} If token is invalid or blacklisted
 */


const verifyAccessToken = async (token, redisClient = null) => {
  try {
    if (!token) {
      throw new InvalidTokenError('Token is required');
    }

    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET is not defined in environment variables');
    }

    // Check Redis blacklist if client provided
    if (redisClient) {
      try {
        const isBlacklisted = await redisClient.get(`blacklist:${token}`);
        if (isBlacklisted) {
          logger.warn('Attempted to use blacklisted access token');
          throw new InvalidTokenError('Token has been revoked');
        }
      } catch (redisError) {
        logger.error('Redis blacklist check failed', { error: redisError.message });
        // Continue verification even if Redis fails
      }
    }

    // Verify token
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256']
    });

    // Sanitize payload
    const sanitized = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      iat: decoded.iat,
      exp: decoded.exp
    };

    logger.debug('Verified access token', { userId: sanitized.userId });

    return sanitized;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      logger.warn('Access token expired');
      throw new TokenExpiredError('Access token has expired');
    }

    if (error.name === 'JsonWebTokenError') {
      logger.warn('Invalid access token', { error: error.message });
      throw new InvalidTokenError('Invalid access token');
    }

    logger.error('Failed to verify access token', { error: error.message });
    throw error;
  }
};

/**
 * Verify and decode refresh token
 *
 * @param {string} token - JWT refresh token
 * @param {Object} redisClient - Redis client for blacklist checking (optional)
 * @returns {Promise<Object>} Decoded token payload
 * @throws {TokenExpiredError} If token has expired
 * @throws {InvalidTokenError} If token is invalid, blacklisted, or not a refresh token
 */


const verifyRefreshToken = async (token, redisClient = null) => {
  try {
    if (!token) {
      throw new InvalidTokenError('Token is required');
    }

    const secret = process.env.JWT_REFRESH_SECRET;

    if (!secret) {
      throw new Error('JWT_REFRESH_SECRET is not defined in environment variables');
    }

    // Check Redis blacklist if client provided
    if (redisClient) {
      try {
        const isBlacklisted = await redisClient.get(`blacklist:${token}`);
        if (isBlacklisted) {
          logger.warn('Attempted to use blacklisted refresh token');
          throw new InvalidTokenError('Token has been revoked');
        }
      } catch (redisError) {
        logger.error('Redis blacklist check failed', { error: redisError.message });
        // Continue verification even if Redis fails
      }
    }

    // Verify token
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256']
    });

    // Validate token type
    if (decoded.tokenType !== 'refresh') {
      logger.warn('Invalid token type for refresh token', { tokenType: decoded.tokenType });
      throw new InvalidTokenError('Token is not a refresh token');
    }

    // Sanitize payload
    const sanitized = {
      userId: decoded.userId,
      tokenType: decoded.tokenType,
      iat: decoded.iat,
      exp: decoded.exp
    };

    logger.debug('Verified refresh token', { userId: sanitized.userId });

    return sanitized;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      logger.warn('Refresh token expired');
      throw new TokenExpiredError('Refresh token has expired');
    }

    if (error.name === 'JsonWebTokenError') {
      logger.warn('Invalid refresh token', { error: error.message });
      throw new InvalidTokenError('Invalid refresh token');
    }

    logger.error('Failed to verify refresh token', { error: error.message });
    throw error;
  }
};

/**
 * Decode token without verification (for inspection only)
 *
 * @param {string} token - JWT token
 * @returns {Object|null} Decoded token payload or null if malformed
 */


const decodeToken = (token) => {
  try {
    if (!token) {
      return null;
    }

    const decoded = jwt.decode(token);

    if (!decoded) {
      logger.debug('Failed to decode token - malformed');
      return null;
    }

    return decoded;
  } catch (error) {
    logger.debug('Token decode error', { error: error.message });
    return null;
  }
};

/**
 * Extract token from Authorization header
 *
 * @param {string} authHeader - Authorization header value
 * @returns {string|null} Token string or null if not found
 */


const extractTokenFromHeader = (authHeader) => {
  try {
    if (!authHeader) {
      return null;
    }

    // Check for "Bearer <token>" format
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      return token.trim() || null;
    }

    // Check for direct token (no Bearer prefix)
    const trimmed = authHeader.trim();
    if (trimmed && !trimmed.includes(' ')) {
      return trimmed;
    }

    return null;
  } catch (error) {
    logger.debug('Failed to extract token from header', { error: error.message });
    return null;
  }
};

/**
 * Check if token is expired
 *
 * @param {string} token - JWT token
 * @returns {boolean} True if token is expired, false otherwise
 */


const isTokenExpired = (token) => {
  try {
    if (!token) {
      return true;
    }

    const decoded = jwt.decode(token);

    if (!decoded || !decoded.exp) {
      return true;
    }

    const currentTime = Math.floor(Date.now() / 1000);
    const isExpired = decoded.exp < currentTime;

    return isExpired;
  } catch (error) {
    logger.debug('Error checking token expiration', { error: error.message });
    return true;
  }
};

/**
 * Get token expiration time
 *
 * @param {string} token - JWT token
 * @returns {Date|null} Expiration date or null if invalid
 */


const getTokenExpiration = (token) => {
  try {
    const decoded = decodeToken(token);

    if (!decoded || !decoded.exp) {
      return null;
    }

    return new Date(decoded.exp * 1000);
  } catch (error) {
    logger.debug('Error getting token expiration', { error: error.message });
    return null;
  }
};

/**
 * Get time until token expiration in seconds
 *
 * @param {string} token - JWT token
 * @returns {number|null} Seconds until expiration or null if invalid/expired
 */


const getTimeUntilExpiration = (token) => {
  try {
    const decoded = decodeToken(token);

    if (!decoded || !decoded.exp) {
      return null;
    }

    const currentTime = Math.floor(Date.now() / 1000);
    const timeRemaining = decoded.exp - currentTime;

    return timeRemaining > 0 ? timeRemaining : 0;
  } catch (error) {
    logger.debug('Error calculating time until expiration', { error: error.message });
    return null;
  }
};


const Jwt = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  extractTokenFromHeader,
  isTokenExpired,
  getTokenExpiration,
  getTimeUntilExpiration,
  TokenExpiredError,
  InvalidTokenError
};

module.exports = Jwt;
