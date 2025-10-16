// File: src/migrations/20240101000003-create-tasks.js
// Generated: 2025-10-16 14:34:33 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_uq41sxniyp4l

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create tasks table with Sequelize.ENUM (handles database-specific implementation)
      await queryInterface.createTable('tasks', {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.UUIDV4,
          primaryKey: true,
          allowNull: false
        },
        title: {
          type: Sequelize.STRING(255),
          allowNull: false
        },
        description: {
          type: Sequelize.TEXT,
          allowNull: true
        },
        project_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'projects',
            key: 'id'
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        assigned_to: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'users',
            key: 'id'
          },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL'
        },
        created_by: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'users',
            key: 'id'
          },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT'
        },
        status: {
          type: Sequelize.ENUM('todo', 'in_progress', 'review', 'done', 'cancelled'),
          allowNull: false,
          defaultValue: 'todo'
        },
        priority: {
          type: Sequelize.ENUM('low', 'medium', 'high', 'urgent'),
          allowNull: false,
          defaultValue: 'medium'
        },
        due_date: {
          type: Sequelize.DATE,
          allowNull: true
        },
        estimated_hours: {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: true
        },
        actual_hours: {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: true,
          defaultValue: 0
        },
        tags: {
          type: Sequelize.JSON,
          allowNull: true,
          defaultValue: []
        },
        position: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0
        },
        completed_at: {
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
        }
      }, { transaction });

      // Create indexes for better query performance
      await queryInterface.addIndex('tasks', ['project_id'], {
        name: 'idx_tasks_project_id',
        transaction
      });

      await queryInterface.addIndex('tasks', ['assigned_to'], {
        name: 'idx_tasks_assigned_to',
        transaction
      });

      await queryInterface.addIndex('tasks', ['created_by'], {
        name: 'idx_tasks_created_by',
        transaction
      });

      await queryInterface.addIndex('tasks', ['status'], {
        name: 'idx_tasks_status',
        transaction
      });

      await queryInterface.addIndex('tasks', ['priority'], {
        name: 'idx_tasks_priority',
        transaction
      });

      await queryInterface.addIndex('tasks', ['due_date'], {
        name: 'idx_tasks_due_date',
        transaction
      });

      await queryInterface.addIndex('tasks', ['project_id', 'status'], {
        name: 'idx_tasks_project_status',
        transaction
      });

      await queryInterface.addIndex('tasks', ['assigned_to', 'status'], {
        name: 'idx_tasks_assigned_status',
        transaction
      });

      await queryInterface.addIndex('tasks', ['project_id', 'position'], {
        name: 'idx_tasks_project_position',
        transaction
      });

      await queryInterface.addIndex('tasks', ['created_at'], {
        name: 'idx_tasks_created_at',
        transaction
      });

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  down: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop tasks table (indexes are automatically dropped)
      await queryInterface.dropTable('tasks', { transaction });

      // Clean up enum types for PostgreSQL only
      const dialect = queryInterface.sequelize.getDialect();
      if (dialect === 'postgres') {
        await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_tasks_status";', { transaction });
        await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_tasks_priority";', { transaction });
      }

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
};
