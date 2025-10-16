// File: src/seeders/20240101000001-demo-users.js
// Generated: 2025-10-16 14:38:14 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_r93mhkxrx0wa


const bcrypt = require('bcryptjs');

/**
 * ============================================================================
 * DEMO USERS SEEDER - FOR DEVELOPMENT ONLY
 * ============================================================================
 *
 * WARNING: This seeder is for DEVELOPMENT and TESTING purposes ONLY.
 * DO NOT use these credentials in production environments.
 *
 * Demo User Credentials (for testing):
 * ------------------------------------
 * 1. Admin User:
 *    Email: admin@example.com
 *    Password: Admin123!@#
 *    Role: admin
 *
 * 2. Manager User 1:
 *    Email: manager.john@example.com
 *    Password: Manager123!@#
 *    Role: manager
 *
 * 3. Manager User 2:
 *    Email: manager.sarah@example.com
 *    Password: Manager123!@#
 *    Role: manager
 *
 * 4. Member User 1:
 *    Email: member.alice@example.com
 *    Password: Member123!@#
 *    Role: member
 *
 * 5. Member User 2:
 *    Email: member.bob@example.com
 *    Password: Member123!@#
 *    Role: member
 *
 * 6. Member User 3 (Inactive):
 *    Email: member.inactive@example.com
 *    Password: Member123!@#
 *    Role: member
 *    Status: Inactive
 *
 * ============================================================================
 */

/**
 * Seeder to create demo users with hashed passwords
 *
 * @param {Object} queryInterface - Sequelize query interface
 * @param {Object} Sequelize - Sequelize instance
 * @returns {Promise<void>}
 */
module.exports = {
  up: async (queryInterface, Sequelize) => {
    try {
      // Define demo users with plain passwords
      const demoUsers = [
        {
          email: 'admin@example.com',
          password: 'Admin123!@#',
          firstName: 'Admin',
          lastName: 'User',
          role: 'admin',
          isActive: true
        },
        {
          email: 'manager.john@example.com',
          password: 'Manager123!@#',
          firstName: 'John',
          lastName: 'Manager',
          role: 'manager',
          isActive: true
        },
        {
          email: 'manager.sarah@example.com',
          password: 'Manager123!@#',
          firstName: 'Sarah',
          lastName: 'Williams',
          role: 'manager',
          isActive: true
        },
        {
          email: 'member.alice@example.com',
          password: 'Member123!@#',
          firstName: 'Alice',
          lastName: 'Johnson',
          role: 'member',
          isActive: true
        },
        {
          email: 'member.bob@example.com',
          password: 'Member123!@#',
          firstName: 'Bob',
          lastName: 'Smith',
          role: 'member',
          isActive: true
        },
        {
          email: 'member.inactive@example.com',
          password: 'Member123!@#',
          firstName: 'Inactive',
          lastName: 'Member',
          role: 'member',
          isActive: false
        }
      ];

      // Hash all passwords in parallel
      const saltRounds = 10;
      const hashedUsers = await Promise.all(
        demoUsers.map(async (user) => {
          const hashedPassword = await bcrypt.hash(user.password, saltRounds);
          return {
            email: user.email,
            password: hashedPassword,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            isActive: user.isActive,
            createdAt: new Date(),
            updatedAt: new Date()
          };
        })
      );

      // Insert demo users into database
      await queryInterface.bulkInsert('Users', hashedUsers, {});

      console.log('✓ Demo users seeded successfully');
      console.log('✓ Total users created:', hashedUsers.length);
      console.log('✓ Admin users: 1');
      console.log('✓ Manager users: 2');
      console.log('✓ Member users: 3 (1 inactive)');
      console.log('\nNOTE: These are DEMO credentials for development only.');
      console.log('See file comments for login credentials.');

    } catch (error) {
      console.error('Error seeding demo users:', error);
      throw error;
    }
  },

  /**
   * Rollback seeder - removes all demo users
   *
   * @param {Object} queryInterface - Sequelize query interface
   * @param {Object} Sequelize - Sequelize instance
   * @returns {Promise<void>}
   */
  down: async (queryInterface, Sequelize) => {
    try {
      // Remove all demo users by their email addresses
      const demoEmails = [
        'admin@example.com',
        'manager.john@example.com',
        'manager.sarah@example.com',
        'member.alice@example.com',
        'member.bob@example.com',
        'member.inactive@example.com'
      ];

      await queryInterface.bulkDelete('Users', {
        email: {
          [Sequelize.Op.in]: demoEmails
        }
      }, {});

      console.log('✓ Demo users removed successfully');

    } catch (error) {
      console.error('Error removing demo users:', error);
      throw error;
    }
  }
};
