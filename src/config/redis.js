// File: src/config/redis.js
// Generated: 2025-10-16 14:30:47 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_dexv1zhj81gt


const Redis = require('ioredis');


const logger = require('../utils/logger');

/**
 * Redis Configuration
 * Provides Redis client with connection retry logic, error handling, and health checks
 */

// Redis configuration


const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT, 10) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB, 10) || 0,
  keyPrefix: process.env.REDIS_KEY_PREFIX || 'taskapp:',
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    logger.warn(`Redis connection retry attempt ${times}`, { delay });
    return delay;
  },
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  connectTimeout: 10000,
  lazyConnect: false,
  showFriendlyErrorStack: process.env.NODE_ENV === 'development'
};

// Create main Redis client


const redisClient = new Redis(redisConfig);

// Create separate pub/sub client for WebSocket notifications


const pubSubClient = new Redis({
  ...redisConfig,
  keyPrefix: '' // No prefix for pub/sub channels
});

// Connection event handlers for main client
redisClient.on('connect', () => {
  logger.info('Redis client connecting...', {
    host: redisConfig.host,
    port: redisConfig.port,
    db: redisConfig.db
  });
});

redisClient.on('ready', () => {
  logger.info('Redis client ready and connected', {
    host: redisConfig.host,
    port: redisConfig.port
  });
});

redisClient.on('error', (error) => {
  logger.error('Redis client error', {
    error: error.message,
    host: redisConfig.host,
    port: redisConfig.port
  });
});

redisClient.on('close', () => {
  logger.warn('Redis client connection closed');
});

redisClient.on('reconnecting', (delay) => {
  logger.info('Redis client reconnecting', { delay });
});

redisClient.on('end', () => {
  logger.warn('Redis client connection ended');
});

// Connection event handlers for pub/sub client
pubSubClient.on('connect', () => {
  logger.info('Redis pub/sub client connecting...');
});

pubSubClient.on('ready', () => {
  logger.info('Redis pub/sub client ready');
});

pubSubClient.on('error', (error) => {
  logger.error('Redis pub/sub client error', { error: error.message });
});

pubSubClient.on('close', () => {
  logger.warn('Redis pub/sub client connection closed');
});

/**
 * Health check function
 * @returns {Promise<boolean>} True if Redis is healthy
 */


const healthCheck = async () => {
  try {
    const result = await redisClient.ping();
    return result === 'PONG';
  } catch (error) {
    logger.error('Redis health check failed', { error: error.message });
    return false;
  }
};

/**
 * Graceful shutdown
 * @returns {Promise<void>}
 */


const shutdown = async () => {
  try {
    logger.info('Shutting down Redis clients...');

    await Promise.all([
      redisClient.quit(),
      pubSubClient.quit()
    ]);

    logger.info('Redis clients shut down successfully');
  } catch (error) {
    logger.error('Error during Redis shutdown', { error: error.message });

    // Force disconnect if graceful shutdown fails
    redisClient.disconnect();
    pubSubClient.disconnect();
  }
};

/**
 * Cache helper functions
 */


const cache = {
  /**
   * Get value from cache
   * @param {string} key - Cache key
   * @returns {Promise<any>} Parsed value or null
   */
  get: async (key) => {
    try {
      const value = await redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Cache get error', { key, error: error.message });
      return null;
    }
  },

  /**
   * Set value in cache
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} ttl - Time to live in seconds (optional)
   * @returns {Promise<boolean>} Success status
   */
  set: async (key, value, ttl = null) => {
    try {
      const serialized = JSON.stringify(value);

      if (ttl) {
        await redisClient.setex(key, ttl, serialized);
      } else {
        await redisClient.set(key, serialized);
      }

      return true;
    } catch (error) {
      logger.error('Cache set error', { key, error: error.message });
      return false;
    }
  },

  /**
   * Delete value from cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} Success status
   */
  del: async (key) => {
    try {
      await redisClient.del(key);
      return true;
    } catch (error) {
      logger.error('Cache delete error', { key, error: error.message });
      return false;
    }
  },

  /**
   * Delete multiple keys matching pattern
   * @param {string} pattern - Key pattern (e.g., 'user:*')
   * @returns {Promise<number>} Number of keys deleted
   */
  delPattern: async (pattern) => {
    try {
      const keys = await redisClient.keys(pattern);

      if (keys.length === 0) {
        return 0;
      }

      await redisClient.del(...keys);
      return keys.length;
    } catch (error) {
      logger.error('Cache delete pattern error', { pattern, error: error.message });
      return 0;
    }
  },

  /**
   * Check if key exists
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} True if key exists
   */
  exists: async (key) => {
    try {
      const result = await redisClient.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Cache exists error', { key, error: error.message });
      return false;
    }
  },

  /**
   * Set expiration on key
   * @param {string} key - Cache key
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>} Success status
   */
  expire: async (key, ttl) => {
    try {
      await redisClient.expire(key, ttl);
      return true;
    } catch (error) {
      logger.error('Cache expire error', { key, ttl, error: error.message });
      return false;
    }
  },

  /**
   * Increment value
   * @param {string} key - Cache key
   * @param {number} increment - Increment amount (default 1)
   * @returns {Promise<number>} New value
   */
  incr: async (key, increment = 1) => {
    try {
      const result = await redisClient.incrby(key, increment);
      return result;
    } catch (error) {
      logger.error('Cache increment error', { key, increment, error: error.message });
      return 0;
    }
  },

  /**
   * Get multiple values
   * @param {string[]} keys - Array of cache keys
   * @returns {Promise<any[]>} Array of parsed values
   */
  mget: async (keys) => {
    try {
      const values = await redisClient.mget(...keys);
      return values.map(value => value ? JSON.parse(value) : null);
    } catch (error) {
      logger.error('Cache mget error', { keys, error: error.message });
      return keys.map(() => null);
    }
  },

  /**
   * Set hash field
   * @param {string} key - Hash key
   * @param {string} field - Field name
   * @param {any} value - Field value
   * @returns {Promise<boolean>} Success status
   */
  hset: async (key, field, value) => {
    try {
      const serialized = JSON.stringify(value);
      await redisClient.hset(key, field, serialized);
      return true;
    } catch (error) {
      logger.error('Cache hset error', { key, field, error: error.message });
      return false;
    }
  },

  /**
   * Get hash field
   * @param {string} key - Hash key
   * @param {string} field - Field name
   * @returns {Promise<any>} Parsed value or null
   */
  hget: async (key, field) => {
    try {
      const value = await redisClient.hget(key, field);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Cache hget error', { key, field, error: error.message });
      return null;
    }
  },

  /**
   * Get all hash fields
   * @param {string} key - Hash key
   * @returns {Promise<Object>} Object with all fields
   */
  hgetall: async (key) => {
    try {
      const hash = await redisClient.hgetall(key);
      const result = {};

      for (const [field, value] of Object.entries(hash)) {
        result[field] = JSON.parse(value);
      }

      return result;
    } catch (error) {
      logger.error('Cache hgetall error', { key, error: error.message });
      return {};
    }
  },

  /**
   * Delete hash field
   * @param {string} key - Hash key
   * @param {string} field - Field name
   * @returns {Promise<boolean>} Success status
   */
  hdel: async (key, field) => {
    try {
      await redisClient.hdel(key, field);
      return true;
    } catch (error) {
      logger.error('Cache hdel error', { key, field, error: error.message });
      return false;
    }
  }
};

module.exports = {
  redisClient,
  pubSubClient,
  healthCheck,
  shutdown,
  cache
};
