// File: src/middleware/errorHandler.js
// Generated: 2025-10-16 14:38:10 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_kda88xph8vxn


const Errors = require('../utils/errors');


const logger = require('../config/logger');

const { v4: uuidv4 } = require('uuid');

/**
 * Sanitize request data to remove sensitive fields
 */


const sanitizeData = (data) => {
  if (!data || typeof data !== 'object') return data;

  const sensitiveFields = [
    'password',
    'token',
    'accessToken',
    'refreshToken',
    'apiKey',
    'secret',
    'authorization',
    'creditCard',
    'ssn',
    'pin',
    'cvv'
  ];

  const sanitized = { ...data };

  for (const key in sanitized) {
    const lowerKey = key.toLowerCase();
    if (sensitiveFields.some(field => lowerKey.includes(field))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeData(sanitized[key]);
    }
  }

  return sanitized;
};

/**
 * Centralized error handling middleware
 * Processes all errors and sends consistent error responses
 */


const errorHandler = (err, req, res, next) => {
  // Generate unique error ID for tracking
  const errorId = uuidv4();

  // Default error values
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details || null;

  // Log error with context
  const errorContext = {
    errorId,
    statusCode,
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userId: req.userId || req.user?.id || 'anonymous',
    body: sanitizeData(req.body),
    params: sanitizeData(req.params),
    query: sanitizeData(req.query)
  };

  // Handle specific error types
  if (err instanceof Errors.ValidationError) {
    statusCode = 400;
    message = err.message;
    details = err.details;
    logger.warn('Validation error', errorContext);
  } else if (err instanceof Errors.AuthenticationError) {
    statusCode = 401;
    message = err.message;
    logger.warn('Authentication error', errorContext);
  } else if (err instanceof Errors.AuthorizationError) {
    statusCode = 403;
    message = err.message;
    logger.warn('Authorization error', errorContext);
  } else if (err instanceof Errors.NotFoundError) {
    statusCode = 404;
    message = err.message;
    logger.warn('Resource not found', errorContext);
  } else if (err instanceof Errors.ConflictError) {
    statusCode = 409;
    message = err.message;
    logger.warn('Conflict error', errorContext);
  } else if (err instanceof Errors.RateLimitError) {
    statusCode = 429;
    message = err.message;
    logger.warn('Rate limit exceeded', errorContext);
  } else if (err instanceof Errors.DatabaseError) {
    statusCode = 500;
    message = 'Database operation failed';
    logger.error('Database error', errorContext);
  } else if (err instanceof Errors.ExternalServiceError) {
    statusCode = 502;
    message = 'External service error';
    logger.error('External service error', errorContext);
  } else {
    // Unknown error - log with full details
    logger.error('Unhandled error', errorContext);
  }

  // Handle Prisma-specific errors
  if (err.code) {
    switch (err.code) {
      case 'P2002':
        statusCode = 409;
        message = 'A record with this value already exists';
        const target = err.meta?.target?.[0] || 'field';
        details = { field: target, message: `${target} must be unique` };
        logger.warn('Prisma unique constraint violation', errorContext);
        break;
      case 'P2025':
        statusCode = 404;
        message = 'Record not found';
        logger.warn('Prisma record not found', errorContext);
        break;
      case 'P2003':
        statusCode = 400;
        message = 'Foreign key constraint failed';
        logger.warn('Prisma foreign key constraint', errorContext);
        break;
      case 'P2014':
        statusCode = 400;
        message = 'Invalid relation';
        logger.warn('Prisma invalid relation', errorContext);
        break;
      default:
        if (err.code.startsWith('P')) {
          statusCode = 500;
          message = 'Database operation failed';
          logger.error('Prisma database error', errorContext);
        }
    }
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
    logger.warn('JWT error', errorContext);
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
    logger.warn('JWT expired', errorContext);
  }

  // Handle validation errors from express-validator
  if (err.array && typeof err.array === 'function') {
    statusCode = 400;
    message = 'Validation failed';
    details = err.array();
    logger.warn('Express-validator error', errorContext);
  }

  // Handle Multer errors (file upload)
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File size too large';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Unexpected file field';
    } else {
      message = 'File upload error';
    }
    logger.warn('Multer file upload error', errorContext);
  }

  // Don't expose internal error details in production
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'Internal Server Error';
    details = null;
  }

  // Build error response
  const errorResponse = {
    success: false,
    error: {
      message,
      errorId
    }
  };

  // Add details if available
  if (details) {
    errorResponse.error.details = details;
  }

  // Add stack trace in development
  if (process.env.NODE_ENV === 'development') {
    errorResponse.error.stack = err.stack;
  }

  // Send error response
  res.status(statusCode).json(errorResponse);
};

/**
 * Handle 404 errors for undefined routes
 */


const notFoundHandler = (req, res, next) => {
  const error = new Errors.NotFoundError(`Route ${req.method} ${req.path} not found`);
  next(error);
};

/**
 * Async handler wrapper to catch errors in async route handlers
 */


const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = {
  errorHandler,
  notFoundHandler,
  asyncHandler
};
