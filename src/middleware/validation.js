// File: src/middleware/validation.js
// Generated: 2025-10-16 14:38:14 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_se0nifki802s


const logger = require('../utils/logger');


const validators = require('../utils/validators');

const { body, param, query, validationResult } = require('express-validator');

/**
 * List of sensitive fields that should not be exposed in error responses
 */


const SENSITIVE_FIELDS = ['password', 'currentPassword', 'newPassword', 'confirmPassword'];

/**
 * Middleware to handle validation results
 */


const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => {
      const errorObj = {
        field: err.path || err.param,
        message: err.msg
      };

      // Only include value if it's not a sensitive field
      if (!SENSITIVE_FIELDS.includes(errorObj.field)) {
        errorObj.value = err.value;
      }

      return errorObj;
    });

    logger.warn('Validation failed', {
      path: req.path,
      method: req.method,
      errors: errorMessages
    });

    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: errorMessages
    });
  }

  next();
};

/**
 * User registration validation rules
 */


const validateUserRegistration = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail()
    .custom((value) => {
      if (!validators.isValidEmail(value)) {
        throw new Error('Email format is invalid');
      }
      return true;
    }),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .custom((value) => {
      const validation = validators.validatePasswordStrength(value);
      if (!validation.isValid) {
        throw new Error(validation.errors.join(', '));
      }
      return true;
    }),

  body('confirmPassword')
    .notEmpty()
    .withMessage('Password confirmation is required')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Passwords do not match');
      }
      return true;
    }),

  handleValidationErrors
];

/**
 * User login validation rules
 */


const validateUserLogin = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),

  body('password')
    .notEmpty()
    .withMessage('Password is required'),

  handleValidationErrors
];

/**
 * User update validation rules
 */


const validateUserUpdate = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),

  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail()
    .custom((value) => {
      if (!validators.isValidEmail(value)) {
        throw new Error('Email format is invalid');
      }
      return true;
    }),

  body('currentPassword')
    .optional()
    .notEmpty()
    .withMessage('Current password is required when changing password'),

  body('newPassword')
    .optional()
    .custom((value, { req }) => {
      if (req.body.currentPassword && !value) {
        throw new Error('New password is required');
      }
      if (value) {
        const validation = validators.validatePasswordStrength(value);
        if (!validation.isValid) {
          throw new Error(validation.errors.join(', '));
        }
      }
      return true;
    }),

  handleValidationErrors
];

/**
 * Project creation validation rules
 */


const validateProjectCreation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Project name is required')
    .isLength({ min: 3, max: 100 })
    .withMessage('Project name must be between 3 and 100 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),

  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date format')
    .toDate(),

  body('endDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date format')
    .toDate()
    .custom((value, { req }) => {
      if (req.body.startDate && value) {
        const start = new Date(req.body.startDate);
        const end = new Date(value);
        if (end <= start) {
          throw new Error('End date must be after start date');
        }
      }
      return true;
    }),

  body('status')
    .optional()
    .isIn(['planning', 'active', 'on_hold', 'completed', 'cancelled'])
    .withMessage('Invalid project status'),

  handleValidationErrors
];

/**
 * Project update validation rules
 */


const validateProjectUpdate = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Project name must be between 3 and 100 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),

  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date format')
    .toDate(),

  body('endDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date format')
    .toDate(),

  body('status')
    .optional()
    .isIn(['planning', 'active', 'on_hold', 'completed', 'cancelled'])
    .withMessage('Invalid project status'),

  handleValidationErrors
];

/**
 * Project ID validation
 */


const validateProjectId = [
  param('id')
    .notEmpty()
    .withMessage('Project ID is required')
    .isInt({ min: 1 })
    .withMessage('Invalid project ID'),

  handleValidationErrors
];

/**
 * Task creation validation rules
 */


const validateTaskCreation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Task title is required')
    .isLength({ min: 3, max: 200 })
    .withMessage('Task title must be between 3 and 200 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),

  body('projectId')
    .notEmpty()
    .withMessage('Project ID is required')
    .isInt({ min: 1 })
    .withMessage('Invalid project ID'),

  body('status')
    .optional()
    .isIn(['todo', 'in_progress', 'in_review', 'completed', 'blocked'])
    .withMessage('Invalid task status'),

  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid task priority'),

  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid due date format')
    .toDate()
    .custom((value) => {
      const now = new Date();
      const dueDate = new Date(value);
      if (dueDate < now) {
        throw new Error('Due date cannot be in the past');
      }
      return true;
    }),

  body('assignedTo')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Invalid assignee ID'),

  body('estimatedHours')
    .optional()
    .isFloat({ min: 0, max: 1000 })
    .withMessage('Estimated hours must be between 0 and 1000'),

  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),

  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each tag must be between 1 and 50 characters'),

  handleValidationErrors
];

/**
 * Task update validation rules
 */


const validateTaskUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Task title must be between 3 and 200 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),

  body('status')
    .optional()
    .isIn(['todo', 'in_progress', 'in_review', 'completed', 'blocked'])
    .withMessage('Invalid task status'),

  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid task priority'),

  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid due date format')
    .toDate(),

  body('assignedTo')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Invalid assignee ID'),

  body('estimatedHours')
    .optional()
    .isFloat({ min: 0, max: 1000 })
    .withMessage('Estimated hours must be between 0 and 1000'),

  body('actualHours')
    .optional()
    .isFloat({ min: 0, max: 1000 })
    .withMessage('Actual hours must be between 0 and 1000'),

  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),

  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each tag must be between 1 and 50 characters'),

  handleValidationErrors
];

/**
 * Task status update validation
 */


const validateTaskStatusUpdate = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['todo', 'in_progress', 'in_review', 'completed', 'blocked'])
    .withMessage('Invalid task status'),

  body('comment')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Comment must not exceed 500 characters'),

  handleValidationErrors
];

/**
 * Task ID validation
 */


const validateTaskId = [
  param('id')
    .notEmpty()
    .withMessage('Task ID is required')
    .isInt({ min: 1 })
    .withMessage('Invalid task ID'),

  handleValidationErrors
];

/**
 * Pagination validation
 */


const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),

  query('sortBy')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid sort field'),

  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),

  handleValidationErrors
];

/**
 * Task filters validation
 */


const validateTaskFilters = [
  query('status')
    .optional()
    .isIn(['todo', 'in_progress', 'in_review', 'completed', 'blocked'])
    .withMessage('Invalid task status'),

  query('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid task priority'),

  query('assignedTo')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Invalid assignee ID')
    .toInt(),

  query('projectId')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Invalid project ID')
    .toInt(),

  query('dueDateFrom')
    .optional()
    .isISO8601()
    .withMessage('Invalid due date from format')
    .toDate(),

  query('dueDateTo')
    .optional()
    .isISO8601()
    .withMessage('Invalid due date to format')
    .toDate(),

  query('search')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),

  handleValidationErrors
];

/**
 * Team member addition validation
 */


const validateTeamMemberAdd = [
  body('userId')
    .notEmpty()
    .withMessage('User ID is required')
    .isInt({ min: 1 })
    .withMessage('Invalid user ID'),

  body('role')
    .optional()
    .isIn(['owner', 'admin', 'member', 'viewer'])
    .withMessage('Invalid role'),

  handleValidationErrors
];

/**
 * Task assignment validation
 */


const validateTaskAssignment = [
  body('assignedTo')
    .notEmpty()
    .withMessage('Assignee ID is required')
    .isInt({ min: 1 })
    .withMessage('Invalid assignee ID'),

  handleValidationErrors
];

module.exports = {
  validateUserRegistration,
  validateUserLogin,
  validateUserUpdate,
  validateProjectCreation,
  validateProjectUpdate,
  validateProjectId,
  validateTaskCreation,
  validateTaskUpdate,
  validateTaskStatusUpdate,
  validateTaskId,
  validatePagination,
  validateTaskFilters,
  validateTeamMemberAdd,
  validateTaskAssignment,
  handleValidationErrors
};
