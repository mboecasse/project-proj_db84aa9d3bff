// File: src/models/TeamMember.js
// Generated: 2025-10-16 14:29:14 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_3sewjagwjeny


const logger = require('../utils/logger');

const { PrismaClient } = require('@prisma/client');

// Singleton pattern for PrismaClient


const globalForPrisma = global;


const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * TeamMember Model
 * Junction model linking users to projects with role and invitation status
 */
class TeamMember {
  /**
   * Validate team member input data
   * @param {Object} data - Team member data
   * @throws {Error} If validation fails
   */
  static validateCreateData(data) {
    if (!data.userId || typeof data.userId !== 'string') {
      throw new Error('Valid userId is required');
    }

    if (!data.projectId || typeof data.projectId !== 'string') {
      throw new Error('Valid projectId is required');
    }

    const validRoles = ['owner', 'admin', 'member', 'viewer'];
    if (data.role && !validRoles.includes(data.role)) {
      throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
    }

    const validStatuses = ['pending', 'accepted', 'rejected', 'removed'];
    if (data.status && !validStatuses.includes(data.status)) {
      throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    if (data.invitedBy && typeof data.invitedBy !== 'string') {
      throw new Error('invitedBy must be a valid string');
    }
  }

  /**
   * Create a new team member
   * @param {Object} data - Team member data
   * @returns {Promise<Object>} Created team member
   */
  static async create(data) {
    try {
      // Validate input data
      this.validateCreateData(data);

      // Check for existing team member
      const existingMember = await prisma.teamMember.findFirst({
        where: {
          userId: data.userId,
          projectId: data.projectId,
        },
      });

      if (existingMember) {
        throw new Error('User is already a team member of this project');
      }

      const teamMember = await prisma.teamMember.create({
        data: {
          userId: data.userId,
          projectId: data.projectId,
          role: data.role || 'member',
          status: data.status || 'pending',
          invitedBy: data.invitedBy || null,
          invitedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
          inviter: data.invitedBy ? {
            select: {
              id: true,
              email: true,
              name: true,
            },
          } : false,
        },
      });

      logger.info('Team member created', {
        teamMemberId: teamMember.id,
        userId: data.userId,
        projectId: data.projectId,
        role: teamMember.role,
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to create team member', {
        error: error.message,
        data,
      });
      throw error;
    }
  }

  /**
   * Find team member by ID
   * @param {string} id - Team member ID
   * @returns {Promise<Object|null>} Team member or null
   */
  static async findById(id) {
    try {
      const teamMember = await prisma.teamMember.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
          inviter: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to find team member by ID', {
        error: error.message,
        id,
      });
      throw error;
    }
  }

  /**
   * Find team member by user and project
   * @param {string} userId - User ID
   * @param {string} projectId - Project ID
   * @returns {Promise<Object|null>} Team member or null
   */
  static async findByUserAndProject(userId, projectId) {
    try {
      const teamMember = await prisma.teamMember.findFirst({
        where: {
          userId,
          projectId,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to find team member by user and project', {
        error: error.message,
        userId,
        projectId,
      });
      throw error;
    }
  }

  /**
   * Find all team members for a project
   * @param {string} projectId - Project ID
   * @param {Object} filters - Optional filters (status, role)
   * @returns {Promise<Array>} Array of team members
   */
  static async findByProject(projectId, filters = {}) {
    try {
      const where = { projectId };

      if (filters.status) {
        where.status = filters.status;
      }

      if (filters.role) {
        where.role = filters.role;
      }

      const teamMembers = await prisma.teamMember.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          inviter: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return teamMembers;
    } catch (error) {
      logger.error('Failed to find team members by project', {
        error: error.message,
        projectId,
        filters,
      });
      throw error;
    }
  }

  /**
   * Find all projects for a user
   * @param {string} userId - User ID
   * @param {Object} filters - Optional filters (status, role)
   * @returns {Promise<Array>} Array of team members with projects
   */
  static async findByUser(userId, filters = {}) {
    try {
      const where = { userId };

      if (filters.status) {
        where.status = filters.status;
      }

      if (filters.role) {
        where.role = filters.role;
      }

      const teamMembers = await prisma.teamMember.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              description: true,
              createdAt: true,
            },
          },
          inviter: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return teamMembers;
    } catch (error) {
      logger.error('Failed to find team members by user', {
        error: error.message,
        userId,
        filters,
      });
      throw error;
    }
  }

  /**
   * Update team member
   * @param {string} id - Team member ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated team member
   */
  static async update(id, data) {
    try {
      const updateData = { ...data };

      if (data.status === 'accepted' && !data.acceptedAt) {
        updateData.acceptedAt = new Date();
      }

      if (data.status === 'rejected' && !data.rejectedAt) {
        updateData.rejectedAt = new Date();
      }

      if (data.status === 'removed' && !data.removedAt) {
        updateData.removedAt = new Date();
      }

      const teamMember = await prisma.teamMember.update({
        where: { id },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      logger.info('Team member updated', {
        teamMemberId: id,
        updates: Object.keys(data),
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to update team member', {
        error: error.message,
        id,
        data,
      });
      throw error;
    }
  }

  /**
   * Accept invitation
   * @param {string} id - Team member ID
   * @returns {Promise<Object>} Updated team member
   */
  static async acceptInvitation(id) {
    try {
      const teamMember = await prisma.teamMember.update({
        where: { id },
        data: {
          status: 'accepted',
          acceptedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      logger.info('Team member invitation accepted', {
        teamMemberId: id,
        userId: teamMember.userId,
        projectId: teamMember.projectId,
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to accept invitation', {
        error: error.message,
        id,
      });
      throw error;
    }
  }

  /**
   * Reject invitation
   * @param {string} id - Team member ID
   * @returns {Promise<Object>} Updated team member
   */
  static async rejectInvitation(id) {
    try {
      const teamMember = await prisma.teamMember.update({
        where: { id },
        data: {
          status: 'rejected',
          rejectedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      logger.info('Team member invitation rejected', {
        teamMemberId: id,
        userId: teamMember.userId,
        projectId: teamMember.projectId,
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to reject invitation', {
        error: error.message,
        id,
      });
      throw error;
    }
  }

  /**
   * Remove team member
   * @param {string} id - Team member ID
   * @returns {Promise<Object>} Updated team member
   */
  static async remove(id) {
    try {
      const teamMember = await prisma.teamMember.update({
        where: { id },
        data: {
          status: 'removed',
          removedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      logger.info('Team member removed', {
        teamMemberId: id,
        userId: teamMember.userId,
        projectId: teamMember.projectId,
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to remove team member', {
        error: error.message,
        id,
      });
      throw error;
    }
  }

  /**
   * Delete team member permanently
   * @param {string} id - Team member ID
   * @returns {Promise<Object>} Deleted team member
   */
  static async delete(id) {
    try {
      const teamMember = await prisma.teamMember.delete({
        where: { id },
      });

      logger.info('Team member deleted', {
        teamMemberId: id,
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to delete team member', {
        error: error.message,
        id,
      });
      throw error;
    }
  }

  /**
   * Check if user is member of project
   * @param {string} userId - User ID
   * @param {string} projectId - Project ID
   * @returns {Promise<boolean>} True if user is member
   */
  static async isMember(userId, projectId) {
    try {
      const teamMember = await prisma.teamMember.findFirst({
        where: {
          userId,
          projectId,
          status: 'accepted',
        },
      });

      return !!teamMember;
    } catch (error) {
      logger.error('Failed to check team membership', {
        error: error.message,
        userId,
        projectId,
      });
      throw error;
    }
  }

  /**
   * Check if user has specific role in project
   * @param {string} userId - User ID
   * @param {string} projectId - Project ID
   * @param {string|Array} roles - Role or array of roles to check
   * @returns {Promise<boolean>} True if user has role
   */
  static async hasRole(userId, projectId, roles) {
    try {
      const roleArray = Array.isArray(roles) ? roles : [roles];

      const teamMember = await prisma.teamMember.findFirst({
        where: {
          userId,
          projectId,
          status: 'accepted',
          role: {
            in: roleArray,
          },
        },
      });

      return !!teamMember;
    } catch (error) {
      logger.error('Failed to check team member role', {
        error: error.message,
        userId,
        projectId,
        roles,
      });
      throw error;
    }
  }

  /**
   * Get team member count for project
   * @param {string} projectId - Project ID
   * @param {Object} filters - Optional filters (status, role)
   * @returns {Promise<number>} Count of team members
   */
  static async countByProject(projectId, filters = {}) {
    try {
      const where = { projectId };

      if (filters.status) {
        where.status = filters.status;
      }

      if (filters.role) {
        where.role = filters.role;
      }

      const count = await prisma.teamMember.count({
        where,
      });

      return count;
    } catch (error) {
      logger.error('Failed to count team members', {
        error: error.message,
        projectId,
        filters,
      });
      throw error;
    }
  }
}

module.exports = TeamMember;
