// File: src/services/task.service.js
// Generated: 2025-10-16 14:48:21 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_82bot9168y0c


const Task = require('../models/Task');


const logger = require('../utils/logger');

/**
 * TaskService - Handles task operations, status validation, assignment logic, and dependency management
 */
class TaskService {
  constructor(taskModel, websocketService, cacheService) {
    this.Task = taskModel || Task;
    this.websocketService = websocketService;
    this.cacheService = cacheService;

    // Valid task statuses
    this.validStatuses = ['todo', 'in_progress', 'review', 'done', 'blocked'];

    // Valid task priorities
    this.validPriorities = ['low', 'medium', 'high', 'urgent'];

    // Valid status transitions
    this.statusTransitions = {
      todo: ['in_progress', 'blocked'],
      in_progress: ['review', 'blocked', 'todo'],
      review: ['done', 'in_progress'],
      done: [],
      blocked: ['todo', 'in_progress']
    };
  }

  /**
   * Create a new task
   * @param {Object} taskData - Task data
   * @param {string} userId - User creating the task
   * @returns {Promise<Object>} Created task
   */
  async createTask(taskData, userId) {
    try {
      // Validate status and priority
      if (taskData.status && !this.validStatuses.includes(taskData.status)) {
        throw new Error(`Invalid status. Must be one of: ${this.validStatuses.join(', ')}`);
      }

      if (taskData.priority && !this.validPriorities.includes(taskData.priority)) {
        throw new Error(`Invalid priority. Must be one of: ${this.validPriorities.join(', ')}`);
      }

      // Check if parent task exists
      if (taskData.parentTaskId) {
        const parentTask = await this.Task.findByPk(taskData.parentTaskId);
        if (!parentTask) {
          throw new Error('Parent task not found');
        }

        // Ensure parent task belongs to same project
        if (parentTask.projectId !== taskData.projectId) {
          throw new Error('Parent task must belong to the same project');
        }
      }

      // Create task
      const task = await this.Task.create({
        ...taskData,
        createdBy: userId,
        status: taskData.status || 'todo',
        priority: taskData.priority || 'medium'
      });

      // Check for circular dependencies after task creation
      if (taskData.parentTaskId) {
        await this.checkCircularDependency(taskData.parentTaskId, task.id);
      }

      logger.info('Task created successfully', {
        taskId: task.id,
        projectId: task.projectId,
        createdBy: userId
      });

      // Invalidate project tasks cache
      if (this.cacheService) {
        await this.cacheService.deletePattern(`tasks:project:${task.projectId}:*`);
      }

      // Broadcast task creation
      if (this.websocketService) {
        this.websocketService.broadcastTaskUpdate(
          task.id,
          task.projectId,
          'created',
          task.toJSON()
        );
      }

      return task;
    } catch (error) {
      logger.error('Failed to create task', {
        error: error.message,
        taskData,
        userId
      });
      throw error;
    }
  }

  /**
   * Get task by ID
   * @param {string} taskId - Task ID
   * @param {string} userId - User requesting the task
   * @returns {Promise<Object>} Task
   */
  async getTaskById(taskId, userId) {
    try {
      // Try cache first
      if (this.cacheService) {
        const cacheKey = `task:${taskId}`;
        const cachedTask = await this.cacheService.get(cacheKey);

        if (cachedTask) {
          logger.debug('Task retrieved from cache', { taskId });
          return cachedTask;
        }
      }

      const task = await this.Task.findByPk(taskId, {
        include: [
          { association: 'project' },
          { association: 'assignee', attributes: ['id', 'name', 'email'] },
          { association: 'creator', attributes: ['id', 'name', 'email'] },
          { association: 'parentTask', attributes: ['id', 'title', 'status'] },
          { association: 'subtasks', attributes: ['id', 'title', 'status'] }
        ]
      });

      if (!task) {
        throw new Error('Task not found');
      }

      const taskData = task.toJSON();

      // Cache the task
      if (this.cacheService) {
        await this.cacheService.set(`task:${taskId}`, taskData, 300); // 5 minutes
      }

      logger.info('Task retrieved successfully', { taskId, userId });

      return taskData;
    } catch (error) {
      logger.error('Failed to get task', {
        error: error.message,
        taskId,
        userId
      });
      throw error;
    }
  }

  /**
   * Update task
   * @param {string} taskId - Task ID
   * @param {Object} updates - Updates to apply
   * @param {string} userId - User updating the task
   * @returns {Promise<Object>} Updated task
   */
  async updateTask(taskId, updates, userId) {
    try {
      const task = await this.Task.findByPk(taskId);

      if (!task) {
        throw new Error('Task not found');
      }

      // Validate status transition if status is being updated
      if (updates.status && updates.status !== task.status) {
        this.validateStatusTransition(task.status, updates.status);
      }

      // Validate priority if being updated
      if (updates.priority && !this.validPriorities.includes(updates.priority)) {
        throw new Error(`Invalid priority. Must be one of: ${this.validPriorities.join(', ')}`);
      }

      // Check parent task if being updated
      if (updates.parentTaskId && updates.parentTaskId !== task.parentTaskId) {
        const parentTask = await this.Task.findByPk(updates.parentTaskId);
        if (!parentTask) {
          throw new Error('Parent task not found');
        }

        if (parentTask.projectId !== task.projectId) {
          throw new Error('Parent task must belong to the same project');
        }

        // Check for circular dependencies
        await this.checkCircularDependency(updates.parentTaskId, taskId);
      }

      // Check assignee if being updated
      if (updates.assigneeId && updates.assigneeId !== task.assigneeId) {
        await this.validateAssignment(updates.assigneeId, task.projectId);
      }

      // Update task
      await task.update(updates);

      logger.info('Task updated successfully', {
        taskId,
        updates: Object.keys(updates),
        updatedBy: userId
      });

      // Invalidate caches
      if (this.cacheService) {
        await this.cacheService.delete(`task:${taskId}`);
        await this.cacheService.deletePattern(`tasks:project:${task.projectId}:*`);
        if (task.assigneeId) {
          await this.cacheService.deletePattern(`tasks:user:${task.assigneeId}:*`);
        }
      }

      // Broadcast task update
      if (this.websocketService) {
        this.websocketService.broadcastTaskUpdate(
          task.id,
          task.projectId,
          'updated',
          task.toJSON()
        );
      }

      return task;
    } catch (error) {
      logger.error('Failed to update task', {
        error: error.message,
        taskId,
        updates,
        userId
      });
      throw error;
    }
  }

  /**
   * Delete task
   * @param {string} taskId - Task ID
   * @param {string} userId - User deleting the task
   * @returns {Promise<void>}
   */
  async deleteTask(taskId, userId) {
    try {
      const task = await this.Task.findByPk(taskId, {
        include: [{ association: 'subtasks' }]
      });

      if (!task) {
        throw new Error('Task not found');
      }

      // Check if task can be deleted
      if (!task.canBeDeleted()) {
        throw new Error('Task cannot be deleted in its current status');
      }

      // Check if task has subtasks
      if (task.subtasks && task.subtasks.length > 0) {
        throw new Error('Cannot delete task with subtasks. Delete or reassign subtasks first.');
      }

      const projectId = task.projectId;
      const assigneeId = task.assigneeId;

      await task.destroy();

      logger.info('Task deleted successfully', {
        taskId,
        projectId,
        deletedBy: userId
      });

      // Invalidate caches
      if (this.cacheService) {
        await this.cacheService.delete(`task:${taskId}`);
        await this.cacheService.deletePattern(`tasks:project:${projectId}:*`);
        if (assigneeId) {
          await this.cacheService.deletePattern(`tasks:user:${assigneeId}:*`);
        }
      }

      // Broadcast task deletion
      if (this.websocketService) {
        this.websocketService.broadcastTaskUpdate(
          taskId,
          projectId,
          'deleted',
          { id: taskId }
        );
      }
    } catch (error) {
      logger.error('Failed to delete task', {
        error: error.message,
        taskId,
        userId
      });
      throw error;
    }
  }

  /**
   * Get tasks by project
   * @param {string} projectId - Project ID
   * @param {Object} filters - Filter options
   * @returns {Promise<Array>} Tasks
   */
  async getTasksByProject(projectId, filters = {}) {
    try {
      const { status, priority, assigneeId, includeSubtasks = false } = filters;

      // Build cache key
      const cacheKey = `tasks:project:${projectId}:${JSON.stringify(filters)}`;

      // Try cache first
      if (this.cacheService) {
        const cachedTasks = await this.cacheService.get(cacheKey);
        if (cachedTasks) {
          logger.debug('Tasks retrieved from cache', { projectId });
          return cachedTasks;
        }
      }

      const where = { projectId };

      if (status) {
        where.status = status;
      }

      if (priority) {
        where.priority = priority;
      }

      if (assigneeId) {
        where.assigneeId = assigneeId;
      }

      if (!includeSubtasks) {
        where.parentTaskId = null;
      }

      const tasks = await this.Task.findAll({
        where,
        include: [
          { association: 'assignee', attributes: ['id', 'name', 'email'] },
          { association: 'creator', attributes: ['id', 'name', 'email'] },
          { association: 'subtasks', attributes: ['id', 'title', 'status'] }
        ],
        order: [
          ['priority', 'DESC'],
          ['dueDate', 'ASC'],
          ['createdAt', 'DESC']
        ]
      });

      const tasksData = tasks.map(task => task.toJSON());

      // Cache the results
      if (this.cacheService) {
        await this.cacheService.set(cacheKey, tasksData, 300); // 5 minutes
      }

      logger.info('Tasks retrieved by project', {
        projectId,
        count: tasks.length,
        filters
      });

      return tasksData;
    } catch (error) {
      logger.error('Failed to get tasks by project', {
        error: error.message,
        projectId,
        filters
      });
      throw error;
    }
  }

  /**
   * Get tasks assigned to user
   * @param {string} userId - User ID
   * @param {Object} filters - Filter options
   * @returns {Promise<Array>} Tasks
   */
  async getTasksByUser(userId, filters = {}) {
    try {
      const { status, priority, projectId } = filters;

      // Build cache key
      const cacheKey = `tasks:user:${userId}:${JSON.stringify(filters)}`;

      // Try cache first
      if (this.cacheService) {
        const cachedTasks = await this.cacheService.get(cacheKey);
        if (cachedTasks) {
          logger.debug('User tasks retrieved from cache', { userId });
          return cachedTasks;
        }
      }

      const where = { assigneeId: userId };

      if (status) {
        where.status = status;
      }

      if (priority) {
        where.priority = priority;
      }

      if (projectId) {
        where.projectId = projectId;
      }

      const tasks = await this.Task.findAll({
        where,
        include: [
          { association: 'project', attributes: ['id', 'name'] },
          { association: 'creator', attributes: ['id', 'name', 'email'] },
          { association: 'subtasks', attributes: ['id', 'title', 'status'] }
        ],
        order: [
          ['priority', 'DESC'],
          ['dueDate', 'ASC'],
          ['createdAt', 'DESC']
        ]
      });

      const tasksData = tasks.map(task => task.toJSON());

      // Cache the results
      if (this.cacheService) {
        await this.cacheService.set(cacheKey, tasksData, 300); // 5 minutes
      }

      logger.info('Tasks retrieved by user', {
        userId,
        count: tasks.length,
        filters
      });

      return tasksData;
    } catch (error) {
      logger.error('Failed to get tasks by user', {
        error: error.message,
        userId,
        filters
      });
      throw error;
    }
  }

  /**
   * Assign task to user
   * @param {string} taskId - Task ID
   * @param {string} assigneeId - User ID to assign to
   * @param {string} assignedBy - User ID assigning the task
   * @returns {Promise<Object>} Updated task
   */
  async assignTask(taskId, assigneeId, assignedBy) {
    try {
      const task = await this.Task.findByPk(taskId);

      if (!task) {
        throw new Error('Task not found');
      }

      // Validate assignment
      await this.validateAssignment(assigneeId, task.projectId);

      const previousAssignee = task.assigneeId;

      await task.update({ assigneeId });

      logger.info('Task assigned successfully', {
        taskId,
        assigneeId,
        previousAssignee,
        assignedBy
      });

      // Invalidate caches
      if (this.cacheService) {
        await this.cacheService.delete(`task:${taskId}`);
        await this.cacheService.deletePattern(`tasks:project:${task.projectId}:*`);
        await this.cacheService.deletePattern(`tasks:user:${assigneeId}:*`);
        if (previousAssignee) {
          await this.cacheService.deletePattern(`tasks:user:${previousAssignee}:*`);
        }
      }

      // Broadcast task assignment
      if (this.websocketService) {
        this.websocketService.broadcastTaskUpdate(
          task.id,
          task.projectId,
          'assigned',
          task.toJSON()
        );
      }

}}}