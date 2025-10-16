// File: src/controllers/user.controller.js
// Generated: 2025-10-16 14:41:27 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_8a0ypdafkoi8


const ApiResponse = require('../utils/response');


const activityService = require('../services/activity.service');


const bcrypt = require('bcryptjs');


const logger = require('../utils/logger');


const userService = require('../services/user.service');

/**
 * User Controller
 * Handles profile updates, password changes, and user activity feed
 */
class UserController {
  /**
   * @desc Get current user profile
   * @route GET /api/users/profile
   * @access Private
   */
  async getProfile(req, res, next) {
    try {
      const userId = req.userId;

      const user = await userService.getUserById(userId);

      if (!user) {
        logger.warn('User profile not found', { userId });
        return res.status(404).json(
          ApiResponse.error('User profile not found', 404)
        );
      }

      logger.info('User profile retrieved successfully', { userId });

      return res.status(200).json(
        ApiResponse.success(user, 'Profile retrieved successfully')
      );
    } catch (error) {
      logger.error('Error retrieving user profile', {
        userId: req.userId,
        error: error.message,
        stack: error.stack
      });
      next(error);
    }
  }

  /**
   * @desc Update user profile
   * @route PUT /api/users/profile
   * @access Private
   */
  async updateProfile(req, res, next) {
    try {
      const userId = req.userId;
      const updates = req.body;

      // Remove sensitive fields that shouldn't be updated through this endpoint
      delete updates.password;
      delete updates.email;
      delete updates.role;
      delete updates.isActive;

      // Validate that there are updates to make
      if (Object.keys(updates).length === 0) {
        logger.warn('No valid fields to update', { userId });
        return res.status(400).json(
          ApiResponse.error('No valid fields to update', 400)
        );
      }

      const updatedUser = await userService.updateUser(userId, updates);

      if (!updatedUser) {
        logger.warn('User not found for profile update', { userId });
        return res.status(404).json(
          ApiResponse.error('User not found', 404)
        );
      }

      // Log activity
      await activityService.createActivity({
        userId,
        action: 'PROFILE_UPDATED',
        description: 'User updated their profile',
        metadata: { updatedFields: Object.keys(updates) }
      });

      logger.info('User profile updated successfully', {
        userId,
        updatedFields: Object.keys(updates)
      });

      return res.status(200).json(
        ApiResponse.success(updatedUser, 'Profile updated successfully')
      );
    } catch (error) {
      logger.error('Error updating user profile', {
        userId: req.userId,
        error: error.message,
        stack: error.stack
      });
      next(error);
    }
  }

  /**
   * @desc Change user password
   * @route POST /api/users/change-password
   * @access Private
   */
  async changePassword(req, res, next) {
    try {
      const userId = req.userId;
      const { currentPassword, newPassword } = req.body;

      // Validate required fields
      if (!currentPassword || !newPassword) {
        logger.warn('Missing required fields for password change', { userId });
        return res.status(400).json(
          ApiResponse.error('Current password and new password are required', 400)
        );
      }

      // Validate new password strength
      if (newPassword.length < 8) {
        logger.warn('New password too short', { userId });
        return res.status(400).json(
          ApiResponse.error('New password must be at least 8 characters long', 400)
        );
      }

      // Get user with password field
      const user = await userService.getUserByIdWithPassword(userId);

      if (!user) {
        logger.warn('User not found for password change', { userId });
        return res.status(404).json(
          ApiResponse.error('User not found', 404)
        );
      }

      // Verify current password
      const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

      if (!isPasswordValid) {
        logger.warn('Invalid current password provided', { userId });
        return res.status(401).json(
          ApiResponse.error('Current password is incorrect', 401)
        );
      }

      // Check if new password is same as current
      const isSamePassword = await bcrypt.compare(newPassword, user.password);

      if (isSamePassword) {
        logger.warn('New password same as current password', { userId });
        return res.status(400).json(
          ApiResponse.error('New password must be different from current password', 400)
        );
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      await userService.updatePassword(userId, hashedPassword);

      // Log activity
      await activityService.createActivity({
        userId,
        action: 'PASSWORD_CHANGED',
        description: 'User changed their password',
        metadata: { timestamp: new Date() }
      });

      logger.info('User password changed successfully', { userId });

      return res.status(200).json(
        ApiResponse.success(null, 'Password changed successfully')
      );
    } catch (error) {
      logger.error('Error changing user password', {
        userId: req.userId,
        error: error.message,
        stack: error.stack
      });
      next(error);
    }
  }

  /**
   * @desc Get user activity feed
   * @route GET /api/users/activity
   * @access Private
   */
  async getActivityFeed(req, res, next) {
    try {
      const userId = req.userId;
      const { page = 1, limit = 20, type } = req.query;

      // Validate pagination parameters
      const pageNum = parseInt(page, 10);
      const limitNum = parseInt(limit, 10);

      if (pageNum < 1 || limitNum < 1 || limitNum > 100) {
        logger.warn('Invalid pagination parameters', { userId, page, limit });
        return res.status(400).json(
          ApiResponse.error('Invalid pagination parameters', 400)
        );
      }

      const options = {
        page: pageNum,
        limit: limitNum,
        type: type || undefined
      };

      const activities = await activityService.getUserActivities(userId, options);

      logger.info('User activity feed retrieved successfully', {
        userId,
        page: pageNum,
        limit: limitNum,
        count: activities.data.length
      });

      return res.status(200).json(
        ApiResponse.success(
          {
            activities: activities.data,
            pagination: {
              page: activities.page,
              limit: activities.limit,
              total: activities.total,
              totalPages: activities.totalPages
            }
          },
          'Activity feed retrieved successfully'
        )
      );
    } catch (error) {
      logger.error('Error retrieving user activity feed', {
        userId: req.userId,
        error: error.message,
        stack: error.stack
      });
      next(error);
    }
  }
}


const userController = new UserController();

module.exports = {
  getProfile: userController.getProfile.bind(userController),
  updateProfile: userController.updateProfile.bind(userController),
  changePassword: userController.changePassword.bind(userController),
  getActivityFeed: userController.getActivityFeed.bind(userController)
};
