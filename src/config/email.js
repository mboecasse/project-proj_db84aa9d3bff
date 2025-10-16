// File: src/config/email.js
// Generated: 2025-10-16 14:29:21 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_53lw20kl1zog


const logger = require('../utils/logger');

/**
 * Validates SendGrid API key format
 * @param {string} apiKey - The API key to validate
 * @returns {boolean} True if valid, false otherwise
 */


const isValidSendGridApiKey = (apiKey) => {
  return apiKey && typeof apiKey === 'string' && apiKey.startsWith('SG.');
};

/**
 * Email service configuration object
 */


const emailConfig = {
  /**
   * Email provider configuration
   */
  provider: {
    name: 'sendgrid',
    apiKey: process.env.SENDGRID_API_KEY,
  },

  /**
   * Sender information
   */
  sender: {
    email: process.env.SENDER_EMAIL || 'noreply@taskmanager.com',
    name: process.env.SENDER_NAME || 'Task Manager',
  },

  /**
   * Email templates configuration
   */
  templates: {
    // Authentication templates
    welcome: {
      subject: 'Welcome to Task Manager',
      templateId: process.env.SENDGRID_TEMPLATE_WELCOME || 'd-welcome-template-id',
    },
    verifyEmail: {
      subject: 'Verify Your Email Address',
      templateId: process.env.SENDGRID_TEMPLATE_VERIFY_EMAIL || 'd-verify-email-template-id',
    },
    resetPassword: {
      subject: 'Reset Your Password',
      templateId: process.env.SENDGRID_TEMPLATE_RESET_PASSWORD || 'd-reset-password-template-id',
    },
    passwordChanged: {
      subject: 'Password Changed Successfully',
      templateId: process.env.SENDGRID_TEMPLATE_PASSWORD_CHANGED || 'd-password-changed-template-id',
    },

    // Task and project notifications
    taskAssigned: {
      subject: 'New Task Assigned to You',
      templateId: process.env.SENDGRID_TEMPLATE_TASK_ASSIGNED || 'd-task-assigned-template-id',
    },
    taskUpdated: {
      subject: 'Task Updated',
      templateId: process.env.SENDGRID_TEMPLATE_TASK_UPDATED || 'd-task-updated-template-id',
    },
    taskCompleted: {
      subject: 'Task Completed',
      templateId: process.env.SENDGRID_TEMPLATE_TASK_COMPLETED || 'd-task-completed-template-id',
    },
    taskDueSoon: {
      subject: 'Task Due Soon',
      templateId: process.env.SENDGRID_TEMPLATE_TASK_DUE_SOON || 'd-task-due-soon-template-id',
    },
    taskOverdue: {
      subject: 'Task Overdue',
      templateId: process.env.SENDGRID_TEMPLATE_TASK_OVERDUE || 'd-task-overdue-template-id',
    },

    // Team collaboration notifications
    projectInvite: {
      subject: 'You Have Been Invited to a Project',
      templateId: process.env.SENDGRID_TEMPLATE_PROJECT_INVITE || 'd-project-invite-template-id',
    },
    teamMemberAdded: {
      subject: 'New Team Member Added',
      templateId: process.env.SENDGRID_TEMPLATE_TEAM_MEMBER_ADDED || 'd-team-member-added-template-id',
    },
    projectUpdated: {
      subject: 'Project Updated',
      templateId: process.env.SENDGRID_TEMPLATE_PROJECT_UPDATED || 'd-project-updated-template-id',
    },
    commentAdded: {
      subject: 'New Comment on Task',
      templateId: process.env.SENDGRID_TEMPLATE_COMMENT_ADDED || 'd-comment-added-template-id',
    },

    // Digest and summary emails
    dailyDigest: {
      subject: 'Your Daily Task Summary',
      templateId: process.env.SENDGRID_TEMPLATE_DAILY_DIGEST || 'd-daily-digest-template-id',
    },
    weeklyReport: {
      subject: 'Your Weekly Progress Report',
      templateId: process.env.SENDGRID_TEMPLATE_WEEKLY_REPORT || 'd-weekly-report-template-id',
    },
  },

  /**
   * Email sending options
   */
  options: {
    // Retry configuration for failed emails
    retry: {
      attempts: parseInt(process.env.EMAIL_RETRY_ATTEMPTS, 10) || 3,
      delay: parseInt(process.env.EMAIL_RETRY_DELAY, 10) || 1000, // milliseconds
    },

    // Rate limiting to prevent overwhelming the email service
    rateLimit: {
      maxPerSecond: parseInt(process.env.EMAIL_RATE_LIMIT_PER_SECOND, 10) || 10,
      maxPerMinute: parseInt(process.env.EMAIL_RATE_LIMIT_PER_MINUTE, 10) || 100,
    },

    // Email queue settings (for background processing)
    queue: {
      enabled: process.env.EMAIL_QUEUE_ENABLED === 'true',
      priority: {
        high: 1,    // Authentication, password resets
        normal: 2,  // Task assignments, updates
        low: 3,     // Digests, reports
      },
    },

    // Batch sending configuration
    batch: {
      enabled: process.env.EMAIL_BATCH_ENABLED === 'true',
      size: parseInt(process.env.EMAIL_BATCH_SIZE, 10) || 100,
    },

    // Development/testing mode
    sandbox: process.env.NODE_ENV !== 'production',
  },

  /**
   * Email notification preferences defaults
   */
  notificationDefaults: {
    taskAssigned: true,
    taskUpdated: true,
    taskCompleted: true,
    taskDueSoon: true,
    taskOverdue: true,
    projectInvite: true,
    teamMemberAdded: true,
    commentAdded: true,
    dailyDigest: false,
    weeklyReport: false,
  },

  /**
   * Configuration validation status
   */
  _isValid: false,
};

/**
 * Validates the email configuration
 * @throws {Error} If configuration is invalid
 */


const validateConfig = () => {
  // Validate SendGrid API key
  if (!emailConfig.provider.apiKey) {
    const errorMsg = 'SENDGRID_API_KEY is required in environment variables';
    logger.error('Email configuration validation failed: API key missing');
    throw new Error(errorMsg);
  }

  if (!isValidSendGridApiKey(emailConfig.provider.apiKey)) {
    const errorMsg = 'Invalid SENDGRID_API_KEY format. SendGrid API keys must start with "SG."';
    logger.error('Email configuration validation failed: Invalid API key format');
    throw new Error(errorMsg);
  }

  // Validate sender email
  if (!emailConfig.sender.email) {
    const errorMsg = 'Sender email is required';
    logger.error('Email configuration validation failed: Sender email missing');
    throw new Error(errorMsg);
  }

  // Basic email format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(emailConfig.sender.email)) {
    const errorMsg = 'Invalid sender email format';
    logger.error('Email configuration validation failed: Invalid sender email format');
    throw new Error(errorMsg);
  }

  emailConfig._isValid = true;

  logger.info('Email configuration validated successfully', {
    provider: emailConfig.provider.name,
    sender: emailConfig.sender.email,
    sandboxMode: emailConfig.options.sandbox,
  });
};

// Validate configuration on module load
try {
  validateConfig();
} catch (error) {
  logger.error('Email configuration validation failed on initialization - email service will not be available', {
    error: error.message,
  });
  // Mark configuration as invalid but allow module to load
  emailConfig._isValid = false;
}

module.exports = emailConfig;
