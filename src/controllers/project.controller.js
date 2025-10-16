// File: src/controllers/project.controller.js
// Generated: 2025-10-16 14:40:52 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_50rd6knq56y7


const ApiResponse = require('../utils/response');


const logger = require('../utils/logger');


const notificationService = require('../services/notification.service');


const projectService = require('../services/project.service');

/**
 * Get all projects for authenticated user
 * @route GET /api/projects
 * @access Private
 */


const getProjects = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { status, search, page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);

    if (isNaN(parsedPage) || parsedPage < 1) {
      return ApiResponse.badRequest(res, 'Invalid page parameter');
    }

    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return ApiResponse.badRequest(res, 'Invalid limit parameter');
    }

    const filters = {
      userId,
      status,
      search,
      page: parsedPage,
      limit: parsedLimit,
      sortBy,
      sortOrder
    };

    const result = await projectService.getUserProjects(filters);

    logger.info('Fetched user projects', {
      userId,
      count: result.projects.length,
      total: result.total
    });

    return ApiResponse.success(res, result, 'Projects retrieved successfully');
  } catch (error) {
    logger.error('Failed to fetch user projects', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Get project by ID
 * @route GET /api/projects/:projectId
 * @access Private
 */


const getProjectById = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.userId;

    const project = await projectService.getByIdWithMembers(projectId, userId);

    if (!project) {
      logger.warn('Project not found or access denied', { projectId, userId });
      return ApiResponse.notFound(res, 'Project not found');
    }

    logger.info('Fetched project by ID', { projectId, userId });

    return ApiResponse.success(res, project, 'Project retrieved successfully');
  } catch (error) {
    logger.error('Failed to fetch project', {
      projectId: req.params.projectId,
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Create new project
 * @route POST /api/projects
 * @access Private
 */


const createProject = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { name, description, deadline, status } = req.body;

    if (!name || name.trim().length === 0) {
      return ApiResponse.badRequest(res, 'Project name is required');
    }

    const projectData = {
      name: name.trim(),
      description: description ? description.trim() : null,
      deadline: deadline || null,
      status: status || 'active',
      ownerId: userId
    };

    const project = await projectService.create(projectData);

    logger.info('Created new project', {
      projectId: project.id,
      userId,
      name: project.name
    });

    // Send notification to user
    try {
      await notificationService.notifyProjectCreated(userId, project);
    } catch (notifError) {
      logger.error('Failed to send project creation notification', {
        projectId: project.id,
        error: notifError.message
      });
    }

    return ApiResponse.created(res, project, 'Project created successfully');
  } catch (error) {
    logger.error('Failed to create project', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update project
 * @route PUT /api/projects/:projectId
 * @access Private
 */


const updateProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.userId;
    const updates = req.body;

    // Check permission (owner or admin)
    const hasPermission = await projectService.checkPermission(
      projectId,
      userId,
      ['owner', 'admin']
    );

    if (!hasPermission) {
      logger.warn('Insufficient permissions to update project', {
        projectId,
        userId
      });
      return ApiResponse.forbidden(res, 'Insufficient permissions to update project');
    }

    // Prevent updating protected fields
    delete updates.id;
    delete updates.ownerId;
    delete updates.createdAt;

    // Validate name if provided
    if (updates.name !== undefined && (!updates.name || updates.name.trim().length === 0)) {
      return ApiResponse.badRequest(res, 'Project name cannot be empty');
    }

    if (updates.name) {
      updates.name = updates.name.trim();
    }

    if (updates.description) {
      updates.description = updates.description.trim();
    }

    const updatedProject = await projectService.update(projectId, updates);

    if (!updatedProject) {
      return ApiResponse.notFound(res, 'Project not found');
    }

    logger.info('Updated project', { projectId, userId });

    // Notify all project members
    try {
      const members = await projectService.getMembers(projectId);
      await notificationService.notifyProjectUpdated(members, updatedProject, userId);
    } catch (notifError) {
      logger.error('Failed to send project update notifications', {
        projectId,
        error: notifError.message
      });
    }

    return ApiResponse.success(res, updatedProject, 'Project updated successfully');
  } catch (error) {
    logger.error('Failed to update project', {
      projectId: req.params.projectId,
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Delete project (soft delete)
 * @route DELETE /api/projects/:projectId
 * @access Private
 */


const deleteProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.userId;

    // Only owner can delete
    const isOwner = await projectService.isOwner(projectId, userId);

    if (!isOwner) {
      logger.warn('Only project owner can delete', { projectId, userId });
      return ApiResponse.forbidden(res, 'Only project owner can delete project');
    }

    // Get members before deletion for notifications
    const members = await projectService.getMembers(projectId);

    await projectService.softDelete(projectId);

    logger.info('Deleted project', { projectId, userId });

    // Notify all members
    try {
      await notificationService.notifyProjectDeleted(members, projectId, userId);
    } catch (notifError) {
      logger.error('Failed to send project deletion notifications', {
        projectId,
        error: notifError.message
      });
    }

    return ApiResponse.success(res, null, 'Project deleted successfully');
  } catch (error) {
    logger.error('Failed to delete project', {
      projectId: req.params.projectId,
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Add team member to project
 * @route POST /api/projects/:projectId/members
 * @access Private
 */


const addTeamMember = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { userId: newMemberId, role = 'member' } = req.body;
    const requesterId = req.userId;

    if (!newMemberId) {
      return ApiResponse.badRequest(res, 'User ID is required');
    }

    // Validate role
    const validRoles = ['owner', 'admin', 'member', 'viewer'];
    if (!validRoles.includes(role)) {
      return ApiResponse.badRequest(res, 'Invalid role. Must be one of: owner, admin, member, viewer');
    }

    // Check requester permission (owner or admin)
    const hasPermission = await projectService.checkPermission(
      projectId,
      requesterId,
      ['owner', 'admin']
    );

    if (!hasPermission) {
      logger.warn('Insufficient permissions to add team member', {
        projectId,
        requesterId
      });
      return ApiResponse.forbidden(res, 'Insufficient permissions to add team members');
    }

    // Check if user is already a member
    const isMember = await projectService.isMember(projectId, newMemberId);
    if (isMember) {
      return ApiResponse.badRequest(res, 'User is already a member of this project');
    }

    const member = await projectService.addMember(projectId, newMemberId, role);

    logger.info('Added team member to project', {
      projectId,
      newMemberId,
      role,
      addedBy: requesterId
    });

    // Notify new member
    try {
      const project = await projectService.getById(projectId);
      await notificationService.notifyMemberAdded(newMemberId, project, role);
    } catch (notifError) {
      logger.error('Failed to send member addition notification', {
        projectId,
        newMemberId,
        error: notifError.message
      });
    }

    return ApiResponse.created(res, member, 'Team member added successfully');
  } catch (error) {
    logger.error('Failed to add team member', {
      projectId: req.params.projectId,
      requesterId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Remove team member from project
 * @route DELETE /api/projects/:projectId/members/:userId
 * @access Private
 */


const removeTeamMember = async (req, res, next) => {
  try {
    const { projectId, userId: memberIdToRemove } = req.params;
    const requesterId = req.userId;

    // Check requester permission (owner or admin)
    const hasPermission = await projectService.checkPermission(
      projectId,
      requesterId,
      ['owner', 'admin']
    );

    if (!hasPermission) {
      logger.warn('Insufficient permissions to remove team member', {
        projectId,
        requesterId
      });
      return ApiResponse.forbidden(res, 'Insufficient permissions to remove team members');
    }

    // Prevent removing the last owner
    const memberRole = await projectService.getMemberRole(projectId, memberIdToRemove);
    if (memberRole === 'owner') {
      const ownerCount = await projectService.getOwnerCount(projectId);
      if (ownerCount <= 1) {
        return ApiResponse.badRequest(res, 'Cannot remove the last owner from project');
      }
    }

    await projectService.removeMember(projectId, memberIdToRemove);

    logger.info('Removed team member from project', {
      projectId,
      memberIdToRemove,
      removedBy: requesterId
    });

    // Notify removed member
    try {
      const project = await projectService.getById(projectId);
      await notificationService.notifyMemberRemoved(memberIdToRemove, project);
    } catch (notifError) {
      logger.error('Failed to send member removal notification', {
        projectId,
        memberIdToRemove,
        error: notifError.message
      });
    }

    return ApiResponse.success(res, null, 'Team member removed successfully');
  } catch (error) {
    logger.error('Failed to remove team member', {
      projectId: req.params.projectId,
      memberIdToRemove: req.params.userId,
      requesterId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update team member role
 * @route PUT /api/projects/:projectId/members/:userId
 * @access Private
 */


const updateTeamMemberRole = async (req, res, next) => {
  try {
    const { projectId, userId: memberIdToUpdate } = req.params;
    const { role } = req.body;
    const requesterId = req.userId;

    if (!role) {
      return ApiResponse.badRequest(res, 'Role is required');
    }

    // Validate role
    const validRoles = ['owner', 'admin', 'member', 'viewer'];
    if (!validRoles.includes(role)) {
      return ApiResponse.badRequest(res, 'Invalid role. Must be one of: owner, admin, member, viewer');
    }

    // Check requester permission (owner or admin)
    const hasPermission = await projectService.checkPermission(
      projectId,
      requesterId,
      ['owner', 'admin']
    );

    if (!hasPermission) {
      logger.warn('Insufficient permissions to update member role', {
        projectId,
        requesterId
      });
      return ApiResponse.forbidden(res, 'Insufficient permissions to update member roles');
    }

    // Prevent changing the last owner's role
    const currentRole = await projectService.getMemberRole(projectId, memberIdToUpdate);
    if (currentRole === 'owner' && role !== 'owner') {
      const ownerCount = await projectService.getOwnerCount(projectId);
      if (ownerCount <= 1) {
        return ApiResponse.badRequest(res, 'Cannot change role of the last owner');
      }
    }

    const updatedMember = await projectService.updateMemberRole(projectId, memberIdToUpdate, role);

    logger.info('Updated team member role', {
      projectId,
      memberIdToUpdate,
      newRole: role,
      updatedBy: requesterId
    });

    // Notify member of role change
    try {
      const project = await projectService.getById(projectId);
      await notificationService.notifyRoleChanged(memberIdToUpdate, project, role);
    } catch (notifError) {
      logger.error('Failed to send role change notification', {
        projectId,
        memberIdToUpdate,
        error: notifError.message
      });
    }

    return ApiResponse.success(res, updatedMember, 'Team member role updated successfully');
  } catch (error) {
    logger.error('Failed to update team member role', {
      projectId: req.params.projectId,
      memberIdToUpdate: req.params.userId,
      requesterId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Get project members
 * @route GET /api/projects/:projectId/members
 * @access Private
 */


const getProjectMembers = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.userId;

    // Check if user has access to project
    const hasAccess = await projectService.isMember(projectId, userId);
    if (!hasAccess) {
      logger.warn('User does not have access to project', { projectId, userId });
      return ApiResponse.forbidden(res, 'Access denied');
    }

    const members = await projectService.getMembers(projectId);

    logger.info('Fetched project members', {
      projectId,
      userId,
      memberCount: members.length
    });

    return ApiResponse.success(res, members, 'Project members retrieved successfully');
  } catch (error) {
    logger.error('Failed to fetch project members', {
      projectId: req.

}}})