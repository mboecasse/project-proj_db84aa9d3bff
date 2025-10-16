// File: src/services/cache.service.js
// Generated: 2025-10-16 14:44:04 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_6lxg5f8eqjfk


const RedisService = require('./redis.service');


const logger = require('../utils/logger');

/**
 * Cache Service implementing cache-aside pattern
 * Provides caching with TTL management, invalidation, and statistics
 */
class CacheService {
  constructor() {
    this.redis = new RedisService();
    this.defaultTTL = 3600; // 1 hour default
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0
    };
    this.prefix = 'cache:';
  }

  /**
   * Initialize cache service
   */
  async initialize() {
    try {
      await this.redis.initialize();
      logger.info('Cache service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize cache service', { error: error.message });
      throw error;
    }
  }

  /**
   * Build cache key with prefix
   * @param {string} key - Cache key
   * @returns {string} Prefixed key
   */
  buildKey(key) {
    return `${this.prefix}${key}`;
  }

  /**
   * Check if Redis client is available
   * @returns {boolean} Client availability
   */
  isClientAvailable() {
    return this.redis && this.redis.client;
  }

  /**
   * Get value from cache
   * @param {string} key - Cache key
   * @returns {Promise<any|null>} Cached value or null
   */
  async get(key) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for get operation', { key });
        return null;
      }

      const cacheKey = this.buildKey(key);
      const value = await this.redis.client.get(cacheKey);

      if (value) {
        this.stats.hits++;
        logger.debug('Cache hit', { key: cacheKey });
        return JSON.parse(value);
      }

      this.stats.misses++;
      logger.debug('Cache miss', { key: cacheKey });
      return null;
    } catch (error) {
      logger.error('Cache get failed', { key, error: error.message });
      return null;
    }
  }

  /**
   * Set value in cache with TTL
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} ttl - Time to live in seconds (optional)
   * @returns {Promise<boolean>} Success status
   */
  async set(key, value, ttl = this.defaultTTL) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for set operation', { key });
        return false;
      }

      const cacheKey = this.buildKey(key);
      const serialized = JSON.stringify(value);

      if (ttl > 0) {
        await this.redis.client.setex(cacheKey, ttl, serialized);
      } else {
        await this.redis.client.set(cacheKey, serialized);
      }

      this.stats.sets++;
      logger.debug('Cache set', { key: cacheKey, ttl });
      return true;
    } catch (error) {
      logger.error('Cache set failed', { key, error: error.message });
      return false;
    }
  }

  /**
   * Delete value from cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} Success status
   */
  async delete(key) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for delete operation', { key });
        return false;
      }

      const cacheKey = this.buildKey(key);
      await this.redis.client.del(cacheKey);
      this.stats.deletes++;
      logger.debug('Cache delete', { key: cacheKey });
      return true;
    } catch (error) {
      logger.error('Cache delete failed', { key, error: error.message });
      return false;
    }
  }

  /**
   * Delete multiple keys matching pattern
   * @param {string} pattern - Key pattern (e.g., 'user:*')
   * @returns {Promise<number>} Number of keys deleted
   */
  async deletePattern(pattern) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for deletePattern operation', { pattern });
        return 0;
      }

      const fullPattern = this.buildKey(pattern);
      const keys = await this.redis.client.keys(fullPattern);

      if (keys.length === 0) {
        logger.debug('No keys found for pattern', { pattern: fullPattern });
        return 0;
      }

      await this.redis.client.del(...keys);
      this.stats.deletes += keys.length;
      logger.info('Cache pattern deleted', { pattern: fullPattern, count: keys.length });
      return keys.length;
    } catch (error) {
      logger.error('Cache pattern delete failed', { pattern, error: error.message });
      return 0;
    }
  }

  /**
   * Check if key exists in cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} Existence status
   */
  async exists(key) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for exists operation', { key });
        return false;
      }

      const cacheKey = this.buildKey(key);
      const exists = await this.redis.client.exists(cacheKey);
      return exists === 1;
    } catch (error) {
      logger.error('Cache exists check failed', { key, error: error.message });
      return false;
    }
  }

  /**
   * Get remaining TTL for key
   * @param {string} key - Cache key
   * @returns {Promise<number>} TTL in seconds (-1 if no expiry, -2 if not exists)
   */
  async ttl(key) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for ttl operation', { key });
        return -2;
      }

      const cacheKey = this.buildKey(key);
      return await this.redis.client.ttl(cacheKey);
    } catch (error) {
      logger.error('Cache TTL check failed', { key, error: error.message });
      return -2;
    }
  }

  /**
   * Extend TTL for existing key
   * @param {string} key - Cache key
   * @param {number} ttl - New TTL in seconds
   * @returns {Promise<boolean>} Success status
   */
  async extend(key, ttl) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for extend operation', { key });
        return false;
      }

      const cacheKey = this.buildKey(key);
      const exists = await this.redis.client.exists(cacheKey);

      if (!exists) {
        logger.debug('Cannot extend TTL - key does not exist', { key: cacheKey });
        return false;
      }

      await this.redis.client.expire(cacheKey, ttl);
      logger.debug('Cache TTL extended', { key: cacheKey, ttl });
      return true;
    } catch (error) {
      logger.error('Cache TTL extend failed', { key, error: error.message });
      return false;
    }
  }

  /**
   * Cache-aside pattern: Get from cache or fetch from source
   * @param {string} key - Cache key
   * @param {Function} fetchFn - Function to fetch data if not cached
   * @param {number} ttl - TTL in seconds (optional)
   * @returns {Promise<any>} Cached or fetched data
   */
  async getOrSet(key, fetchFn, ttl = this.defaultTTL) {
    try {
      // Try to get from cache
      const cached = await this.get(key);
      if (cached !== null) {
        return cached;
      }

      // Fetch from source
      logger.debug('Fetching data for cache', { key });
      const data = await fetchFn();

      // Store in cache
      if (data !== null && data !== undefined) {
        await this.set(key, data, ttl);
      }

      return data;
    } catch (error) {
      logger.error('Cache getOrSet failed', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Invalidate cache for specific resource
   * @param {string} resource - Resource type (e.g., 'user', 'project', 'task')
   * @param {string} id - Resource ID (optional)
   * @returns {Promise<number>} Number of keys deleted
   */
  async invalidate(resource, id = null) {
    try {
      const pattern = id ? `${resource}:${id}*` : `${resource}:*`;
      const deleted = await this.deletePattern(pattern);
      logger.info('Cache invalidated', { resource, id, deleted });
      return deleted;
    } catch (error) {
      logger.error('Cache invalidation failed', { resource, id, error: error.message });
      return 0;
    }
  }

  /**
   * Invalidate multiple related caches
   * @param {Array<{resource: string, id: string}>} targets - Invalidation targets
   * @returns {Promise<number>} Total keys deleted
   */
  async invalidateMultiple(targets) {
    try {
      let totalDeleted = 0;

      for (const target of targets) {
        const deleted = await this.invalidate(target.resource, target.id);
        totalDeleted += deleted;
      }

      logger.info('Multiple caches invalidated', { count: targets.length, deleted: totalDeleted });
      return totalDeleted;
    } catch (error) {
      logger.error('Multiple cache invalidation failed', { error: error.message });
      return 0;
    }
  }

  /**
   * Clear all cache entries
   * @returns {Promise<boolean>} Success status
   */
  async clear() {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for clear operation');
        return false;
      }

      const pattern = this.buildKey('*');
      const keys = await this.redis.client.keys(pattern);

      if (keys.length > 0) {
        await this.redis.client.del(...keys);
        logger.warn('All cache cleared', { count: keys.length });
      }

      return true;
    } catch (error) {
      logger.error('Cache clear failed', { error: error.message });
      return false;
    }
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getStats() {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(2) : 0;

    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      sets: this.stats.sets,
      deletes: this.stats.deletes,
      hitRate: `${hitRate}%`,
      total
    };
  }

  /**
   * Reset cache statistics
   */
  resetStats() {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0
    };
    logger.info('Cache statistics reset');
  }

  /**
   * Increment a counter in cache
   * @param {string} key - Counter key
   * @param {number} amount - Amount to increment (default: 1)
   * @returns {Promise<number>} New counter value
   */
  async increment(key, amount = 1) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for increment operation', { key });
        throw new Error('Redis client not available');
      }

      const cacheKey = this.buildKey(key);
      const value = await this.redis.client.incrby(cacheKey, amount);
      logger.debug('Cache counter incremented', { key: cacheKey, amount, value });
      return value;
    } catch (error) {
      logger.error('Cache increment failed', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Decrement a counter in cache
   * @param {string} key - Counter key
   * @param {number} amount - Amount to decrement (default: 1)
   * @returns {Promise<number>} New counter value
   */
  async decrement(key, amount = 1) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for decrement operation', { key });
        throw new Error('Redis client not available');
      }

      const cacheKey = this.buildKey(key);
      const value = await this.redis.client.decrby(cacheKey, amount);
      logger.debug('Cache counter decremented', { key: cacheKey, amount, value });
      return value;
    } catch (error) {
      logger.error('Cache decrement failed', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Add item to a set in cache
   * @param {string} key - Set key
   * @param {string|Array<string>} members - Member(s) to add
   * @returns {Promise<number>} Number of members added
   */
  async addToSet(key, members) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for addToSet operation', { key });
        throw new Error('Redis client not available');
      }

      const cacheKey = this.buildKey(key);
      const membersArray = Array.isArray(members) ? members : [members];
      const added = await this.redis.client.sadd(cacheKey, ...membersArray);
      logger.debug('Items added to cache set', { key: cacheKey, count: added });
      return added;
    } catch (error) {
      logger.error('Cache set add failed', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Remove item from a set in cache
   * @param {string} key - Set key
   * @param {string|Array<string>} members - Member(s) to remove
   * @returns {Promise<number>} Number of members removed
   */
  async removeFromSet(key, members) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for removeFromSet operation', { key });
        throw new Error('Redis client not available');
      }

      const cacheKey = this.buildKey(key);
      const membersArray = Array.isArray(members) ? members : [members];
      const removed = await this.redis.client.srem(cacheKey, ...membersArray);
      logger.debug('Items removed from cache set', { key: cacheKey, count: removed });
      return removed;
    } catch (error) {
      logger.error('Cache set remove failed', { key, error: error.message });
      throw error;
    }
  }

  /**
   * Get all members of a set in cache
   * @param {string} key - Set key
   * @returns {Promise<Array<string>>} Set members
   */
  async getSet(key) {
    try {
      if (!this.isClientAvailable()) {
        logger.warn('Redis client not available for getSet operation', { key });
        return [];
      }

      const cacheKey = this.buildKey(key);
      const members = await this.redis.client.smembers(cacheKey);
      logger.debug('Cache set retrieved', { key: cacheKey, count: members.length });
      return members;
    } catch (error) {

}}}