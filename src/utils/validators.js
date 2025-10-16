// File: src/utils/validators.js
// Generated: 2025-10-16 14:31:59 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_h5kf1xlcbnpd


const validator = require('validator');

async * Custom validation functions for email, password strength, and business rules
 * @module utils/validators
 */

/**
 * Validates email format
 * @param {string} email - Email address to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateEmail = (email) => {
  if (!email) {
    return { valid: false, error: 'Email is required' };
  }

  if (typeof email !== 'string') {
    return { valid: false, error: 'Email must be a string' };
  }

  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    return { valid: false, error: 'Email cannot be empty' };
  }

  if (trimmedEmail.length > 254) {
    return { valid: false, error: 'Email is too long' };
  }

  if (!validator.isEmail(trimmedEmail)) {
    return { valid: false, error: 'Invalid email format' };
  }

  return { valid: true };
};

/**
 * Validates password strength
 * @param {string} password - Password to validate
 * @param {Object} options - Validation options
 * @param {number} options.minLength - Minimum password length (default: 8)
 * @param {boolean} options.requireUppercase - Require uppercase letter (default: true)
 * @param {boolean} options.requireLowercase - Require lowercase letter (default: true)
 * @param {boolean} options.requireNumbers - Require number (default: true)
 * @param {boolean} options.requireSpecialChars - Require special character (default: true)
 * @returns {{valid: boolean, error?: string, strength?: string}} Validation result
 */


const validatePassword = (password, options = {}) => {
  const {
    minLength = 8,
    requireUppercase = true,
    requireLowercase = true,
    requireNumbers = true,
    requireSpecialChars = true
  } = options;

  if (!password) {
    return { valid: false, error: 'Password is required' };
  }

  if (typeof password !== 'string') {
    return { valid: false, error: 'Password must be a string' };
  }

  if (password.length < minLength) {
    return { valid: false, error: `Password must be at least ${minLength} characters long` };
  }

  if (password.length > 128) {
    return { valid: false, error: 'Password is too long (max 128 characters)' };
  }

  if (requireUppercase && !/[A-Z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one uppercase letter' };
  }

  if (requireLowercase && !/[a-z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one lowercase letter' };
  }

  if (requireNumbers && !/\d/.test(password)) {
    return { valid: false, error: 'Password must contain at least one number' };
  }

  if (requireSpecialChars && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one special character' };
  }

  const strength = calculatePasswordStrength(password);

  return { valid: true, strength };
};

/**
 * Calculates password strength
 * @private
 * @param {string} password - Password to evaluate
 * @returns {string} Strength level: 'weak', 'medium', 'strong', 'very strong'
 */


const calculatePasswordStrength = (password) => {
  let score = 0;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (password.length >= 16) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score++;
  if (/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])/.test(password)) score++;

  if (score <= 2) return 'weak';
  if (score <= 4) return 'medium';
  if (score <= 5) return 'strong';
  return 'very strong';
};

/**
 * Validates project name
 * @param {string} name - Project name to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateProjectName = (name) => {
  if (!name) {
    return { valid: false, error: 'Project name is required' };
  }

  if (typeof name !== 'string') {
    return { valid: false, error: 'Project name must be a string' };
  }

  const trimmedName = name.trim();

  if (!trimmedName) {
    return { valid: false, error: 'Project name cannot be empty' };
  }

  if (trimmedName.length < 3) {
    return { valid: false, error: 'Project name must be at least 3 characters long' };
  }

  if (trimmedName.length > 100) {
    return { valid: false, error: 'Project name is too long (max 100 characters)' };
  }

  if (!/^[a-zA-Z0-9\s\-_]+$/.test(trimmedName)) {
    return { valid: false, error: 'Project name can only contain letters, numbers, spaces, hyphens, and underscores' };
  }

  return { valid: true };
};

/**
 * Validates task title
 * @param {string} title - Task title to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateTaskTitle = (title) => {
  if (!title) {
    return { valid: false, error: 'Task title is required' };
  }

  if (typeof title !== 'string') {
    return { valid: false, error: 'Task title must be a string' };
  }

  const trimmedTitle = title.trim();

  if (!trimmedTitle) {
    return { valid: false, error: 'Task title cannot be empty' };
  }

  if (trimmedTitle.length < 3) {
    return { valid: false, error: 'Task title must be at least 3 characters long' };
  }

  if (trimmedTitle.length > 200) {
    return { valid: false, error: 'Task title is too long (max 200 characters)' };
  }

  return { valid: true };
};

/**
 * Validates task status
 * @param {string} status - Task status to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateTaskStatus = (status) => {
  const validStatuses = ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'];

  if (!status) {
    return { valid: false, error: 'Task status is required' };
  }

  if (typeof status !== 'string') {
    return { valid: false, error: 'Task status must be a string' };
  }

  if (!validStatuses.includes(status.toLowerCase())) {
    return { valid: false, error: `Task status must be one of: ${validStatuses.join(', ')}` };
  }

  return { valid: true };
};

/**
 * Validates task priority
 * @param {string} priority - Task priority to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateTaskPriority = (priority) => {
  const validPriorities = ['low', 'medium', 'high', 'urgent'];

  if (!priority) {
    return { valid: false, error: 'Task priority is required' };
  }

  if (typeof priority !== 'string') {
    return { valid: false, error: 'Task priority must be a string' };
  }

  if (!validPriorities.includes(priority.toLowerCase())) {
    return { valid: false, error: `Task priority must be one of: ${validPriorities.join(', ')}` };
  }

  return { valid: true };
};

/**
 * Validates date format and range
 * @param {string|Date} date - Date to validate
 * @param {Object} options - Validation options
 * @param {boolean} options.allowPast - Allow past dates (default: false)
 * @param {Date} options.minDate - Minimum allowed date
 * @param {Date} options.maxDate - Maximum allowed date
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateDate = (date, options = {}) => {
  const { allowPast = false, minDate, maxDate } = options;

  if (!date) {
    return { valid: false, error: 'Date is required' };
  }

  let dateObj;

  if (date instanceof Date) {
    dateObj = date;
  } else if (typeof date === 'string') {
    dateObj = new Date(date);
  } else {
    return { valid: false, error: 'Invalid date format' };
  }

  if (isNaN(dateObj.getTime())) {
    return { valid: false, error: 'Invalid date' };
  }

  const now = new Date();

  if (!allowPast && dateObj < now) {
    return { valid: false, error: 'Date cannot be in the past' };
  }

  if (minDate && dateObj < minDate) {
    return { valid: false, error: `Date cannot be before ${minDate.toISOString()}` };
  }

  if (maxDate && dateObj > maxDate) {
    return { valid: false, error: `Date cannot be after ${maxDate.toISOString()}` };
  }

  return { valid: true };
};

/**
 * Validates user role
 * @param {string} role - User role to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateUserRole = (role) => {
  const validRoles = ['user', 'admin', 'manager', 'developer'];

  if (!role) {
    return { valid: false, error: 'User role is required' };
  }

  if (typeof role !== 'string') {
    return { valid: false, error: 'User role must be a string' };
  }

  if (!validRoles.includes(role.toLowerCase())) {
    return { valid: false, error: `User role must be one of: ${validRoles.join(', ')}` };
  }

  return { valid: true };
};

/**
 * Validates username
 * @param {string} username - Username to validate
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateUsername = (username) => {
  if (!username) {
    return { valid: false, error: 'Username is required' };
  }

  if (typeof username !== 'string') {
    return { valid: false, error: 'Username must be a string' };
  }

  const trimmedUsername = username.trim();

  if (!trimmedUsername) {
    return { valid: false, error: 'Username cannot be empty' };
  }

  if (trimmedUsername.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters long' };
  }

  if (trimmedUsername.length > 30) {
    return { valid: false, error: 'Username is too long (max 30 characters)' };
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(trimmedUsername)) {
    return { valid: false, error: 'Username can only contain letters, numbers, hyphens, and underscores' };
  }

  if (/^[0-9]/.test(trimmedUsername)) {
    return { valid: false, error: 'Username cannot start with a number' };
  }

  return { valid: true };
};

/**
 * Validates URL format
 * @param {string} url - URL to validate
 * @param {Object} options - Validation options
 * @param {boolean} options.requireProtocol - Require protocol (default: true)
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateUrl = (url, options = {}) => {
  const { requireProtocol = true } = options;

  if (!url) {
    return { valid: false, error: 'URL is required' };
  }

  if (typeof url !== 'string') {
    return { valid: false, error: 'URL must be a string' };
  }

  const trimmedUrl = url.trim();

  if (!trimmedUrl) {
    return { valid: false, error: 'URL cannot be empty' };
  }

  const validatorOptions = {
    protocols: ['http', 'https'],
    require_protocol: requireProtocol,
    require_valid_protocol: true,
    allow_underscores: true
  };

  if (!validator.isURL(trimmedUrl, validatorOptions)) {
    return { valid: false, error: 'Invalid URL format' };
  }

  return { valid: true };
};

/**
 * Validates pagination parameters
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {{valid: boolean, error?: string, page?: number, limit?: number}} Validation result
 */


const validatePagination = (page, limit) => {
  const parsedPage = parseInt(page, 10);
  const parsedLimit = parseInt(limit, 10);

  if (isNaN(parsedPage) || parsedPage < 1) {
    return { valid: false, error: 'Page must be a positive integer' };
  }

  if (isNaN(parsedLimit) || parsedLimit < 1) {
    return { valid: false, error: 'Limit must be a positive integer' };
  }

  if (parsedLimit > 100) {
    return { valid: false, error: 'Limit cannot exceed 100 items per page' };
  }

  return { valid: true, page: parsedPage, limit: parsedLimit };
};

/**
 * Sanitizes string input
 * @param {string} input - String to sanitize
 * @returns {string} Sanitized string
 */


const sanitizeString = (input) => {
  if (typeof input !== 'string') {
    return '';
  }

  return validator.escape(input.trim());
};

/**
 * Validates array of IDs
 * @param {Array} ids - Array of IDs to validate
 * @param {Object} options - Validation options
 * @param {number} options.maxLength - Maximum array length
 * @returns {{valid: boolean, error?: string}} Validation result
 */


const validateIdArray = (ids, options = {}) => {
  const { maxLength = 50 } = options;

  if (!Array.isArray(ids)) {
    return { valid: false, error: 'IDs must be provided as an array' };
  }

  if (ids.length === 0) {
    return { valid: false, error: 'At least one ID is required' };
  }

  if (ids.length > maxLength) {
    return { valid: false, error: `Cannot process more than ${maxLength} IDs at once` };
  }

  for (const id of ids) {
    if (!id || typeof id !== 'string') {
      return { valid: false, error: 'All IDs must be valid strings' };
    }
  }

  return { valid: true };
};

module.exports = {
  validateEmail,
  validatePassword,
  validateProjectName,
  validateTaskTitle,
  validateTaskStatus,
  validateTaskPriority,
  validateDate,
  validateUserRole,
  validateUsername,
  validateUrl,
  validatePagination,
  sanitizeString,
  validateIdArray
};
