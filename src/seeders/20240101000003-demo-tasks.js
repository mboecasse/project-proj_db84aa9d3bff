// File: src/seeders/20240101000003-demo-tasks.js
// Generated: 2025-10-16 14:39:43 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_zxh1v2hmkmvu


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');


const prisma = new PrismaClient();

module.exports = {
  up: async () => {
    try {
      logger.info('Starting demo tasks seeder');

      // Fetch existing users and projects
      const users = await prisma.user.findMany({
        select: { id: true, email: true }
      });

      const projects = await prisma.project.findMany({
        select: { id: true, name: true }
      });

      if (users.length === 0) {
        logger.warn('No users found. Please run user seeder first');
        await prisma.$disconnect();
        return;
      }

      if (projects.length === 0) {
        logger.warn('No projects found. Please run project seeder first');
        await prisma.$disconnect();
        return;
      }

      // Prepare task data
      const tasks = [
        {
          title: 'Setup project infrastructure',
          description: 'Initialize project repository, setup CI/CD pipeline, and configure development environment',
          status: 'COMPLETED',
          priority: 'HIGH',
          projectId: projects[0].id,
          assigneeId: users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-01-15'),
          estimatedHours: 16,
          actualHours: 14,
          tags: ['infrastructure', 'setup', 'devops']
        },
        {
          title: 'Design database schema',
          description: 'Create comprehensive database schema with proper relationships, indexes, and constraints',
          status: 'COMPLETED',
          priority: 'HIGH',
          projectId: projects[0].id,
          assigneeId: users[1] ? users[1].id : users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-01-20'),
          estimatedHours: 12,
          actualHours: 15,
          tags: ['database', 'design', 'schema']
        },
        {
          title: 'Implement user authentication',
          description: 'Build JWT-based authentication system with login, register, and password reset functionality',
          status: 'IN_PROGRESS',
          priority: 'URGENT',
          projectId: projects[0].id,
          assigneeId: users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-02-01'),
          estimatedHours: 20,
          actualHours: 12,
          tags: ['authentication', 'security', 'jwt']
        },
        {
          title: 'Create project management endpoints',
          description: 'Develop REST API endpoints for project CRUD operations with proper validation and authorization',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          projectId: projects[0].id,
          assigneeId: users[1] ? users[1].id : users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-02-05'),
          estimatedHours: 18,
          actualHours: 8,
          tags: ['api', 'projects', 'crud']
        },
        {
          title: 'Build task management system',
          description: 'Implement task creation, assignment, status tracking, and filtering functionality',
          status: 'TODO',
          priority: 'HIGH',
          projectId: projects[0].id,
          assigneeId: users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-02-10'),
          estimatedHours: 24,
          actualHours: 0,
          tags: ['tasks', 'management', 'tracking']
        },
        {
          title: 'Implement WebSocket notifications',
          description: 'Setup real-time notification system using WebSockets for task updates and team collaboration',
          status: 'TODO',
          priority: 'MEDIUM',
          projectId: projects[0].id,
          assigneeId: users[1] ? users[1].id : users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-02-15'),
          estimatedHours: 16,
          actualHours: 0,
          tags: ['websockets', 'notifications', 'realtime']
        },
        {
          title: 'Add team collaboration features',
          description: 'Implement team member management, role-based access control, and activity tracking',
          status: 'TODO',
          priority: 'MEDIUM',
          projectId: projects[0].id,
          assigneeId: users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-02-20'),
          estimatedHours: 20,
          actualHours: 0,
          tags: ['collaboration', 'teams', 'permissions']
        },
        {
          title: 'Setup Redis caching layer',
          description: 'Integrate Redis for caching frequently accessed data and improving API performance',
          status: 'IN_REVIEW',
          priority: 'MEDIUM',
          projectId: projects[0].id,
          assigneeId: users[1] ? users[1].id : users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-01-28'),
          estimatedHours: 10,
          actualHours: 11,
          tags: ['redis', 'caching', 'performance']
        },
        {
          title: 'Write API documentation',
          description: 'Create comprehensive API documentation using Swagger/OpenAPI specification',
          status: 'BLOCKED',
          priority: 'LOW',
          projectId: projects[0].id,
          assigneeId: users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-02-25'),
          estimatedHours: 8,
          actualHours: 2,
          tags: ['documentation', 'swagger', 'api']
        },
        {
          title: 'Implement rate limiting',
          description: 'Add rate limiting middleware to prevent API abuse and ensure fair usage',
          status: 'COMPLETED',
          priority: 'HIGH',
          projectId: projects[0].id,
          assigneeId: users[1] ? users[1].id : users[0].id,
          createdById: users[0].id,
          dueDate: new Date('2024-01-25'),
          estimatedHours: 6,
          actualHours: 5,
          tags: ['security', 'rate-limiting', 'middleware']
        }
      ];

      // Add tasks for second project if it exists
      if (projects.length > 1) {
        tasks.push(
          {
            title: 'Research market requirements',
            description: 'Conduct market research and gather requirements for new features',
            status: 'IN_PROGRESS',
            priority: 'HIGH',
            projectId: projects[1].id,
            assigneeId: users[0].id,
            createdById: users[0].id,
            dueDate: new Date('2024-02-05'),
            estimatedHours: 12,
            actualHours: 6,
            tags: ['research', 'requirements', 'planning']
          },
          {
            title: 'Design user interface mockups',
            description: 'Create wireframes and high-fidelity mockups for new features',
            status: 'TODO',
            priority: 'MEDIUM',
            projectId: projects[1].id,
            assigneeId: users[1] ? users[1].id : users[0].id,
            createdById: users[0].id,
            dueDate: new Date('2024-02-12'),
            estimatedHours: 16,
            actualHours: 0,
            tags: ['design', 'ui', 'mockups']
          },
          {
            title: 'Implement frontend components',
            description: 'Build reusable React components based on design specifications',
            status: 'TODO',
            priority: 'MEDIUM',
            projectId: projects[1].id,
            assigneeId: users[0].id,
            createdById: users[0].id,
            dueDate: new Date('2024-02-18'),
            estimatedHours: 24,
            actualHours: 0,
            tags: ['frontend', 'react', 'components']
          }
        );
      }

      // Insert tasks
      const createdTasks = await prisma.task.createMany({
        data: tasks,
        skipDuplicates: true
      });

      logger.info('Demo tasks seeded successfully', {
        count: createdTasks.count,
        projectsUsed: projects.length,
        usersUsed: users.length
      });

      await prisma.$disconnect();
      return createdTasks;
    } catch (error) {
      logger.error('Error seeding demo tasks', {
        error: error.message,
        stack: error.stack
      });
      await prisma.$disconnect();
      throw error;
    }
  },

  down: async () => {
    try {
      logger.info('Removing demo tasks');

      // Delete all tasks that match demo task titles
      const demoTaskTitles = [
        'Setup project infrastructure',
        'Design database schema',
        'Implement user authentication',
        'Create project management endpoints',
        'Build task management system',
        'Implement WebSocket notifications',
        'Add team collaboration features',
        'Setup Redis caching layer',
        'Write API documentation',
        'Implement rate limiting',
        'Research market requirements',
        'Design user interface mockups',
        'Implement frontend components'
      ];

      const deletedTasks = await prisma.task.deleteMany({
        where: {
          title: {
            in: demoTaskTitles
          }
        }
      });

      logger.info('Demo tasks removed successfully', {
        count: deletedTasks.count
      });

      await prisma.$disconnect();
      return deletedTasks;
    } catch (error) {
      logger.error('Error removing demo tasks', {
        error: error.message,
        stack: error.stack
      });
      await prisma.$disconnect();
      throw error;
    }
  }
};
