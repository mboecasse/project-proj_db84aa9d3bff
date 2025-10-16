// File: src/controllers/task.controller.js
// Generated: 2025-10-16 14:41:08 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_4qbrttvcn057


const ApiResponse = require('../utils/response');


const activityService = require('../services/activity.service');


const logger = require('../utils/logger');


const notificationService = require('../services/notification.service');


const projectService = require('../services/project.service');


const taskService = require('../services/task.service');

/**
 * Validate and sanitize filter parameters
 */


const validateFilters = (filters) => {
  const validatedFilters = {};

  // Validate projectId (should be a valid ObjectId or UUID format)
  if (filters.projectId) {
    const projectId = String(filters.projectId).trim();
    if (/^[a-f\d]{24}$/i.test(projectId) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) {
      validatedFilters.projectId = projectId;
    }
  }

  // Validate status (whitelist)
  if (filters.status) {
    const validStatuses = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'BLOCKED'];
    if (validStatuses.includes(filters.status)) {
      validatedFilters.status = filters.status;
    }
  }

  // Validate priority (whitelist)
  if (filters.priority) {
    const validPriorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
    if (validPriorities.includes(filters.priority)) {
      validatedFilters.priority = filters.priority;
    }
  }

  // Validate assignedTo (should be a valid ObjectId or UUID format)
  if (filters.assignedTo) {
    const assignedTo = String(filters.assignedTo).trim();
    if (/^[a-f\d]{24}$/i.test(assignedTo) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignedTo)) {
      validatedFilters.assignedTo = assignedTo;
    }
  }

  // Validate createdBy (should be a valid ObjectId or UUID format)
  if (filters.createdBy) {
    const createdBy = String(filters.createdBy).trim();
    if (/^[a-f\d]{24}$/i.test(createdBy) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(createdBy)) {
      validatedFilters.createdBy = createdBy;
    }
  }

  // Validate dueDate (should be a valid date)
  if (filters.dueDate) {
    const date = new Date(filters.dueDate);
    if (!isNaN(date.getTime())) {
      validatedFilters.dueDate = filters.dueDate;
    }
  }

  // Sanitize search (remove special characters, limit length)
  if (filters.search) {
    const search = String(filters.search).trim().substring(0, 100);
    // Remove potentially dangerous characters
    validatedFilters.search = search.replace(/[<>{}$]/g, '');
  }

  return validatedFilters;
};

/**
 * Get all tasks with filtering and pagination
 */
exports.getTasks = async (req, res, next) => {
  try {
    const {
      projectId,
      status,
      priority,
      assignedTo,
      createdBy,
      dueDate,
      search,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const userId = req.userId;

    const rawFilters = {
      projectId,
      status,
      priority,
      assignedTo,
      createdBy,
      dueDate,
      search
    };

    const filters = validateFilters(rawFilters);

    if (filters.projectId) {
      // Verify user has access to project
      const project = await projectService.getProjectById(filters.projectId, userId);
      if (!project) {
        logger.warn('Unauthorized project access attempt', { userId, projectId: filters.projectId });
        return res.status(403).json(
          ApiResponse.error('You do not have access to this project', 403)
        );
      }
    }

    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      sortBy: ['createdAt', 'updatedAt', 'dueDate', 'priority', 'status'].includes(sortBy) ? sortBy : 'createdAt',
      sortOrder: ['asc', 'desc'].includes(sortOrder) ? sortOrder : 'desc'
    };

    const result = await taskService.getTasks(filters, options, userId);

    logger.info('Fetched tasks', {
      userId,
      count: result.tasks.length,
      filters
    });

    res.json(
      ApiResponse.success(result, 'Tasks fetched successfully')
    );
  } catch (error) {
    logger.error('Failed to fetch tasks', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Get task by ID
 */
exports.getTaskById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const task = await taskService.getTaskById(id, userId);

    if (!task) {
      return res.status(404).json(
        ApiResponse.error('Task not found', 404)
      );
    }

    logger.info('Fetched task by ID', { userId, taskId: id });

    res.json(
      ApiResponse.success(task, 'Task fetched successfully')
    );
  } catch (error) {
    logger.error('Failed to fetch task', {
      userId: req.userId,
      taskId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Create new task
 */
exports.createTask = async (req, res, next) => {
  try {
    const {
      title,
      description,
      projectId,
      assignedTo,
      priority,
      dueDate,
      tags,
      attachments
    } = req.body;

    const userId = req.userId;

    // Verify user has access to project
    const project = await projectService.getProjectById(projectId, userId);
    if (!project) {
      return res.status(403).json(
        ApiResponse.error('You do not have access to this project', 403)
      );
    }

    // Verify assigned user is project member if assignedTo is provided
    if (assignedTo) {
      const isMember = await projectService.isProjectMember(projectId, assignedTo);
      if (!isMember) {
        return res.status(400).json(
          ApiResponse.error('Assigned user is not a member of this project', 400)
        );
      }
    }

    const taskData = {
      title,
      description,
      projectId,
      assignedTo,
      priority: priority || 'MEDIUM',
      dueDate,
      tags: tags || [],
      attachments: attachments || [],
      createdBy: userId,
      status: 'TODO'
    };

    const task = await taskService.createTask(taskData);

    // Log activity
    await activityService.logActivity({
      userId,
      action: 'TASK_CREATED',
      entityType: 'TASK',
      entityId: task.id,
      projectId,
      metadata: {
        taskTitle: title,
        assignedTo
      }
    });

    // Send notification to assigned user
    if (assignedTo && assignedTo !== userId) {
      await notificationService.createNotification({
        userId: assignedTo,
        type: 'TASK_ASSIGNED',
        title: 'New Task Assigned',
        message: `You have been assigned to task: ${title}`,
        relatedEntityType: 'TASK',
        relatedEntityId: task.id,
        projectId
      });
    }

    logger.info('Created new task', {
      userId,
      taskId: task.id,
      projectId
    });

    res.status(201).json(
      ApiResponse.success(task, 'Task created successfully')
    );
  } catch (error) {
    logger.error('Failed to create task', {
      userId: req.userId,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update task
 */
exports.updateTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const updates = req.body;

    // Get existing task
    const existingTask = await taskService.getTaskById(id, userId);
    if (!existingTask) {
      return res.status(404).json(
        ApiResponse.error('Task not found', 404)
      );
    }

    // Verify user has permission to update
    const canUpdate = await taskService.canUserUpdateTask(id, userId);
    if (!canUpdate) {
      return res.status(403).json(
        ApiResponse.error('You do not have permission to update this task', 403)
      );
    }

    // If assignedTo is being changed, verify new assignee is project member
    if (updates.assignedTo && updates.assignedTo !== existingTask.assignedTo) {
      const isMember = await projectService.isProjectMember(
        existingTask.projectId,
        updates.assignedTo
      );
      if (!isMember) {
        return res.status(400).json(
          ApiResponse.error('Assigned user is not a member of this project', 400)
        );
      }
    }

    const task = await taskService.updateTask(id, updates, userId);

    // Log activity
    await activityService.logActivity({
      userId,
      action: 'TASK_UPDATED',
      entityType: 'TASK',
      entityId: task.id,
      projectId: task.projectId,
      metadata: {
        updates: Object.keys(updates)
      }
    });

    // Send notification if assignee changed
    if (updates.assignedTo && updates.assignedTo !== existingTask.assignedTo) {
      await notificationService.createNotification({
        userId: updates.assignedTo,
        type: 'TASK_ASSIGNED',
        title: 'Task Assigned',
        message: `You have been assigned to task: ${task.title}`,
        relatedEntityType: 'TASK',
        relatedEntityId: task.id,
        projectId: task.projectId
      });
    }

    // Send notification if status changed
    if (updates.status && updates.status !== existingTask.status) {
      const notifyUsers = [existingTask.createdBy];
      if (existingTask.assignedTo && existingTask.assignedTo !== userId) {
        notifyUsers.push(existingTask.assignedTo);
      }

      for (const notifyUserId of notifyUsers) {
        if (notifyUserId !== userId) {
          await notificationService.createNotification({
            userId: notifyUserId,
            type: 'TASK_STATUS_CHANGED',
            title: 'Task Status Updated',
            message: `Task "${task.title}" status changed to ${updates.status}`,
            relatedEntityType: 'TASK',
            relatedEntityId: task.id,
            projectId: task.projectId
          });
        }
      }
    }

    logger.info('Updated task', {
      userId,
      taskId: id,
      updates: Object.keys(updates)
    });

    res.json(
      ApiResponse.success(task, 'Task updated successfully')
    );
  } catch (error) {
    logger.error('Failed to update task', {
      userId: req.userId,
      taskId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Delete task
 */
exports.deleteTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const task = await taskService.getTaskById(id, userId);
    if (!task) {
      return res.status(404).json(
        ApiResponse.error('Task not found', 404)
      );
    }

    // Verify user has permission to delete
    const canDelete = await taskService.canUserDeleteTask(id, userId);
    if (!canDelete) {
      return res.status(403).json(
        ApiResponse.error('You do not have permission to delete this task', 403)
      );
    }

    await taskService.deleteTask(id, userId);

    // Log activity
    await activityService.logActivity({
      userId,
      action: 'TASK_DELETED',
      entityType: 'TASK',
      entityId: id,
      projectId: task.projectId,
      metadata: {
        taskTitle: task.title
      }
    });

    logger.info('Deleted task', { userId, taskId: id });

    res.json(
      ApiResponse.success(null, 'Task deleted successfully')
    );
  } catch (error) {
    logger.error('Failed to delete task', {
      userId: req.userId,
      taskId: req.params.id,
      error: error.message
    });
    next(error);
  }
};

/**
 * Update task status
 */
exports.updateTaskStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.userId;

    const existingTask = await taskService.getTaskById(id, userId);
    if (!existingTask) {
      return res.status(404).json(
        ApiResponse.error('Task not found', 404)
      );
    }

    // Verify user has permission to update status
    const canUpdate = await taskService.canUserUpdateTask(id, userId);
    if (!canUpdate) {
      return res.status(403).json(
        ApiResponse.error('You do not have permission to update this task', 403)
      );
    }

    // Validate status transition
    const validStatuses = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'BLOCKED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json(
        ApiResponse.error('Invalid status value', 400)
      );
    }

    const task = await taskService.updateTaskStatus(id, status, userId);

    // Log activity
    await activityService.logActivity({
      userId,
      action: 'TASK_STATUS_CHANGED',
      entityType: 'TASK',
      entityId: task.id,
      projectId: task.projectId,
      metadata: {
        oldStatus: existingTask.status,
        newStatus: status
      }
    });

    // Send notifications
    const notifyUsers = [existingTask.createdBy];
    if (existingTask.assignedTo && existingTask.assignedTo !== userId) {
      notifyUsers.push(existingTask.assignedTo);
    }

    for (const notifyUserId of notifyUsers) {
      if (notifyUserId !== userId) {
        await notificationService.createNotification({
          userId: notifyUserId,
          type: 'TASK_STATUS_CHANGED',
          title: 'Task Status Updated',
          message:

}}}}})