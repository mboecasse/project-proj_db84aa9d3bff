// File: src/utils/response.js
// Generated: 2025-10-16 14:28:05 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_cwkmpc26rqgp

class ApiResponse {
  /**
   * Send success response
   * @param {Object} res - Express response object
   * @param {String} message - Success message
   * @param {*} data - Response data payload
   * @param {Number} statusCode - HTTP status code (default: 200)
   */
  static success(res, message, data = null, statusCode = 200) {
    const response = {
      success: true,
      statusCode,
      message,
      timestamp: new Date().toISOString()
    };

    if (data !== null) {
      response.data = data;
    }

    return res.status(statusCode).json(response);
  }

  /**
   * Send error response
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   * @param {Number} statusCode - HTTP status code (default: 500)
   * @param {Array} errors - Validation errors array (optional)
   */
  static error(res, message, statusCode = 500, errors = null) {
    const response = {
      success: false,
      statusCode,
      message,
      timestamp: new Date().toISOString()
    };

    if (errors && Array.isArray(errors) && errors.length > 0) {
      response.errors = errors;
    }

    return res.status(statusCode).json(response);
  }

  /**
   * Send created response (201)
   * @param {Object} res - Express response object
   * @param {String} message - Success message
   * @param {*} data - Created resource data
   */
  static created(res, message, data) {
    return this.success(res, message, data, 201);
  }

  /**
   * Send no content response (204)
   * @param {Object} res - Express response object
   */
  static noContent(res) {
    return res.status(204).send();
  }

  /**
   * Send bad request response (400)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   * @param {Array} errors - Validation errors (optional)
   */
  static badRequest(res, message, errors = null) {
    return this.error(res, message, 400, errors);
  }

  /**
   * Send unauthorized response (401)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   */
  static unauthorized(res, message = 'Unauthorized access') {
    return this.error(res, message, 401);
  }

  /**
   * Send forbidden response (403)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   */
  static forbidden(res, message = 'Access forbidden') {
    return this.error(res, message, 403);
  }

  /**
   * Send not found response (404)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   */
  static notFound(res, message = 'Resource not found') {
    return this.error(res, message, 404);
  }

  /**
   * Send conflict response (409)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   */
  static conflict(res, message) {
    return this.error(res, message, 409);
  }

  /**
   * Send validation error response (422)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   * @param {Array} errors - Validation errors
   */
  static validationError(res, message = 'Validation failed', errors) {
    return this.error(res, message, 422, errors);
  }

  /**
   * Send internal server error response (500)
   * @param {Object} res - Express response object
   * @param {String} message - Error message
   */
  static serverError(res, message = 'Internal server error') {
    return this.error(res, message, 500);
  }

  /**
   * Send paginated response
   * @param {Object} res - Express response object
   * @param {String} message - Success message
   * @param {Array} data - Array of items
   * @param {Object} pagination - Pagination metadata
   * @param {Number} pagination.page - Current page
   * @param {Number} pagination.limit - Items per page
   * @param {Number} pagination.total - Total items count
   */
  static paginated(res, message, data, pagination) {
    const { page, limit, total } = pagination;
    const totalPages = Math.ceil(total / limit);

    const response = {
      success: true,
      statusCode: 200,
      message,
      data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(total),
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      },
      timestamp: new Date().toISOString()
    };

    return res.status(200).json(response);
  }
}

module.exports = ApiResponse;
