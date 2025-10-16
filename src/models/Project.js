// File: src/models/Project.js
// Generated: 2025-10-16 14:30:36 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_i3xu9mj8kzvp


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');

/**
 * Get or create PrismaClient instance
 */

let prisma;


function getPrismaClient() {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

/**
 * Disconnect PrismaClient
 */
async function disconnectPrisma() {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
}

/**
 * Project status enum
 */


const ProjectStatus = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ON_HOLD: 'on_hold'
};

/**
 * Validate and sanitize input fields
 */


function validateInput(name, description) {
  const MAX_NAME_LENGTH = 255;
  const MAX_DESCRIPTION_LENGTH = 10000;

  if (name && name.length > MAX_NAME_LENGTH) {
    throw new Error(`Project name must not exceed ${MAX_NAME_LENGTH} characters`);
  }

  if (description && description.length > MAX_DESCRIPTION_LENGTH) {
    throw new Error(`Project description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`);
  }

  return {
    name: name ? name.trim() : name,
    description: description ? description.trim() : description
  };
}

/**
 * Project Model Class
 * Provides methods for project CRUD operations and queries
 */
class Project {
  /**
   * Create a new project
   * @param {Object} data - Project data
   * @param {string} data.name - Project name (required)
   * @param {string} data.description - Project description
   * @param {string} data.ownerId - Owner user ID (required)
   * @param {string} data.status - Project status (default: active)
   * @returns {Promise<Object>} Created project
   */
  static async create(data) {
    try {
      const { name, description, ownerId, status = ProjectStatus.ACTIVE } = data;

      if (!name || !ownerId) {
        throw new Error('Project name and owner ID are required');
      }

      if (!Object.values(ProjectStatus).includes(status)) {
        throw new Error(`Invalid status. Must be one of: ${Object.values(ProjectStatus).join(', ')}`);
      }

      const validated = validateInput(name, description);

      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.create({
        data: {
          name: validated.name,
          description: validated.description || null,
          ownerId,
          status,
          archived: false
        },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      logger.info('Project created', { projectId: project.id, name: project.name, ownerId });

      return project;
    } catch (error) {
      logger.error('Failed to create project', { error: error.message, data });
      throw error;
    }
  }

  /**
   * Find project by ID
   * @param {string} id - Project ID
   * @returns {Promise<Object|null>} Project or null
   */
  static async findById(id) {
    try {
      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.findUnique({
        where: { id },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          tasks: {
            select: {
              id: true,
              title: true,
              status: true,
              priority: true
            }
          }
        }
      });

      return project;
    } catch (error) {
      logger.error('Failed to find project by ID', { projectId: id, error: error.message });
      throw error;
    }
  }

  /**
   * Find all projects by owner
   * @param {string} userId - Owner user ID
   * @param {Object} options - Query options
   * @param {boolean} options.includeArchived - Include archived projects
   * @returns {Promise<Array>} Array of projects
   */
  static async findByOwner(userId, options = {}) {
    try {
      const { includeArchived = false } = options;

      const where = {
        ownerId: userId
      };

      if (!includeArchived) {
        where.archived = false;
      }

      const prismaClient = getPrismaClient();
      const projects = await prismaClient.project.findMany({
        where,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          tasks: {
            select: {
              id: true,
              title: true,
              status: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      logger.info('Fetched projects by owner', { userId, count: projects.length, includeArchived });

      return projects;
    } catch (error) {
      logger.error('Failed to find projects by owner', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Find all active projects
   * @param {Object} options - Query options
   * @param {string} options.ownerId - Filter by owner ID
   * @returns {Promise<Array>} Array of active projects
   */
  static async findActive(options = {}) {
    try {
      const { ownerId } = options;

      const where = {
        status: ProjectStatus.ACTIVE,
        archived: false
      };

      if (ownerId) {
        where.ownerId = ownerId;
      }

      const prismaClient = getPrismaClient();
      const projects = await prismaClient.project.findMany({
        where,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          tasks: {
            select: {
              id: true,
              title: true,
              status: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      logger.info('Fetched active projects', { count: projects.length, ownerId });

      return projects;
    } catch (error) {
      logger.error('Failed to find active projects', { error: error.message });
      throw error;
    }
  }

  /**
   * Update project
   * @param {string} id - Project ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated project
   */
  static async update(id, data) {
    try {
      const { name, description, status } = data;

      const updateData = {};

      if (name !== undefined) {
        const validated = validateInput(name, null);
        updateData.name = validated.name;
      }
      if (description !== undefined) {
        const validated = validateInput(null, description);
        updateData.description = validated.description;
      }
      if (status !== undefined) {
        if (!Object.values(ProjectStatus).includes(status)) {
          throw new Error(`Invalid status. Must be one of: ${Object.values(ProjectStatus).join(', ')}`);
        }
        updateData.status = status;
      }

      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.update({
        where: { id },
        data: updateData,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      logger.info('Project updated', { projectId: id, updates: Object.keys(updateData) });

      return project;
    } catch (error) {
      logger.error('Failed to update project', { projectId: id, error: error.message });
      throw error;
    }
  }

  /**
   * Archive project
   * @param {string} id - Project ID
   * @returns {Promise<Object>} Archived project
   */
  static async archive(id) {
    try {
      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.update({
        where: { id },
        data: {
          archived: true,
          status: ProjectStatus.COMPLETED
        },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      logger.info('Project archived', { projectId: id });

      return project;
    } catch (error) {
      logger.error('Failed to archive project', { projectId: id, error: error.message });
      throw error;
    }
  }

  /**
   * Unarchive project
   * @param {string} id - Project ID
   * @returns {Promise<Object>} Unarchived project
   */
  static async unarchive(id) {
    try {
      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.update({
        where: { id },
        data: {
          archived: false
        },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      logger.info('Project unarchived', { projectId: id });

      return project;
    } catch (error) {
      logger.error('Failed to unarchive project', { projectId: id, error: error.message });
      throw error;
    }
  }

  /**
   * Delete project
   * @param {string} id - Project ID
   * @returns {Promise<Object>} Deleted project
   */
  static async delete(id) {
    try {
      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.delete({
        where: { id }
      });

      logger.info('Project deleted', { projectId: id });

      return project;
    } catch (error) {
      logger.error('Failed to delete project', { projectId: id, error: error.message });
      throw error;
    }
  }

  /**
   * Find all projects with filters
   * @param {Object} filters - Filter options
   * @param {string} filters.status - Filter by status
   * @param {string} filters.ownerId - Filter by owner
   * @param {boolean} filters.archived - Filter by archived status
   * @param {number} filters.limit - Limit results
   * @param {number} filters.offset - Offset for pagination
   * @returns {Promise<Object>} Projects and count
   */
  static async findAll(filters = {}) {
    try {
      const { status, ownerId, archived, limit = 50, offset = 0 } = filters;

      const where = {};

      if (status) where.status = status;
      if (ownerId) where.ownerId = ownerId;
      if (archived !== undefined) where.archived = archived;

      const prismaClient = getPrismaClient();
      const [projects, total] = await Promise.all([
        prismaClient.project.findMany({
          where,
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            tasks: {
              select: {
                id: true,
                title: true,
                status: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          },
          take: limit,
          skip: offset
        }),
        prismaClient.project.count({ where })
      ]);

      logger.info('Fetched projects with filters', { count: projects.length, total, filters });

      return {
        projects,
        total,
        limit,
        offset
      };
    } catch (error) {
      logger.error('Failed to find projects', { error: error.message, filters });
      throw error;
    }
  }

  /**
   * Check if user is project owner
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} True if user is owner
   */
  static async isOwner(projectId, userId) {
    try {
      const prismaClient = getPrismaClient();
      const project = await prismaClient.project.findUnique({
        where: { id: projectId },
        select: { ownerId: true }
      });

      return project && project.ownerId === userId;
    } catch (error) {
      logger.error('Failed to check project ownership', { projectId, userId, error: error.message });
      throw error;
    }
  }
}

module.exports = Project;
module.exports.ProjectStatus = ProjectStatus;
module.exports.disconnectPrisma = disconnectPrisma;
