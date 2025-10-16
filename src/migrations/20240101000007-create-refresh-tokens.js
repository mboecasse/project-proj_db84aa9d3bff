// File: src/migrations/20240101000007-create-refresh-tokens.js
// Generated: 2025-10-16 14:37:18 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_xl108kka8njr

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('refresh_tokens', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false
      },
      token: {
        type: Sequelize.TEXT,
        allowNull: false,
        unique: true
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
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false
      },
      is_revoked: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
        allowNull: false
      },
      revoked_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      revoked_reason: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      device_info: {
        type: Sequelize.JSONB,
        allowNull: true,
        comment: 'Stores device information like user agent, IP address'
      },
      last_used_at: {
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
    });

    await queryInterface.addIndex('refresh_tokens', ['token'], {
      name: 'idx_refresh_tokens_token',
      unique: true
    });

    await queryInterface.addIndex('refresh_tokens', ['user_id'], {
      name: 'idx_refresh_tokens_user_id'
    });

    await queryInterface.addIndex('refresh_tokens', ['expires_at'], {
      name: 'idx_refresh_tokens_expires_at'
    });

    await queryInterface.addIndex('refresh_tokens', ['is_revoked'], {
      name: 'idx_refresh_tokens_is_revoked'
    });

    await queryInterface.addIndex('refresh_tokens', ['user_id', 'is_revoked'], {
      name: 'idx_refresh_tokens_user_revoked'
    });

    await queryInterface.addIndex('refresh_tokens', ['expires_at', 'is_revoked'], {
      name: 'idx_refresh_tokens_expiry_revoked'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('refresh_tokens');
  }
};
