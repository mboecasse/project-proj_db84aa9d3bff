// File: src/controllers/auth.controller.js
// Generated: 2025-10-16 14:39:58 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_w4hk9b63gapj


const ApiResponse = require('../utils/response');


const User = require('../models/user.model');


const bcrypt = require('bcryptjs');


const crypto = require('crypto');


const emailService = require('../services/email.service');


const jwt = require('jsonwebtoken');


const logger = require('../utils/logger');


const redisClient = require('../config/redis');

const { ValidationError, ConflictError, UnauthorizedError } = require('../utils/errors');

/**
 * Generate JWT access token
 */


const generateAccessToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' }
  );
};

/**
 * Generate JWT refresh token
 */


const generateRefreshToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
  );
};

/**
 * Register new user
 */


const register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    // Check if user already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      logger.warn('Registration attempt with existing email', { email });
      throw new ConflictError('User with this email already exists');
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await User.create({
      email,
      password: hashedPassword,
      name
    });

    // Generate tokens
    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    // Store refresh token in Redis with expiry
    const refreshTokenExpiry = 7 * 24 * 60 * 60; // 7 days in seconds
    await redisClient.setex(`refresh_token:${user.id}`, refreshTokenExpiry, refreshToken);

    // Send welcome email
    try {
      await emailService.sendWelcomeEmail(user.email, user.name);
    } catch (emailError) {
      logger.error('Failed to send welcome email', {
        userId: user.id,
        email: user.email,
        error: emailError.message
      });
      // Don't fail registration if email fails
    }

    logger.info('User registered successfully', { userId: user.id, email: user.email });

    res.status(201).json(
      ApiResponse.success(
        {
          user: {
            id: user.id,
            email: user.email,
            name: user.name
          },
          accessToken,
          refreshToken
        },
        'User registered successfully'
      )
    );
  } catch (error) {
    logger.error('Registration failed', {
      email: req.body.email,
      error: error.message
    });
    next(error);
  }
};

/**
 * Login user
 */


const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
      logger.warn('Login attempt with non-existent email', { email });
      throw new UnauthorizedError('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      logger.warn('Login attempt with invalid password', { userId: user.id, email });
      throw new UnauthorizedError('Invalid email or password');
    }

    // Generate tokens
    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    // Store refresh token in Redis
    const refreshTokenExpiry = 7 * 24 * 60 * 60; // 7 days in seconds
    await redisClient.setex(`refresh_token:${user.id}`, refreshTokenExpiry, refreshToken);

    // Update last login
    await User.update(user.id, { lastLogin: new Date() });

    logger.info('User logged in successfully', { userId: user.id, email: user.email });

    res.json(
      ApiResponse.success(
        {
          user: {
            id: user.id,
            email: user.email,
            name: user.name
          },
          accessToken,
          refreshToken
        },
        'Login successful'
      )
    );
  } catch (error) {
    logger.error('Login failed', {
      email: req.body.email,
      error: error.message
    });
    next(error);
  }
};

/**
 * Refresh access token using refresh token
 */


const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new ValidationError('Refresh token is required');
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch (jwtError) {
      logger.warn('Invalid refresh token', { error: jwtError.message });
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const userId = decoded.userId;

    // Check if refresh token exists in Redis
    const storedToken = await redisClient.get(`refresh_token:${userId}`);
    if (!storedToken || storedToken !== refreshToken) {
      logger.warn('Refresh token not found or mismatch', { userId });
      throw new UnauthorizedError('Invalid refresh token');
    }

    // Verify user still exists
    const user = await User.findById(userId);
    if (!user) {
      logger.warn('Refresh token for non-existent user', { userId });
      throw new UnauthorizedError('User not found');
    }

    // Generate new tokens
    const newAccessToken = generateAccessToken(userId);
    const newRefreshToken = generateRefreshToken(userId);

    // Update refresh token in Redis
    const refreshTokenExpiry = 7 * 24 * 60 * 60; // 7 days in seconds
    await redisClient.setex(`refresh_token:${userId}`, refreshTokenExpiry, newRefreshToken);

    logger.info('Token refreshed successfully', { userId });

    res.json(
      ApiResponse.success(
        {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken
        },
        'Token refreshed successfully'
      )
    );
  } catch (error) {
    logger.error('Token refresh failed', { error: error.message });
    next(error);
  }
};

/**
 * Logout user
 */


const logout = async (req, res, next) => {
  try {
    const userId = req.userId;

    // Remove refresh token from Redis
    await redisClient.del(`refresh_token:${userId}`);

    logger.info('User logged out successfully', { userId });

    res.json(
      ApiResponse.success(null, 'Logout successful')
    );
  } catch (error) {
    logger.error('Logout failed', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Request password reset
 */


const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
      // Don't reveal if user exists or not for security
      logger.warn('Password reset requested for non-existent email', { email });
      return res.json(
        ApiResponse.success(
          null,
          'If an account with that email exists, a password reset link has been sent'
        )
      );
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedResetToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Store reset token in Redis with 1 hour expiry
    const resetTokenExpiry = 60 * 60; // 1 hour in seconds
    await redisClient.setex(
      `password_reset:${hashedResetToken}`,
      resetTokenExpiry,
      user.id.toString()
    );

    // Send password reset email
    try {
      await emailService.sendPasswordReset(user.email, resetToken);
      logger.info('Password reset email sent', { userId: user.id, email: user.email });
    } catch (emailError) {
      logger.error('Failed to send password reset email', {
        userId: user.id,
        email: user.email,
        error: emailError.message
      });
      throw new Error('Failed to send password reset email');
    }

    res.json(
      ApiResponse.success(
        null,
        'If an account with that email exists, a password reset link has been sent'
      )
    );
  } catch (error) {
    logger.error('Password reset request failed', {
      email: req.body.email,
      error: error.message
    });
    next(error);
  }
};

/**
 * Reset password using token
 */


const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      throw new ValidationError('Token and new password are required');
    }

    // Hash the token to match stored version
    const hashedResetToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    // Get user ID from Redis
    const userId = await redisClient.get(`password_reset:${hashedResetToken}`);
    if (!userId) {
      logger.warn('Invalid or expired password reset token', { token: hashedResetToken });
      throw new UnauthorizedError('Invalid or expired password reset token');
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      logger.warn('Password reset for non-existent user', { userId });
      throw new UnauthorizedError('User not found');
    }

    // Hash new password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await User.update(userId, { password: hashedPassword });

    // Delete reset token from Redis
    await redisClient.del(`password_reset:${hashedResetToken}`);

    // Invalidate all refresh tokens for this user
    await redisClient.del(`refresh_token:${userId}`);

    logger.info('Password reset successfully', { userId });

    res.json(
      ApiResponse.success(null, 'Password reset successfully')
    );
  } catch (error) {
    logger.error('Password reset failed', { error: error.message });
    next(error);
  }
};

/**
 * Get current user profile
 */


const getProfile = async (req, res, next) => {
  try {
    const userId = req.userId;

    const user = await User.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    logger.info('Profile fetched', { userId });

    res.json(
      ApiResponse.success(
        {
          id: user.id,
          email: user.email,
          name: user.name,
          createdAt: user.createdAt,
          lastLogin: user.lastLogin
        },
        'Profile retrieved successfully'
      )
    );
  } catch (error) {
    logger.error('Failed to fetch profile', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update user profile
 */


const updateProfile = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { name, email } = req.body;

    const updates = {};
    if (name) updates.name = name;
    if (email) updates.email = email;

    // If email is being updated, check if it's already in use
    if (email) {
      const existingUser = await User.findByEmail(email);
      if (existingUser && existingUser.id !== userId) {
        throw new ConflictError('Email already in use');
      }
    }

    const updatedUser = await User.update(userId, updates);

    logger.info('Profile updated', { userId, updates: Object.keys(updates) });

    res.json(
      ApiResponse.success(
        {
          id: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name
        },
        'Profile updated successfully'
      )
    );
  } catch (error) {
    logger.error('Failed to update profile', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Change password
 */


const changePassword = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      throw new ValidationError('Current password and new password are required');
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) {
      logger.warn('Invalid current password during password change', { userId });
      throw new UnauthorizedError('Current password is incorrect');
    }

    // Hash new password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await User.update(userId, { password: hashedPassword });

    // Invalidate all refresh tokens for this user
    await redisClient.del(`refresh_token:${userId}`);

    logger.info('Password changed successfully', { userId });

    res.json(
      ApiResponse.success(null, 'Password changed successfully')
    );
  } catch (error) {
    logger.error('Failed to change password', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  changePassword
};
