// File: src/app.js
// Generated: 2025-10-16 14:38:03 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_upo5e16kdry1


const compression = require('compression');


const cors = require('cors');


const crypto = require('crypto');


const express = require('express');


const helmet = require('helmet');


const logger = require('./utils/logger');

const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');


const {
  authEndpointsLimiter,
  anonymousLimiter,
  authenticatedLimiter,
  combinedLimiter
} = require('./middleware/rateLimiter');

// Initialize Express application


const app = express();

/**
 * Trust proxy configuration
 * Essential for rate limiting and IP detection behind reverse proxies (Nginx, load balancers)
 */
app.set('trust proxy', 1);

/**
 * Security middleware - Helmet
 * Sets various HTTP headers for security
 * Only enabled in production to avoid conflicts with development tools
 */
if (process.env.NODE_ENV === 'production') {
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
    })
  );
}

/**
 * CORS Configuration
 * Allows cross-origin requests from specified origins
 * Supports credentials for authentication cookies/headers
 */


const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',')
      : ['http://localhost:3000', 'http://localhost:3001'];

    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);

    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      logger.warn('CORS request blocked', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  exposedHeaders: ['X-Request-ID', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
  maxAge: 86400, // 24 hours
};

app.use(cors(corsOptions));

/**
 * Compression middleware
 * Compresses response bodies for improved performance
 */
app.use(
  compression({
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return compression.filter(req, res);
    },
    level: 6,
  })
);

/**
 * Body parser middleware
 * Parses incoming JSON and URL-encoded request bodies
 * Size limits prevent memory exhaustion attacks
 */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * Request ID middleware
 * Generates unique ID for each request for tracing and debugging
 */
app.use((req, res, next) => {
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-ID', req.id);
  next();
});

/**
 * Request logging middleware
 * Logs all incoming requests with method, path, and request ID
 */
app.use((req, res, next) => {
  const startTime = Date.now();

  // Log request
  logger.info('Incoming request', {
    requestId: req.id,
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed', {
      requestId: req.id,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
    });
  });

  next();
});

/**
 * Health check endpoint
 * Used by load balancers and monitoring systems
 * Must be before rate limiting to ensure availability
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

/**
 * API documentation endpoint
 * Provides basic API information
 */
app.get('/api', (req, res) => {
  res.status(200).json({
    name: 'Task Management API',
    version: '1.0.0',
    description: 'RESTful API for task management with authentication, projects, teams, and real-time notifications',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      users: '/api/users',
      projects: '/api/projects',
      tasks: '/api/tasks',
      teams: '/api/teams',
      notifications: '/api/notifications',
    },
  });
});

/**
 * Rate limiting middleware
 * Applies stricter limits to authentication endpoints to prevent brute force attacks
 * Skip rate limiting in test environment
 */
if (process.env.NODE_ENV !== 'test') {
  // Strict rate limiting for authentication endpoints
  app.use('/api/auth/login', authEndpointsLimiter);
  app.use('/api/auth/register', authEndpointsLimiter);
  app.use('/api/auth/forgot-password', authEndpointsLimiter);
  app.use('/api/auth/reset-password', authEndpointsLimiter);

  // Combined rate limiting for all other API routes
  // Applies authenticated or anonymous limiter based on user authentication status
  app.use('/api', combinedLimiter);
}

/**
 * API Routes
 * Mount all route handlers under /api prefix
 * Routes are defined in separate files for better organization
 */
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/teams', require('./routes/teams'));
app.use('/api/notifications', require('./routes/notifications'));

/**
 * 404 Not Found Handler
 * Catches all requests to undefined routes
 * Must be placed after all valid routes
 */
app.use(notFoundHandler);

/**
 * Global Error Handler
 * Catches all errors from routes and middleware
 * Must be the last middleware in the chain
 */
app.use(errorHandler);

/**
 * Graceful shutdown handler
 * Ensures server closes connections properly on SIGTERM/SIGINT
 */


const gracefulShutdown = (signal) => {
  logger.info(`${signal} signal received: closing HTTP server gracefully`);

  // Stop accepting new connections
  if (app.server) {
    app.server.close(() => {
      logger.info('HTTP server closed');

      // Close database connections, Redis, etc.
      process.exit(0);
    });

    // Force close after 30 seconds
    setTimeout(() => {
      logger.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 30000);
  } else {
    process.exit(0);
  }
};

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

/**
 * Unhandled rejection handler
 * Catches unhandled promise rejections
 */
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', {
    promise,
    reason: reason instanceof Error ? reason.message : reason,
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

/**
 * Uncaught exception handler
 * Catches uncaught exceptions and exits gracefully
 */
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', {
    error: error.message,
    stack: error.stack,
  });

  // Exit process after logging
  process.exit(1);
});

/**
 * Export configured Express application
 * Server.js will import this and start the HTTP server
 */
module.exports = app;
