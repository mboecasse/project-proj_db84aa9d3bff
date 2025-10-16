// File: src/models/Task.js
// Generated: 2025-10-16 14:28:31 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ejbmiwn6upej


const sequelize = require('../config/database');

const { DataTypes } = require('sequelize');

/**
 * Task Model
 * Represents a task in the project management system
 */


const Task = sequelize.define('Task', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
    allowNull: false
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Title cannot be empty'
      },
      len: {
        args: [1, 255],
        msg: 'Title must be between 1 and 255 characters'
      }
    }
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
    defaultValue: null
  },
  status: {
    type: DataTypes.ENUM('todo', 'in_progress', 'in_review', 'completed', 'cancelled'),
    allowNull: false,
    defaultValue: 'todo',
    validate: {
      isIn: {
        args: [['todo', 'in_progress', 'in_review', 'completed', 'cancelled']],
        msg: 'Status must be one of: todo, in_progress, in_review, completed, cancelled'
      }
    }
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
    allowNull: false,
    defaultValue: 'medium',
    validate: {
      isIn: {
        args: [['low', 'medium', 'high', 'urgent']],
        msg: 'Priority must be one of: low, medium, high, urgent'
      }
    }
  },
  dueDate: {
    type: DataTypes.DATE,
    allowNull: true,
    defaultValue: null,
    field: 'due_date',
    validate: {
      isDate: {
        msg: 'Due date must be a valid date'
      }
    }
  },
  projectId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'project_id',
    references: {
      model: 'Projects',
      key: 'id'
    },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  },
  assigneeId: {
    type: DataTypes.UUID,
    allowNull: true,
    defaultValue: null,
    field: 'assignee_id',
    references: {
      model: 'Users',
      key: 'id'
    },
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  },
  createdBy: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'created_by',
    references: {
      model: 'Users',
      key: 'id'
    },
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE'
  },
  parentTaskId: {
    type: DataTypes.UUID,
    allowNull: true,
    defaultValue: null,
    field: 'parent_task_id',
    references: {
      model: 'Tasks',
      key: 'id'
    },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  },
  estimatedHours: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
    defaultValue: null,
    field: 'estimated_hours',
    validate: {
      min: {
        args: [0],
        msg: 'Estimated hours must be a positive number'
      }
    }
  },
  actualHours: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
    defaultValue: null,
    field: 'actual_hours',
    validate: {
      min: {
        args: [0],
        msg: 'Actual hours must be a positive number'
      }
    }
  },
  completedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    defaultValue: null,
    field: 'completed_at'
  },
  tags: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    allowNull: true,
    defaultValue: []
  }
}, {
  tableName: 'tasks',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['project_id']
    },
    {
      fields: ['assignee_id']
    },
    {
      fields: ['created_by']
    },
    {
      fields: ['parent_task_id']
    },
    {
      fields: ['status']
    },
    {
      fields: ['priority']
    },
    {
      fields: ['due_date']
    },
    {
      fields: ['project_id', 'status']
    },
    {
      fields: ['assignee_id', 'status']
    }
  ],
  hooks: {
    beforeUpdate: async (task, options) => {
      if (task.changed('status') && task.status === 'completed' && !task.completedAt) {
        task.completedAt = new Date();
      }
      if (task.changed('status') && task.status !== 'completed' && task.completedAt) {
        task.completedAt = null;
      }
    }
  }
});

/**
 * Define associations
 */
Task.associate = (models) => {
  Task.belongsTo(models.Project, {
    foreignKey: 'projectId',
    as: 'project',
    onDelete: 'CASCADE'
  });

  Task.belongsTo(models.User, {
    foreignKey: 'assigneeId',
    as: 'assignee',
    onDelete: 'SET NULL'
  });

  Task.belongsTo(models.User, {
    foreignKey: 'createdBy',
    as: 'creator',
    onDelete: 'RESTRICT'
  });

  Task.belongsTo(models.Task, {
    foreignKey: 'parentTaskId',
    as: 'parentTask',
    onDelete: 'CASCADE'
  });

  Task.hasMany(models.Task, {
    foreignKey: 'parentTaskId',
    as: 'subtasks',
    onDelete: 'CASCADE'
  });
};

/**
 * Instance methods
 */
Task.prototype.isOverdue = function() {
  if (!this.dueDate || this.status === 'completed' || this.status === 'cancelled') {
    return false;
  }
  return new Date() > new Date(this.dueDate);
};

Task.prototype.canBeDeleted = function() {
  return this.status !== 'in_progress';
};

Task.prototype.toJSON = function() {
  const values = Object.assign({}, this.get());
  return values;
};

module.exports = Task;
