// File: src/middleware/security.js
// Generated: 2025-10-16 14:29:15 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_kwntckvovytf


const cors = require('cors');


const helmet = require('helmet');


const hpp = require('hpp');


const logger = require('../utils/logger');


const mongoSanitize = require('express-mongo-sanitize');


const rateLimit = require('express-rate-limit');

/**
 * Configure security middleware for the Express application
 * Implements helmet, CORS, HPP, mongo sanitization, and rate limiting
 *
 * @param {Object} app - Express application instance
 */


const configureSecurityMiddleware = (app) => {
  try {
    // Helmet - Set security-related HTTP headers
    app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"]
        }
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    }));

    // CORS - Configure Cross-Origin Resource Sharing
    const corsOptions = {
      origin: (origin, callback) => {
        const allowedOrigins = process.env.CORS_ORIGIN
          ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
          : ['http://localhost:3000', 'http://localhost:5173'];

        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV === 'development') {
          callback(null, true);
        } else {
          logger.warn('CORS blocked request from origin', { origin });
          callback(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
      optionsSuccessStatus: 200,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
    };
    app.use(cors(corsOptions));

    // HPP - Protect against HTTP Parameter Pollution
    app.use(hpp({
      whitelist: [
        'status',
        'priority',
        'tags',
        'assignedTo',
        'createdBy',
        'sort',
        'fields'
      ]
    }));

    // Mongo Sanitize - Prevent NoSQL injection attacks
    app.use(mongoSanitize({
      replaceWith: '_',
      onSanitize: ({ req, key }) => {
        logger.warn('Sanitized potentially malicious input', {
          path: req.path,
          key,
          ip: req.ip
        });
      }
    }));

    // Rate limiting for general API endpoints
    const generalLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // Limit each IP to 100 requests per windowMs
      message: {
        success: false,
        error: 'Too many requests from this IP, please try again later'
      },
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => {
        // Skip rate limiting for health check endpoints
        return req.path === '/health' || req.path === '/api/health';
      },
      handler: (req, res) => {
        logger.warn('Rate limit exceeded', {
          ip: req.ip,
          path: req.path,
          userAgent: req.get('user-agent')
        });
        res.status(429).json({
          success: false,
          error: 'Too many requests from this IP, please try again later'
        });
      }
    });

    // Strict rate limiting for authentication endpoints
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5, // Limit each IP to 5 requests per windowMs
      skipSuccessfulRequests: true,
      message: {
        success: false,
        error: 'Too many authentication attempts, please try again later'
      },
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        logger.warn('Auth rate limit exceeded', {
          ip: req.ip,
          path: req.path,
          userAgent: req.get('user-agent')
        });
        res.status(429).json({
          success: false,
          error: 'Too many authentication attempts, please try again later'
        });
      }
    });

    // Apply rate limiters
    app.use('/api/', generalLimiter);
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
    app.use('/api/auth/forgot-password', authLimiter);
    app.use('/api/auth/reset-password', authLimiter);

    // Security headers middleware
    app.use((req, res, next) => {
      // Prevent clickjacking
      res.setHeader('X-Frame-Options', 'DENY');

      // Prevent MIME type sniffing
      res.setHeader('X-Content-Type-Options', 'nosniff');

      // Enable XSS protection
      res.setHeader('X-XSS-Protection', '1; mode=block');

      // Referrer policy
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

      // Permissions policy
      res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

      next();
    });

    // Log successful security middleware initialization
    logger.info('Security middleware configured successfully', {
      helmet: true,
      cors: true,
      hpp: true,
      mongoSanitize: true,
      rateLimiting: true
    });

  } catch (error) {
    logger.error('Failed to configure security middleware', {
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
};

module.exports = configureSecurityMiddleware;
