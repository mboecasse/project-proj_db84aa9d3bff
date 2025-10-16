// File: tests/unit/models/user.test.js
// Generated: 2025-10-16 14:29:08 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_5iyx0ayodp9z


const bcrypt = require('bcryptjs');


const jwt = require('jsonwebtoken');

const { User } = require('../../../src/models');

describe('User Model', () => {
  beforeEach(async () => {
    await User.destroy({ where: {}, force: true });
  });

  afterAll(async () => {
    await User.destroy({ where: {}, force: true });
  });

  describe('Validations', () => {
    it('should create a valid user with all required fields', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.id).toBeDefined();
      expect(user.name).toBe(userData.name);
      expect(user.email).toBe(userData.email);
      expect(user.password).not.toBe(userData.password); // Should be hashed
    });

    it('should fail to create user without name', async () => {
      const userData = {
        email: 'john@example.com',
        password: 'Password123!'
      };

      await expect(User.create(userData)).rejects.toThrow();
    });

    it('should fail to create user without email', async () => {
      const userData = {
        name: 'John Doe',
        password: 'Password123!'
      };

      await expect(User.create(userData)).rejects.toThrow();
    });

    it('should fail to create user without password', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com'
      };

      await expect(User.create(userData)).rejects.toThrow();
    });

    it('should fail to create user with invalid email format', async () => {
      const userData = {
        name: 'John Doe',
        email: 'invalid-email',
        password: 'Password123!'
      };

      await expect(User.create(userData)).rejects.toThrow();
    });

    it('should fail to create user with duplicate email', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      await User.create(userData);

      const duplicateUserData = {
        name: 'Jane Doe',
        email: 'john@example.com',
        password: 'Password456!'
      };

      await expect(User.create(duplicateUserData)).rejects.toThrow();
    });

    it('should fail to create user with password shorter than 8 characters', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Pass1!'
      };

      await expect(User.create(userData)).rejects.toThrow();
    });

    it('should trim whitespace from email', async () => {
      const userData = {
        name: 'John Doe',
        email: '  john@example.com  ',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.email).toBe('john@example.com');
    });

    it('should convert email to lowercase', async () => {
      const userData = {
        name: 'John Doe',
        email: 'JOHN@EXAMPLE.COM',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.email).toBe('john@example.com');
    });

    it('should set default role to user', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.role).toBe('user');
    });

    it('should allow creating user with admin role', async () => {
      const userData = {
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'Password123!',
        role: 'admin'
      };

      const user = await User.create(userData);

      expect(user.role).toBe('admin');
    });

    it('should set isActive to true by default', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.isActive).toBe(true);
    });

    it('should set timestamps on creation', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.createdAt).toBeDefined();
      expect(user.updatedAt).toBeDefined();
    });
  });

  describe('Hooks', () => {
    it('should hash password before creating user', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);

      expect(user.password).not.toBe(userData.password);
      expect(user.password.length).toBeGreaterThan(50);
      expect(user.password.startsWith('$2')).toBe(true);
    });

    it('should hash password before updating user if password changed', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);
      const originalHash = user.password;

      await user.update({ password: 'NewPassword123!' });

      expect(user.password).not.toBe('NewPassword123!');
      expect(user.password).not.toBe(originalHash);
      expect(user.password.startsWith('$2')).toBe(true);
    });

    it('should not rehash password if password not changed', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);
      const originalHash = user.password;

      await user.update({ name: 'Jane Doe' });

      expect(user.password).toBe(originalHash);
    });

    it('should update updatedAt timestamp on update', async () => {
      const userData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123!'
      };

      const user = await User.create(userData);
      const originalUpdatedAt = user.updatedAt;

      await new Promise(resolve => setTimeout(resolve, 100));

      await user.update({ name: 'Jane Doe' });

      expect(user.updatedAt.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });
  });

  describe('Instance Methods', () => {
    describe('comparePassword', () => {
      it('should return true for correct password', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const isMatch = await user.comparePassword('Password123!');

        expect(isMatch).toBe(true);
      });

      it('should return false for incorrect password', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const isMatch = await user.comparePassword('WrongPassword123!');

        expect(isMatch).toBe(false);
      });

      it('should handle empty password', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const isMatch = await user.comparePassword('');

        expect(isMatch).toBe(false);
      });
    });

    describe('generateAuthToken', () => {
      it('should generate valid JWT token', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const token = user.generateAuthToken();

        expect(token).toBeDefined();
        expect(typeof token).toBe('string');

        const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
        expect(decoded.id).toBe(user.id);
        expect(decoded.email).toBe(user.email);
      });

      it('should include user id and email in token payload', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const token = user.generateAuthToken();
        const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

        expect(decoded.id).toBe(user.id);
        expect(decoded.email).toBe(user.email);
      });

      it('should generate token with expiration', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const token = user.generateAuthToken();
        const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

        expect(decoded.exp).toBeDefined();
        expect(decoded.exp).toBeGreaterThan(decoded.iat);
      });
    });

    describe('toJSON', () => {
      it('should exclude password from JSON output', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        const user = await User.create(userData);

        const userJSON = user.toJSON();

        expect(userJSON.password).toBeUndefined();
        expect(userJSON.name).toBe(userData.name);
        expect(userJSON.email).toBe(userData.email);
      });

      it('should include all other fields in JSON output', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!',
          role: 'admin'
        };

        const user = await User.create(userData);

        const userJSON = user.toJSON();

        expect(userJSON.id).toBeDefined();
        expect(userJSON.name).toBe(userData.name);
        expect(userJSON.email).toBe(userData.email);
        expect(userJSON.role).toBe(userData.role);
        expect(userJSON.isActive).toBeDefined();
        expect(userJSON.createdAt).toBeDefined();
        expect(userJSON.updatedAt).toBeDefined();
      });
    });
  });

  describe('Associations', () => {
    it('should have projects association', () => {
      expect(User.associations.projects).toBeDefined();
    });

    it('should have tasks association', () => {
      expect(User.associations.tasks).toBeDefined();
    });

    it('should have teamMembers association', () => {
      expect(User.associations.teamMembers).toBeDefined();
    });

    it('should have notifications association', () => {
      expect(User.associations.notifications).toBeDefined();
    });
  });

  describe('Static Methods', () => {
    describe('findByEmail', () => {
      it('should find user by email', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        await User.create(userData);

        const user = await User.findByEmail('john@example.com');

        expect(user).toBeDefined();
        expect(user.email).toBe(userData.email);
      });

      it('should return null if user not found', async () => {
        const user = await User.findByEmail('nonexistent@example.com');

        expect(user).toBeNull();
      });

      it('should be case insensitive', async () => {
        const userData = {
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        };

        await User.create(userData);

        const user = await User.findByEmail('JOHN@EXAMPLE.COM');

        expect(user).toBeDefined();
        expect(user.email).toBe('john@example.com');
      });
    });

    describe('findActiveUsers', () => {
      it('should return only active users', async () => {
        await User.create({
          name: 'Active User',
          email: 'active@example.com',
          password: 'Password123!',
          isActive: true
        });

        await User.create({
          name: 'Inactive User',
          email: 'inactive@example.com',
          password: 'Password123!',
          isActive: false
        });

        const activeUsers = await User.findActiveUsers();

        expect(activeUsers.length).toBe(1);
        expect(activeUsers[0].email).toBe('active@example.com');
      });

      it('should return empty array if no active users', async () => {
        await User.create({
          name: 'Inactive User',
          email: 'inactive@example.com',
          password: 'Password123!',
          isActive: false
        });

        const activeUsers = await User.findActiveUsers();

        expect(activeUsers.length).toBe(0);
      });
    });
  });

  describe('Scopes', () => {
    describe('active scope', () => {
      it('should filter only active users', async () => {
        await User.create({
          name: 'Active User',
          email: 'active@example.com',
          password: 'Password123!',
          isActive: true
        });

        await User.create({
          name: 'Inactive User',
          email: 'inactive@example.com',
          password: 'Password123!',
          isActive: false
        });

        const activeUsers = await User.scope('active').findAll();

        expect(activeUsers.length).toBe(1);
        expect(activeUsers[0].email).toBe('active@example.com');
      });
    });

    describe('withProjects scope', () => {
      it('should include projects association', async () => {
        const user = await User.create({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123!'
        });

        const userWithProjects = await User.scope('withProjects').findByPk(user.id);

        expect(userWithProjects).toBeDefined();
      });
    });
  });
});
