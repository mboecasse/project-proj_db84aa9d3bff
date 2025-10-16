// File: src/socket/handlers/task.handler.js
// Generated: 2025-10-16 14:51:22 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_i7khfdkjlr5z


const logger = require('../../utils/logger');

const { TaskService } = require('../../services/task.service');

const { WebSocketService } = require('../../services/websocket.service');

/**
 * Register all task-related WebSocket event handlers
 * @param {Object} io - Socket.io server instance
 * @param {Object} socket - Socket connection instance
 * @param {string} userId - Authenticated user ID
 */


function registerTaskHandlers(io, socket, userId) {
  /**
   * Handle task creation
   */
  socket.on('task:create', async (data) => {
    try {
      const { projectId, title, description, status, priority, assigneeId, dueDate } = data;

      // Validate required fields
      if (!projectId || !title) {
        socket.emit('task:error', {
          success: false,
          error: 'Project ID and title are required'
        });
        return;
      }

      // Check user permissions to create tasks in this project
      const canCreateTask = await TaskService.canUserCreateTaskInProject(userId, projectId);
      if (!canCreateTask) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to create tasks in this project'
        });
        return;
      }

      // Create task via TaskService
      const task = await TaskService.createTask({
        projectId,
        title,
        description,
        status: status || 'todo',
        priority: priority || 'medium',
        assigneeId,
        dueDate,
        createdBy: userId
      }, userId);

      // Join task room for future updates
      socket.join(`task:${task.id}`);

      // Broadcast to project room
      io.to(`project:${projectId}`).emit('task:created', {
        success: true,
        data: task
      });

      // Send acknowledgment to creator
      socket.emit('task:update:success', {
        success: true,
        message: 'Task created successfully',
        data: task
      });

      // Notify assigned user if different from creator
      if (assigneeId && assigneeId !== userId) {
        io.to(`user:${assigneeId}`).emit('task:assigned', {
          success: true,
          data: task,
          message: 'You have been assigned a new task'
        });
      }

      logger.info('Task created via WebSocket', {
        taskId: task.id,
        userId,
        projectId
      });
    } catch (error) {
      logger.error('Error creating task via WebSocket', {
        error: error.message,
        userId,
        data
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to create task'
      });
    }
  });

  /**
   * Handle task update
   */
  socket.on('task:update', async (data) => {
    try {
      const { taskId, updates } = data;

      // Validate task ID
      if (!taskId) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID is required'
        });
        return;
      }

      // Check user permissions
      const canModify = await TaskService.canUserModifyTask(userId, taskId);
      if (!canModify) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to modify this task'
        });
        return;
      }

      // Update task
      const updatedTask = await TaskService.updateTask(taskId, updates, userId);

      // Get task watchers for notification
      const watchers = await TaskService.getTaskWatchers(taskId);

      // Broadcast to task room
      io.to(`task:${taskId}`).emit('task:updated', {
        success: true,
        data: updatedTask
      });

      // Broadcast to project room
      io.to(`project:${updatedTask.projectId}`).emit('task:updated', {
        success: true,
        data: updatedTask
      });

      // Notify watchers
      watchers.forEach(watcherId => {
        if (watcherId !== userId) {
          io.to(`user:${watcherId}`).emit('task:updated', {
            success: true,
            data: updatedTask,
            message: 'A task you are watching has been updated'
          });
        }
      });

      // Send acknowledgment
      socket.emit('task:update:success', {
        success: true,
        message: 'Task updated successfully',
        data: updatedTask
      });

      logger.info('Task updated via WebSocket', {
        taskId,
        userId,
        updates: Object.keys(updates)
      });
    } catch (error) {
      logger.error('Error updating task via WebSocket', {
        error: error.message,
        userId,
        taskId: data.taskId
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to update task'
      });
    }
  });

  /**
   * Handle task status change
   */
  socket.on('task:status:change', async (data) => {
    try {
      const { taskId, status, comment } = data;

      // Validate required fields
      if (!taskId || !status) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID and status are required'
        });
        return;
      }

      // Check user permissions
      const canModify = await TaskService.canUserModifyTask(userId, taskId);
      if (!canModify) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to change this task status'
        });
        return;
      }

      // Validate status transition
      const isValidTransition = await TaskService.validateStatusTransition(taskId, status);
      if (!isValidTransition) {
        socket.emit('task:error', {
          success: false,
          error: 'Invalid status transition'
        });
        return;
      }

      // Update task status
      const updatedTask = await TaskService.updateTaskStatus(taskId, status, userId, comment);

      // Get task watchers
      const watchers = await TaskService.getTaskWatchers(taskId);

      // Broadcast to task room
      io.to(`task:${taskId}`).emit('task:status:changed', {
        success: true,
        data: updatedTask,
        previousStatus: data.previousStatus,
        newStatus: status
      });

      // Broadcast to project room
      io.to(`project:${updatedTask.projectId}`).emit('task:status:changed', {
        success: true,
        data: updatedTask
      });

      // Notify watchers
      watchers.forEach(watcherId => {
        if (watcherId !== userId) {
          io.to(`user:${watcherId}`).emit('task:status:changed', {
            success: true,
            data: updatedTask,
            message: `Task status changed to ${status}`
          });
        }
      });

      // Send acknowledgment
      socket.emit('task:update:success', {
        success: true,
        message: 'Task status updated successfully',
        data: updatedTask
      });

      logger.info('Task status changed via WebSocket', {
        taskId,
        userId,
        status
      });
    } catch (error) {
      logger.error('Error changing task status via WebSocket', {
        error: error.message,
        userId,
        taskId: data.taskId
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to change task status'
      });
    }
  });

  /**
   * Handle task assignment
   */
  socket.on('task:assign', async (data) => {
    try {
      const { taskId, assigneeId } = data;

      // Validate required fields
      if (!taskId || !assigneeId) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID and assignee ID are required'
        });
        return;
      }

      // Check user permissions
      const canModify = await TaskService.canUserModifyTask(userId, taskId);
      if (!canModify) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to assign this task'
        });
        return;
      }

      // Assign task
      const updatedTask = await TaskService.assignTask(taskId, assigneeId, userId);

      // Broadcast to task room
      io.to(`task:${taskId}`).emit('task:assigned', {
        success: true,
        data: updatedTask
      });

      // Broadcast to project room
      io.to(`project:${updatedTask.projectId}`).emit('task:assigned', {
        success: true,
        data: updatedTask
      });

      // Notify assignee
      io.to(`user:${assigneeId}`).emit('task:assigned', {
        success: true,
        data: updatedTask,
        message: 'You have been assigned a task'
      });

      // Send acknowledgment
      socket.emit('task:update:success', {
        success: true,
        message: 'Task assigned successfully',
        data: updatedTask
      });

      logger.info('Task assigned via WebSocket', {
        taskId,
        assigneeId,
        assignerId: userId
      });
    } catch (error) {
      logger.error('Error assigning task via WebSocket', {
        error: error.message,
        userId,
        taskId: data.taskId
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to assign task'
      });
    }
  });

  /**
   * Handle task comment
   */
  socket.on('task:comment', async (data) => {
    try {
      const { taskId, comment } = data;

      // Validate required fields
      if (!taskId || !comment) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID and comment are required'
        });
        return;
      }

      // Check user can view task
      const canView = await TaskService.canUserViewTask(userId, taskId);
      if (!canView) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to comment on this task'
        });
        return;
      }

      // Add comment via TaskService
      const result = await TaskService.addComment(taskId, userId, comment);

      // Get task watchers
      const watchers = await TaskService.getTaskWatchers(taskId);

      // Broadcast to task room
      io.to(`task:${taskId}`).emit('task:commented', {
        success: true,
        data: result
      });

      // Notify watchers
      watchers.forEach(watcherId => {
        if (watcherId !== userId) {
          io.to(`user:${watcherId}`).emit('task:commented', {
            success: true,
            data: result,
            message: 'New comment on a task you are watching'
          });
        }
      });

      // Send acknowledgment
      socket.emit('task:update:success', {
        success: true,
        message: 'Comment added successfully',
        data: result
      });

      logger.info('Task comment added via WebSocket', {
        taskId,
        userId
      });
    } catch (error) {
      logger.error('Error adding task comment via WebSocket', {
        error: error.message,
        userId,
        taskId: data.taskId
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to add comment'
      });
    }
  });

  /**
   * Handle task deletion
   */
  socket.on('task:delete', async (data) => {
    try {
      const { taskId } = data;

      // Validate task ID
      if (!taskId) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID is required'
        });
        return;
      }

      // Check user permissions
      const canModify = await TaskService.canUserModifyTask(userId, taskId);
      if (!canModify) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to delete this task'
        });
        return;
      }

      // Get task details before deletion
      const task = await TaskService.getTaskById(taskId);
      const projectId = task.projectId;

      // Delete task
      await TaskService.deleteTask(taskId, userId);

      // Broadcast to task room
      io.to(`task:${taskId}`).emit('task:deleted', {
        success: true,
        taskId
      });

      // Broadcast to project room
      io.to(`project:${projectId}`).emit('task:deleted', {
        success: true,
        taskId
      });

      // Send acknowledgment
      socket.emit('task:update:success', {
        success: true,
        message: 'Task deleted successfully',
        taskId
      });

      logger.info('Task deleted via WebSocket', {
        taskId,
        userId
      });
    } catch (error) {
      logger.error('Error deleting task via WebSocket', {
        error: error.message,
        userId,
        taskId: data.taskId
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to delete task'
      });
    }
  });

  /**
   * Handle task subscription
   */
  socket.on('task:subscribe', async (data) => {
    try {
      const { taskId } = data;

      // Validate task ID
      if (!taskId) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID is required'
        });
        return;
      }

      // Check user can view task
      const canView = await TaskService.canUserViewTask(userId, taskId);
      if (!canView) {
        socket.emit('task:error', {
          success: false,
          error: 'You do not have permission to view this task'
        });
        return;
      }

      // Join task room
      socket.join(`task:${taskId}`);

      // Add user to task watchers
      await TaskService.addWatcher(taskId, userId);

      // Send confirmation
      socket.emit('task:subscribed', {
        success: true,
        taskId,
        message: 'Successfully subscribed to task updates'
      });

      logger.info('User subscribed to task updates', {
        taskId,
        userId
      });
    } catch (error) {
      logger.error('Error subscribing to task via WebSocket', {
        error: error.message,
        userId,
        taskId: data.taskId
      });
      socket.emit('task:error', {
        success: false,
        error: error.message || 'Failed to subscribe to task'
      });
    }
  });

  /**
   * Handle task unsubscription
   */
  socket.on('task:unsubscribe', async (data) => {
    try {
      const { taskId } = data;

      // Validate task ID
      if (!taskId) {
        socket.emit('task:error', {
          success: false,
          error: 'Task ID is required'
        });
        return;
      }

      // Leave task room
      socket.leave(`task:${taskId}`);

      // Remove user from task watchers
      await TaskService.removeWatcher(taskId, userId);

      // Send confirmation
      socket.emit('task:unsubscribed', {
        success: true,
        taskId,
        message: 'Successfully unsubscribed from task updates'
      });

      logger.info('User unsubscribed from task updates', {
        taskId,
        userId
      });
    } catch (error) {
      logger.error('Error unsubscribing from task via

}}}))