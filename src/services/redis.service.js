// File: src/services/redis.service.js
// Generated: 2025-10-16 14:40:30 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_flv4f438o6q8

        const redis = require('../config/redis');


const logger = require('../utils/logger');

const { v4: uuidv4 } = require('uuid');

/**
 * RedisService - Wrapper for Redis operations
 * Handles session management, token storage, pub/sub, caching, and WebSocket tracking
 */
class RedisService {
  constructor() {
    this.client = null;
    this.subscriber = null;
    this.publisher = null;
    this.initialized = false;
    this.initializationPromise = null;
  }

  /**
   * Initialize Redis clients
   */
  async initialize() {
    // Prevent race condition: check if already initialized or initializing
    if (this.initialized) {
      return;
    }

    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = (async () => {
      try {
        this.client = redis.redisClient;

        // Verify subscriber connection state
        this.subscriber = redis.pubSubClient;
        if (!this.subscriber.isOpen) {
          await this.subscriber.connect();
        }

        // Create and connect publisher
        this.publisher = redis.pubSubClient.duplicate();

        try {
          await this.publisher.connect();
        } catch (error) {
          // Cleanup on connection failure
          this.publisher = null;
          throw new Error(`Publisher connection failed: ${error.message}`);
        }

        this.initialized = true;
        logger.info('RedisService initialized successfully');
      } catch (error) {
        this.initializationPromise = null;
        logger.error('Failed to initialize RedisService', { error: error.message });
        throw error;
      }
    })();

    return this.initializationPromise;
  }

  /**
   * Cleanup and disconnect Redis clients
   */
  async disconnect() {
    try {
      if (this.publisher && this.publisher.isOpen) {
        await this.publisher.quit();
      }
      this.publisher = null;
      this.subscriber = null;
      this.client = null;
      this.initialized = false;
      this.initializationPromise = null;
      logger.info('RedisService disconnected successfully');
    } catch (error) {
      logger.error('Failed to disconnect RedisService', { error: error.message });
      throw error;
    }
  }

  /**
   * Build Redis key with consistent pattern
   * @param {string} pattern - Key pattern name
   * @param {Object} params - Parameters to inject into pattern
   * @returns {string} - Formatted key
   */
  buildKey(pattern, params) {
    const KEY_PATTERNS = {
      SESSION: 'session:{sessionId}',
      REFRESH_TOKEN: 'refresh_token:{userId}',
      TOKEN_BLACKLIST: 'blacklist:token:{token}',
      USER_CACHE: 'cache:user:{userId}',
      PROJECT_CACHE: 'cache:project:{projectId}',
      TASK_CACHE: 'cache:task:{taskId}',
      SOCKET_MAP: 'socket:{userId}',
      NOTIFICATION_QUEUE: 'notifications:{userId}',
      RATE_LIMIT: 'ratelimit:{identifier}:{window}',
      PUBSUB_TASK: 'channel:task:{taskId}',
      PUBSUB_PROJECT: 'channel:project:{projectId}',
      PUBSUB_USER: 'channel:user:{userId}'
    };

    let key = KEY_PATTERNS[pattern];
    if (!key) {
      throw new Error(`Unknown key pattern: ${pattern}`);
    }

    Object.keys(params).forEach(param => {
      key = key.replace(`{${param}}`, params[param]);
    });

    return key;
  }

  // ==================== SESSION MANAGEMENT ====================

  /**
   * Store session data
   * @param {string} sessionId - Session identifier
   * @param {Object} data - Session data
   * @param {number} ttl - Time to live in seconds (default: 3600)
   */
  async setSession(sessionId, data, ttl = 3600) {
    try {
      const key = this.buildKey('SESSION', { sessionId });
      await this.client.setEx(key, ttl, JSON.stringify(data));
      logger.debug('Session stored', { sessionId, ttl });
    } catch (error) {
      logger.error('Failed to store session', { sessionId, error: error.message });
      throw error;
    }
  }

  /**
   * Retrieve session data
   * @param {string} sessionId - Session identifier
   * @returns {Object|null} - Session data or null
   */
  async getSession(sessionId) {
    try {
      const key = this.buildKey('SESSION', { sessionId });
      const data = await this.client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      logger.error('Failed to retrieve session', { sessionId, error: error.message });
      throw error;
    }
  }

  /**
   * Delete session
   * @param {string} sessionId - Session identifier
   */
  async deleteSession(sessionId) {
    try {
      const key = this.buildKey('SESSION', { sessionId });
      await this.client.del(key);
      logger.debug('Session deleted', { sessionId });
    } catch (error) {
      logger.error('Failed to delete session', { sessionId, error: error.message });
      throw error;
    }
  }

  /**
   * Extend session TTL
   * @param {string} sessionId - Session identifier
   * @param {number} additionalTtl - Additional seconds to extend
   */
  async extendSession(sessionId, additionalTtl) {
    try {
      const key = this.buildKey('SESSION', { sessionId });
      await this.client.expire(key, additionalTtl);
      logger.debug('Session extended', { sessionId, additionalTtl });
    } catch (error) {
      logger.error('Failed to extend session', { sessionId, error: error.message });
      throw error;
    }
  }

  // ==================== TOKEN MANAGEMENT ====================

  /**
   * Store refresh token
   * @param {string} userId - User identifier
   * @param {string} token - Refresh token
   * @param {number} ttl - Time to live in seconds (default: 604800 = 7 days)
   */
  async storeRefreshToken(userId, token, ttl = 604800) {
    try {
      const key = this.buildKey('REFRESH_TOKEN', { userId });
      await this.client.setEx(key, ttl, token);
      logger.debug('Refresh token stored', { userId, ttl });
    } catch (error) {
      logger.error('Failed to store refresh token', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Validate refresh token
   * @param {string} userId - User identifier
   * @param {string} token - Token to validate
   * @returns {boolean} - True if valid
   */
  async validateRefreshToken(userId, token) {
    try {
      const key = this.buildKey('REFRESH_TOKEN', { userId });
      const storedToken = await this.client.get(key);
      return storedToken === token;
    } catch (error) {
      logger.error('Failed to validate refresh token', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Invalidate token by adding to blacklist
   * @param {string} token - Token to invalidate
   * @param {number} ttl - Time to live in seconds (default: 3600)
   */
  async invalidateToken(token, ttl = 3600) {
    try {
      const key = this.buildKey('TOKEN_BLACKLIST', { token });
      await this.client.setEx(key, ttl, '1');
      logger.debug('Token blacklisted', { token: token.substring(0, 10) + '...', ttl });
    } catch (error) {
      logger.error('Failed to invalidate token', { error: error.message });
      throw error;
    }
  }

  /**
   * Check if token is blacklisted
   * @param {string} token - Token to check
   * @returns {boolean} - True if blacklisted
   */
  async isTokenBlacklisted(token) {
    try {
      const key = this.buildKey('TOKEN_BLACKLIST', { token });
      const exists = await this.client.exists(key);
      return exists === 1;
    } catch (error) {
      logger.error('Failed to check token blacklist', { error: error.message });
      throw error;
    }
  }

  /**
   * Delete refresh token
   * @param {string} userId - User identifier
   */
  async deleteRefreshToken(userId) {
    try {
      const key = this.buildKey('REFRESH_TOKEN', { userId });
      await this.client.del(key);
      logger.debug('Refresh token deleted', { userId });
    } catch (error) {
      logger.error('Failed to delete refresh token', { userId, error: error.message });
      throw error;
    }
  }

  // ==================== CACHE OPERATIONS ====================

  /**
   * Set cache value
   * @param {string} key - Cache key
   * @param {*} value - Value to cache
   * @param {number} ttl - Time to live in seconds (optional)
   */
  async set(key, value, ttl = null) {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.client.setEx(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
      logger.debug('Cache set', { key, ttl });
    } catch (error) {
      logger.error('Failed to set cache', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Get cache value
   * @param {string} key - Cache key
   * @returns {*} - Cached value or null
   */
  async get(key) {
    try {
      const data = await this.client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      logger.error('Failed to get cache', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Delete cache key
   * @param {string} key - Cache key
   */
  async del(key) {
    try {
      await this.client.del(key);
      logger.debug('Cache deleted', { key });
    } catch (error) {
      logger.error('Failed to delete cache', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Check if key exists
   * @param {string} key - Cache key
   * @returns {boolean} - True if exists
   */
  async exists(key) {
    try {
      const exists = await this.client.exists(key);
      return exists === 1;
    } catch (error) {
      logger.error('Failed to check key existence', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Cache user data
   * @param {string} userId - User identifier
   * @param {Object} userData - User data
   * @param {number} ttl - Time to live in seconds (default: 3600)
   */
  async cacheUser(userId, userData, ttl = 3600) {
    try {
      const key = this.buildKey('USER_CACHE', { userId });
      await this.set(key, userData, ttl);
      logger.debug('User cached', { userId, ttl });
    } catch (error) {
      logger.error('Failed to cache user', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Get cached user data
   * @param {string} userId - User identifier
   * @returns {Object|null} - User data or null
   */
  async getCachedUser(userId) {
    try {
      const key = this.buildKey('USER_CACHE', { userId });
      return await this.get(key);
    } catch (error) {
      logger.error('Failed to get cached user', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Cache project data
   * @param {string} projectId - Project identifier
   * @param {Object} projectData - Project data
   * @param {number} ttl - Time to live in seconds (default: 1800)
   */
  async cacheProject(projectId, projectData, ttl = 1800) {
    try {
      const key = this.buildKey('PROJECT_CACHE', { projectId });
      await this.set(key, projectData, ttl);
      logger.debug('Project cached', { projectId, ttl });
    } catch (error) {
      logger.error('Failed to cache project', { projectId, error: error.message });
      throw error;
    }
  }

  /**
   * Get cached project data
   * @param {string} projectId - Project identifier
   * @returns {Object|null} - Project data or null
   */
  async getCachedProject(projectId) {
    try {
      const key = this.buildKey('PROJECT_CACHE', { projectId });
      return await this.get(key);
    } catch (error) {
      logger.error('Failed to get cached project', { projectId, error: error.message });
      throw error;
    }
  }

  /**
   * Invalidate project cache
   * @param {string} projectId - Project identifier
   */
  async invalidateProjectCache(projectId) {
    try {
      const key = this.buildKey('PROJECT_CACHE', { projectId });
      await this.del(key);
      logger.debug('Project cache invalidated', { projectId });
    } catch (error) {
      logger.error('Failed to invalidate project cache', { projectId, error: error.message });
      throw error;
    }
  }

  /**
   * Cache task data
   * @param {string} taskId - Task identifier
   * @param {Object} taskData - Task data
   * @param {number} ttl - Time to live in seconds (default: 1800)
   */
  async cacheTask(taskId, taskData, ttl = 1800) {
    try {
      const key = this.buildKey('TASK_CACHE', { taskId });
      await this.set(key, taskData, ttl);
      logger.debug('Task cached', { taskId, ttl });
    } catch (error) {
      logger.error('Failed to cache task', { taskId, error: error.message });
      throw error;
    }
  }

  /**
   * Get cached task data
   * @param {string} taskId - Task identifier
   * @returns {Object|null} - Task data or null
   */
  async getCachedTask(taskId) {
    try {
      const key = this.buildKey('TASK_CACHE', { taskId });
      return await this.get(key);
    } catch (error) {
      logger.error('Failed to get cached task', { taskId, error: error.message });
      throw error;
    }
  }

  /**
   * Invalidate task cache
   * @param {string} taskId - Task identifier
   */
  async invalidateTaskCache(taskId) {
    try {
      const key = this.buildKey('TASK_CACHE', { taskId });
      await this.del(key);
      logger.debug('Task cache invalidated', { taskId });
    } catch (error) {
      logger.error('Failed to invalidate task cache', { taskId, error: error.message });
      throw error;
    }
  }

  // ==================== PUB/SUB OPERATIONS ====================

  /**
   * Publish message to channel
   * @param {string} channel - Channel name
   * @param {Object} message - Message data
   */
  async publish(channel, message

})