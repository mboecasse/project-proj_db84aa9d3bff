// File: src/config/database.js
// Generated: 2025-10-16 14:28:21 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ex1a63ilpqzw


const { Sequelize } = require('sequelize');

/**
 * Validate required environment variables for production
 */


const validateProductionEnv = () => {
  const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};

/**
 * Validate required environment variables for non-production
 */


const validateNonProductionEnv = () => {
  const required = ['DB_USER', 'DB_PASSWORD'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}. Default credentials are not allowed.`);
  }
};

/**
 * Get database configuration based on environment
 * @returns {Object} Database configuration object
 */


const getConfig = () => {
  const env = process.env.NODE_ENV || 'development';

  const baseConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    database: process.env.DB_NAME || 'taskmanager_dev',
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    dialect: 'postgres',
    define: {
      timestamps: true,
      underscored: true,
      freezeTableName: true
    },
    timezone: '+00:00',
    pool: {
      max: 25,
      min: 5,
      acquire: 60000,
      idle: 10000,
      evict: 1000
    },
    dialectOptions: {
      statement_timeout: 30000,
      idle_in_transaction_session_timeout: 60000,
      application_name: 'taskmanager_api'
    }
  };

  const configs = {
    development: {
      ...baseConfig,
      logging: false,
      pool: {
        ...baseConfig.pool,
        max: 20
      }
    },
    test: {
      ...baseConfig,
      database: process.env.DB_NAME || 'taskmanager_test',
      logging: false,
      pool: {
        ...baseConfig.pool,
        max: 10,
        min: 2
      }
    },
    production: {
      ...baseConfig,
      logging: false,
      pool: {
        ...baseConfig.pool,
        max: 30
      },
      dialectOptions: {
        ...baseConfig.dialectOptions,
        ssl: {
          require: true,
          rejectUnauthorized: true
        }
      }
    }
  };

  return configs[env] || configs.development;
};

/**
 * Initialize Sequelize instance
 */

let sequelize;


const initializeDatabase = () => {
  const env = process.env.NODE_ENV || 'development';

  // Validate environment variables in all environments
  if (env === 'production') {
    validateProductionEnv();
  } else {
    validateNonProductionEnv();
  }

  const config = getConfig();

  // Use DATABASE_URL if provided (common in production environments)
  if (process.env.DATABASE_URL && env === 'production') {
    sequelize = new Sequelize(process.env.DATABASE_URL, {
      dialect: 'postgres',
      logging: config.logging,
      define: config.define,
      timezone: config.timezone,
      pool: config.pool,
      dialectOptions: config.dialectOptions
    });
  } else {
    sequelize = new Sequelize(
      config.database,
      config.username,
      config.password,
      config
    );
  }

  return sequelize;
};

// Initialize database connection
sequelize = initializeDatabase();

/**
 * Test database connection
 * @returns {Promise<boolean>} Connection status
 */


const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established successfully');
    return true;
  } catch (error) {
    console.error('Unable to connect to database:', error.message);
    throw error;
  }
};

/**
 * Graceful shutdown handler
 * Closes database connections on application termination
 */


const gracefulShutdown = async () => {
  try {
    await sequelize.close();
    console.log('Database connections closed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error closing database connections:', error.message);
    process.exit(1);
  }
};

// Register shutdown handlers
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

// Export sequelize instance and utilities
module.exports = {
  sequelize,
  testConnection,
  gracefulShutdown,
  Sequelize
};
