// File: src/config/logger.js
// Generated: 2025-10-16 14:27:58 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_h1mwnd0ymrgy


const fs = require('fs');


const path = require('path');


const winston = require('winston');

// Ensure logs directory exists


const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Define log levels


const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4
};

// Define colors for each level


const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'blue'
};

winston.addColors(colors);

// Determine log level based on environment


const level = () => {
  const env = process.env.NODE_ENV || 'development';
  return env === 'development' ? 'debug' : 'info';
};

// Sensitive data sanitization function


const sanitizeData = (data) => {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const sensitiveFields = ['password', 'token', 'authorization', 'apiKey', 'secret', 'accessToken', 'refreshToken'];
  const sanitized = Array.isArray(data) ? [...data] : { ...data };

  Object.keys(sanitized).forEach(key => {
    const lowerKey = key.toLowerCase();
    if (sensitiveFields.some(field => lowerKey.includes(field.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeData(sanitized[key]);
    }
  });

  return sanitized;
};

// Custom format for sanitizing metadata


const sanitizeFormat = winston.format((info) => {
  if (info.metadata) {
    info.metadata = sanitizeData(info.metadata);
  }
  return info;
});

// Development format - human readable with colors


const developmentFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize({ all: true }),
  winston.format.metadata({ fillExcept: ['message', 'level', 'timestamp', 'label'] }),
  sanitizeFormat(),
  winston.format.printf((info) => {
    const { timestamp, level, message, metadata } = info;
    const metaStr = Object.keys(metadata).length ? `\n${JSON.stringify(metadata, null, 2)}` : '';
    return `${timestamp} [${level}]: ${message}${metaStr}`;
  })
);

// Production format - JSON with full error stacks


const productionFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.metadata({ fillExcept: ['message', 'level', 'timestamp'] }),
  sanitizeFormat(),
  winston.format.json()
);

// Determine format based on environment


const logFormat = process.env.NODE_ENV === 'production' ? productionFormat : developmentFormat;

// Define transports


const transports = [];

// Console transport for development
if (process.env.NODE_ENV !== 'production') {
  transports.push(
    new winston.transports.Console({
      format: developmentFormat
    })
  );
}

// File transport for combined logs
transports.push(
  new winston.transports.File({
    filename: path.join(logsDir, 'combined.log'),
    format: productionFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5
  })
);

// File transport for error logs
transports.push(
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    format: productionFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5
  })
);

// Create logger instance


const logger = winston.createLogger({
  level: level(),
  levels,
  format: logFormat,
  transports,
  exitOnError: false
});

/**
 * Log HTTP request with correlation ID and context
 * @param {Object} req - Express request object
 * @param {string} message - Log message
 */
logger.logRequest = (req, message) => {
  const correlationId = req.headers['x-correlation-id'] || req.id || 'N/A';
  const userId = req.userId || req.user?._id || req.user?.id || 'anonymous';
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';

  logger.info(message, {
    correlationId,
    method: req.method,
    path: req.path,
    userId,
    ip,
    userAgent: req.get('user-agent') || 'unknown'
  });
};

/**
 * Log error with full context and stack trace
 * @param {Error} error - Error object
 * @param {Object} context - Additional context
 */
logger.logError = (error, context = {}) => {
  logger.error(error.message, {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: error.code
    },
    context: sanitizeData(context)
  });
};

/**
 * Log WebSocket event with socket and user context
 * @param {string} event - WebSocket event name
 * @param {Object} data - Event data
 */
logger.logWebSocket = (event, data = {}) => {
  const socketId = data.socketId || 'unknown';
  const userId = data.userId || 'anonymous';
  const sanitizedData = sanitizeData(data);

  logger.info(`WebSocket: ${event}`, {
    event,
    socketId,
    userId,
    data: sanitizedData
  });
};

module.exports = logger;
