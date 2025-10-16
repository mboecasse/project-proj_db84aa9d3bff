// File: src/models/index.js
// Generated: 2025-10-16 14:29:18 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_3y5eehx9k9lb


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');


const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'warn' }
  ]
});

// Log Prisma queries in development
if (process.env.NODE_ENV === 'development') {
  prisma.$on('query', (e) => {
    logger.debug('Prisma Query', {
      query: e.query,
      params: e.params,
      duration: `${e.duration}ms`
    });
  });
}

// Log Prisma errors
prisma.$on('error', (e) => {
  logger.error('Prisma Error', {
    message: e.message,
    target: e.target
  });
});

// Log Prisma warnings
prisma.$on('warn', (e) => {
  logger.warn('Prisma Warning', {
    message: e.message
  });
});

/**
 * Connect to database
 */


const connectDB = async () => {
  try {
    await prisma.$connect();
    logger.info('Database connected successfully');
  } catch (error) {
    logger.error('Database connection failed', {
      error: error.message
    });
    throw error;
  }
};

/**
 * Disconnect from database
 */


const disconnectDB = async () => {
  try {
    await prisma.$disconnect();
    logger.info('Database disconnected successfully');
  } catch (error) {
    logger.error('Database disconnection failed', {
      error: error.message
    });
    throw error;
  }
};

/**
 * Handle graceful shutdown
 */


const handleShutdown = async (signal) => {
  logger.info(`${signal} received, closing database connection...`);
  try {
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', { error: error.message });
    process.exit(1);
  }
};

process.on('SIGINT', () => {
  handleShutdown('SIGINT');
});

process.on('SIGTERM', () => {
  handleShutdown('SIGTERM');
});

// Create Index model placeholder for Prisma


const Index = prisma.index || prisma;

module.exports = Index;
module.exports.prisma = prisma;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
