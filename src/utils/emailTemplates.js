// File: src/utils/emailTemplates.js
// Generated: 2025-10-16 14:33:58 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_d4qs09ebxtdj


const logger = require('./logger');

async * Generates HTML and plain text email templates for various application events
 */

/**
 * Base email styles for consistent branding
 */


const emailStyles = {
  container: 'font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;',
  header: 'background-color: #4a90e2; color: white; padding: 30px; text-align: center; border-radius: 5px 5px 0 0;',
  body: 'background-color: white; padding: 30px; border-radius: 0 0 5px 5px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);',
  button: 'display: inline-block; padding: 12px 30px; background-color: #4a90e2; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;',
  footer: 'text-align: center; padding: 20px; color: #666; font-size: 12px;',
  heading: 'color: #333; margin-bottom: 20px;',
  text: 'color: #555; line-height: 1.6; margin-bottom: 15px;',
  link: 'color: #4a90e2; text-decoration: none;'
};

/**
 * Sanitize user input to prevent XSS in emails
 * @param {string} input - User-provided input
 * @returns {string} - Sanitized input
 */


const sanitizeInput = (input) => {
  if (!input || typeof input !== 'string') return '';

  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Validate and sanitize URL to prevent XSS attacks
 * @param {string} url - URL to validate
 * @returns {string} - Validated URL or empty string if invalid
 */


const validateUrl = (url) => {
  if (!url || typeof url !== 'string') return '';

  try {
    const urlObj = new URL(url);
    // Only allow http and https protocols
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
      logger.warn('Invalid URL protocol detected', { protocol: urlObj.protocol });
      return '';
    }
    return url;
  } catch (error) {
    logger.warn('Invalid URL format', { url, error: error.message });
    return '';
  }
};

/**
 * Escape URL for display in HTML text (not in href attributes)
 * @param {string} url - URL to escape
 * @returns {string} - HTML-escaped URL
 */


const escapeUrlForDisplay = (url) => {
  if (!url || typeof url !== 'string') return '';

  return url
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

/**
 * Generate email verification template
 * @param {Object} data - Template data
 * @param {string} data.userName - User's name
 * @param {string} data.verificationUrl - Verification link URL
 * @param {number} data.expiryHours - Link expiry time in hours
 * @returns {Object} - Email template with subject, html, and text
 */


const generateVerificationEmail = (data) => {
  try {
    const { userName, verificationUrl, expiryHours = 24 } = data;

    const safeUserName = sanitizeInput(userName);
    const safeUrl = validateUrl(verificationUrl);
    const displayUrl = escapeUrlForDisplay(safeUrl);

    if (!safeUrl) {
      throw new Error('Invalid verification URL');
    }

    const subject = 'Verify Your Email Address';

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">Welcome to TaskManager!</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            Thank you for registering with TaskManager! To complete your registration and start managing your projects,
            please verify your email address by clicking the button below.
          </p>
          <div style="text-align: center;">
            <a href="${safeUrl}" style="${emailStyles.button}">
              Verify Email Address
            </a>
          </div>
          <p style="${emailStyles.text}">
            Or copy and paste this link into your browser:
          </p>
          <p style="word-break: break-all; color: #4a90e2;">
            ${displayUrl}
          </p>
          <p style="${emailStyles.text}">
            <strong>This link will expire in ${expiryHours} hours.</strong>
          </p>
          <p style="${emailStyles.text}">
            If you didn't create an account with TaskManager, please ignore this email.
          </p>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
Welcome to TaskManager!

Hello ${safeUserName},

Thank you for registering with TaskManager! To complete your registration and start managing your projects, please verify your email address by clicking the link below:

${safeUrl}

This link will expire in ${expiryHours} hours.

If you didn't create an account with TaskManager, please ignore this email.

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated verification email template', { userName: safeUserName });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate verification email', { error: error.message });
    throw error;
  }
};

/**
 * Generate password reset template
 * @param {Object} data - Template data
 * @param {string} data.userName - User's name
 * @param {string} data.resetUrl - Password reset link URL
 * @param {number} data.expiryMinutes - Link expiry time in minutes
 * @returns {Object} - Email template with subject, html, and text
 */


const generatePasswordResetEmail = (data) => {
  try {
    const { userName, resetUrl, expiryMinutes = 30 } = data;

    const safeUserName = sanitizeInput(userName);
    const safeUrl = validateUrl(resetUrl);
    const displayUrl = escapeUrlForDisplay(safeUrl);

    if (!safeUrl) {
      throw new Error('Invalid reset URL');
    }

    const subject = 'Password Reset Request';

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">Password Reset</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            We received a request to reset your password for your TaskManager account.
            Click the button below to create a new password.
          </p>
          <div style="text-align: center;">
            <a href="${safeUrl}" style="${emailStyles.button}">
              Reset Password
            </a>
          </div>
          <p style="${emailStyles.text}">
            Or copy and paste this link into your browser:
          </p>
          <p style="word-break: break-all; color: #4a90e2;">
            ${displayUrl}
          </p>
          <p style="${emailStyles.text}">
            <strong>This link will expire in ${expiryMinutes} minutes.</strong>
          </p>
          <p style="${emailStyles.text}; color: #d9534f;">
            If you didn't request a password reset, please ignore this email or contact support if you have concerns about your account security.
          </p>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
Password Reset Request

Hello ${safeUserName},

We received a request to reset your password for your TaskManager account. Click the link below to create a new password:

${safeUrl}

This link will expire in ${expiryMinutes} minutes.

If you didn't request a password reset, please ignore this email or contact support if you have concerns about your account security.

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated password reset email template', { userName: safeUserName });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate password reset email', { error: error.message });
    throw error;
  }
};

/**
 * Generate welcome email template
 * @param {Object} data - Template data
 * @param {string} data.userName - User's name
 * @param {string} data.dashboardUrl - Dashboard URL
 * @returns {Object} - Email template with subject, html, and text
 */


const generateWelcomeEmail = (data) => {
  try {
    const { userName, dashboardUrl } = data;

    const safeUserName = sanitizeInput(userName);
    const safeDashboardUrl = validateUrl(dashboardUrl);
    const displayDashboardUrl = escapeUrlForDisplay(safeDashboardUrl);

    if (!safeDashboardUrl) {
      throw new Error('Invalid dashboard URL');
    }

    const subject = 'Welcome to TaskManager!';

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">Welcome Aboard!</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            Your email has been verified successfully! Welcome to TaskManager, where managing your projects and tasks becomes effortless.
          </p>
          <h3 style="${emailStyles.heading}">Getting Started:</h3>
          <ul style="${emailStyles.text}">
            <li>Create your first project</li>
            <li>Add tasks and assign team members</li>
            <li>Track progress with real-time updates</li>
            <li>Collaborate with your team efficiently</li>
          </ul>
          <div style="text-align: center;">
            <a href="${safeDashboardUrl}" style="${emailStyles.button}">
              Go to Dashboard
            </a>
          </div>
          <p style="${emailStyles.text}">
            If you have any questions or need assistance, our support team is here to help!
          </p>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
Welcome Aboard!

Hello ${safeUserName},

Your email has been verified successfully! Welcome to TaskManager, where managing your projects and tasks becomes effortless.

Getting Started:
- Create your first project
- Add tasks and assign team members
- Track progress with real-time updates
- Collaborate with your team efficiently

Visit your dashboard: ${safeDashboardUrl}

If you have any questions or need assistance, our support team is here to help!

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated welcome email template', { userName: safeUserName });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate welcome email', { error: error.message });
    throw error;
  }
};

/**
 * Generate task assignment notification email
 * @param {Object} data - Template data
 * @param {string} data.userName - Assigned user's name
 * @param {string} data.assignerName - Name of person who assigned the task
 * @param {string} data.taskTitle - Task title
 * @param {string} data.taskDescription - Task description
 * @param {string} data.projectName - Project name
 * @param {string} data.taskUrl - URL to view task
 * @param {string} data.dueDate - Task due date
 * @returns {Object} - Email template with subject, html, and text
 */


const generateTaskAssignmentEmail = (data) => {
  try {
    const { userName, assignerName, taskTitle, taskDescription, projectName, taskUrl, dueDate } = data;

    const safeUserName = sanitizeInput(userName);
    const safeAssignerName = sanitizeInput(assignerName);
    const safeTaskTitle = sanitizeInput(taskTitle);
    const safeTaskDescription = sanitizeInput(taskDescription);
    const safeProjectName = sanitizeInput(projectName);
    const safeTaskUrl = validateUrl(taskUrl);
    const displayTaskUrl = escapeUrlForDisplay(safeTaskUrl);
    const safeDueDate = dueDate ? sanitizeInput(dueDate) : 'Not specified';

    if (!safeTaskUrl) {
      throw new Error('Invalid task URL');
    }

    const subject = `New Task Assigned: ${safeTaskTitle}`;

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">New Task Assignment</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            ${safeAssignerName} has assigned you a new task in the project <strong>${safeProjectName}</strong>.
          </p>
          <div style="background-color: #f9f9f9; padding: 20px; border-left: 4px solid #4a90e2; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #333;">${safeTaskTitle}</h3>
            <p style="color: #555; margin-bottom: 10px;">${safeTaskDescription}</p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;">
              <strong>Project:</strong> ${safeProjectName}
            </p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;">
              <strong>Due Date:</strong> ${safeDueDate}
            </p>
          </div>
          <div style="text-align: center;">
            <a href="${safeTaskUrl}" style="${emailStyles.button}">
              View Task
            </a>
          </div>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
New Task Assignment

Hello ${safeUserName},

${safeAssignerName} has assigned you a new task in the project ${safeProjectName}.

Task: ${safeTaskTitle}
Description: ${safeTaskDescription}
Project: ${safeProjectName}
Due Date: ${safeDueDate}

View task: ${safeTaskUrl}

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated task assignment email template', { userName: safeUserName, taskTitle: safeTaskTitle });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate task assignment email', { error: error.message });
    throw error;
  }
};

/**
 * Generate mention notification email
 * @param {Object} data - Template data
 * @param {string} data.userName - Mentioned user's name
 * @param {string} data.mentionerName - Name of person who mentioned the user
 * @param {string} data.contextType - Type of context (comment, task, project)
 * @param {string} data.contextTitle - Title of the context
 * @param {string} data.message - Message content
 * @param {string} data.contextUrl - URL to view context
 * @returns {Object} - Email template with subject, html, and text
 */


const generateMentionEmail = (data) => {
  try {
    const { userName, mentionerName, contextType, contextTitle, message, contextUrl } = data;

    const safeUserName = sanitizeInput(userName);
    const safeMentionerName = sanitizeInput(mentionerName);
    const safeContextType = sanitizeInput(contextType);
    const safeContextTitle = sanitizeInput(contextTitle);
    const safeMessage = sanitizeInput(message);
    const safeContextUrl = validateUrl(contextUrl);
    const displayContextUrl = escapeUrlForDisplay(safeContextUrl);

    if (!safeContextUrl) {
      throw new Error('Invalid context URL');
    }

    const subject = `${safeMentionerName} mentioned you in ${safeContextType}`;

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">You've Been Mentioned</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            ${safeMentionerName} mentioned you in a ${safeContextType}: <strong>${safeContextTitle}</strong>
          </p>
          <div style="background-color: #f9f9f9; padding: 20px; border-left: 4px solid #4a90e2; margin: 20px 0;">
            <p style="color: #555; font-style: italic;">"${safeMessage}"</p>
          </div>
          <div style="text-align: center;">
            <a href="${safeContextUrl}" style="${emailStyles.button}">
              View ${safeContextType}
            </a>
          </div>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
You've Been Mentioned

Hello ${safeUserName},

${safeMentionerName} mentioned you in a ${safeContextType}: ${safeContextTitle}

Message: "${safeMessage}"

View ${safeContextType}: ${safeContextUrl}

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated mention email template', { userName: safeUserName, mentionerName: safeMentionerName });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate mention email', { error: error.message });
    throw error;
  }
};

/**
 * Generate task status update notification email
 * @param {Object} data - Template data
 * @param {string} data.userName - User's name
 * @param {string} data.updaterName - Name of person who updated the task
 * @param {string} data.taskTitle - Task title
 * @param {string} data.oldStatus - Previous status
 * @param {string} data.newStatus - New status
 * @param {string} data.projectName - Project name
 * @param {string} data.taskUrl - URL to view task
 * @returns {Object} - Email template with subject, html, and text
 */


const generateTaskUpdateEmail = (data) => {
  try {
    const { userName, updaterName, taskTitle, oldStatus, newStatus, projectName, taskUrl } = data;

    const safeUserName = sanitizeInput(userName);
    const safeUpdaterName = sanitizeInput(updaterName);
    const safeTaskTitle = sanitizeInput(taskTitle);
    const safeOldStatus = sanitizeInput(oldStatus);
    const safeNewStatus = sanitizeInput(newStatus);
    const safeProjectName = sanitizeInput(projectName);
    const safeTaskUrl = validateUrl(taskUrl);
    const displayTaskUrl = escapeUrlForDisplay(safeTaskUrl);

    if (!safeTaskUrl) {
      throw new Error('Invalid task URL');
    }

    const subject = `Task Updated: ${safeTaskTitle}`;

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">Task Status Updated</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            ${safeUpdaterName} has updated the status of a task in the project <strong>${safeProjectName}</strong>.
          </p>
          <div style="background-color: #f9f9f9; padding: 20px; border-left: 4px solid #4a90e2; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #333;">${safeTaskTitle}</h3>
            <p style="color: #666; font-size: 14px; margin: 5px 0;">
              <strong>Status changed:</strong> ${safeOldStatus} → ${safeNewStatus}
            </p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;">
              <strong>Project:</strong> ${safeProjectName}
            </p>
          </div>
          <div style="text-align: center;">
            <a href="${safeTaskUrl}" style="${emailStyles.button}">
              View Task
            </a>
          </div>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
Task Status Updated

Hello ${safeUserName},

${safeUpdaterName} has updated the status of a task in the project ${safeProjectName}.

Task: ${safeTaskTitle}
Status changed: ${safeOldStatus} → ${safeNewStatus}
Project: ${safeProjectName}

View task: ${safeTaskUrl}

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated task update email template', { userName: safeUserName, taskTitle: safeTaskTitle });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate task update email', { error: error.message });
    throw error;
  }
};

/**
 * Generate project invitation email
 * @param {Object} data - Template data
 * @param {string} data.userName - Invited user's name
 * @param {string} data.inviterName - Name of person who sent invitation
 * @param {string} data.projectName - Project name
 * @param {string} data.projectDescription - Project description
 * @param {string} data.invitationUrl - URL to accept invitation
 * @returns {Object} - Email template with subject, html, and text
 */


const generateProjectInvitationEmail = (data) => {
  try {
    const { userName, inviterName, projectName, projectDescription, invitationUrl } = data;

    const safeUserName = sanitizeInput(userName);
    const safeInviterName = sanitizeInput(inviterName);
    const safeProjectName = sanitizeInput(projectName);
    const safeProjectDescription = sanitizeInput(projectDescription);
    const safeInvitationUrl = validateUrl(invitationUrl);
    const displayInvitationUrl = escapeUrlForDisplay(safeInvitationUrl);

    if (!safeInvitationUrl) {
      throw new Error('Invalid invitation URL');
    }

    const subject = `Project Invitation: ${safeProjectName}`;

    const html = `
      <div style="${emailStyles.container}">
        <div style="${emailStyles.header}">
          <h1 style="margin: 0;">Project Invitation</h1>
        </div>
        <div style="${emailStyles.body}">
          <h2 style="${emailStyles.heading}">Hello ${safeUserName},</h2>
          <p style="${emailStyles.text}">
            ${safeInviterName} has invited you to collaborate on a project!
          </p>
          <div style="background-color: #f9f9f9; padding: 20px; border-left: 4px solid #4a90e2; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #333;">${safeProjectName}</h3>
            <p style="color: #555; margin-bottom: 10px;">${safeProjectDescription}</p>
          </div>
          <p style="${emailStyles.text}">
            Accept this invitation to start collaborating with your team members.
          </p>
          <div style="text-align: center;">
            <a href="${safeInvitationUrl}" style="${emailStyles.button}">
              Accept Invitation
            </a>
          </div>
        </div>
        <div style="${emailStyles.footer}">
          <p>© ${new Date().getFullYear()} TaskManager. All rights reserved.</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    `;

    const text = `
Project Invitation

Hello ${safeUserName},

${safeInviterName} has invited you to collaborate on a project!

Project: ${safeProjectName}
Description: ${safeProjectDescription}

Accept this invitation to start collaborating with your team members.

Accept invitation: ${safeInvitationUrl}

© ${new Date().getFullYear()} TaskManager. All rights reserved.
This is an automated email. Please do not reply.
    `;

    logger.info('Generated project invitation email template', { userName: safeUserName, projectName: safeProjectName });

    return { subject, html, text };
  } catch (error) {
    logger.error('Failed to generate project invitation email', { error: error.message });
    throw error;
  }
};


const EmailTemplates = {
  generateVerificationEmail,
  generatePasswordResetEmail,
  generateWelcomeEmail,
  generateTaskAssignmentEmail,
  generateMentionEmail,
  generateTaskUpdateEmail,
  generateProjectInvitationEmail
};

module.exports = EmailTemplates;
