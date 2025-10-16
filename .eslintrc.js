// File: .eslintrc.js
// Generated: 2025-10-16 14:29:32 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_07ctyr3je782

module.exports = {
  // Environment configuration
  env: {
    node: true,
    es2021: true,
  },

  // Base configuration
  extends: ['eslint:recommended'],

  // Parser options
  parserOptions: {
    ecmaVersion: 2021,
    sourceType: 'module',
  },

  // Rule configuration
  rules: {
    // ========================================================================
    // ASYNC/PROMISE HANDLING
    // ========================================================================
    'no-async-promise-executor': 'error',
    'no-await-in-loop': 'warn',
    'no-promise-executor-return': 'error',
    'require-atomic-updates': 'error',
    'prefer-promise-reject-errors': 'error',

    // ========================================================================
    // EXPRESS MIDDLEWARE PATTERNS
    // ========================================================================
    // Allow unused 'next' parameter in middleware functions
    'no-unused-vars': [
      'error',
      {
        vars: 'all',
        args: 'after-used',
        argsIgnorePattern: '^(next|_)$',
        ignoreRestSiblings: true,
      },
    ],

    // ========================================================================
    // CODE QUALITY
    // ========================================================================
    // Console usage - warn on console.log, allow error/warn
    'no-console': [
      'warn',
      {
        allow: ['warn', 'error', 'info'],
      },
    ],

    // Prevent process.exit in application code
    'no-process-exit': 'error',

    // Complexity limits
    complexity: ['warn', 15],
    'max-lines-per-function': [
      'warn',
      {
        max: 100,
        skipBlankLines: true,
        skipComments: true,
      },
    ],
    'max-depth': ['warn', 4],
    'max-nested-callbacks': ['warn', 4],

    // Code style
    'no-else-return': 'warn',
    'no-lonely-if': 'warn',
    'no-unneeded-ternary': 'warn',
    'prefer-const': 'error',
    'no-var': 'error',

    // ========================================================================
    // SECURITY
    // ========================================================================
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-script-url': 'error',

    // ========================================================================
    // MODERN JAVASCRIPT
    // ========================================================================
    'arrow-body-style': ['warn', 'as-needed'],
    'prefer-arrow-callback': 'warn',
    'prefer-template': 'warn',
    'object-shorthand': ['warn', 'always'],
    'prefer-destructuring': [
      'warn',
      {
        array: false,
        object: true,
      },
    ],

    // ========================================================================
    // NAMING CONVENTIONS
    // ========================================================================
    camelcase: [
      'error',
      {
        properties: 'never',
        ignoreDestructuring: true,
        ignoreImports: true,
        allow: [
          'user_id',
          'project_id',
          'task_id',
          'team_id',
          'notification_id',
          'created_at',
          'updated_at',
          'deleted_at',
          'created_by',
          'updated_by',
          'assigned_to',
          'due_date',
          'start_date',
          'end_date',
          'is_active',
          'is_deleted',
          'access_token',
          'refresh_token',
        ],
      },
    ],

    // ========================================================================
    // DATABASE/WEBSOCKET PATTERNS
    // ========================================================================
    // Allow short-circuit evaluation and ternary for common patterns
    'no-unused-expressions': [
      'error',
      {
        allowShortCircuit: true,
        allowTernary: true,
      },
    ],

    // Allow property modification but prevent parameter reassignment
    'no-param-reassign': [
      'error',
      {
        props: false,
      },
    ],

    // ========================================================================
    // ERROR HANDLING
    // ========================================================================
    'no-throw-literal': 'error',

    // ========================================================================
    // BEST PRACTICES
    // ========================================================================
    eqeqeq: ['error', 'always'],
    'no-return-await': 'error',
    'require-await': 'warn',
    'no-return-assign': 'error',
    'no-useless-return': 'warn',
    'consistent-return': 'warn',
    'default-case': 'warn',
    'no-fallthrough': 'error',
    'no-multi-spaces': 'warn',
    'no-multiple-empty-lines': [
      'warn',
      {
        max: 2,
        maxEOF: 1,
      },
    ],

    // ========================================================================
    // IMPORTS/EXPORTS
    // ========================================================================
    'no-duplicate-imports': 'error',
  },

  // ========================================================================
  // OVERRIDES FOR SPECIFIC FILE PATTERNS
  // ========================================================================
  overrides: [
    // Test files
    {
      files: ['*.test.js', '*.spec.js', 'tests/**/*.js', '__tests__/**/*.js'],
      env: {
        jest: true,
        mocha: true,
      },
      rules: {
        'no-unused-expressions': 'off',
        'max-lines-per-function': 'off',
        'max-nested-callbacks': 'off',
        'no-console': 'off',
      },
    },

    // Migration and seeder files
    {
      files: ['migrations/**/*.js', 'seeders/**/*.js', 'prisma/seed.js'],
      rules: {
        'no-console': 'off',
        'no-process-exit': 'off',
      },
    },

    // Configuration files
    {
      files: ['*.config.js', '.eslintrc.js'],
      env: {
        node: true,
      },
      rules: {
        'no-console': 'off',
      },
    },
  ],
};
