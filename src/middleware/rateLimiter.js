// File: src/middleware/rateLimiter.js
// Generated: 2025-10-16 14:30:27 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_f6l41cngnnl3


const RedisStore = require('rate-limit-redis');


const logger = require('../utils/logger');


const rateLimit = require('express-rate-limit');


const redisService = require('../services/redis.service');

/**
 * Rate limiter configuration
 */


const rateLimiterConfig = {
  anonymous: { points: 20, duration: 60, blockDuration: 300 },
  authenticated: { points: 100, duration: 60, blockDuration: 180 },
  authEndpoints: { points: 5, duration: 300, blockDuration: 900 },
  writeOperations: { points: 50, duration: 60, blockDuration: 120 }
};

/**
 * Create Redis store for rate limiting
 */


const createRedisStore = () => {
  try {
    const client = redisService.getClient();
    return new RedisStore({
      client: client,
      prefix: 'rl:',
      sendCommand: (...args) => client.call(...args)
    });
  } catch (error) {
    logger.error('Failed to create Redis store for rate limiter', { error: error.message });
    return undefined;
  }
};

/**
 * Get trusted IP address from request with validation
 */


const getTrustedIp = (req) => {
  // Check X-Forwarded-For header (set by proxies)
  const forwardedFor = req.headers['x-forwarded-for'];
  if (forwardedFor) {
    // Take the first IP in the chain (client IP)
    const ips = forwardedFor.split(',').map(ip => ip.trim());
    return ips[0];
  }

  // Check X-Real-IP header (set by some proxies/load balancers)
  const realIp = req.headers['x-real-ip'];
  if (realIp) {
    return realIp.trim();
  }

  // Fall back to req.ip (Express's built-in IP detection)
  if (req.ip) {
    return req.ip;
  }

  // Last resort: socket remote address
  if (req.socket && req.socket.remoteAddress) {
    return req.socket.remoteAddress;
  }

  return 'unknown';
};

/**
 * Custom key generator that uses user ID for authenticated requests
 */


const keyGenerator = (req) => {
  if (req.userId || (req.user && req.user._id)) {
    const userId = req.userId || req.user._id;
    return `user:${userId}`;
  }
  return getTrustedIp(req);
};

/**
 * Custom handler for rate limit exceeded
 */


const rateLimitHandler = (req, res) => {
  logger.warn('Rate limit exceeded', {
    ip: getTrustedIp(req),
    userId: req.userId || (req.user && req.user._id) || 'anonymous',
    path: req.path,
    method: req.method
  });

  res.status(429).json({
    success: false,
    error: 'Too many requests, please try again later',
    retryAfter: res.getHeader('Retry-After')
  });
};

/**
 * Skip rate limiting for successful requests (optional)
 */


const skipSuccessfulRequests = (req, res) => {
  return res.statusCode < 400;
};

/**
 * Anonymous user rate limiter (IP-based)
 * 20 requests per minute
 */


const anonymousLimiter = rateLimit({
  windowMs: rateLimiterConfig.anonymous.duration * 1000,
  max: rateLimiterConfig.anonymous.points,
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore(),
  keyGenerator: (req) => getTrustedIp(req),
  handler: rateLimitHandler,
  skip: (req) => !!(req.userId || (req.user && req.user._id)),
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again later'
  }
});

/**
 * Authenticated user rate limiter (user-based)
 * 100 requests per minute
 */


const authenticatedLimiter = rateLimit({
  windowMs: rateLimiterConfig.authenticated.duration * 1000,
  max: rateLimiterConfig.authenticated.points,
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore(),
  keyGenerator: keyGenerator,
  handler: rateLimitHandler,
  skip: (req) => !(req.userId || (req.user && req.user._id)),
  message: {
    success: false,
    error: 'Too many requests, please try again later'
  }
});

/**
 * Authentication endpoints rate limiter (stricter)
 * 5 requests per 5 minutes
 */


const authEndpointsLimiter = rateLimit({
  windowMs: rateLimiterConfig.authEndpoints.duration * 1000,
  max: rateLimiterConfig.authEndpoints.points,
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore(),
  keyGenerator: (req) => getTrustedIp(req),
  handler: rateLimitHandler,
  skipSuccessfulRequests: false,
  message: {
    success: false,
    error: 'Too many authentication attempts, please try again later'
  }
});

/**
 * Write operations rate limiter (POST, PUT, DELETE)
 * 50 requests per minute
 */


const writeOperationsLimiter = rateLimit({
  windowMs: rateLimiterConfig.writeOperations.duration * 1000,
  max: rateLimiterConfig.writeOperations.points,
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore(),
  keyGenerator: keyGenerator,
  handler: rateLimitHandler,
  skip: (req) => !['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method),
  message: {
    success: false,
    error: 'Too many write operations, please try again later'
  }
});

/**
 * Combined rate limiter that applies different limits based on authentication
 */


const combinedLimiter = (req, res, next) => {
  const isAuthenticated = !!(req.userId || (req.user && req.user._id));

  if (isAuthenticated) {
    return authenticatedLimiter(req, res, next);
  } else {
    return anonymousLimiter(req, res, next);
  }
};

/**
 * Create custom rate limiter with specific configuration
 */


const createCustomLimiter = (options = {}) => {
  const defaultOptions = {
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    store: createRedisStore(),
    keyGenerator: keyGenerator,
    handler: rateLimitHandler
  };

  const limiterOptions = { ...defaultOptions, ...options };

  return rateLimit(limiterOptions);
};

/**
 * Rate limiter for WebSocket connections
 */


const wsRateLimiter = async (identifier, maxConnections = 10, windowMs = 60000) => {
  try {
    const client = redisService.getClient();
    const key = `ws:${identifier}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    await client.zRemRangeByScore(key, 0, windowStart);

    const count = await client.zCard(key);

    if (count >= maxConnections) {
      logger.warn('WebSocket rate limit exceeded', { identifier, count });
      return false;
    }

    await client.zAdd(key, { score: now, value: `${now}` });
    await client.expire(key, Math.ceil(windowMs / 1000));

    return true;
  } catch (error) {
    logger.error('WebSocket rate limiter error', { error: error.message, identifier });
    return true;
  }
};

/**
 * Reset rate limit for a specific key
 */


const resetRateLimit = async (key) => {
  try {
    const client = redisService.getClient();
    await client.del(`rl:${key}`);
    logger.info('Rate limit reset', { key });
    return true;
  } catch (error) {
    logger.error('Failed to reset rate limit', { error: error.message, key });
    return false;
  }
};

/**
 * Get rate limit info for a specific key
 */


const getRateLimitInfo = async (key) => {
  try {
    const client = redisService.getClient();
    const value = await client.get(`rl:${key}`);

    if (!value) {
      return { remaining: null, reset: null };
    }

    const data = JSON.parse(value);
    return {
      remaining: data.remaining || 0,
      reset: data.reset || null,
      total: data.total || 0
    };
  } catch (error) {
    logger.error('Failed to get rate limit info', { error: error.message, key });
    return { remaining: null, reset: null };
  }
};

module.exports = {
  anonymousLimiter,
  authenticatedLimiter,
  authEndpointsLimiter,
  writeOperationsLimiter,
  combinedLimiter,
  createCustomLimiter,
  wsRateLimiter,
  resetRateLimit,
  getRateLimitInfo,
  rateLimiterConfig
};
