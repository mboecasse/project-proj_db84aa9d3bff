// File: src/routes/project.routes.js
// Generated: 2025-10-16 14:43:06 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_y723wr1mmh9x


const express = require('express');


const logger = require('../utils/logger');

const { authenticate } = require('../middleware/auth');

const { requireProjectMember, requireProjectAdmin, requireProjectOwner } = require('../middleware/projectAuth');


const router = express.Router();

const {
  validateProjectCreation,
  validateProjectUpdate,
  validateProjectId,
  validatePagination
} = require('../middleware/validation');

const {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject
} = require('../controllers/project.controller');

/**
 * Sanitize request body by removing sensitive fields
 */


const sanitizeBody = (body) => {
  if (!body) return {};
  const sanitized = { ...body };
  const sensitiveFields = ['password', 'token', 'apiKey', 'secret', 'accessToken', 'refreshToken'];
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });
  return sanitized;
};

/**
 * Sanitize query parameters by removing sensitive fields
 */


const sanitizeQuery = (query) => {
  if (!query) return {};
  const sanitized = { ...query };
  const sensitiveFields = ['token', 'apiKey', 'secret', 'accessToken', 'key'];
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });
  return sanitized;
};

/**
 * POST /
 * Create new project
 * Requires authentication and valid project data
 */
router.post(
  '/',
  authenticate,
  validateProjectCreation,
  async (req, res, next) => {
    try {
      await createProject(req, res, next);
    } catch (error) {
      if (!res.headersSent) {
        logger.error('Error in POST /projects', {
          error: error.message,
          userId: req.userId,
          body: sanitizeBody(req.body)
        });
        next(error);
      } else {
        logger.error('Error in POST /projects after response sent', {
          error: error.message,
          userId: req.userId
        });
      }
    }
  }
);

/**
 * GET /
 * List all projects with filters and pagination
 * Requires authentication
 */
router.get(
  '/',
  authenticate,
  validatePagination,
  async (req, res, next) => {
    try {
      await getProjects(req, res, next);
    } catch (error) {
      if (!res.headersSent) {
        logger.error('Error in GET /projects', {
          error: error.message,
          userId: req.userId,
          query: sanitizeQuery(req.query)
        });
        next(error);
      } else {
        logger.error('Error in GET /projects after response sent', {
          error: error.message,
          userId: req.userId
        });
      }
    }
  }
);

/**
 * GET /:projectId
 * Get project details by ID
 * Requires authentication and project membership
 */
router.get(
  '/:projectId',
  authenticate,
  validateProjectId,
  requireProjectMember,
  async (req, res, next) => {
    try {
      await getProjectById(req, res, next);
    } catch (error) {
      if (!res.headersSent) {
        logger.error('Error in GET /projects/:projectId', {
          error: error.message,
          userId: req.userId,
          projectId: req.params.projectId
        });
        next(error);
      } else {
        logger.error('Error in GET /projects/:projectId after response sent', {
          error: error.message,
          userId: req.userId,
          projectId: req.params.projectId
        });
      }
    }
  }
);

/**
 * PUT /:projectId
 * Update project
 * Requires authentication and project owner role
 */
router.put(
  '/:projectId',
  authenticate,
  validateProjectId,
  requireProjectOwner,
  validateProjectUpdate,
  async (req, res, next) => {
    try {
      await updateProject(req, res, next);
    } catch (error) {
      if (!res.headersSent) {
        logger.error('Error in PUT /projects/:projectId', {
          error: error.message,
          userId: req.userId,
          projectId: req.params.projectId,
          body: sanitizeBody(req.body)
        });
        next(error);
      } else {
        logger.error('Error in PUT /projects/:projectId after response sent', {
          error: error.message,
          userId: req.userId,
          projectId: req.params.projectId
        });
      }
    }
  }
);

/**
 * DELETE /:projectId
 * Delete project
 * Requires authentication and project owner role
 */
router.delete(
  '/:projectId',
  authenticate,
  validateProjectId,
  requireProjectOwner,
  async (req, res, next) => {
    try {
      await deleteProject(req, res, next);
    } catch (error) {
      if (!res.headersSent) {
        logger.error('Error in DELETE /projects/:projectId', {
          error: error.message,
          userId: req.userId,
          projectId: req.params.projectId
        });
        next(error);
      } else {
        logger.error('Error in DELETE /projects/:projectId after response sent', {
          error: error.message,
          userId: req.userId,
          projectId: req.params.projectId
        });
      }
    }
  }
);

module.exports = router;
