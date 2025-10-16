// File: src/utils/pagination.js
// Generated: 2025-10-16 14:29:12 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_x5v7u39jch1z


const logger = require('./logger');

/**
 * Default pagination settings
 */


const DEFAULTS = {
  PAGE: 1,
  LIMIT: 20,
  MIN_PAGE: 1,
  MIN_LIMIT: 1,
  MAX_LIMIT: 100
};

/**
 * Maximum safe page number to prevent integer overflow
 */


const MAX_SAFE_PAGE = Math.floor(Number.MAX_SAFE_INTEGER / DEFAULTS.MAX_LIMIT);

/**
 * Calculate pagination offset and limit
 * @param {number} page - Page number (default: 1, min: 1)
 * @param {number} limit - Items per page (default: 20, min: 1, max: 100)
 * @returns {Object} Object with offset and limit
 * @throws {Error} If page or limit are invalid
 */


function calculatePagination(page = DEFAULTS.PAGE, limit = DEFAULTS.LIMIT) {
  try {
    // Parse and validate page
    const parsedPage = parseInt(page, 10);
    if (isNaN(parsedPage) || parsedPage < DEFAULTS.MIN_PAGE) {
      throw new Error(`Invalid page number. Must be >= ${DEFAULTS.MIN_PAGE}`);
    }

    // Parse and validate limit
    const parsedLimit = parseInt(limit, 10);
    if (isNaN(parsedLimit) || parsedLimit < DEFAULTS.MIN_LIMIT) {
      throw new Error(`Invalid limit. Must be >= ${DEFAULTS.MIN_LIMIT}`);
    }
    if (parsedLimit > DEFAULTS.MAX_LIMIT) {
      throw new Error(`Invalid limit. Must be <= ${DEFAULTS.MAX_LIMIT}`);
    }

    // Validate page number to prevent integer overflow
    if (parsedPage > MAX_SAFE_PAGE) {
      throw new Error(`Invalid page number. Must be <= ${MAX_SAFE_PAGE}`);
    }

    // Calculate offset
    const offset = (parsedPage - 1) * parsedLimit;

    // Additional safety check for offset
    if (offset > Number.MAX_SAFE_INTEGER) {
      throw new Error('Offset exceeds maximum safe integer value');
    }

    return {
      offset,
      limit: parsedLimit
    };
  } catch (error) {
    logger.error('Error calculating pagination', {
      error: error.message,
      page,
      limit
    });
    throw error;
  }
}

/**
 * Get pagination metadata
 * @param {number} page - Current page number
 * @param {number} limit - Items per page
 * @param {number} totalCount - Total number of items
 * @returns {Object} Pagination metadata
 */


function getPaginationMeta(page, limit, totalCount) {
  try {
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const parsedTotalCount = parseInt(totalCount, 10);

    // Calculate total pages
    const totalPages = Math.ceil(parsedTotalCount / parsedLimit);

    // Calculate start and end indices
    const startIndex = (parsedPage - 1) * parsedLimit + 1;
    const endIndex = Math.min(parsedPage * parsedLimit, parsedTotalCount);

    // Determine if there are next/previous pages
    const hasNextPage = parsedPage < totalPages;
    const hasPreviousPage = parsedPage > 1;

    return {
      currentPage: parsedPage,
      totalPages,
      totalItems: parsedTotalCount,
      itemsPerPage: parsedLimit,
      hasNextPage,
      hasPreviousPage,
      startIndex: parsedTotalCount > 0 ? startIndex : 0,
      endIndex: parsedTotalCount > 0 ? endIndex : 0
    };
  } catch (error) {
    logger.error('Error generating pagination metadata', {
      error: error.message,
      page,
      limit,
      totalCount
    });
    throw error;
  }
}

/**
 * Format paginated response with data and metadata
 * @param {Array} data - Array of items for current page
 * @param {Object} params - Pagination parameters
 * @param {number} params.page - Current page number
 * @param {number} params.limit - Items per page
 * @param {number} totalCount - Total number of items
 * @param {string} baseUrl - Base URL for pagination links (optional)
 * @returns {Object} Formatted response with data, pagination, and links
 */


function formatPaginatedResponse(data, { page, limit }, totalCount, baseUrl = '/resource') {
  try {
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);

    // Get pagination metadata
    const pagination = getPaginationMeta(parsedPage, parsedLimit, totalCount);

    // Generate pagination links
    const links = {
      first: `${baseUrl}?page=1&limit=${parsedLimit}`,
      last: `${baseUrl}?page=${pagination.totalPages}&limit=${parsedLimit}`,
      next: pagination.hasNextPage
        ? `${baseUrl}?page=${parsedPage + 1}&limit=${parsedLimit}`
        : null,
      prev: pagination.hasPreviousPage
        ? `${baseUrl}?page=${parsedPage - 1}&limit=${parsedLimit}`
        : null
    };

    return {
      data,
      pagination,
      links
    };
  } catch (error) {
    logger.error('Error formatting paginated response', {
      error: error.message,
      page,
      limit,
      totalCount
    });
    throw error;
  }
}

/**
 * Validate and parse pagination parameters from query string
 * @param {Object} query - Query parameters object
 * @param {string|number} query.page - Page number
 * @param {string|number} query.limit - Items per page
 * @returns {Object} Validated pagination parameters
 * @throws {Error} If parameters are invalid
 */


function validatePaginationParams(query) {
  try {
    // Extract page and limit from query
    const page = query.page || DEFAULTS.PAGE;
    const limit = query.limit || DEFAULTS.LIMIT;

    // Parse page
    const parsedPage = parseInt(page, 10);
    if (isNaN(parsedPage)) {
      throw new Error('Page must be a valid integer');
    }
    if (parsedPage < DEFAULTS.MIN_PAGE) {
      throw new Error(`Page must be >= ${DEFAULTS.MIN_PAGE}`);
    }

    // Parse limit
    const parsedLimit = parseInt(limit, 10);
    if (isNaN(parsedLimit)) {
      throw new Error('Limit must be a valid integer');
    }
    if (parsedLimit < DEFAULTS.MIN_LIMIT) {
      throw new Error(`Limit must be >= ${DEFAULTS.MIN_LIMIT}`);
    }
    if (parsedLimit > DEFAULTS.MAX_LIMIT) {
      throw new Error(`Limit must be <= ${DEFAULTS.MAX_LIMIT}`);
    }

    return {
      page: parsedPage,
      limit: parsedLimit
    };
  } catch (error) {
    logger.error('Error validating pagination parameters', {
      error: error.message,
      query
    });
    throw error;
  }
}

/**
 * Parse cursor for cursor-based pagination
 * @param {string} cursor - Base64 encoded cursor string
 * @param {number} limit - Items per page
 * @returns {Object} Object with afterId and limit
 * @throws {Error} If cursor format is invalid
 */


function parseCursor(cursor, limit = DEFAULTS.LIMIT) {
  try {
    // Parse limit
    const parsedLimit = parseInt(limit, 10);
    if (isNaN(parsedLimit) || parsedLimit < DEFAULTS.MIN_LIMIT || parsedLimit > DEFAULTS.MAX_LIMIT) {
      throw new Error(`Invalid limit. Must be between ${DEFAULTS.MIN_LIMIT} and ${DEFAULTS.MAX_LIMIT}`);
    }

    // Handle null or missing cursor
    if (!cursor || cursor === 'null' || cursor === 'undefined') {
      return {
        afterId: null,
        limit: parsedLimit
      };
    }

    // Decode cursor
    let afterId;
    try {
      const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
      afterId = decoded;
    } catch (decodeError) {
      throw new Error('Invalid cursor format. Unable to decode');
    }

    return {
      afterId,
      limit: parsedLimit
    };
  } catch (error) {
    logger.error('Error parsing cursor', {
      error: error.message,
      cursor,
      limit
    });
    throw error;
  }
}

/**
 * Encode ID as cursor for cursor-based pagination
 * @param {string|number} id - ID to encode
 * @returns {string} Base64 encoded cursor string
 */


function encodeCursor(id) {
  try {
    if (!id) {
      return null;
    }

    const idString = String(id);
    const encoded = Buffer.from(idString, 'utf-8').toString('base64');
    return encoded;
  } catch (error) {
    logger.error('Error encoding cursor', {
      error: error.message,
      id
    });
    throw error;
  }
}

/**
 * Pagination utility class
 */
class Pagination {
  /**
   * Calculate pagination offset and limit
   */
  static calculatePagination(page, limit) {
    return calculatePagination(page, limit);
  }

  /**
   * Get pagination metadata
   */
  static getPaginationMeta(page, limit, totalCount) {
    return getPaginationMeta(page, limit, totalCount);
  }

  /**
   * Format paginated response
   */
  static formatPaginatedResponse(data, params, totalCount, baseUrl) {
    return formatPaginatedResponse(data, params, totalCount, baseUrl);
  }

  /**
   * Validate pagination parameters
   */
  static validatePaginationParams(query) {
    return validatePaginationParams(query);
  }

  /**
   * Parse cursor for cursor-based pagination
   */
  static parseCursor(cursor, limit) {
    return parseCursor(cursor, limit);
  }

  /**
   * Encode ID as cursor
   */
  static encodeCursor(id) {
    return encodeCursor(id);
  }

  /**
   * Get default pagination settings
   */
  static getDefaults() {
    return { ...DEFAULTS };
  }
}

module.exports = Pagination;
