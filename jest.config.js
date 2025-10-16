// File: jest.config.js
// Generated: 2025-10-16 14:30:04 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_cvm1jrlw6rvg

module.exports = {
  // ============================================================================
  // Test Environment Configuration
  // ============================================================================

  /**
   * Test environment: node
   * Required for Express, PostgreSQL, Redis, and WebSocket compatibility
   */
  testEnvironment: 'node',

  /**
   * Root directories for test discovery
   * Jest will search these directories for tests
   */
  roots: ['<rootDir>/src', '<rootDir>/tests'],

  /**
   * Test file patterns
   * Matches: *.test.js, *.spec.js, and files in __tests__ directories
   */
  testMatch: [
    '**/__tests__/**/*.test.js',
    '**/*.test.js',
    '**/*.spec.js'
  ],

  /**
   * Test timeout: 10000ms (10 seconds)
   * Extended timeout for async operations (DB queries, WebSocket connections)
   */
  testTimeout: 10000,

  /**
   * Clear mocks between tests
   * Ensures test isolation and prevents mock state leakage
   */
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,

  // ============================================================================
  // Coverage Configuration
  // ============================================================================

  /**
   * Coverage output directory
   */
  coverageDirectory: 'coverage',

  /**
   * Coverage reporters
   * - text: Console output during test runs
   * - text-summary: Brief summary in console
   * - lcov: For CI/CD integration and IDE plugins
   * - html: Interactive HTML report
   * - json: Machine-readable format
   */
  coverageReporters: ['text', 'text-summary', 'lcov', 'html', 'json'],

  /**
   * Collect coverage from these files
   */
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/migrations/**',
    '!src/seeds/**',
    '!src/server.js',
    '!src/config/**',
    '!**/node_modules/**'
  ],

  /**
   * Coverage thresholds
   * Tests will fail if coverage drops below these percentages
   *
   * Global thresholds: 80% across all code
   * Controllers: 85% (high user-facing impact)
   * Services: 95% (critical business logic)
   * Auth middleware: 100% functions, 95% lines (security critical)
   */
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    },
    './src/controllers/**/*.js': {
      functions: 85,
      lines: 85
    },
    './src/services/**/*.js': {
      functions: 95,
      lines: 90
    },
    './src/middleware/auth.js': {
      functions: 100,
      lines: 95
    }
  },

  // ============================================================================
  // Module Path Aliases
  // ============================================================================

  /**
   * Module name mapper for cleaner imports in tests
   * Allows using @/ instead of relative paths like ../../../
   *
   * Example:
   *   import UserService from '@services/userService'
   *   instead of
   *   import UserService from '../../../src/services/userService'
   */
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@controllers/(.*)$': '<rootDir>/src/controllers/$1',
    '^@services/(.*)$': '<rootDir>/src/services/$1',
    '^@models/(.*)$': '<rootDir>/src/models/$1',
    '^@middleware/(.*)$': '<rootDir>/src/middleware/$1',
    '^@utils/(.*)$': '<rootDir>/src/utils/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
    '^@websocket/(.*)$': '<rootDir>/src/websocket/$1'
  },

  // ============================================================================
  // Setup and Teardown
  // ============================================================================

  /**
   * Global setup file
   * Runs once before all test suites
   * Initializes test database and Redis connections
   */
  globalSetup: '<rootDir>/tests/setup/globalSetup.js',

  /**
   * Global teardown file
   * Runs once after all test suites complete
   * Cleans up database connections and Redis clients
   */
  globalTeardown: '<rootDir>/tests/setup/globalTeardown.js',

  /**
   * Setup files after environment
   * Runs before each test file
   * Sets up mocks, test utilities, and per-file configuration
   */
  setupFilesAfterEnv: ['<rootDir>/tests/setup/setupTests.js'],

  // ============================================================================
  // Performance and Debugging
  // ============================================================================

  /**
   * Max workers: 1
   * Sequential test execution for database consistency
   * Prevents race conditions in database operations
   */
  maxWorkers: 1,

  /**
   * Detect open handles
   * Catches unclosed database connections, timers, and event listeners
   * Helps prevent memory leaks and hanging tests
   */
  detectOpenHandles: true,

  /**
   * Force exit after tests complete
   * Prevents Jest from hanging due to open connections
   */
  forceExit: true,

  /**
   * Verbose output
   * Displays individual test results for better debugging
   */
  verbose: true,

  /**
   * Unhandled promise rejections
   * Strict mode: treats unhandled rejections as test failures
   */
  testEnvironmentOptions: {
    unhandledRejections: 'strict'
  },

  // ============================================================================
  // Transform Configuration
  // ============================================================================

  /**
   * Transform files using babel-jest
   * Enables ES6+ syntax (import/export, async/await, etc.)
   */
  transform: {
    '^.+\\.js$': 'babel-jest'
  },

  /**
   * Transform ignore patterns
   * Don't transform node_modules except specific packages
   * - supertest: Testing HTTP endpoints
   * - ws: WebSocket library
   */
  transformIgnorePatterns: [
    'node_modules/(?!(supertest|ws)/)'
  ],

  /**
   * Test path ignore patterns
   * Exclude these directories from test discovery
   */
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/coverage/'
  ],

  // ============================================================================
  // Additional Configuration
  // ============================================================================

  /**
   * Bail after first test failure
   * Set to false to run all tests even if some fail
   */
  bail: false,

  /**
   * Notify on completion
   * Set to true to show desktop notifications (useful for development)
   */
  notify: false,

  /**
   * Error on deprecated features
   * Helps maintain compatibility with future Jest versions
   */
  errorOnDeprecated: true
};
