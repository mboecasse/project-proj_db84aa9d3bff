// File: src/config/constants.js
// Generated: 2025-10-16 14:30:06 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_uguhsv66fc7n

async * Defines all constants used throughout the application including user roles,
 * task statuses, priorities, notification types, error codes, and system limits.
 *
 * @module config/constants
 */

/**
 * User Roles
 * Defines the hierarchy of user roles in the system
 */


const USER_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  PROJECT_MANAGER: 'project_manager',
  MEMBER: 'member',
  GUEST: 'guest'
});

/**
 * Role Hierarchy
 * Numeric values for permission checking (higher number = more permissions)
 */


const ROLE_HIERARCHY = Object.freeze({
  [USER_ROLES.SUPER_ADMIN]: 5,
  [USER_ROLES.ADMIN]: 4,
  [USER_ROLES.PROJECT_MANAGER]: 3,
  [USER_ROLES.MEMBER]: 2,
  [USER_ROLES.GUEST]: 1
});

/**
 * Task Status
 * Defines all possible task statuses in the workflow
 */


const TASK_STATUS = Object.freeze({
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  IN_REVIEW: 'in_review',
  BLOCKED: 'blocked',
  COMPLETED: 'completed',
  ARCHIVED: 'archived'
});

/**
 * Valid Status Transitions
 * Defines which status transitions are allowed for workflow validation
 */


const VALID_STATUS_TRANSITIONS = Object.freeze({
  [TASK_STATUS.TODO]: [TASK_STATUS.IN_PROGRESS, TASK_STATUS.ARCHIVED],
  [TASK_STATUS.IN_PROGRESS]: [TASK_STATUS.IN_REVIEW, TASK_STATUS.BLOCKED, TASK_STATUS.TODO],
  [TASK_STATUS.IN_REVIEW]: [TASK_STATUS.COMPLETED, TASK_STATUS.IN_PROGRESS],
  [TASK_STATUS.BLOCKED]: [TASK_STATUS.TODO, TASK_STATUS.IN_PROGRESS],
  [TASK_STATUS.COMPLETED]: [TASK_STATUS.ARCHIVED, TASK_STATUS.IN_PROGRESS],
  [TASK_STATUS.ARCHIVED]: []
});

/**
 * Task Priority Levels
 * Defines priority levels for tasks
 */


const TASK_PRIORITY = Object.freeze({
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low'
});

/**
 * Priority Values
 * Numeric values for sorting and filtering by priority
 */


const PRIORITY_VALUES = Object.freeze({
  [TASK_PRIORITY.CRITICAL]: 4,
  [TASK_PRIORITY.HIGH]: 3,
  [TASK_PRIORITY.MEDIUM]: 2,
  [TASK_PRIORITY.LOW]: 1
});

/**
 * Notification Types
 * Defines all types of notifications that can be sent to users
 */


const NOTIFICATION_TYPES = Object.freeze({
  TASK_ASSIGNED: 'task_assigned',
  TASK_STATUS_CHANGED: 'task_status_changed',
  TASK_PRIORITY_CHANGED: 'task_priority_changed',
  TASK_COMMENT_ADDED: 'task_comment_added',
  TASK_MENTION: 'task_mention',
  TASK_DUE_SOON: 'task_due_soon',
  TASK_OVERDUE: 'task_overdue',
  PROJECT_INVITATION: 'project_invitation',
  PROJECT_MEMBER_ADDED: 'project_member_added',
  PROJECT_MEMBER_REMOVED: 'project_member_removed',
  PROJECT_ROLE_CHANGED: 'project_role_changed',
  TEAM_MEMBER_ADDED: 'team_member_added',
  TEAM_MEMBER_REMOVED: 'team_member_removed'
});

/**
 * Error Codes
 * Standardized error codes with HTTP status mappings
 */


const ERROR_CODES = Object.freeze({
  // Authentication errors (401)
  INVALID_CREDENTIALS: {
    code: 'AUTH_001',
    status: 401,
    message: 'Invalid credentials provided'
  },
  TOKEN_EXPIRED: {
    code: 'AUTH_002',
    status: 401,
    message: 'Authentication token has expired'
  },
  TOKEN_INVALID: {
    code: 'AUTH_003',
    status: 401,
    message: 'Invalid authentication token'
  },
  TOKEN_MISSING: {
    code: 'AUTH_004',
    status: 401,
    message: 'Authentication token is required'
  },
  SESSION_EXPIRED: {
    code: 'AUTH_005',
    status: 401,
    message: 'Session has expired'
  },

  // Authorization errors (403)
  INSUFFICIENT_PERMISSIONS: {
    code: 'AUTHZ_001',
    status: 403,
    message: 'Insufficient permissions to perform this action'
  },
  RESOURCE_FORBIDDEN: {
    code: 'AUTHZ_002',
    status: 403,
    message: 'Access to this resource is forbidden'
  },
  PROJECT_ACCESS_DENIED: {
    code: 'AUTHZ_003',
    status: 403,
    message: 'You do not have access to this project'
  },
  TASK_ACCESS_DENIED: {
    code: 'AUTHZ_004',
    status: 403,
    message: 'You do not have access to this task'
  },

  // Validation errors (400)
  INVALID_INPUT: {
    code: 'VAL_001',
    status: 400,
    message: 'Invalid input data provided'
  },
  MISSING_REQUIRED_FIELD: {
    code: 'VAL_002',
    status: 400,
    message: 'Required field is missing'
  },
  INVALID_STATUS_TRANSITION: {
    code: 'VAL_003',
    status: 400,
    message: 'Invalid status transition'
  },
  INVALID_PRIORITY: {
    code: 'VAL_004',
    status: 400,
    message: 'Invalid priority level'
  },
  INVALID_DATE_RANGE: {
    code: 'VAL_005',
    status: 400,
    message: 'Invalid date range'
  },
  INVALID_EMAIL: {
    code: 'VAL_006',
    status: 400,
    message: 'Invalid email address format'
  },
  INVALID_ROLE: {
    code: 'VAL_007',
    status: 400,
    message: 'Invalid user role'
  },
  PASSWORD_TOO_WEAK: {
    code: 'VAL_008',
    status: 400,
    message: 'Password does not meet security requirements'
  },

  // Resource errors (404)
  USER_NOT_FOUND: {
    code: 'RES_001',
    status: 404,
    message: 'User not found'
  },
  PROJECT_NOT_FOUND: {
    code: 'RES_002',
    status: 404,
    message: 'Project not found'
  },
  TASK_NOT_FOUND: {
    code: 'RES_003',
    status: 404,
    message: 'Task not found'
  },
  COMMENT_NOT_FOUND: {
    code: 'RES_004',
    status: 404,
    message: 'Comment not found'
  },
  NOTIFICATION_NOT_FOUND: {
    code: 'RES_005',
    status: 404,
    message: 'Notification not found'
  },
  TEAM_NOT_FOUND: {
    code: 'RES_006',
    status: 404,
    message: 'Team not found'
  },

  // Conflict errors (409)
  DUPLICATE_EMAIL: {
    code: 'CONF_001',
    status: 409,
    message: 'Email address already exists'
  },
  DUPLICATE_PROJECT_NAME: {
    code: 'CONF_002',
    status: 409,
    message: 'Project name already exists'
  },
  DUPLICATE_TASK_TITLE: {
    code: 'CONF_003',
    status: 409,
    message: 'Task with this title already exists in project'
  },
  USER_ALREADY_IN_PROJECT: {
    code: 'CONF_004',
    status: 409,
    message: 'User is already a member of this project'
  },
  TASK_ALREADY_ASSIGNED: {
    code: 'CONF_005',
    status: 409,
    message: 'Task is already assigned to this user'
  },

  // Rate limiting (429)
  RATE_LIMIT_EXCEEDED: {
    code: 'RATE_001',
    status: 429,
    message: 'Too many requests, please try again later'
  },

  // Server errors (500)
  DATABASE_ERROR: {
    code: 'SRV_001',
    status: 500,
    message: 'Database operation failed'
  },
  REDIS_ERROR: {
    code: 'SRV_002',
    status: 500,
    message: 'Cache operation failed'
  },
  WEBSOCKET_ERROR: {
    code: 'SRV_003',
    status: 500,
    message: 'WebSocket connection error'
  },
  INTERNAL_SERVER_ERROR: {
    code: 'SRV_004',
    status: 500,
    message: 'Internal server error'
  },
  EMAIL_SEND_FAILED: {
    code: 'SRV_005',
    status: 500,
    message: 'Failed to send email'
  },
  FILE_UPLOAD_FAILED: {
    code: 'SRV_006',
    status: 500,
    message: 'File upload failed'
  }
});

/**
 * WebSocket Event Types
 * Defines all WebSocket events for real-time communication
 */


const WS_EVENTS = Object.freeze({
  // Connection events
  CONNECTION: 'connection',
  DISCONNECT: 'disconnect',
  ERROR: 'error',

  // Client to server events
  SUBSCRIBE_PROJECT: 'subscribe_project',
  UNSUBSCRIBE_PROJECT: 'unsubscribe_project',
  SUBSCRIBE_TASK: 'subscribe_task',
  UNSUBSCRIBE_TASK: 'unsubscribe_task',
  SUBSCRIBE_NOTIFICATIONS: 'subscribe_notifications',
  UNSUBSCRIBE_NOTIFICATIONS: 'unsubscribe_notifications',

  // Server to client events
  TASK_CREATED: 'task_created',
  TASK_UPDATED: 'task_updated',
  TASK_DELETED: 'task_deleted',
  TASK_STATUS_CHANGED: 'task_status_changed',
  TASK_ASSIGNED: 'task_assigned',
  TASK_COMMENT_ADDED: 'task_comment_added',
  PROJECT_CREATED: 'project_created',
  PROJECT_UPDATED: 'project_updated',
  PROJECT_DELETED: 'project_deleted',
  PROJECT_MEMBER_ADDED: 'project_member_added',
  PROJECT_MEMBER_REMOVED: 'project_member_removed',
  NOTIFICATION_RECEIVED: 'notification_received',
  USER_ONLINE: 'user_online',
  USER_OFFLINE: 'user_offline',
  USER_TYPING: 'user_typing'
});

/**
 * Application Limits and Constraints
 * Defines maximum lengths and limits for various entities
 */


const LIMITS = Object.freeze({
  // String length limits
  MAX_PROJECT_NAME_LENGTH: 100,
  MAX_PROJECT_DESCRIPTION_LENGTH: 5000,
  MAX_TASK_TITLE_LENGTH: 200,
  MAX_TASK_DESCRIPTION_LENGTH: 5000,
  MAX_COMMENT_LENGTH: 2000,
  MAX_USER_NAME_LENGTH: 100,
  MAX_EMAIL_LENGTH: 255,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,

  // Entity count limits
  MAX_PROJECTS_PER_USER: 50,
  MAX_TASKS_PER_PROJECT: 1000,
  MAX_TEAM_MEMBERS_PER_PROJECT: 100,
  MAX_COMMENTS_PER_TASK: 500,
  MAX_ATTACHMENTS_PER_TASK: 10,
  MAX_TAGS_PER_TASK: 10,

  // Pagination
  PAGINATION_DEFAULT_LIMIT: 20,
  PAGINATION_MAX_LIMIT: 100,
  PAGINATION_MIN_LIMIT: 1,

  // File upload
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB in bytes
  MAX_AVATAR_SIZE: 2 * 1024 * 1024, // 2MB in bytes

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: 100,

  // Search
  MIN_SEARCH_QUERY_LENGTH: 2,
  MAX_SEARCH_QUERY_LENGTH: 100,
  MAX_SEARCH_RESULTS: 50
});

/**
 * Time Constants
 * Defines time-related constants in milliseconds
 */


const TIME_CONSTANTS = Object.freeze({
  // Token expiry
  ACCESS_TOKEN_EXPIRY: 15 * 60 * 1000, // 15 minutes
  REFRESH_TOKEN_EXPIRY: 7 * 24 * 60 * 60 * 1000, // 7 days
  PASSWORD_RESET_TOKEN_EXPIRY: 60 * 60 * 1000, // 1 hour
  EMAIL_VERIFICATION_TOKEN_EXPIRY: 24 * 60 * 60 * 1000, // 24 hours

  // Session
  SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes

  // Cache TTL
  CACHE_TTL_SHORT: 5 * 60, // 5 minutes (in seconds for Redis)
  CACHE_TTL_MEDIUM: 30 * 60, // 30 minutes
  CACHE_TTL_LONG: 24 * 60 * 60, // 24 hours

  // Notification
  NOTIFICATION_RETENTION_DAYS: 30,

  // Task due date warnings
  TASK_DUE_SOON_HOURS: 24, // Warn when task is due in 24 hours
  TASK_OVERDUE_CHECK_INTERVAL: 60 * 60 * 1000 // Check every hour
});

/**
 * Regex Patterns
 * Common validation patterns
 */


const REGEX_PATTERNS = Object.freeze({
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{

}})