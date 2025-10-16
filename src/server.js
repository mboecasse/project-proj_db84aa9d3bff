// File: src/server.js
// Generated: 2025-10-16 14:37:48 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_a584xitqulvg


const cors = require('cors');


const express = require('express');


const helmet = require('helmet');


const http = require('http');


const morgan = require('morgan');


const routes = require('./routes/index');

const { initializeSocket } = require('./config/socket');

const { redisClient, pubSubClient, healthCheck, shutdown, cache } = require('./config/redis');

const { sequelize, testConnection, gracefulShutdown, Sequelize } = require('./config/database');

// Initialize Express app


const app = express();


const server = http.createServer(app);

// Initialize Socket.io


const io = initializeSocket(server);

// Configuration


const PORT = process.env.PORT || 3000;


const NODE_ENV = process.env.NODE_ENV || 'development';


const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: CLIENT_URL,
  credentials: true
}));

// Body parsing middleware with size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use(morgan(NODE_ENV === 'development' ? 'dev' : 'combined'));

// Attach Socket.io instance to request object
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// Mount API routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);

  const statusCode = err.statusCode || 500;
  const response = {
    success: false,
    message: err.message || 'Internal server error'
  };

  // Include stack trace in development
  if (NODE_ENV === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
});

/**
 * Initialize database and Redis connections
 * @returns {Promise<void>}
 */
async function initializeConnections() {
  try {
    // Connect to PostgreSQL
    await testConnection();
    console.log('✓ PostgreSQL connected successfully');

    // Connect to Redis
    await healthCheck();
    console.log('✓ Redis connected successfully');
  } catch (error) {
    console.error('Failed to initialize connections:', error.message);
    throw error;
  }
}

/**
 * Gracefully shutdown server and close all connections
 * @returns {Promise<void>}
 */
async function gracefulShutdownHandler() {
  console.log('\nReceived shutdown signal. Starting graceful shutdown...');

  // Set timeout for forced shutdown
  const forceExitTimeout = setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);

  try {
    // Stop accepting new connections
    await new Promise((resolve, reject) => {
      server.close((err) => {
        if (err) {
          console.error('Error closing HTTP server:', err);
          reject(err);
        } else {
          console.log('✓ HTTP server closed');
          resolve();
        }
      });
    });

    // Close Socket.io connections
    io.close(() => {
      console.log('✓ Socket.io connections closed');
    });

    // Close database connection
    await gracefulShutdown();
    console.log('✓ Database connection closed');

    // Close Redis connections
    await shutdown();
    console.log('✓ Redis connections closed');

    clearTimeout(forceExitTimeout);
    console.log('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    console.error('Error during graceful shutdown:', error);
    clearTimeout(forceExitTimeout);
    process.exit(1);
  }
}

/**
 * Start the server
 * @returns {Promise<void>}
 */
async function startServer() {
  try {
    // Initialize connections
    await initializeConnections();

    // Start server
    server.listen(PORT, () => {
      const timestamp = new Date().toISOString();
      console.log('\n' + '='.repeat(60));
      console.log(`✓ Server started successfully`);
      console.log(`  Environment: ${NODE_ENV}`);
      console.log(`  Port: ${PORT}`);
      console.log(`  Timestamp: ${timestamp}`);
      console.log(`  URL: http://localhost:${PORT}`);
      console.log('='.repeat(60) + '\n');
    });

    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use`);
      } else {
        console.error('Server error:', error);
      }
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Register shutdown handlers
process.on('SIGTERM', gracefulShutdownHandler);
process.on('SIGINT', gracefulShutdownHandler);

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  gracefulShutdownHandler();
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdownHandler();
});

// Start the server
startServer();

// Export for testing
module.exports = { app, server, io };
