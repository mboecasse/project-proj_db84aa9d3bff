// File: tests/unit/utils/jwt.test.js
// Generated: 2025-10-16 14:33:35 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_7yzi1rje2xmf


const jwt = require('jsonwebtoken');

const { generateAccessToken, generateRefreshToken, verifyAccessToken, verifyRefreshToken } = require('../../../src/utils/jwt');

async * Unit tests for JWT utility functions
 * Tests token generation, verification, and error handling
 */

// Mock environment variables
// WARNING: These are test secrets only. Never use weak or hardcoded secrets in production.
// Production secrets should be strong, randomly generated, and stored securely.


const originalEnv = process.env;

beforeAll(() => {
  process.env = {
    ...originalEnv,
    JWT_ACCESS_SECRET: 'test_access_secret_key_for_testing_purposes_only',
    JWT_ACCESS_EXPIRY: '15m',
    JWT_REFRESH_SECRET: 'test_refresh_secret_key_for_testing_purposes_only',
    JWT_REFRESH_EXPIRY: '7d'
  };
});

afterAll(() => {
  process.env = originalEnv;
});

describe('JWT Utility Functions', () => {
  const mockUserId = '507f1f77bcf86cd799439011';
  const mockPayload = {
    userId: mockUserId,
    email: 'test@example.com',
    role: 'user'
  };

  describe('generateAccessToken', () => {
    it('should generate a valid access token with user ID', () => {
      const token = generateAccessToken(mockUserId);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3); // JWT has 3 parts

      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      expect(decoded.userId).toBe(mockUserId);
    });

    it('should generate a valid access token with payload object', () => {
      const token = generateAccessToken(mockPayload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');

      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      expect(decoded.userId).toBe(mockPayload.userId);
      expect(decoded.email).toBe(mockPayload.email);
      expect(decoded.role).toBe(mockPayload.role);
    });

    it('should set correct expiration time', () => {
      const token = generateAccessToken(mockUserId);
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });

      expect(decoded.exp).toBeDefined();
      expect(decoded.iat).toBeDefined();
      expect(decoded.exp - decoded.iat).toBe(900); // 15 minutes = 900 seconds
    });

    it('should throw error if userId is missing', () => {
      expect(() => generateAccessToken()).toThrow();
      expect(() => generateAccessToken(null)).toThrow();
      expect(() => generateAccessToken('')).toThrow();
    });

    it('should throw error if JWT_ACCESS_SECRET is missing', () => {
      const originalSecret = process.env.JWT_ACCESS_SECRET;
      delete process.env.JWT_ACCESS_SECRET;

      expect(() => generateAccessToken(mockUserId)).toThrow();

      process.env.JWT_ACCESS_SECRET = originalSecret;
    });

    it('should generate different tokens for different users', () => {
      const token1 = generateAccessToken('user1');
      const token2 = generateAccessToken('user2');

      expect(token1).not.toBe(token2);
    });

    it('should generate different tokens at different times', (done) => {
      const token1 = generateAccessToken(mockUserId);

      setTimeout(() => {
        const token2 = generateAccessToken(mockUserId);
        expect(token1).not.toBe(token2);
        done();
      }, 1000);
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a valid refresh token with user ID', () => {
      const token = generateRefreshToken(mockUserId);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);

      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
      expect(decoded.userId).toBe(mockUserId);
    });

    it('should generate a valid refresh token with payload object', () => {
      const token = generateRefreshToken(mockPayload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');

      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
      expect(decoded.userId).toBe(mockPayload.userId);
      expect(decoded.email).toBe(mockPayload.email);
      expect(decoded.role).toBe(mockPayload.role);
    });

    it('should set correct expiration time', () => {
      const token = generateRefreshToken(mockUserId);
      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });

      expect(decoded.exp).toBeDefined();
      expect(decoded.iat).toBeDefined();
      expect(decoded.exp - decoded.iat).toBe(604800); // 7 days = 604800 seconds
    });

    it('should throw error if userId is missing', () => {
      expect(() => generateRefreshToken()).toThrow();
      expect(() => generateRefreshToken(null)).toThrow();
      expect(() => generateRefreshToken('')).toThrow();
    });

    it('should throw error if JWT_REFRESH_SECRET is missing', () => {
      const originalSecret = process.env.JWT_REFRESH_SECRET;
      delete process.env.JWT_REFRESH_SECRET;

      expect(() => generateRefreshToken(mockUserId)).toThrow();

      process.env.JWT_REFRESH_SECRET = originalSecret;
    });

    it('should generate different tokens for different users', () => {
      const token1 = generateRefreshToken('user1');
      const token2 = generateRefreshToken('user2');

      expect(token1).not.toBe(token2);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid access token', () => {
      const token = generateAccessToken(mockPayload);
      const decoded = verifyAccessToken(token);

      expect(decoded).toBeDefined();
      expect(decoded.userId).toBe(mockPayload.userId);
      expect(decoded.email).toBe(mockPayload.email);
      expect(decoded.role).toBe(mockPayload.role);
    });

    it('should throw error for invalid token', () => {
      const invalidToken = 'invalid.token.here';

      expect(() => verifyAccessToken(invalidToken)).toThrow();
    });

    it('should throw error for expired token', () => {
      const expiredToken = jwt.sign(
        { userId: mockUserId },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: '0s' }
      );

      expect(() => verifyAccessToken(expiredToken)).toThrow();
    });

    it('should throw error for token with wrong secret', () => {
      const wrongSecretToken = jwt.sign(
        { userId: mockUserId },
        'wrong_secret_key',
        { expiresIn: '15m' }
      );

      expect(() => verifyAccessToken(wrongSecretToken)).toThrow();
    });

    it('should throw error for malformed token', () => {
      expect(() => verifyAccessToken('malformed')).toThrow();
      expect(() => verifyAccessToken('malformed.token')).toThrow();
      expect(() => verifyAccessToken('')).toThrow();
      expect(() => verifyAccessToken(null)).toThrow();
      expect(() => verifyAccessToken(undefined)).toThrow();
    });

    it('should throw error if JWT_ACCESS_SECRET is missing', () => {
      const token = generateAccessToken(mockUserId);
      const originalSecret = process.env.JWT_ACCESS_SECRET;
      delete process.env.JWT_ACCESS_SECRET;

      expect(() => verifyAccessToken(token)).toThrow();

      process.env.JWT_ACCESS_SECRET = originalSecret;
    });

    it('should preserve all payload properties', () => {
      const customPayload = {
        userId: mockUserId,
        email: 'test@example.com',
        role: 'admin',
        permissions: ['read', 'write', 'delete'],
        metadata: { lastLogin: Date.now() }
      };

      const token = generateAccessToken(customPayload);
      const decoded = verifyAccessToken(token);

      expect(decoded.userId).toBe(customPayload.userId);
      expect(decoded.email).toBe(customPayload.email);
      expect(decoded.role).toBe(customPayload.role);
      expect(decoded.permissions).toEqual(customPayload.permissions);
      expect(decoded.metadata).toEqual(customPayload.metadata);
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify a valid refresh token', () => {
      const token = generateRefreshToken(mockPayload);
      const decoded = verifyRefreshToken(token);

      expect(decoded).toBeDefined();
      expect(decoded.userId).toBe(mockPayload.userId);
      expect(decoded.email).toBe(mockPayload.email);
      expect(decoded.role).toBe(mockPayload.role);
    });

    it('should throw error for invalid token', () => {
      const invalidToken = 'invalid.token.here';

      expect(() => verifyRefreshToken(invalidToken)).toThrow();
    });

    it('should throw error for expired token', () => {
      const expiredToken = jwt.sign(
        { userId: mockUserId },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '0s' }
      );

      expect(() => verifyRefreshToken(expiredToken)).toThrow();
    });

    it('should throw error for token with wrong secret', () => {
      const wrongSecretToken = jwt.sign(
        { userId: mockUserId },
        'wrong_secret_key',
        { expiresIn: '7d' }
      );

      expect(() => verifyRefreshToken(wrongSecretToken)).toThrow();
    });

    it('should throw error for access token used as refresh token', () => {
      const accessToken = generateAccessToken(mockUserId);

      expect(() => verifyRefreshToken(accessToken)).toThrow();
    });

    it('should throw error for malformed token', () => {
      expect(() => verifyRefreshToken('malformed')).toThrow();
      expect(() => verifyRefreshToken('malformed.token')).toThrow();
      expect(() => verifyRefreshToken('')).toThrow();
      expect(() => verifyRefreshToken(null)).toThrow();
      expect(() => verifyRefreshToken(undefined)).toThrow();
    });

    it('should throw error if JWT_REFRESH_SECRET is missing', () => {
      const token = generateRefreshToken(mockUserId);
      const originalSecret = process.env.JWT_REFRESH_SECRET;
      delete process.env.JWT_REFRESH_SECRET;

      expect(() => verifyRefreshToken(token)).toThrow();

      process.env.JWT_REFRESH_SECRET = originalSecret;
    });

    it('should preserve all payload properties', () => {
      const customPayload = {
        userId: mockUserId,
        email: 'test@example.com',
        role: 'admin',
        permissions: ['read', 'write', 'delete'],
        metadata: { lastLogin: Date.now() }
      };

      const token = generateRefreshToken(customPayload);
      const decoded = verifyRefreshToken(token);

      expect(decoded.userId).toBe(customPayload.userId);
      expect(decoded.email).toBe(customPayload.email);
      expect(decoded.role).toBe(customPayload.role);
      expect(decoded.permissions).toEqual(customPayload.permissions);
      expect(decoded.metadata).toEqual(customPayload.metadata);
    });
  });

  describe('Token Separation', () => {
    it('should not verify access token with refresh secret', () => {
      const accessToken = generateAccessToken(mockUserId);

      expect(() => {
        jwt.verify(accessToken, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
      }).toThrow();
    });

    it('should not verify refresh token with access secret', () => {
      const refreshToken = generateRefreshToken(mockUserId);

      expect(() => {
        jwt.verify(refreshToken, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      }).toThrow();
    });

    it('should have different expiration times', () => {
      const accessToken = generateAccessToken(mockUserId);
      const refreshToken = generateRefreshToken(mockUserId);

      const accessDecoded = jwt.verify(accessToken, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      const refreshDecoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });

      const accessExpiry = accessDecoded.exp - accessDecoded.iat;
      const refreshExpiry = refreshDecoded.exp - refreshDecoded.iat;

      expect(refreshExpiry).toBeGreaterThan(accessExpiry);
    });
  });

  describe('Edge Cases', () => {
    it('should handle numeric user IDs', () => {
      const numericUserId = 12345;
      const token = generateAccessToken(numericUserId);
      const decoded = verifyAccessToken(token);

      expect(decoded.userId).toBe(numericUserId);
    });

    it('should handle special characters in payload', () => {
      const specialPayload = {
        userId: mockUserId,
        email: 'test+special@example.com',
        name: "O'Brien"
      };

      const token = generateAccessToken(specialPayload);
      const decoded = verifyAccessToken(token);

      expect(decoded.email).toBe(specialPayload.email);
      expect(decoded.name).toBe(specialPayload.name);
    });

    it('should handle large payload objects', () => {
      const largePayload = {
        userId: mockUserId,
        data: Array(100).fill(0).map((_, i) => ({ key: `value${i}` }))
      };

      const token = generateAccessToken(largePayload);
      const decoded = verifyAccessToken(token);

      expect(decoded.data.length).toBe(100);
    });

    it('should handle tokens with Bearer prefix', () => {
      const token = generateAccessToken(mockUserId);
      const bearerToken = `Bearer ${token}`;
      const cleanToken = bearerToken.replace('Bearer ', '');

      const decoded = verifyAccessToken(cleanToken);
      expect(decoded.userId).toBe(mockUserId);
    });
  });

  describe('Security Tests', () => {
    it('should not allow token tampering', () => {
      const token = generateAccessToken(mockUserId);
      const parts = token.split('.');

      // Tamper with payload
      parts[1] = Buffer.from(JSON.stringify({ userId: 'hacker' })).toString('base64');
      const tamperedToken = parts.join('.');

      expect(() => verifyAccessToken(tamperedToken)).toThrow();
    });

    it('should not accept tokens signed with different algorithm', () => {
      const differentAlgoToken = jwt.sign(
        { userId: mockUserId },
        process.env.JWT_ACCESS_SECRET,
        { algorithm: 'HS384', expiresIn: '15m' }
      );

      // Should reject tokens with different algorithms to prevent algorithm confusion attacks
      expect(() => verifyAccessToken(differentAlgoToken)).toThrow();
    });

    it('should handle concurrent token generation', async () => {
      const promises =

}}})))