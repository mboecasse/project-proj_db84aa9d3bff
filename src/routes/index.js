// File: src/routes/index.js
// Generated: 2025-10-16 14:28:02 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_vhz7bgor6ozc


const authRoutes = require('./auth.routes');


const express = require('express');


const logger = require('../utils/logger');


const notificationRoutes = require('./notification.routes');


const projectRoutes = require('./project.routes');


const taskRoutes = require('./task.routes');


const router = express.Router();

// Import route modules

/**
 * Health check endpoint
 * Used by load balancers and monitoring systems
 * No authentication required
 */
router.get('/health', async (req, res) => {
  try {
    // Basic health check - minimal information disclosure
    const healthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString()
    };

    logger.info('Health check performed', { status: 'healthy' });

    res.status(200).json({
      success: true,
      data: healthStatus
    });
  } catch (error) {
    logger.error('Health check failed', { error: error.message });
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * API documentation endpoint
 * Provides minimal overview - detailed docs should be behind authentication
 */
router.get('/api/docs', (req, res) => {
  try {
    const documentation = {
      version: '1.0.0',
      name: 'Task Management API',
      description: 'Task management API',
      endpoints: {
        health: {
          path: '/health',
          method: 'GET',
          description: 'Health check endpoint'
        },
        api: {
          path: '/api/v1',
          description: 'API endpoints - authentication required'
        }
      }
    };

    logger.info('API documentation accessed');

    res.json({
      success: true,
      data: documentation
    });
  } catch (error) {
    logger.error('Failed to serve API documentation', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve API documentation'
    });
  }
});

/**
 * API v1 routes
 * All versioned API endpoints are mounted here
 */

const v1Router = express.Router();

// Mount route modules under v1
v1Router.use('/auth', authRoutes);
v1Router.use('/projects', projectRoutes);
v1Router.use('/tasks', taskRoutes);
v1Router.use('/notifications', notificationRoutes);

// Mount v1 router
router.use('/api/v1', v1Router);

/**
 * Root endpoint
 * Provides basic API information
 */
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Task Management API',
    version: '1.0.0',
    documentation: '/api/docs',
    health: '/health'
  });
});

/**
 * 404 handler for undefined routes
 * Must be placed after all valid route definitions
 */
router.use((req, res) => {
  logger.warn('Route not found', {
    method: req.method,
    url: req.url,
    ip: req.ip
  });

  res.status(404).json({
    success: false,
    error: 'Not Found',
    timestamp: new Date().toISOString()
  });
});

/**
 * Global error handler
 * Catches all errors passed through next(error)
 * Must be the last middleware
 */
router.use((err, req, res, next) => {
  // Log the error with full details
  logger.error('Global error handler caught error', {
    error: err.message,
    stack: err.stack,
    method: req.method,
    url: req.url,
    ip: req.ip
  });

  // Determine status code
  const statusCode = err.statusCode || err.status || 500;

  // Prepare error response - never expose stack traces or internal details
  const errorResponse = {
    success: false,
    error: statusCode === 500 ? 'Internal Server Error' : (err.message || 'An error occurred'),
    timestamp: new Date().toISOString()
  };

  res.status(statusCode).json(errorResponse);
});

module.exports = router;
