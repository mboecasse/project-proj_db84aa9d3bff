// File: tests/helpers/factories.js
// Generated: 2025-10-16 14:29:32 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_2x40gkcgd4yu


let userCounter = 0;

let projectCounter = 0;

let taskCounter = 0;

let notificationCounter = 0;

/**
 * Reset all factory counters
 * Call this in beforeEach() to ensure test isolation
 */


const resetFactories = () => {
  userCounter = 0;
  projectCounter = 0;
  taskCounter = 0;
  notificationCounter = 0;
};

/**
 * Generate a mock user
 * @param {Object} overrides - Properties to override defaults
 * @returns {Object} Mock user object
 */


const createUser = (overrides = {}) => {
  userCounter++;
  const timestamp = new Date().toISOString();

  return {
    id: overrides.id || `user-${userCounter}`,
    email: overrides.email || `user${userCounter}@example.com`,
    username: overrides.username || `user${userCounter}`,
    password: overrides.password || '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    name: overrides.name || `Test User ${userCounter}`,
    role: overrides.role || 'member',
    isActive: overrides.isActive !== undefined ? overrides.isActive : true,
    createdAt: overrides.createdAt || timestamp,
    updatedAt: overrides.updatedAt || timestamp,
    ...overrides
  };
};

/**
 * Generate a mock project
 * @param {Object} overrides - Properties to override defaults
 * @returns {Object} Mock project object
 */


const createProject = (overrides = {}) => {
  projectCounter++;
  const timestamp = new Date().toISOString();

  return {
    id: overrides.id || `project-${projectCounter}`,
    name: overrides.name || `Project ${projectCounter}`,
    description: overrides.description || `Description for project ${projectCounter}`,
    ownerId: overrides.ownerId || `user-1`,
    status: overrides.status || 'active',
    isArchived: overrides.isArchived !== undefined ? overrides.isArchived : false,
    members: overrides.members || [],
    createdAt: overrides.createdAt || timestamp,
    updatedAt: overrides.updatedAt || timestamp,
    ...overrides
  };
};

/**
 * Generate a mock task
 * @param {Object} overrides - Properties to override defaults
 * @returns {Object} Mock task object
 */


const createTask = (overrides = {}) => {
  taskCounter++;
  const timestamp = new Date().toISOString();

  return {
    id: overrides.id || `task-${taskCounter}`,
    title: overrides.title || `Task ${taskCounter}`,
    description: overrides.description || `Description for task ${taskCounter}`,
    status: overrides.status || 'todo',
    priority: overrides.priority || 'medium',
    projectId: overrides.projectId || `project-1`,
    assigneeId: overrides.assigneeId || null,
    createdById: overrides.createdById || `user-1`,
    dueDate: overrides.dueDate || null,
    completedAt: overrides.completedAt || null,
    createdAt: overrides.createdAt || timestamp,
    updatedAt: overrides.updatedAt || timestamp,
    ...overrides
  };
};

/**
 * Generate a mock notification
 * @param {Object} overrides - Properties to override defaults
 * @returns {Object} Mock notification object
 */


const createNotification = (overrides = {}) => {
  notificationCounter++;
  const timestamp = new Date().toISOString();

  return {
    id: overrides.id || `notification-${notificationCounter}`,
    type: overrides.type || 'task_assigned',
    userId: overrides.userId || `user-1`,
    message: overrides.message || `Notification ${notificationCounter}`,
    isRead: overrides.isRead !== undefined ? overrides.isRead : false,
    metadata: overrides.metadata || {},
    createdAt: overrides.createdAt || timestamp,
    ...overrides
  };
};

/**
 * Create multiple users
 * @param {number} count - Number of users to create
 * @param {Function} overridesFn - Function that returns overrides for each user (receives index)
 * @returns {Array} Array of mock user objects
 */


const createUsers = (count, overridesFn = null) => {
  const users = [];
  for (let i = 0; i < count; i++) {
    const overrides = overridesFn ? overridesFn(i) : {};
    users.push(createUser(overrides));
  }
  return users;
};

/**
 * Create multiple projects
 * @param {number} count - Number of projects to create
 * @param {Function} overridesFn - Function that returns overrides for each project (receives index)
 * @returns {Array} Array of mock project objects
 */


const createProjects = (count, overridesFn = null) => {
  const projects = [];
  for (let i = 0; i < count; i++) {
    const overrides = overridesFn ? overridesFn(i) : {};
    projects.push(createProject(overrides));
  }
  return projects;
};

/**
 * Create multiple tasks
 * @param {number} count - Number of tasks to create
 * @param {Function} overridesFn - Function that returns overrides for each task (receives index)
 * @returns {Array} Array of mock task objects
 */


const createTasks = (count, overridesFn = null) => {
  const tasks = [];
  for (let i = 0; i < count; i++) {
    const overrides = overridesFn ? overridesFn(i) : {};
    tasks.push(createTask(overrides));
  }
  return tasks;
};

/**
 * Create a project with related tasks
 * @param {Object} projectOverrides - Overrides for project
 * @param {number} taskCount - Number of tasks to create
 * @returns {Object} Object containing project and tasks
 */


const createProjectWithTasks = (projectOverrides = {}, taskCount = 3) => {
  const project = createProject(projectOverrides);
  const tasks = createTasks(taskCount, (index) => ({
    projectId: project.id,
    status: index === 0 ? 'todo' : index === 1 ? 'in_progress' : 'done'
  }));

  return { project, tasks };
};

/**
 * Create a complete team setup with owner, members, and shared project
 * @returns {Object} Object containing owner, members, and project
 */


const createTeamSetup = () => {
  const owner = createUser({ role: 'admin', name: 'Team Owner' });
  const members = createUsers(3, (index) => ({
    role: 'member',
    name: `Team Member ${index + 1}`
  }));

  const project = createProject({
    ownerId: owner.id,
    name: 'Team Project',
    members: members.map(m => m.id)
  });

  return { owner, members, project };
};

/**
 * Task variant creators for common scenarios
 */


const createTaskVariants = {
  /**
   * Create a todo task
   */
  todo: (overrides = {}) => createTask({ status: 'todo', ...overrides }),

  /**
   * Create an in-progress task
   */
  inProgress: (overrides = {}) => createTask({ status: 'in_progress', ...overrides }),

  /**
   * Create a completed task
   */
  completed: (overrides = {}) => {
    const completedAt = new Date().toISOString();
    return createTask({
      status: 'done',
      completedAt,
      ...overrides
    });
  },

  /**
   * Create an overdue task
   */
  overdue: (overrides = {}) => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return createTask({
      status: 'todo',
      dueDate: yesterday.toISOString(),
      ...overrides
    });
  },

  /**
   * Create an archived task
   */
  archived: (overrides = {}) => createTask({ status: 'archived', ...overrides }),

  /**
   * Create a high priority task
   */
  highPriority: (overrides = {}) => createTask({ priority: 'high', ...overrides }),

  /**
   * Create a low priority task
   */
  lowPriority: (overrides = {}) => createTask({ priority: 'low', ...overrides })
};

/**
 * Create notification variants for common scenarios
 */


const createNotificationVariants = {
  /**
   * Create task assigned notification
   */
  taskAssigned: (overrides = {}) => createNotification({
    type: 'task_assigned',
    message: 'You have been assigned a new task',
    metadata: { taskId: 'task-1', assignedBy: 'user-1' },
    ...overrides
  }),

  /**
   * Create task completed notification
   */
  taskCompleted: (overrides = {}) => createNotification({
    type: 'task_completed',
    message: 'A task has been completed',
    metadata: { taskId: 'task-1', completedBy: 'user-1' },
    ...overrides
  }),

  /**
   * Create project invitation notification
   */
  projectInvitation: (overrides = {}) => createNotification({
    type: 'project_invitation',
    message: 'You have been invited to join a project',
    metadata: { projectId: 'project-1', invitedBy: 'user-1' },
    ...overrides
  }),

  /**
   * Create task comment notification
   */
  taskComment: (overrides = {}) => createNotification({
    type: 'task_comment',
    message: 'Someone commented on your task',
    metadata: { taskId: 'task-1', commentedBy: 'user-1' },
    ...overrides
  })
};

module.exports = {
  createUser,
  createProject,
  createTask,
  createNotification,
  createUsers,
  createProjects,
  createTasks,
  createProjectWithTasks,
  createTeamSetup,
  createTaskVariants,
  createNotificationVariants,
  resetFactories
};
