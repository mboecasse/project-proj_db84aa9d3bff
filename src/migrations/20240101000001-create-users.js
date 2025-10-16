// File: src/migrations/20240101000001-create-users.js
// Generated: 2025-10-16 14:31:19 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_9wnh1jxi3yg1

module.exports = {
  /**
   * Run the migration - Create users table with all constraints and indexes
   *
   * @param {Object} queryInterface - Sequelize query interface
   * @param {Object} Sequelize - Sequelize types
   */
  up: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create users table
      await queryInterface.createTable('users', {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.UUIDV4,
          primaryKey: true,
          allowNull: false,
          comment: 'Unique user identifier'
        },
        email: {
          type: Sequelize.STRING(255),
          allowNull: false,
          unique: true,
          comment: 'User email address for authentication'
        },
        username: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          comment: 'Unique username for display purposes'
        },
        password_hash: {
          type: Sequelize.STRING(255),
          allowNull: false,
          comment: 'Hashed password (never store plain text)'
        },
        first_name: {
          type: Sequelize.STRING(100),
          allowNull: true,
          comment: 'User first name'
        },
        last_name: {
          type: Sequelize.STRING(100),
          allowNull: true,
          comment: 'User last name'
        },
        avatar_url: {
          type: Sequelize.STRING(500),
          allowNull: true,
          comment: 'URL to user profile picture'
        },
        role: {
          type: Sequelize.ENUM('admin', 'manager', 'member'),
          defaultValue: 'member',
          allowNull: false,
          comment: 'User role for authorization (admin, manager, member)'
        },
        is_active: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
          allowNull: false,
          comment: 'Account activation status (soft delete)'
        },
        is_verified: {
          type: Sequelize.BOOLEAN,
          defaultValue: false,
          allowNull: false,
          comment: 'Email verification status'
        },
        last_login_at: {
          type: Sequelize.DATE,
          allowNull: true,
          comment: 'Timestamp of last successful login'
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          comment: 'Record creation timestamp'
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          comment: 'Record last update timestamp'
        }
      }, {
        comment: 'Users table for authentication and user management',
        transaction
      });

      // Create unique index on email for fast authentication lookups
      await queryInterface.addIndex('users', ['email'], {
        name: 'users_email_idx',
        unique: true,
        comment: 'Unique index on email for authentication',
        transaction
      });

      // Create unique index on username for user search and display
      await queryInterface.addIndex('users', ['username'], {
        name: 'users_username_idx',
        unique: true,
        comment: 'Unique index on username for search and display',
        transaction
      });

      // Create composite index on is_active and role for filtering active users by role
      await queryInterface.addIndex('users', ['is_active', 'role'], {
        name: 'users_active_role_idx',
        comment: 'Composite index for filtering active users by role',
        transaction
      });

      // Create index on created_at for sorting and filtering by registration date
      await queryInterface.addIndex('users', ['created_at'], {
        name: 'users_created_at_idx',
        comment: 'Index for sorting users by registration date',
        transaction
      });

      // Create index on last_login_at for tracking user activity
      await queryInterface.addIndex('users', ['last_login_at'], {
        name: 'users_last_login_at_idx',
        comment: 'Index for tracking user login activity',
        transaction
      });

      // Create partial index for verified active users (common query pattern)
      await queryInterface.sequelize.query(`
        CREATE INDEX users_verified_active_idx
        ON users (is_verified, is_active)
        WHERE is_verified = true AND is_active = true;
      `, { transaction });

      // Add check constraint for email format validation
      await queryInterface.sequelize.query(`
        ALTER TABLE users
        ADD CONSTRAINT users_email_format_check
        CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$');
      `, { transaction });

      // Add check constraint for username length and format
      await queryInterface.sequelize.query(`
        ALTER TABLE users
        ADD CONSTRAINT users_username_length_check
        CHECK (length(username) >= 3 AND length(username) <= 50);
      `, { transaction });

      // Add check constraint to ensure password_hash is not empty
      await queryInterface.sequelize.query(`
        ALTER TABLE users
        ADD CONSTRAINT users_password_hash_not_empty_check
        CHECK (length(password_hash) > 0);
      `, { transaction });

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  /**
   * Reverse the migration - Drop users table and all associated constraints
   *
   * @param {Object} queryInterface - Sequelize query interface
   * @param {Object} Sequelize - Sequelize types
   */
  down: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop all indexes first (with IF EXISTS handling)
      await queryInterface.sequelize.query(`
        DROP INDEX IF EXISTS users_email_idx;
      `, { transaction });

      await queryInterface.sequelize.query(`
        DROP INDEX IF EXISTS users_username_idx;
      `, { transaction });

      await queryInterface.sequelize.query(`
        DROP INDEX IF EXISTS users_active_role_idx;
      `, { transaction });

      await queryInterface.sequelize.query(`
        DROP INDEX IF EXISTS users_created_at_idx;
      `, { transaction });

      await queryInterface.sequelize.query(`
        DROP INDEX IF EXISTS users_last_login_at_idx;
      `, { transaction });

      await queryInterface.sequelize.query(`
        DROP INDEX IF EXISTS users_verified_active_idx;
      `, { transaction });

      // Drop check constraints
      await queryInterface.sequelize.query(`
        ALTER TABLE users
        DROP CONSTRAINT IF EXISTS users_email_format_check;
      `, { transaction });

      await queryInterface.sequelize.query(`
        ALTER TABLE users
        DROP CONSTRAINT IF EXISTS users_username_length_check;
      `, { transaction });

      await queryInterface.sequelize.query(`
        ALTER TABLE users
        DROP CONSTRAINT IF EXISTS users_password_hash_not_empty_check;
      `, { transaction });

      // Drop the users table
      await queryInterface.dropTable('users', { transaction });

      // Drop the enum type for role
      await queryInterface.sequelize.query(`
        DROP TYPE IF EXISTS "enum_users_role";
      `, { transaction });

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
};
