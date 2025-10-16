// File: src/services/project.service.js
// Generated: 2025-10-16 14:49:07 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_elntmvvheb0z


const CacheService = require('./cache.service');


const Project = require('../models/Project');


const TeamMember = require('../models/TeamMember');


const logger = require('../utils/logger');

/**
 * Role hierarchy for authorization
 * @type {Object}
 */


const ROLE_HIERARCHY = {
  owner: 4,
  admin: 3,
  member: 2,
  viewer: 1
};

/**
 * Cache TTL values (in seconds)
 * @type {Object}
 */


const CACHE_TTL = {
  PROJECT: 900,        // 15 minutes
  MEMBERS: 600,        // 10 minutes
  MEMBER_ACCESS: 300   // 5 minutes
};

/**
 * Sanitize string input to prevent XSS
 * @param {string} input - Input string to sanitize
 * @returns {string} Sanitized string
 */


function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * ProjectService class
 * Handles project CRUD operations, team member management, and authorization
 */
class ProjectServiceClass {
  /**
   * Constructor
   * @param {Object} projectModel - Project model instance
   * @param {Object} teamMemberModel - TeamMember model instance
   * @param {Object} cacheService - CacheService instance
   */
  constructor(projectModel, teamMemberModel, cacheService) {
    this.Project = projectModel;
    this.TeamMember = teamMemberModel;
    this.cache = cacheService;
  }

  /**
   * Create a new project
   * @param {string} userId - User ID creating the project
   * @param {Object} projectData - Project data
   * @param {string} projectData.name - Project name (min 3 chars, required)
   * @param {string} projectData.description - Project description
   * @returns {Promise<Object>} Created project
   * @throws {Error} If validation fails or creation fails
   */
  async createProject(userId, { name, description }) {
    try {
      // Validate name
      if (!name || name.trim().length < 3) {
        throw new Error('Project name must be at least 3 characters long');
      }

      // Create project with owner and active status
      const projectData = {
        name: sanitizeInput(name.trim()),
        description: description ? sanitizeInput(description.trim()) : '',
        ownerId: userId,
        status: 'active'
      };

      const project = await this.Project.create(projectData);

      logger.info('Project created', {
        projectId: project.id,
        userId,
        name: project.name
      });

      // Auto-add owner as team member with owner role
      await this.TeamMember.create({
        userId,
        projectId: project.id,
        role: 'owner',
        status: 'accepted'
      });

      logger.info('Owner added as team member', {
        projectId: project.id,
        userId
      });

      // Cache the project
      const cacheKey = `project:${project.id}`;
      await this.cache.set(cacheKey, project, CACHE_TTL.PROJECT);

      return project;
    } catch (error) {
      logger.error('Failed to create project', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get project by ID
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID requesting the project
   * @returns {Promise<Object>} Project details with owner information
   * @throws {Error} If access denied or project not found
   */
  async getProjectById(projectId, userId) {
    try {
      // Check user access (viewer role minimum)
      await this.checkProjectAccess(projectId, userId, 'viewer');

      // Check cache first
      const cacheKey = `project:${projectId}`;
      const cachedProject = await this.cache.get(cacheKey);

      if (cachedProject) {
        logger.debug('Project retrieved from cache', { projectId });
        return cachedProject;
      }

      // Query database
      const project = await this.Project.findById(projectId);

      if (!project) {
        throw new Error('Project not found');
      }

      // Cache the result
      await this.cache.set(cacheKey, project, CACHE_TTL.PROJECT);

      logger.info('Project retrieved', { projectId, userId });

      return project;
    } catch (error) {
      logger.error('Failed to get project', {
        projectId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Update project
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID requesting the update
   * @param {Object} updateData - Update data
   * @param {string} updateData.name - Project name
   * @param {string} updateData.description - Project description
   * @param {string} updateData.status - Project status
   * @returns {Promise<Object>} Updated project
   * @throws {Error} If access denied or validation fails
   */
  async updateProject(projectId, userId, updateData) {
    try {
      // Require admin role
      await this.checkProjectAccess(projectId, userId, 'admin');

      // Filter allowed fields
      const allowedFields = ['name', 'description', 'status'];
      const filteredData = {};

      for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
          if (field === 'name' || field === 'description') {
            filteredData[field] = sanitizeInput(updateData[field]);
          } else {
            filteredData[field] = updateData[field];
          }
        }
      }

      // Validate name if provided
      if (filteredData.name && filteredData.name.trim().length < 3) {
        throw new Error('Project name must be at least 3 characters long');
      }

      // Update project
      const updatedProject = await this.Project.update(projectId, filteredData);

      if (!updatedProject) {
        throw new Error('Project not found');
      }

      // Invalidate cache
      const cacheKey = `project:${projectId}`;
      await this.cache.delete(cacheKey);

      logger.info('Project updated', {
        projectId,
        userId,
        fields: Object.keys(filteredData)
      });

      return updatedProject;
    } catch (error) {
      logger.error('Failed to update project', {
        projectId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Delete project
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID requesting deletion
   * @returns {Promise<void>}
   * @throws {Error} If access denied or deletion fails
   */
  async deleteProject(projectId, userId) {
    try {
      // Require owner role
      const isOwner = await this.isProjectOwner(projectId, userId);
      if (!isOwner) {
        throw new Error('Only project owner can delete the project');
      }

      // Delete project
      await this.Project.delete(projectId);

      // Invalidate all related caches
      await this.cache.delete(`project:${projectId}`);
      await this.cache.deletePattern(`project:${projectId}:*`);

      logger.info('Project deleted', { projectId, userId });
    } catch (error) {
      logger.error('Failed to delete project', {
        projectId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get all projects for a user
   * @param {string} userId - User ID
   * @returns {Promise<Array>} List of projects
   */
  async getUserProjects(userId) {
    try {
      // Get projects where user is owner
      const ownedProjects = await this.Project.findByOwner(userId);

      // Get projects where user is team member
      const memberships = await this.TeamMember.findByUser(userId);
      const memberProjectIds = memberships
        .filter(m => m.status === 'accepted')
        .map(m => m.projectId);

      // Get member projects
      const memberProjects = [];
      for (const projectId of memberProjectIds) {
        try {
          const project = await this.Project.findById(projectId);
          if (project && !ownedProjects.find(p => p.id === project.id)) {
            memberProjects.push(project);
          }
        } catch (err) {
          logger.warn('Failed to fetch member project', {
            projectId,
            error: err.message
          });
        }
      }

      const allProjects = [...ownedProjects, ...memberProjects];

      logger.info('User projects retrieved', {
        userId,
        count: allProjects.length
      });

      return allProjects;
    } catch (error) {
      logger.error('Failed to get user projects', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Add team member to project
   * @param {string} projectId - Project ID
   * @param {string} requestingUserId - User ID making the request
   * @param {Object} memberData - Member data
   * @param {string} memberData.userId - User ID to add
   * @param {string} memberData.role - Role to assign (owner, admin, member, viewer)
   * @returns {Promise<Object>} Created team member
   * @throws {Error} If access denied or validation fails
   */
  async addTeamMember(projectId, requestingUserId, { userId, role }) {
    try {
      // Require admin role for requester
      await this.checkProjectAccess(projectId, requestingUserId, 'admin');

      // Validate role
      const validRoles = ['owner', 'admin', 'member', 'viewer'];
      if (!validRoles.includes(role)) {
        throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
      }

      // Check for duplicates
      const existing = await this.TeamMember.findByUserAndProject(userId, projectId);
      if (existing) {
        throw new Error('User is already a team member');
      }

      // Create team member
      const teamMember = await this.TeamMember.create({
        userId,
        projectId,
        role,
        status: 'accepted',
        invitedBy: requestingUserId,
        invitedAt: new Date()
      });

      // Invalidate members cache
      await this.cache.delete(`project:${projectId}:members`);
      await this.cache.delete(`project:${projectId}:member:${userId}`);

      logger.info('Team member added', {
        projectId,
        userId,
        role,
        addedBy: requestingUserId
      });

      return teamMember;
    } catch (error) {
      logger.error('Failed to add team member', {
        projectId,
        requestingUserId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Remove team member from project
   * @param {string} projectId - Project ID
   * @param {string} requestingUserId - User ID making the request
   * @param {string} memberId - Team member ID to remove
   * @returns {Promise<void>}
   * @throws {Error} If access denied or validation fails
   */
  async removeTeamMember(projectId, requestingUserId, memberId) {
    try {
      // Require admin role
      await this.checkProjectAccess(projectId, requestingUserId, 'admin');

      // Get member details
      const member = await this.TeamMember.findById(memberId);
      if (!member || member.projectId !== projectId) {
        throw new Error('Team member not found');
      }

      // Prevent removing last owner
      if (member.role === 'owner') {
        const owners = await this.TeamMember.findByProject(projectId);
        const ownerCount = owners.filter(m => m.role === 'owner').length;
        if (ownerCount <= 1) {
          throw new Error('Cannot remove the last owner from the project');
        }
      }

      // Delete team member
      await this.TeamMember.delete(memberId);

      // Invalidate caches
      await this.cache.delete(`project:${projectId}:members`);
      await this.cache.delete(`project:${projectId}:member:${member.userId}`);

      logger.info('Team member removed', {
        projectId,
        memberId,
        removedBy: requestingUserId
      });
    } catch (error) {
      logger.error('Failed to remove team member', {
        projectId,
        requestingUserId,
        memberId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Update team member role
   * @param {string} projectId - Project ID
   * @param {string} requestingUserId - User ID making the request
   * @param {string} memberId - Team member ID to update
   * @param {string} newRole - New role to assign
   * @returns {Promise<Object>} Updated team member
   * @throws {Error} If access denied or validation fails
   */
  async updateTeamMemberRole(projectId, requestingUserId, memberId, newRole) {
    try {
      // Require admin role
      await this.checkProjectAccess(projectId, requestingUserId, 'admin');

      // Validate role
      const validRoles = ['owner', 'admin', 'member', 'viewer'];
      if (!validRoles.includes(newRole)) {
        throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
      }

      // Get member details
      const member = await this.TeamMember.findById(memberId);
      if (!member || member.projectId !== projectId) {
        throw new Error('Team member not found');
      }

      // Validate role hierarchy - requester must have higher role than target
      const requesterMember = await this.TeamMember.findByUserAndProject(
        requestingUserId,
        projectId
      );
      const requesterLevel = ROLE_HIERARCHY[requesterMember.role];
      const targetLevel = ROLE_HIERARCHY[member.role];
      const newLevel = ROLE_HIERARCHY[newRole];

      if (requesterLevel <= targetLevel || requesterLevel <= newLevel) {
        throw new Error('Insufficient permissions to change this role');
      }

      // Update role
      const updatedMember = await this.TeamMember.update(memberId, { role: newRole });

      // Invalidate caches
      await this.cache.delete(`project:${projectId}:members`);
      await this.cache.delete(`project:${projectId}:member:${member.userId}`);

      logger.info('Team member role updated', {
        projectId,
        memberId,
        oldRole: member.role,
        newRole,
        updatedBy: requestingUserId
      });

      return updatedMember;
    } catch (error) {
      logger.error('Failed to update team member role', {
        projectId,
        requestingUserId,
        memberId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get project members
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID requesting members list
   * @returns {Promise<Array>} List of team members
   * @throws {Error} If access denied
   */
  async getProjectMembers(projectId, userId) {
    try {
      // Require viewer role
      await this.checkProjectAccess(projectId, userId, 'viewer');

      // Check cache first
      const cacheKey = `project:${projectId}:members`;
      const cachedMembers = await this.cache.get(cacheKey);

      if (cachedMembers) {
        logger.debug('Project members retrieved from cache', { projectId });
        return cachedMembers;
      }

      // Query database
      const members = await this.TeamMember.findByProject(projectId);

      // Cache the results
      await this.cache.set(cacheKey, members, CACHE_TTL.MEMBERS);

      logger.info('Project members retrieved', {
        projectId,
        userId,
        count: members.length
      });

      return members;
    } catch (error) {
      logger.error('Failed to get project members', {
        projectId,
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Check if user has required access to project
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID to check
   * @param {string} requiredRole - Required role (default: 'viewer')
   * @returns {Promise<Object>} Team member object if access granted
   * @throws {Error} If access denied
   */
  async checkProjectAccess(projectId, userId, requiredRole = 'viewer') {
    try {
      // Check cache first
      const cacheKey = `project:${projectId}:member:${userId}`;
      const cachedMember = await this.cache.get(cacheKey);

      let member;
      if (cachedMember) {
        member = cachedMember;
        logger.debug('Member access retrieved from cache', {
          projectId,
          userId
        });
      } else {
        // Query TeamMember table
        member = await this.TeamMember.findByUserAndProject(userId, projectId);

        if (!member) {
          throw new Error('Access denied: You are not a member of this project');
        }

        // Cache the member
        await this.cache.set(cacheKey, member, CACHE_TTL.MEMBER_ACCESS);
      }

      // Validate role hierarchy
      if (!this._hasRequiredRole(member.role, requiredRole)) {
        throw new Error(
          `Access denied: ${requiredRole} role or higher required`
        );
      }

      return member;
    } catch (error) {
      logger.warn('Project access check failed', {
        projectId,
        userId,
        requiredRole,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Check if user is project owner
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID to check
   * @returns {Promise<boolean>} True if user is owner
   */
  async isProjectOwner(projectId, userId) {
    try {
      const member = await this.TeamMember.findByUserAndProject(userId, projectId);
      return member && member.role === 'owner';
    } catch (error) {
      logger.error('Failed to check project ownership', {
        projectId,
        userId,
        error: error.message
      });
      return false;
    }
  }

  /**
   * Check if user role meets required role level
   * @private
   * @param {string} userRole - User's current role
   * @param {string} requiredRole - Required role
   * @returns {boolean} True if user has required role or higher
   */
  _hasRequiredRole(userRole, requiredRole) {
    const userLevel = ROLE_HIERARCHY[userRole] || 0;
    const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;
    return userLevel >= requiredLevel;
  }
}

// Export as Project.serviceService
module.exports = ProjectServiceClass;
