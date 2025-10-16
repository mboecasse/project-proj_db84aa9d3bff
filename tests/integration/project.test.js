// File: tests/integration/project.test.js
// Generated: 2025-10-16 14:46:02 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_mpt78ttwz7tt


const express = require('express');


const logger = require('../../src/utils/logger');


const projectController = require('../../src/controllers/project.controller');


const projectRoutes = require('../../src/routes/project.routes');


const request = require('supertest');

const { auth } = require('../../src/middleware/auth');

const { checkProjectOwnership, checkProjectMember } = require('../../src/middleware/projectAuth');

// Mock dependencies
jest.mock('../../src/utils/logger');
jest.mock('../../src/middleware/auth');
jest.mock('../../src/middleware/projectAuth');
jest.mock('../../src/controllers/project.controller');

describe('Project Routes Integration Tests', () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api/projects', projectRoutes);

    // Mock error handler
    app.use((err, req, res, next) => {
      res.status(err.status || 500).json({
        success: false,
        error: err.message || 'Internal server error'
      });
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Default auth middleware mock
    auth.mockImplementation((req, res, next) => {
      req.userId = 'user123';
      req.user = {
        _id: 'user123',
        email: 'test@example.com',
        name: 'Test User'
      };
      next();
    });

    // Default project ownership middleware mock
    checkProjectOwnership.mockImplementation((req, res, next) => {
      next();
    });

    // Default project member middleware mock
    checkProjectMember.mockImplementation((req, res, next) => {
      next();
    });
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  /**
   * Test suite for GET /api/projects
   * Fetch all projects for authenticated user
   */
  describe('GET /api/projects', () => {
    it('should fetch all projects successfully', async () => {
      const mockProjects = [
        {
          _id: 'project1',
          name: 'Project One',
          description: 'First project',
          owner: 'user123',
          members: ['user123'],
          createdAt: new Date()
        },
        {
          _id: 'project2',
          name: 'Project Two',
          description: 'Second project',
          owner: 'user123',
          members: ['user123'],
          createdAt: new Date()
        }
      ];

      projectController.getAllProjects.mockImplementation((req, res) => {
        res.json({
          success: true,
          count: mockProjects.length,
          data: mockProjects
        });
      });

      const response = await request(app)
        .get('/api/projects')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
      expect(response.body.data).toHaveLength(2);
      expect(auth).toHaveBeenCalled();
      expect(projectController.getAllProjects).toHaveBeenCalled();
    });

    it('should fetch projects with filters', async () => {
      const mockProjects = [
        {
          _id: 'project1',
          name: 'Active Project',
          description: 'Active project',
          status: 'active',
          owner: 'user123',
          members: ['user123']
        }
      ];

      projectController.getAllProjects.mockImplementation((req, res) => {
        res.json({
          success: true,
          count: mockProjects.length,
          data: mockProjects
        });
      });

      const response = await request(app)
        .get('/api/projects?status=active')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(projectController.getAllProjects).toHaveBeenCalled();
    });

    it('should return 401 if user not authenticated', async () => {
      auth.mockImplementation((req, res) => {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      });

      const response = await request(app)
        .get('/api/projects')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Authentication required');
    });

    it('should handle server errors gracefully', async () => {
      projectController.getAllProjects.mockImplementation((req, res, next) => {
        const error = new Error('Database connection failed');
        error.status = 500;
        next(error);
      });

      const response = await request(app)
        .get('/api/projects')
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Database connection failed');
    });
  });

  /**
   * Test suite for GET /api/projects/:id
   * Fetch single project by ID
   */
  describe('GET /api/projects/:id', () => {
    it('should fetch project by ID successfully', async () => {
      const mockProject = {
        _id: 'project1',
        name: 'Test Project',
        description: 'Test description',
        owner: 'user123',
        members: ['user123', 'user456'],
        tasks: [],
        createdAt: new Date()
      };

      projectController.getProjectById.mockImplementation((req, res) => {
        res.json({
          success: true,
          data: mockProject
        });
      });

      const response = await request(app)
        .get('/api/projects/project1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe('project1');
      expect(response.body.data.name).toBe('Test Project');
      expect(auth).toHaveBeenCalled();
      expect(checkProjectMember).toHaveBeenCalled();
      expect(projectController.getProjectById).toHaveBeenCalled();
    });

    it('should return 404 if project not found', async () => {
      projectController.getProjectById.mockImplementation((req, res) => {
        res.status(404).json({
          success: false,
          error: 'Project not found'
        });
      });

      const response = await request(app)
        .get('/api/projects/nonexistent')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Project not found');
    });

    it('should return 403 if user not a member', async () => {
      checkProjectMember.mockImplementation((req, res) => {
        res.status(403).json({
          success: false,
          error: 'Access denied. You are not a member of this project'
        });
      });

      const response = await request(app)
        .get('/api/projects/project1')
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Access denied');
    });
  });

  /**
   * Test suite for POST /api/projects
   * Create new project
   */
  describe('POST /api/projects', () => {
    it('should create project successfully with valid data', async () => {
      const newProject = {
        name: 'New Project',
        description: 'New project description'
      };

      const mockCreatedProject = {
        _id: 'newproject1',
        ...newProject,
        owner: 'user123',
        members: ['user123'],
        createdAt: new Date()
      };

      projectController.createProject.mockImplementation((req, res) => {
        res.status(201).json({
          success: true,
          data: mockCreatedProject,
          message: 'Project created successfully'
        });
      });

      const response = await request(app)
        .post('/api/projects')
        .send(newProject)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('New Project');
      expect(response.body.data.owner).toBe('user123');
      expect(response.body.message).toBe('Project created successfully');
      expect(auth).toHaveBeenCalled();
      expect(projectController.createProject).toHaveBeenCalled();
    });

    it('should return 400 if name is missing', async () => {
      const invalidProject = {
        description: 'Missing name'
      };

      projectController.createProject.mockImplementation((req, res) => {
        res.status(400).json({
          success: false,
          error: 'Project name is required'
        });
      });

      const response = await request(app)
        .post('/api/projects')
        .send(invalidProject)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('required');
    });

    it('should return 400 if name is too short', async () => {
      const invalidProject = {
        name: 'AB',
        description: 'Name too short'
      };

      projectController.createProject.mockImplementation((req, res) => {
        res.status(400).json({
          success: false,
          error: 'Project name must be at least 3 characters'
        });
      });

      const response = await request(app)
        .post('/api/projects')
        .send(invalidProject)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('3 characters');
    });

    it('should handle duplicate project names', async () => {
      const duplicateProject = {
        name: 'Existing Project',
        description: 'Duplicate name'
      };

      projectController.createProject.mockImplementation((req, res) => {
        res.status(409).json({
          success: false,
          error: 'Project with this name already exists'
        });
      });

      const response = await request(app)
        .post('/api/projects')
        .send(duplicateProject)
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('already exists');
    });
  });

  /**
   * Test suite for PUT /api/projects/:id
   * Update existing project
   */
  describe('PUT /api/projects/:id', () => {
    it('should update project successfully', async () => {
      const updates = {
        name: 'Updated Project Name',
        description: 'Updated description'
      };

      const mockUpdatedProject = {
        _id: 'project1',
        ...updates,
        owner: 'user123',
        members: ['user123'],
        updatedAt: new Date()
      };

      projectController.updateProject.mockImplementation((req, res) => {
        res.json({
          success: true,
          data: mockUpdatedProject,
          message: 'Project updated successfully'
        });
      });

      const response = await request(app)
        .put('/api/projects/project1')
        .send(updates)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Updated Project Name');
      expect(response.body.message).toBe('Project updated successfully');
      expect(auth).toHaveBeenCalled();
      expect(checkProjectOwnership).toHaveBeenCalled();
      expect(projectController.updateProject).toHaveBeenCalled();
    });

    it('should return 403 if user is not project owner', async () => {
      checkProjectOwnership.mockImplementation((req, res) => {
        res.status(403).json({
          success: false,
          error: 'Access denied. Only project owner can update project'
        });
      });

      const updates = {
        name: 'Unauthorized Update'
      };

      const response = await request(app)
        .put('/api/projects/project1')
        .send(updates)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Access denied');
    });

    it('should return 404 if project not found', async () => {
      projectController.updateProject.mockImplementation((req, res) => {
        res.status(404).json({
          success: false,
          error: 'Project not found'
        });
      });

      const response = await request(app)
        .put('/api/projects/nonexistent')
        .send({ name: 'Update' })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Project not found');
    });

    it('should validate update data', async () => {
      const invalidUpdates = {
        name: 'AB'
      };

      projectController.updateProject.mockImplementation((req, res) => {
        res.status(400).json({
          success: false,
          error: 'Project name must be at least 3 characters'
        });
      });

      const response = await request(app)
        .put('/api/projects/project1')
        .send(invalidUpdates)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('3 characters');
    });
  });

  /**
   * Test suite for DELETE /api/projects/:id
   * Delete project
   */
  describe('DELETE /api/projects/:id', () => {
    it('should delete project successfully', async () => {
      projectController.deleteProject.mockImplementation((req, res) => {
        res.json({
          success: true,
          message: 'Project deleted successfully'
        });
      });

      const response = await request(app)
        .delete('/api/projects/project1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Project deleted successfully');
      expect(auth).toHaveBeenCalled();
      expect(checkProjectOwnership).toHaveBeenCalled();
      expect(projectController.deleteProject).toHaveBeenCalled();
    });

    it('should return 403 if user is not project owner', async () => {
      checkProjectOwnership.mockImplementation((req, res) => {
        res.status(403).json({
          success: false,
          error: 'Access denied. Only project owner can delete project'
        });
      });

      const response = await request(app)
        .delete('/api/projects/project1')
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Access denied');
    });

    it('should return 404 if project not found', async () => {
      projectController.deleteProject.mockImplementation((req, res) => {
        res.status(404).json({
          success: false,
          error: 'Project not found'
        });
      });

      const response = await request(app)
        .delete('/api/projects/nonexistent')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Project not found');
    });

    it('should handle deletion of project with tasks', async () => {
      projectController.deleteProject.mockImplementation((req, res) => {
        res.status(400).json({
          success: false,
          error: 'Cannot delete project with active tasks'
        });
      });

      const response = await request(app)
        .delete('/api/projects/project1')
        .expect(400);

}}})))