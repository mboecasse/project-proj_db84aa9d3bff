// File: src/migrations/20240101000004-create-team-members.js
// Generated: 2025-10-16 14:35:50 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_n97q0q0uwrgw

async *   - Foreign keys with CASCADE on delete
 *   - NOT NULL constraints on required fields
 *
 * Indexes:
 *   - idx_team_members_user_id
 *   - idx_team_members_project_id
 *   - idx_team_members_role
 */

module.exports = {
  /**
   * Create team_members table with composite key and foreign key constraints
   *
   * @param {Object} queryInterface - Sequelize query interface
   * @param {Object} Sequelize - Sequelize constructor
   * @returns {Promise<void>}
   */
  up: async (queryInterface, Sequelize) => {
    // Create ENUM type for team member roles
    await queryInterface.sequelize.query(`
      CREATE TYPE team_member_role AS ENUM ('owner', 'admin', 'member', 'viewer');
    `);

    // Create team_members junction table
    await queryInterface.createTable('team_members', {
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Foreign key to users table'
      },
      project_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'projects',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Foreign key to projects table'
      },
      role: {
        type: Sequelize.ENUM('owner', 'admin', 'member', 'viewer'),
        allowNull: false,
        defaultValue: 'member',
        comment: 'Team member role: owner, admin, member, or viewer'
      },
      joined_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        comment: 'Timestamp when user joined the project'
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        comment: 'Timestamp of last update'
      }
    });

    // Add composite primary key constraint
    await queryInterface.sequelize.query(`
      ALTER TABLE team_members
      ADD CONSTRAINT team_members_pkey PRIMARY KEY (user_id, project_id);
    `);

    // Create index on user_id for efficient user-based queries
    await queryInterface.addIndex('team_members', ['user_id'], {
      name: 'idx_team_members_user_id',
      using: 'BTREE'
    });

    // Create index on project_id for efficient project-based queries
    await queryInterface.addIndex('team_members', ['project_id'], {
      name: 'idx_team_members_project_id',
      using: 'BTREE'
    });

    // Create index on role for role-based filtering
    await queryInterface.addIndex('team_members', ['role'], {
      name: 'idx_team_members_role',
      using: 'BTREE'
    });

    // Create composite index for common query patterns (project + role)
    await queryInterface.addIndex('team_members', ['project_id', 'role'], {
      name: 'idx_team_members_project_role',
      using: 'BTREE'
    });

    // Create trigger to automatically update updated_at timestamp
    await queryInterface.sequelize.query(`
      CREATE OR REPLACE FUNCTION update_team_members_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await queryInterface.sequelize.query(`
      CREATE TRIGGER trigger_update_team_members_updated_at
      BEFORE UPDATE ON team_members
      FOR EACH ROW
      EXECUTE FUNCTION update_team_members_updated_at();
    `);
  },

  /**
   * Drop team_members table, indexes, triggers, and ENUM type
   *
   * @param {Object} queryInterface - Sequelize query interface
   * @param {Object} Sequelize - Sequelize constructor
   * @returns {Promise<void>}
   */
  down: async (queryInterface, Sequelize) => {
    // Drop trigger first
    await queryInterface.sequelize.query(`
      DROP TRIGGER IF EXISTS trigger_update_team_members_updated_at ON team_members;
    `);

    // Drop trigger function
    await queryInterface.sequelize.query(`
      DROP FUNCTION IF EXISTS update_team_members_updated_at();
    `);

    // Drop indexes (will be dropped with table, but explicit for clarity)
    await queryInterface.removeIndex('team_members', 'idx_team_members_project_role');
    await queryInterface.removeIndex('team_members', 'idx_team_members_role');
    await queryInterface.removeIndex('team_members', 'idx_team_members_project_id');
    await queryInterface.removeIndex('team_members', 'idx_team_members_user_id');

    // Drop team_members table
    await queryInterface.dropTable('team_members');

    // Drop ENUM type
    await queryInterface.sequelize.query(`
      DROP TYPE IF EXISTS team_member_role;
    `);
  }
};
