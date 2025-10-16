// File: src/middleware/sanitization.js
// Generated: 2025-10-16 14:32:48 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_pgxku852xqec


const logger = require('../utils/logger');

/**
 * Sanitize string input by encoding dangerous characters first, then removing unwanted patterns
 * @param {string} input - Input string to sanitize
 * @returns {string} - Sanitized string
 */


const sanitizeString = (input) => {
  if (typeof input !== 'string') {
    return input;
  }

  let sanitized = input;

  // Encode dangerous characters FIRST (correct order of operations)
  sanitized = sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');

  // Remove javascript: and data: protocols (after encoding)
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/data:/gi, '');

  return sanitized.trim();
};

/**
 * This function is deprecated and should not be used.
 * Use parameterized queries/prepared statements instead.
 * @deprecated
 * @param {string} input - Input string
 * @returns {string} - Returns input unchanged with warning
 */


const escapeSQLCharacters = (input) => {
  logger.warn('escapeSQLCharacters is deprecated. Use parameterized queries instead.');
  return input;
};

/**
 * Sanitize email address
 * @param {string} email - Email to sanitize
 * @returns {string} - Sanitized email
 */


const sanitizeEmail = (email) => {
  if (typeof email !== 'string') {
    return email;
  }

  // Convert to lowercase
  let sanitized = email.toLowerCase().trim();

  // Remove invalid characters (keep only alphanumeric, @, ., -, _)
  sanitized = sanitized.replace(/[^a-z0-9@.\-_]/g, '');

  // Basic email format validation
  const emailRegex = /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!emailRegex.test(sanitized)) {
    return '';
  }

  return sanitized;
};

/**
 * Recursively sanitize an object
 * @param {*} obj - Object to sanitize
 * @returns {*} - Sanitized object
 */


const sanitizeObject = (obj) => {
  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle Date objects - preserve them
  if (obj instanceof Date) {
    return obj;
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  // Handle objects
  if (typeof obj === 'object') {
    const sanitized = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const value = obj[key];

        // Remove functions
        if (typeof value === 'function') {
          continue;
        }

        // Recursively sanitize nested objects and arrays
        if (typeof value === 'object' && value !== null) {
          sanitized[key] = sanitizeObject(value);
        } else if (typeof value === 'string') {
          sanitized[key] = sanitizeString(value);
        } else {
          // Preserve numbers, booleans, etc.
          sanitized[key] = value;
        }
      }
    }
    return sanitized;
  }

  // Handle strings
  if (typeof obj === 'string') {
    return sanitizeString(obj);
  }

  // Return primitives as-is (numbers, booleans)
  return obj;
};

/**
 * General input sanitization middleware
 * Sanitizes req.body, req.query, and req.params
 */


const sanitizeInput = (req, res, next) => {
  try {
    // Store original input for logging/debugging if needed
    req.originalInput = {
      body: { ...req.body },
      query: { ...req.query },
      params: { ...req.params }
    };

    // Sanitize request body
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }

    // Sanitize query parameters
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeObject(req.query);
    }

    // Sanitize route parameters
    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeObject(req.params);
    }

    // Mark request as sanitized
    req.sanitized = true;

    logger.debug('Input sanitized', {
      path: req.path,
      method: req.method
    });

    next();
  } catch (error) {
    logger.error('Sanitization middleware error', {
      error: error.message,
      path: req.path
    });
    next(error);
  }
};

/**
 * Sanitize task-specific input fields
 */


const sanitizeTaskInput = (req, res, next) => {
  try {
    if (req.body) {
      const sanitized = {};

      // Sanitize title
      if (req.body.title) {
        sanitized.title = sanitizeString(req.body.title);
      }

      // Sanitize description
      if (req.body.description) {
        sanitized.description = sanitizeString(req.body.description);
      }

      // Sanitize status (whitelist approach)
      if (req.body.status) {
        const validStatuses = ['todo', 'in_progress', 'in_review', 'completed', 'blocked'];
        const status = String(req.body.status).toLowerCase().trim();
        sanitized.status = validStatuses.includes(status) ? status : undefined;
      }

      // Sanitize priority (whitelist approach)
      if (req.body.priority) {
        const validPriorities = ['low', 'medium', 'high', 'urgent'];
        const priority = String(req.body.priority).toLowerCase().trim();
        sanitized.priority = validPriorities.includes(priority) ? priority : undefined;
      }

      // Sanitize dueDate (preserve Date object or ISO string)
      if (req.body.dueDate) {
        if (req.body.dueDate instanceof Date) {
          sanitized.dueDate = req.body.dueDate;
        } else if (typeof req.body.dueDate === 'string') {
          sanitized.dueDate = sanitizeString(req.body.dueDate);
        }
      }

      // Sanitize assigneeId (preserve as-is if valid format)
      if (req.body.assigneeId) {
        sanitized.assigneeId = req.body.assigneeId;
      }

      // Sanitize tags array
      if (req.body.tags && Array.isArray(req.body.tags)) {
        sanitized.tags = req.body.tags.map(tag => sanitizeString(String(tag)));
      }

      // Preserve other fields that weren't explicitly sanitized
      Object.keys(req.body).forEach(key => {
        if (!(key in sanitized)) {
          sanitized[key] = req.body[key];
        }
      });

      req.body = sanitized;
    }

    next();
  } catch (error) {
    logger.error('Task input sanitization error', {
      error: error.message,
      path: req.path
    });
    next(error);
  }
};

/**
 * Sanitize project-specific input fields
 */


const sanitizeProjectInput = (req, res, next) => {
  try {
    if (req.body) {
      const sanitized = {};

      // Sanitize name
      if (req.body.name) {
        sanitized.name = sanitizeString(req.body.name);
      }

      // Sanitize description
      if (req.body.description) {
        sanitized.description = sanitizeString(req.body.description);
      }

      // Sanitize startDate
      if (req.body.startDate) {
        if (req.body.startDate instanceof Date) {
          sanitized.startDate = req.body.startDate;
        } else if (typeof req.body.startDate === 'string') {
          sanitized.startDate = sanitizeString(req.body.startDate);
        }
      }

      // Sanitize endDate
      if (req.body.endDate) {
        if (req.body.endDate instanceof Date) {
          sanitized.endDate = req.body.endDate;
        } else if (typeof req.body.endDate === 'string') {
          sanitized.endDate = sanitizeString(req.body.endDate);
        }
      }

      // Sanitize teamMembers array
      if (req.body.teamMembers && Array.isArray(req.body.teamMembers)) {
        sanitized.teamMembers = req.body.teamMembers.map(member => {
          if (typeof member === 'object') {
            return sanitizeObject(member);
          }
          return member;
        });
      }

      // Preserve other fields
      Object.keys(req.body).forEach(key => {
        if (!(key in sanitized)) {
          sanitized[key] = req.body[key];
        }
      });

      req.body = sanitized;
    }

    next();
  } catch (error) {
    logger.error('Project input sanitization error', {
      error: error.message,
      path: req.path
    });
    next(error);
  }
};

/**
 * Sanitize user-specific input fields
 */


const sanitizeUserInput = (req, res, next) => {
  try {
    if (req.body) {
      const sanitized = {};

      // Sanitize username
      if (req.body.username) {
        sanitized.username = sanitizeString(req.body.username);
      }

      // Sanitize email
      if (req.body.email) {
        sanitized.email = sanitizeEmail(req.body.email);
      }

      // Sanitize displayName
      if (req.body.displayName) {
        sanitized.displayName = sanitizeString(req.body.displayName);
      }

      // Don't sanitize password - preserve as-is for hashing
      if (req.body.password) {
        sanitized.password = req.body.password;
      }

      // Sanitize profile fields if present
      if (req.body.profile && typeof req.body.profile === 'object') {
        sanitized.profile = {};
        Object.keys(req.body.profile).forEach(key => {
          const value = req.body.profile[key];
          if (typeof value === 'string') {
            sanitized.profile[key] = sanitizeString(value);
          } else {
            sanitized.profile[key] = value;
          }
        });
      }

      // Preserve other fields
      Object.keys(req.body).forEach(key => {
        if (!(key in sanitized)) {
          sanitized[key] = req.body[key];
        }
      });

      req.body = sanitized;
    }

    next();
  } catch (error) {
    logger.error('User input sanitization error', {
      error: error.message,
      path: req.path
    });
    next(error);
  }
};

/**
 * Sanitize WebSocket message
 * @param {Object} message - WebSocket message to sanitize
 * @returns {Object} - Sanitized message
 */


const sanitizeWebSocketMessage = (message) => {
  try {
    if (!message || typeof message !== 'object') {
      return message;
    }

    const sanitized = {};

    // Sanitize message type (whitelist approach)
    if (message.type) {
      const validTypes = [
        'task_created',
        'task_updated',
        'task_deleted',
        'task_assigned',
        'comment_added',
        'project_updated',
        'notification',
        'user_status',
        'ping',
        'pong'
      ];
      const type = String(message.type).toLowerCase().trim();
      sanitized.type = validTypes.includes(type) ? type : 'unknown';
    }

    // Sanitize message content
    if (message.content) {
      if (typeof message.content === 'string') {
        sanitized.content = sanitizeString(message.content);
      } else if (typeof message.content === 'object') {
        sanitized.content = sanitizeObject(message.content);
      }
    }

    // Sanitize notification payload
    if (message.payload && typeof message.payload === 'object') {
      sanitized.payload = sanitizeObject(message.payload);
    }

    // Sanitize data field
    if (message.data && typeof message.data === 'object') {
      sanitized.data = sanitizeObject(message.data);
    }

    // Preserve userId, taskId, projectId as-is (they should be validated separately)
    ['userId', 'taskId', 'projectId', 'timestamp', 'id'].forEach(field => {
      if (message[field] !== undefined) {
        sanitized[field] = message[field];
      }
    });

    return sanitized;
  } catch (error) {
    logger.error('WebSocket message sanitization error', {
      error: error.message
    });
    return {};
  }
};

/**
 * Sanitize search query parameters
 */


const sanitizeSearchQuery = (req, res, next) => {
  try {
    if (req.query) {
      const sanitized = {};

      // Sanitize search term
      if (req.query.q || req.query.search || req.query.query) {
        const searchTerm = req.query.q || req.query.search || req.query.query;
        sanitized.q = sanitizeString(String(searchTerm));
      }

      // Sanitize filters
      if (req.query.status) {
        sanitized.status = sanitizeString(String(req.query.status));
      }

      if (req.query.priority) {
        sanitized.priority = sanitizeString(String(req.query.priority));
      }

      if (req.query.assignee) {
        sanitized.assignee = sanitizeString(String(req.query.assignee));
      }

      if (req.query.project) {
        sanitized.project = sanitizeString(String(req.query.project));
      }

      // Sanitize tags
      if (req.query.tags) {
        if (Array.isArray(req.query.tags)) {
          sanitized.tags = req.query.tags.map(tag => sanitizeString(String(tag)));
        } else {
          sanitized.tags = [sanitizeString(String(req.query.tags))];
        }
      }

      // Preserve pagination parameters
      if (req.query.page) {
        const page = parseInt(req.query.page, 10);
        if (!isNaN(page) && page > 0) {
          sanitized.page = page;
        }
      }

      if (req.query.limit) {
        const limit = parseInt(req.query.limit, 10);
        if (!isNaN(limit) && limit > 0 && limit <= 100) {
          sanitized.limit = limit;
        }
      }

      if (req.query.sort) {
        sanitized.sort = sanitizeString(String(req.query.sort));
      }

      if (req.query.order) {
        const order = String(req.query.order).toLowerCase();
        sanitized.order = (order === 'asc' || order === 'desc') ? order : 'asc';
      }

      req.query = sanitized;
    }

    next();
  } catch (error) {
    logger.error('Search query sanitization error', {
      error: error.message,
      path: req.path
    });
    next(error

}})