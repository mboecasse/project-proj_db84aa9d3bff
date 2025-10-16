// File: src/services/email.service.js
// Generated: 2025-10-16 14:42:13 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_jq715eihzpbw


const EmailTemplates = require('../utils/emailTemplates');


const emailConfig = require('../config/email');


const logger = require('../utils/logger');


const sgMail = require('@sendgrid/mail');

/**
 * Custom error class for email sending failures
 */
class EmailSendError extends Error {
  constructor(message, originalError) {
    super(message);
    this.name = 'EmailSendError';
    this.originalError = originalError;
  }
}

/**
 * Custom error class for rate limiting
 */
class RateLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RateLimitError';
  }
}

/**
 * Validates email address format
 * @param {string} email - Email address to validate
 * @returns {boolean} True if valid
 */


function isValidEmail(email) {
  if (!email || typeof email !== 'string') {
    return false;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * Email Service Class
 * Handles all email operations using SendGrid
 */
class EmailService {
  constructor() {
    // Validate API key before initialization
    if (!emailConfig.apiKey || typeof emailConfig.apiKey !== 'string' || emailConfig.apiKey.trim() === '') {
      throw new Error('SendGrid API key is missing or invalid in email configuration');
    }

    this.client = sgMail;
    this.client.setApiKey(emailConfig.apiKey);
    this.fromEmail = emailConfig.fromEmail;
    this.fromName = emailConfig.fromName;
    this.frontendUrl = emailConfig.frontendUrl;
    this.maxRetries = emailConfig.retryAttempts || 3;
    this.enableTracking = emailConfig.enableTracking !== false;

    // Validate from email
    if (!isValidEmail(this.fromEmail)) {
      throw new Error('Invalid from email address in configuration');
    }
  }

  /**
   * Validates email data before sending
   * @private
   * @param {Object} emailData - Email data to validate
   * @throws {Error} If validation fails
   */
  _validateEmailData(emailData) {
    if (!emailData.to || !isValidEmail(emailData.to)) {
      throw new Error(`Invalid recipient email address: ${emailData.to}`);
    }

    if (!emailData.subject || typeof emailData.subject !== 'string') {
      throw new Error('Email subject is required and must be a string');
    }

    if (!emailData.html && !emailData.text) {
      throw new Error('Email must contain either HTML or text content');
    }
  }

  /**
   * Send email with retry logic
   * @private
   * @param {Object} emailData - Email data object
   * @returns {Promise<Object>} Send result with messageId
   */
  async _sendEmailWithRetry(emailData, maxRetries = null) {
    const retries = maxRetries || this.maxRetries;
    let lastError;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        return await this._sendEmail(emailData);
      } catch (error) {
        lastError = error;
        logger.warn(`Email send attempt ${attempt} failed`, {
          to: emailData.to,
          type: emailData.type,
          error: error.message
        });

        if (attempt < retries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw new EmailSendError(`Failed to send email after ${retries} attempts`, lastError);
  }

  /**
   * Core email sending method
   * @private
   * @param {Object} emailData - Email data object
   * @returns {Promise<Object>} Send result
   */
  async _sendEmail(emailData) {
    // Validate email data before sending
    this._validateEmailData(emailData);

    const msg = {
      to: emailData.to,
      from: {
        email: this.fromEmail,
        name: this.fromName
      },
      subject: emailData.subject,
      text: emailData.text,
      html: emailData.html
    };

    // Add tracking settings if enabled
    if (this.enableTracking) {
      msg.trackingSettings = {
        clickTracking: { enable: true },
        openTracking: { enable: true }
      };
    }

    // Add custom headers if provided
    if (emailData.headers) {
      msg.headers = emailData.headers;
    }

    // Add categories for analytics
    if (emailData.categories) {
      msg.categories = emailData.categories;
    }

    try {
      const response = await this.client.send(msg);

      logger.info('Email sent successfully', {
        to: emailData.to,
        type: emailData.type,
        messageId: response[0].headers['x-message-id']
      });

      return {
        success: true,
        messageId: response[0].headers['x-message-id']
      };
    } catch (error) {
      logger.error('Email sending failed', {
        to: emailData.to,
        type: emailData.type,
        error: error.message,
        code: error.code,
        response: error.response ? error.response.body : null
      });

      throw new EmailSendError('Failed to send email', error);
    }
  }

  /**
   * Send verification email to new users
   * @param {Object} user - User object with email and name
   * @param {string} verificationToken - Unique verification token
   * @returns {Promise<Object>} Send result
   */
  async sendVerificationEmail(user, verificationToken) {
    try {
      const verificationUrl = `${this.frontendUrl}/verify-email?token=${verificationToken}`;

      const emailContent = EmailTemplates.getVerificationEmail({
        userName: user.name,
        verificationUrl,
        expiryHours: 24
      });

      const emailData = {
        to: user.email,
        subject: 'Verify Your Email Address',
        html: emailContent.html,
        text: emailContent.text,
        type: 'verification',
        categories: ['verification', 'authentication']
      };

      const result = await this._sendEmailWithRetry(emailData);

      logger.info('Verification email sent', {
        userId: user.id,
        email: user.email
      });

      return result;
    } catch (error) {
      logger.error('Failed to send verification email', {
        userId: user.id,
        email: user.email,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Send password reset email
   * @param {Object} user - User object with email and name
   * @param {string} resetToken - Password reset token
   * @returns {Promise<Object>} Send result
   */
  async sendPasswordResetEmail(user, resetToken) {
    try {
      const resetUrl = `${this.frontendUrl}/reset-password?token=${resetToken}`;

      const emailContent = EmailTemplates.getPasswordResetEmail({
        userName: user.name,
        resetUrl,
        expiryMinutes: 30
      });

      const emailData = {
        to: user.email,
        subject: 'Password Reset Request',
        html: emailContent.html,
        text: emailContent.text,
        type: 'password_reset',
        categories: ['password_reset', 'authentication'],
        headers: {
          'X-Priority': '1' // High priority
        }
      };

      const result = await this._sendEmailWithRetry(emailData);

      logger.info('Password reset email sent', {
        userId: user.id,
        email: user.email
      });

      return result;
    } catch (error) {
      logger.error('Failed to send password reset email', {
        userId: user.id,
        email: user.email,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Send task assignment notification email
   * @param {Object} task - Task object
   * @param {Object} assignee - User being assigned
   * @param {Object} assigner - User who assigned the task
   * @returns {Promise<void>}
   */
  async sendTaskAssignmentEmail(task, assignee, assigner) {
    try {
      const taskUrl = `${this.frontendUrl}/projects/${task.projectId}/tasks/${task.id}`;

      const emailContent = EmailTemplates.getTaskAssignmentEmail({
        assigneeName: assignee.name,
        taskTitle: task.title,
        projectName: task.projectName || 'Unknown Project',
        assignerName: assigner.name,
        taskUrl,
        dueDate: task.dueDate,
        priority: task.priority
      });

      const emailData = {
        to: assignee.email,
        subject: `New Task Assignment: ${task.title}`,
        html: emailContent.html,
        text: emailContent.text,
        type: 'task_assignment',
        categories: ['task', 'notification']
      };

      await this._sendEmailWithRetry(emailData);

      logger.info('Task assignment email sent', {
        taskId: task.id,
        assigneeId: assignee.id,
        assignerId: assigner.id
      });
    } catch (error) {
      logger.error('Failed to send task assignment email', {
        taskId: task.id,
        assigneeId: assignee.id,
        error: error.message
      });
      // Don't throw - task assignment should not fail if email fails
    }
  }

  /**
   * Send project invitation email
   * @param {Object} project - Project object
   * @param {Object} invitee - User being invited
   * @param {Object} inviter - User who sent the invitation
   * @returns {Promise<Object>} Send result
   */
  async sendProjectInvitationEmail(project, invitee, inviter) {
    try {
      const acceptUrl = `${this.frontendUrl}/invitations/accept?projectId=${project.id}&token=${invitee.invitationToken}`;
      const declineUrl = `${this.frontendUrl}/invitations/decline?projectId=${project.id}&token=${invitee.invitationToken}`;

      const emailContent = EmailTemplates.getProjectInvitationEmail({
        inviteeName: invitee.name,
        projectName: project.name,
        inviterName: inviter.name,
        acceptUrl,
        declineUrl,
        projectDescription: project.description
      });

      const emailData = {
        to: invitee.email,
        subject: `Project Invitation: ${project.name}`,
        html: emailContent.html,
        text: emailContent.text,
        type: 'project_invitation',
        categories: ['project', 'invitation']
      };

      const result = await this._sendEmailWithRetry(emailData);

      logger.info('Project invitation email sent', {
        projectId: project.id,
        inviteeEmail: invitee.email,
        inviterId: inviter.id
      });

      return result;
    } catch (error) {
      logger.error('Failed to send project invitation email', {
        projectId: project.id,
        inviteeEmail: invitee.email,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Send deadline reminder email
   * @param {Object} task - Task object
   * @param {Object} user - User to remind
   * @param {number} hoursUntilDeadline - Hours until task is due
   * @returns {Promise<void>}
   */
  async sendDeadlineReminderEmail(task, user, hoursUntilDeadline) {
    try {
      const taskUrl = `${this.frontendUrl}/projects/${task.projectId}/tasks/${task.id}`;

      // Determine urgency level
      let urgency = 'normal';
      if (hoursUntilDeadline <= 24) urgency = 'high';
      if (hoursUntilDeadline <= 6) urgency = 'critical';

      const emailContent = EmailTemplates.getDeadlineReminderEmail({
        userName: user.name,
        taskTitle: task.title,
        deadline: task.dueDate,
        taskUrl,
        urgency,
        hoursUntilDeadline
      });

      const emailData = {
        to: user.email,
        subject: `Deadline Reminder: ${task.title}`,
        html: emailContent.html,
        text: emailContent.text,
        type: 'deadline_reminder',
        categories: ['task', 'reminder', urgency]
      };

      if (urgency === 'critical') {
        emailData.headers = { 'X-Priority': '1' };
      }

      await this._sendEmailWithRetry(emailData);

      logger.info('Deadline reminder email sent', {
        taskId: task.id,
        userId: user.id,
        hoursUntilDeadline
      });
    } catch (error) {
      logger.error('Failed to send deadline reminder email', {
        taskId: task.id,
        userId: user.id,
        error: error.message
      });
      // Don't throw - reminder failure should not break the system
    }
  }

  /**
   * Send task comment notification email
   * @param {Object} task - Task object
   * @param {Object} comment - Comment object
   * @param {Array} recipients - Array of user objects to notify
   * @returns {Promise<void>}
   */
  async sendTaskCommentNotification(task, comment, recipients) {
    try {
      const taskUrl = `${this.frontendUrl}/projects/${task.projectId}/tasks/${task.id}`;

      const emailPromises = recipients.map(async (recipient) => {
        const emailContent = EmailTemplates.getTaskCommentNotification({
          userName: recipient.name,
          taskTitle: task.title,
          commenterName: comment.authorName,
          commentText: comment.text,
          taskUrl
        });

        const emailData = {
          to: recipient.email,
          subject: `New Comment on: ${task.title}`,
          html: emailContent.html,
          text: emailContent.text,
          type: 'task_comment',
          categories: ['task', 'comment', 'notification']
        };

        try {
          await this._sendEmailWithRetry(emailData);
          logger.info('Task comment notification sent', {
            taskId: task.id,
            recipientId: recipient.id,
            commentId: comment.id
          });
        } catch (error) {
          logger.error('Failed to send task comment notification', {
            taskId: task.id,
            recipientId: recipient.id,
            error: error.message
          });
        }
      });

      await Promise.allSettled(emailPromises);
    } catch (error) {
      logger.error('Failed to send task comment notifications', {
        taskId: task.id,
        error: error.message
      });
    }
  }

  /**
   * Send project update notification email
   * @param {Object} project - Project object
   * @param {Object} update - Update details
   * @param {Array} members - Array of project members to notify
   * @returns {Promise<void>}
   */
  async sendProjectUpdateNotification(project, update, members) {
    try {
      const projectUrl = `${this.frontendUrl}/projects/${project.id}`;

      const emailPromises = members.map(async (member) => {
        const emailContent = EmailTemplates.getProjectUpdateNotification({
          userName: member.name,
          projectName: project.name,
          updateType: update.type,
          updateDescription: update.description,
          updaterName: update.updaterName,
          projectUrl
        });

        const emailData = {
          to: member.email,
          subject: `Project Update: ${project.name}`,
          html: emailContent.html,
          text: emailContent.text,
          type: 'project_update',
          categories: ['project', 'update', 'notification']
        };

        try {
          await this._sendEmailWithRetry(emailData);
          logger.info('Project update notification sent', {
            projectId: project.id,
            memberId: member.id
          });
        } catch (error) {
          logger.error('Failed to send project update notification', {
            projectId: project.id,
            memberId: member.id,
            error: error.message
          });
        }
      });

      await Promise.allSettled(emailPromises);
    } catch (error) {
      logger.error('Failed to send project update notifications', {
        projectId: project.id,
        error: error.message
      });
    }
  }

  /**
   * Send batch notifications (digest emails)
   * @param {Array} notifications - Array of notification objects grouped by user
   * @returns {Promise<void>}
   */
  async sendBatchNotifications(notifications) {
    try {
      // Group notifications by user
      const groupedNotifications = notifications.reduce((acc, notification) => {
        const userId = notification.userId;
        if (!acc[userId]) {
          acc[userId] = {
            user: notification.user,
            items: []
          };
        }
        acc[userId].items.push(notification);
        return acc;
      }, {});

      const emailPromises = Object.values(groupedNotifications).map(async (group) => {
        const emailContent = EmailTemplates.getDigestNotification({
          userName: group.user.name,
          notifications: group.items,
          dashboardUrl: `${this.frontendUrl}/dashboard`
        });

        const emailData = {
          to: group.user.email,
          subject: `You have ${group.items.length} new notifications`,
          html: emailContent.html,
          text: emailContent.text,
          type: 'digest',
          categories: ['notification', 'digest']
        };

        try {
          await this._sendEmailWithRetry(emailData);
          logger.info('Batch notification sent', {
            userId: group.user.id,
            notificationCount: group.items.length
          });
        } catch (error) {
          logger.error('Failed to send batch notification', {
            userId: group.user.id,
            error: error.message
          });
        }
      });

      await Promise.allSettled(emailPromises);
    } catch (error) {
      logger.error('Failed to send batch notifications', {
        error: error.message
      });
    }
  }
}

// Create singleton instance


const emailService = new EmailService();

// Export service methods
module.exports = {
  sendVerificationEmail: emailService.sendVerificationEmail.bind(emailService),
  sendPasswordResetEmail: emailService.sendPasswordResetEmail.bind(emailService),
  sendTaskAssignmentEmail: emailService.sendTaskAssignmentEmail.bind(emailService),
  sendProjectInvitationEmail: emailService.sendProjectInvitationEmail.bind(emailService),
  sendDeadlineReminderEmail: emailService.sendDeadlineReminderEmail.bind(emailService),
  sendTaskCommentNotification: emailService.sendTaskCommentNotification.bind(emailService),
  sendProjectUpdateNotification: emailService.sendProjectUpdateNotification.bind(emailService),
  sendBatchNotifications: emailService.sendBatchNotifications.bind(emailService),
  EmailSendError,
  RateLimitError
};
