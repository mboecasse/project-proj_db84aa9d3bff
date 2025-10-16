// File: src/utils/errors.js
// Generated: 2025-10-16 14:30:58 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_13d7xszsl44g

async * Provides specialized error classes for different error scenarios with proper
 * HTTP status codes and structured error information for consistent error handling.
 *
 * @module utils/errors
 */

/**
 * Base Application Error Class
 *
 * All custom errors extend this class to ensure consistent error structure
 * and proper error identification in error handling middleware.
 *
 * @class AppError
 * @extends Error
 */
class AppError extends Error {
  /**
   * Create an application error
   *
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code
   */
  constructor(message, statusCode) {
    super(message);

    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation Error (400 Bad Request)
 *
 * Thrown when request validation fails. Includes information about
 * which fields failed validation for detailed client feedback.
 *
 * @class ValidationError
 * @extends AppError
 *
 * @example
 * throw new ValidationError('Invalid input data', ['email', 'password']);
 */
class ValidationError extends AppError {
  /**
   * Create a validation error
   *
   * @param {string} message - Error message describing validation failure
   * @param {Array<string>} [fields=[]] - Array of field names that failed validation
   */
  constructor(message, fields = []) {
    super(message, 400);
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

/**
 * Authentication Error (401 Unauthorized)
 *
 * Thrown when authentication is required but missing or invalid.
 * Used for missing tokens, expired tokens, or invalid credentials.
 *
 * @class AuthenticationError
 * @extends AppError
 *
 * @example
 * throw new AuthenticationError('Invalid credentials');
 * throw new AuthenticationError(); // Uses default message
 */
class AuthenticationError extends AppError {
  /**
   * Create an authentication error
   *
   * @param {string} [message='Authentication required'] - Error message
   */
  constructor(message = 'Authentication required') {
    super(message, 401);
    this.name = 'AuthenticationError';
  }
}

/**
 * Authorization Error (403 Forbidden)
 *
 * Thrown when user is authenticated but lacks necessary permissions
 * to access a resource or perform an action.
 *
 * @class AuthorizationError
 * @extends AppError
 *
 * @example
 * throw new AuthorizationError('Cannot access this project', 'project');
 */
class AuthorizationError extends AppError {
  /**
   * Create an authorization error
   *
   * @param {string} [message='Insufficient permissions'] - Error message
   * @param {string|null} [resource=null] - Resource that access was denied to
   */
  constructor(message = 'Insufficient permissions', resource = null) {
    super(message, 403);
    this.name = 'AuthorizationError';
    this.resource = resource;
  }
}

/**
 * Not Found Error (404 Not Found)
 *
 * Thrown when a requested resource does not exist in the system.
 * Includes resource type and identifier for detailed error messages.
 *
 * @class NotFoundError
 * @extends AppError
 *
 * @example
 * throw new NotFoundError('Task', taskId);
 * throw new NotFoundError('User'); // Without identifier
 */
class NotFoundError extends AppError {
  /**
   * Create a not found error
   *
   * @param {string} resource - Type of resource that was not found (e.g., 'User', 'Task', 'Project')
   * @param {string|number|null} [identifier=null] - Unique identifier of the resource
   */
  constructor(resource, identifier = null) {
    const message = `${resource} not found`;
    super(message, 404);
    this.name = 'NotFoundError';
    this.resource = resource;
    this.identifier = identifier;
  }
}

/**
 * Conflict Error (409 Conflict)
 *
 * Thrown when an operation conflicts with current system state.
 * Common scenarios: duplicate entries, concurrent modifications, state conflicts.
 *
 * @class ConflictError
 * @extends AppError
 *
 * @example
 * throw new ConflictError('Email already exists', 'duplicate');
 * throw new ConflictError('Task already completed', 'state_conflict');
 */
class ConflictError extends AppError {
  /**
   * Create a conflict error
   *
   * @param {string} message - Error message describing the conflict
   * @param {string|null} [conflictType=null] - Type of conflict (e.g., 'duplicate', 'state_conflict', 'concurrent_modification')
   */
  constructor(message, conflictType = null) {
    super(message, 409);
    this.name = 'ConflictError';
    this.conflictType = conflictType;
  }
}

/**
 * Rate Limit Error (429 Too Many Requests)
 *
 * Thrown when a client exceeds rate limiting thresholds.
 * Used to prevent abuse and ensure fair resource usage.
 *
 * @class RateLimitError
 * @extends AppError
 *
 * @example
 * throw new RateLimitError();
 * throw new RateLimitError('Too many login attempts');
 */
class RateLimitError extends AppError {
  /**
   * Create a rate limit error
   *
   * @param {string} [message='Rate limit exceeded'] - Error message
   */
  constructor(message = 'Rate limit exceeded') {
    super(message, 429);
    this.name = 'RateLimitError';
  }
}

/**
 * Database Error (500 Internal Server Error)
 *
 * Thrown when database operations fail. Wraps original database errors
 * for debugging while providing safe error messages to clients.
 *
 * @class DatabaseError
 * @extends AppError
 *
 * @example
 * try {
 *   await db.query('...');
 * } catch (err) {
 *   throw new DatabaseError('Failed to fetch user data', err);
 * }
 */
class DatabaseError extends AppError {
  /**
   * Create a database error
   *
   * @param {string} message - User-friendly error message
   * @param {Error|null} [originalError=null] - Original database error for debugging
   */
  constructor(message, originalError = null) {
    super(message, 500);
    this.name = 'DatabaseError';
    this.originalError = originalError;
  }
}

/**
 * WebSocket Error (500 Internal Server Error)
 *
 * Thrown when WebSocket operations fail. Includes connection context
 * for debugging real-time communication issues.
 *
 * @class WebSocketError
 * @extends AppError
 *
 * @example
 * throw new WebSocketError('Failed to send notification', { userId, socketId });
 */
class WebSocketError extends AppError {
  /**
   * Create a WebSocket error
   *
   * @param {string} message - Error message describing the WebSocket failure
   * @param {Object|null} [context=null] - Additional context (connection details, user info, etc.)
   */
  constructor(message, context = null) {
    super(message, 500);
    this.name = 'WebSocketError';
    this.context = context;
  }
}


const Errors = {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  DatabaseError,
  WebSocketError
};

module.exports = Errors;
