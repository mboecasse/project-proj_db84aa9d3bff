// File: src/routes/task.routes.js
// Generated: 2025-10-16 14:42:15 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_h2iz4i3x03ho


const express = require('express');


const logger = require('../utils/logger');

const { authenticate, requireAuth } = require('../middleware/auth');


const router = express.Router();

const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
  assignTask,
  unassignTask,
  getMyAssignedTasks,
  updateTaskStatus,
  bulkUpdateTaskStatus,
  getTasksByStatus,
  getTasksByAssignee,
  getOverdueTasks,
  searchTasks,
  getTaskStatistics
} = require('../controllers/task.controller');

const {
  requireProjectMember,
  requireProjectAdmin,
  requireProjectOwner
} = require('../middleware/projectAuth');

const {
  validateTaskCreation,
  validateTaskUpdate,
  validateTaskStatusUpdate,
  validateTaskId,
  validateTaskFilters,
  validateTaskAssignment,
  validatePagination
} = require('../middleware/validation');

// Apply authentication to all routes
router.use(authenticate);

/**
 * CRUD Operations
 */

// POST /projects/:projectId/tasks - Create task
router.post(
  '/projects/:projectId/tasks',
  requireProjectMember,
  validateTaskCreation,
  async (req, res, next) => {
    try {
      await createTask(req, res, next);
    } catch (error) {
      logger.error('Error creating task', {
        projectId: req.params.projectId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks/filter/status/:status - Filter by status
router.get(
  '/projects/:projectId/tasks/filter/status/:status',
  requireProjectMember,
  async (req, res, next) => {
    try {
      await getTasksByStatus(req, res, next);
    } catch (error) {
      logger.error('Error filtering tasks by status', {
        projectId: req.params.projectId,
        status: req.params.status,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks/filter/assignee/:userId - Filter by assignee
router.get(
  '/projects/:projectId/tasks/filter/assignee/:userId',
  requireProjectMember,
  async (req, res, next) => {
    try {
      await getTasksByAssignee(req, res, next);
    } catch (error) {
      logger.error('Error filtering tasks by assignee', {
        projectId: req.params.projectId,
        assigneeId: req.params.userId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks/filter/overdue - Get overdue tasks
router.get(
  '/projects/:projectId/tasks/filter/overdue',
  requireProjectMember,
  async (req, res, next) => {
    try {
      await getOverdueTasks(req, res, next);
    } catch (error) {
      logger.error('Error fetching overdue tasks', {
        projectId: req.params.projectId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks/search - Search tasks
router.get(
  '/projects/:projectId/tasks/search',
  requireProjectMember,
  validateTaskFilters,
  async (req, res, next) => {
    try {
      await searchTasks(req, res, next);
    } catch (error) {
      logger.error('Error searching tasks', {
        projectId: req.params.projectId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks/stats - Task statistics
router.get(
  '/projects/:projectId/tasks/stats',
  requireProjectMember,
  async (req, res, next) => {
    try {
      await getTaskStatistics(req, res, next);
    } catch (error) {
      logger.error('Error fetching task statistics', {
        projectId: req.params.projectId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// PATCH /projects/:projectId/tasks/bulk/status - Bulk status update
router.patch(
  '/projects/:projectId/tasks/bulk/status',
  requireProjectMember,
  validateTaskStatusUpdate,
  async (req, res, next) => {
    try {
      await bulkUpdateTaskStatus(req, res, next);
    } catch (error) {
      logger.error('Error bulk updating task status', {
        projectId: req.params.projectId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks - List tasks with filters
router.get(
  '/projects/:projectId/tasks',
  requireProjectMember,
  validatePagination,
  validateTaskFilters,
  async (req, res, next) => {
    try {
      await getTasks(req, res, next);
    } catch (error) {
      logger.error('Error fetching tasks', {
        projectId: req.params.projectId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /projects/:projectId/tasks/:taskId - Get single task
router.get(
  '/projects/:projectId/tasks/:taskId',
  requireProjectMember,
  validateTaskId,
  async (req, res, next) => {
    try {
      await getTaskById(req, res, next);
    } catch (error) {
      logger.error('Error fetching task by ID', {
        projectId: req.params.projectId,
        taskId: req.params.taskId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// PUT /projects/:projectId/tasks/:taskId - Update task
router.put(
  '/projects/:projectId/tasks/:taskId',
  requireProjectMember,
  validateTaskUpdate,
  validateTaskId,
  async (req, res, next) => {
    try {
      await updateTask(req, res, next);
    } catch (error) {
      logger.error('Error updating task', {
        projectId: req.params.projectId,
        taskId: req.params.taskId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// DELETE /projects/:projectId/tasks/:taskId - Delete task
router.delete(
  '/projects/:projectId/tasks/:taskId',
  requireProjectAdmin,
  validateTaskId,
  async (req, res, next) => {
    try {
      await deleteTask(req, res, next);
    } catch (error) {
      logger.error('Error deleting task', {
        projectId: req.params.projectId,
        taskId: req.params.taskId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * Assignment Operations
 */

// POST /projects/:projectId/tasks/:taskId/assign - Assign task
router.post(
  '/projects/:projectId/tasks/:taskId/assign',
  requireProjectAdmin,
  validateTaskAssignment,
  validateTaskId,
  async (req, res, next) => {
    try {
      await assignTask(req, res, next);
    } catch (error) {
      logger.error('Error assigning task', {
        projectId: req.params.projectId,
        taskId: req.params.taskId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// DELETE /projects/:projectId/tasks/:taskId/assign - Unassign task
router.delete(
  '/projects/:projectId/tasks/:taskId/assign',
  requireProjectAdmin,
  validateTaskId,
  async (req, res, next) => {
    try {
      await unassignTask(req, res, next);
    } catch (error) {
      logger.error('Error unassigning task', {
        projectId: req.params.projectId,
        taskId: req.params.taskId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

// GET /tasks/assigned/me - Get my assigned tasks
router.get(
  '/tasks/assigned/me',
  validatePagination,
  async (req, res, next) => {
    try {
      await getMyAssignedTasks(req, res, next);
    } catch (error) {
      logger.error('Error fetching assigned tasks', {
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * Status Management
 */

// PATCH /projects/:projectId/tasks/:taskId/status - Update status
router.patch(
  '/projects/:projectId/tasks/:taskId/status',
  requireProjectMember,
  validateTaskStatusUpdate,
  validateTaskId,
  async (req, res, next) => {
    try {
      await updateTaskStatus(req, res, next);
    } catch (error) {
      logger.error('Error updating task status', {
        projectId: req.params.projectId,
        taskId: req.params.taskId,
        userId: req.userId,
        error: error.message
      });
      next(error);
    }
  }
);

module.exports = router;
