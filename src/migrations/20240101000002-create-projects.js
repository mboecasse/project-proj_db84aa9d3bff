// File: src/migrations/20240101000002-create-projects.js
// Generated: 2025-10-16 14:37:20 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_fsnbjpg0ce55

module.exports = {
  /**
   * Run the migration
   */
  up: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Check if users table exists
      const tables = await queryInterface.showAllTables();
      if (!tables.includes('users')) {
        throw new Error('Migration dependency not met: users table must exist before creating projects table');
      }

      await queryInterface.createTable('projects', {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.UUIDV4,
          primaryKey: true,
          allowNull: false
        },
        name: {
          type: Sequelize.STRING(255),
          allowNull: false
        },
        description: {
          type: Sequelize.TEXT,
          allowNull: true
        },
        user_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'users',
            key: 'id'
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        status: {
          type: Sequelize.ENUM('active', 'archived', 'completed'),
          allowNull: false,
          defaultValue: 'active'
        },
        start_date: {
          type: Sequelize.DATE,
          allowNull: true
        },
        end_date: {
          type: Sequelize.DATE,
          allowNull: true
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        deleted_at: {
          type: Sequelize.DATE,
          allowNull: true
        }
      }, { transaction });

      // Create indexes for better query performance
      await queryInterface.addIndex('projects', ['user_id'], {
        name: 'projects_user_id_idx',
        transaction
      });

      await queryInterface.addIndex('projects', ['status'], {
        name: 'projects_status_idx',
        transaction
      });

      await queryInterface.addIndex('projects', ['created_at'], {
        name: 'projects_created_at_idx',
        transaction
      });

      await queryInterface.addIndex('projects', ['user_id', 'status'], {
        name: 'projects_user_status_idx',
        transaction
      });

      await queryInterface.addIndex('projects', ['deleted_at'], {
        name: 'projects_deleted_at_idx',
        transaction
      });

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  /**
   * Reverse the migration
   */
  down: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop the table (indexes are automatically dropped with the table)
      await queryInterface.dropTable('projects', { transaction });

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
};
