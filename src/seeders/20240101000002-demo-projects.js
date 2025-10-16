// File: src/seeders/20240101000002-demo-projects.js
// Generated: 2025-10-16 14:36:32 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_9inpr4lip44i

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Fetch user IDs from the Users table
    const users = await queryInterface.sequelize.query(
      `SELECT id, email FROM "Users" ORDER BY email;`,
      { type: Sequelize.QueryTypes.SELECT }
    );

    if (users.length === 0) {
      console.log('No users found. Please run user seeder first.');
      return;
    }

    // Map users by email for easy access
    const userMap = {};
    users.forEach(user => {
      userMap[user.email] = user.id;
    });

    const adminId = userMap['admin@example.com'];
    const userId = userMap['user@example.com'];
    const managerId = userMap['manager@example.com'];

    // Validate that required users exist
    if (!adminId && !userId && !managerId) {
      console.log('Required users (admin@example.com, user@example.com, or manager@example.com) not found.');
      return;
    }

    // Fallback to first available user
    const fallbackId = adminId || userId || managerId || users[0].id;

    // Create sample projects with various statuses
    const projects = [
      {
        name: 'Website Redesign',
        description: 'Complete overhaul of company website with modern UI/UX design and responsive layout',
        status: 'active',
        priority: 'high',
        start_date: new Date('2024-01-15'),
        end_date: new Date('2024-04-30'),
        owner_id: adminId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Mobile App Development',
        description: 'Native mobile application for iOS and Android platforms with offline capabilities',
        status: 'active',
        priority: 'high',
        start_date: new Date('2024-02-01'),
        end_date: new Date('2024-06-30'),
        owner_id: managerId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'API Integration Project',
        description: 'Integration with third-party payment gateway and CRM systems',
        status: 'active',
        priority: 'medium',
        start_date: new Date('2024-01-20'),
        end_date: new Date('2024-03-31'),
        owner_id: userId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Database Migration',
        description: 'Migrate legacy database to PostgreSQL with data transformation and validation',
        status: 'planning',
        priority: 'high',
        start_date: new Date('2024-03-01'),
        end_date: new Date('2024-05-15'),
        owner_id: adminId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Security Audit',
        description: 'Comprehensive security assessment and vulnerability testing of all systems',
        status: 'planning',
        priority: 'critical',
        start_date: new Date('2024-02-15'),
        end_date: new Date('2024-03-15'),
        owner_id: managerId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Customer Portal',
        description: 'Self-service portal for customers to manage accounts and view analytics',
        status: 'active',
        priority: 'medium',
        start_date: new Date('2024-01-10'),
        end_date: new Date('2024-04-15'),
        owner_id: userId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Marketing Campaign Platform',
        description: 'Automated marketing campaign management system with email and SMS integration',
        status: 'on_hold',
        priority: 'low',
        start_date: new Date('2024-02-01'),
        end_date: new Date('2024-05-30'),
        owner_id: managerId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Internal Documentation System',
        description: 'Centralized knowledge base and documentation platform for team collaboration',
        status: 'completed',
        priority: 'medium',
        start_date: new Date('2023-11-01'),
        end_date: new Date('2023-12-31'),
        owner_id: adminId || fallbackId,
        created_at: new Date('2023-11-01'),
        updated_at: new Date()
      },
      {
        name: 'Performance Optimization',
        description: 'System-wide performance improvements and code optimization initiatives',
        status: 'active',
        priority: 'high',
        start_date: new Date('2024-01-05'),
        end_date: new Date('2024-03-20'),
        owner_id: userId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Analytics Dashboard',
        description: 'Real-time analytics and reporting dashboard with customizable widgets',
        status: 'active',
        priority: 'medium',
        start_date: new Date('2024-01-25'),
        end_date: new Date('2024-04-10'),
        owner_id: managerId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Backup and Recovery System',
        description: 'Automated backup solution with disaster recovery procedures',
        status: 'completed',
        priority: 'critical',
        start_date: new Date('2023-12-01'),
        end_date: new Date('2024-01-15'),
        owner_id: adminId || fallbackId,
        created_at: new Date('2023-12-01'),
        updated_at: new Date()
      },
      {
        name: 'Training Management System',
        description: 'Employee training and certification tracking platform',
        status: 'planning',
        priority: 'low',
        start_date: new Date('2024-03-15'),
        end_date: new Date('2024-06-30'),
        owner_id: userId || fallbackId,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];

    await queryInterface.bulkInsert('Projects', projects, {});
    console.log(`Successfully seeded ${projects.length} projects`);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete('Projects', null, {});
    console.log('Successfully removed all demo projects');
  }
};
