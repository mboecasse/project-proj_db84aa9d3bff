// File: src/migrations/20240101000006-create-activity-logs.js
// Generated: 2025-10-16 14:36:10 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_69ns346zee8m

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('activity_logs', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false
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
      action: {
        type: Sequelize.STRING(100),
        allowNull: false
      },
      entity_type: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      entity_id: {
        type: Sequelize.UUID,
        allowNull: true
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: Sequelize.literal("'{}'")
      },
      ip_address: {
        type: Sequelize.INET,
        allowNull: true
      },
      user_agent: {
        type: Sequelize.TEXT,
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
    });

    // Index on user_id for querying user activity
    await queryInterface.addIndex('activity_logs', ['user_id'], {
      name: 'idx_activity_logs_user_id'
    });

    // Index on action for filtering by action type
    await queryInterface.addIndex('activity_logs', ['action'], {
      name: 'idx_activity_logs_action'
    });

    // Index on entity_type and entity_id for querying entity activity
    await queryInterface.addIndex('activity_logs', ['entity_type', 'entity_id'], {
      name: 'idx_activity_logs_entity'
    });

    // Index on created_at for time-based queries and sorting
    await queryInterface.addIndex('activity_logs', ['created_at'], {
      name: 'idx_activity_logs_created_at'
    });

    // GIN index on metadata JSONB field for efficient JSON queries
    await queryInterface.addIndex('activity_logs', ['metadata'], {
      name: 'idx_activity_logs_metadata',
      using: 'GIN'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeIndex('activity_logs', 'idx_activity_logs_metadata');
    await queryInterface.removeIndex('activity_logs', 'idx_activity_logs_created_at');
    await queryInterface.removeIndex('activity_logs', 'idx_activity_logs_entity');
    await queryInterface.removeIndex('activity_logs', 'idx_activity_logs_action');
    await queryInterface.removeIndex('activity_logs', 'idx_activity_logs_user_id');
    await queryInterface.dropTable('activity_logs');
  }
};
