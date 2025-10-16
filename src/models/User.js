// File: src/models/User.js
// Generated: 2025-10-16 14:28:23 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_z4ygz53prb6u


const bcrypt = require('bcryptjs');


const crypto = require('crypto');

const { DataTypes } = require('sequelize');

/**
 * User Model
 * Handles user authentication, authorization, and email verification
 */
module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: {
          msg: 'Must be a valid email address'
        }
      }
    },
    password: {
      type: DataTypes.VIRTUAL,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Password is required'
        }
      }
    },
    passwordHash: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'password_hash'
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Name is required'
        }
      }
    },
    role: {
      type: DataTypes.ENUM('admin', 'manager', 'member'),
      defaultValue: 'member',
      allowNull: false
    },
    isEmailVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull: false,
      field: 'is_email_verified'
    },
    emailVerificationToken: {
      type: DataTypes.STRING,
      field: 'email_verification_token'
    },
    emailVerificationExpires: {
      type: DataTypes.DATE,
      field: 'email_verification_expires'
    }
  }, {
    tableName: 'users',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['email']
      },
      {
        fields: ['email_verification_token']
      }
    ],
    defaultScope: {
      attributes: {
        exclude: ['passwordHash', 'emailVerificationToken']
      }
    },
    scopes: {
      withPassword: {
        attributes: {
          include: ['passwordHash']
        }
      }
    },
    hooks: {
      /**
       * Hash password before creating user
       */
      beforeCreate: async (user) => {
        if (user.password) {
          const salt = await bcrypt.genSalt(12);
          user.passwordHash = await bcrypt.hash(user.password, salt);
          user.setDataValue('password', undefined);
        } else {
          throw new Error('Password is required');
        }
      },
      /**
       * Hash password before updating user if password changed
       */
      beforeUpdate: async (user) => {
        if (user.changed('password')) {
          if (user.password) {
            const salt = await bcrypt.genSalt(12);
            user.passwordHash = await bcrypt.hash(user.password, salt);
            user.setDataValue('password', undefined);
          } else {
            throw new Error('Password cannot be empty');
          }
        }
      }
    }
  });

  /**
   * Compare candidate password with stored hash
   * @param {string} candidatePassword - Plain text password to compare
   * @returns {Promise<boolean>} True if password matches
   */
  User.prototype.comparePassword = async function(candidatePassword) {
    try {
      return await bcrypt.compare(candidatePassword, this.passwordHash);
    } catch (error) {
      throw new Error('Password comparison failed');
    }
  };

  /**
   * Generate email verification token
   * @returns {string} Plain token to send to user
   */
  User.prototype.generateEmailVerificationToken = function() {
    const plainToken = crypto.randomBytes(32).toString('hex');

    this.emailVerificationToken = crypto
      .createHash('sha256')
      .update(plainToken)
      .digest('hex');

    this.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    return plainToken;
  };

  /**
   * Check if user has required permission level
   * @param {string} requiredRole - Role to check against (admin, manager, member)
   * @returns {boolean} True if user has sufficient permissions
   */
  User.prototype.hasPermission = function(requiredRole) {
    const roleHierarchy = {
      member: 1,
      manager: 2,
      admin: 3
    };

    const userLevel = roleHierarchy[this.role] || 0;
    const requiredLevel = roleHierarchy[requiredRole] || 0;

    return userLevel >= requiredLevel;
  };

  /**
   * Define associations
   * @param {Object} models - All models in the application
   */
  User.associate = function(models) {
    User.hasMany(models.Project, {
      as: 'ownedProjects',
      foreignKey: 'ownerId',
      onDelete: 'SET NULL'
    });

    User.belongsToMany(models.Project, {
      through: models.ProjectMember,
      as: 'projects',
      foreignKey: 'userId',
      otherKey: 'projectId'
    });

    User.hasMany(models.Task, {
      as: 'assignedTasks',
      foreignKey: 'assigneeId',
      onDelete: 'SET NULL'
    });

    User.hasMany(models.Notification, {
      as: 'notifications',
      foreignKey: 'userId',
      onDelete: 'CASCADE'
    });
  };

  return User;
};
