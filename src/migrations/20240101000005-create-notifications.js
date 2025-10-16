// File: src/migrations/20240101000005-create-notifications.js
// Generated: 2025-10-16 14:39:59 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_3y2idruq4sfy

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('notifications', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false
      },
      recipient_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      type: {
        type: Sequelize.ENUM(
          'TASK_ASSIGNED',
          'TASK_UPDATED',
          'TASK_COMPLETED',
          'TASK_COMMENTED',
          'PROJECT_INVITATION',
          'PROJECT_UPDATED',
          'MENTION',
          'DEADLINE_REMINDER',
          'TEAM_MEMBER_ADDED',
          'TEAM_MEMBER_REMOVED'
        ),
        allowNull: false
      },
      title: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      message: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      data: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {}
      },
      is_read: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      read_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      link: {
        type: Sequelize.STRING(500),
        allowNull: true
      },
      priority: {
        type: Sequelize.ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT'),
        allowNull: false,
        defaultValue: 'MEDIUM'
      },
      sender_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      related_task_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'tasks',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      related_project_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'projects',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      expires_at: {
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

    await queryInterface.addIndex('notifications', ['recipient_id'], {
      name: 'idx_notifications_recipient_id'
    });

    await queryInterface.addIndex('notifications', ['is_read'], {
      name: 'idx_notifications_is_read'
    });

    await queryInterface.addIndex('notifications', ['recipient_id', 'is_read'], {
      name: 'idx_notifications_recipient_read'
    });

    await queryInterface.addIndex('notifications', ['recipient_id', 'created_at'], {
      name: 'idx_notifications_recipient_created'
    });

    await queryInterface.addIndex('notifications', ['type'], {
      name: 'idx_notifications_type'
    });

    await queryInterface.addIndex('notifications', ['sender_id'], {
      name: 'idx_notifications_sender_id'
    });

    await queryInterface.addIndex('notifications', ['related_task_id'], {
      name: 'idx_notifications_related_task',
      where: {
        related_task_id: 'IS NOT NULL'
      }
    });

    await queryInterface.addIndex('notifications', ['related_project_id'], {
      name: 'idx_notifications_related_project',
      where: {
        related_project_id: 'IS NOT NULL'
      }
    });

    await queryInterface.addIndex('notifications', ['expires_at'], {
      name: 'idx_notifications_expires_at',
      where: {
        expires_at: 'IS NOT NULL'
      }
    });

    await queryInterface.addIndex('notifications', ['priority'], {
      name: 'idx_notifications_priority'
    });

    await queryInterface.addIndex('notifications', ['recipient_id', 'is_read', 'priority'], {
      name: 'idx_notifications_recipient_read_priority'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeIndex('notifications', 'idx_notifications_recipient_read_priority');
    await queryInterface.removeIndex('notifications', 'idx_notifications_priority');
    await queryInterface.removeIndex('notifications', 'idx_notifications_expires_at');
    await queryInterface.removeIndex('notifications', 'idx_notifications_related_project');
    await queryInterface.removeIndex('notifications', 'idx_notifications_related_task');
    await queryInterface.removeIndex('notifications', 'idx_notifications_sender_id');
    await queryInterface.removeIndex('notifications', 'idx_notifications_type');
    await queryInterface.removeIndex('notifications', 'idx_notifications_recipient_created');
    await queryInterface.removeIndex('notifications', 'idx_notifications_recipient_read');
    await queryInterface.removeIndex('notifications', 'idx_notifications_is_read');
    await queryInterface.removeIndex('notifications', 'idx_notifications_recipient_id');
    await queryInterface.dropTable('notifications');
  }
};
