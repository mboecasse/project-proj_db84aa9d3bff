// File: src/utils/dateHelpers.js
// Generated: 2025-10-16 14:31:21 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_ssjvohk22zr9


const logger = require('./logger');

const { utcToZonedTime, zonedTimeToUtc, format: formatTz } = require('date-fns-tz');

async * Date utility functions for timezone conversion, formatting,
 * and due date calculation functions for the task management system.
 *
 * Key Features:
 * - Timezone conversion (UTC <-> user timezone)
 * - Date formatting and relative time
 * - Due date status and time remaining calculations
 * - Business day calculations
 * - Recurring task date generation
 * - Date validation and comparison utilities
 *
 * @module utils/dateHelpers
 */


const {
  format,
  formatDistance,
  formatRelative,
  parseISO,
  isValid,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  addDays,
  addWeeks,
  addMonths,
  startOfDay,
  endOfDay,
  isBefore,
  isAfter,
  isEqual,
  compareAsc,
  compareDesc,
  isWeekend,
  addBusinessDays: addBusinessDaysFns
} = require('date-fns');

/**
 * Common date format patterns
 * @constant
 */


const DATE_FORMATS = {
  ISO: "yyyy-MM-dd'T'HH:mm:ss.SSSxxx",
  ISO_DATE: 'yyyy-MM-dd',
  ISO_TIME: 'HH:mm:ss',
  SHORT: 'MM/dd/yyyy',
  LONG: 'MMMM d, yyyy',
  FULL: 'EEEE, MMMM d, yyyy',
  TIME_12: 'h:mm a',
  TIME_24: 'HH:mm',
  DATETIME_SHORT: 'MM/dd/yyyy h:mm a',
  DATETIME_LONG: 'MMMM d, yyyy h:mm a',
  MONTH_YEAR: 'MMMM yyyy',
  YEAR: 'yyyy'
};

/**
 * Convert user timezone date to UTC for database storage
 *
 * @param {string|Date} dateString - Date in user timezone
 * @param {string} userTimezone - IANA timezone identifier (e.g., 'America/New_York')
 * @returns {Date|null} UTC Date object or null if invalid
 *
 * @example
 * toUTC('2024-01-15 14:30', 'America/New_York')
 * // Returns: Date object in UTC (2024-01-15 19:30 UTC)
 */


function toUTC(dateString, userTimezone = 'UTC') {
  try {
    if (!dateString) {
      return null;
    }

    let date;
    if (dateString instanceof Date) {
      date = dateString;
    } else if (typeof dateString === 'string') {
      date = parseISO(dateString);
    } else if (typeof dateString === 'number') {
      date = new Date(dateString);
    } else {
      return null;
    }

    if (!isValid(date)) {
      logger.warn('Invalid date provided to toUTC', { dateString });
      return null;
    }

    const utcDate = zonedTimeToUtc(date, userTimezone);
    return utcDate;
  } catch (error) {
    logger.warn('Timezone conversion to UTC failed', {
      dateString,
      userTimezone,
      error: error.message
    });
    return null;
  }
}

/**
 * Convert UTC date to user timezone for API responses
 *
 * @param {string|Date} utcDateString - UTC date
 * @param {string} userTimezone - IANA timezone identifier
 * @returns {Date|null} Date in user timezone or null if invalid
 *
 * @example
 * toUserTimezone('2024-01-15T19:30:00Z', 'America/New_York')
 * // Returns: Date object in EST (2024-01-15 14:30 EST)
 */


function toUserTimezone(utcDateString, userTimezone = 'UTC') {
  try {
    if (!utcDateString) {
      return null;
    }

    let date;
    if (utcDateString instanceof Date) {
      date = utcDateString;
    } else if (typeof utcDateString === 'string') {
      date = parseISO(utcDateString);
    } else if (typeof utcDateString === 'number') {
      date = new Date(utcDateString);
    } else {
      return null;
    }

    if (!isValid(date)) {
      logger.warn('Invalid UTC date provided to toUserTimezone', { utcDateString });
      return null;
    }

    const zonedDate = utcToZonedTime(date, userTimezone);
    return zonedDate;
  } catch (error) {
    logger.warn('Timezone conversion to user timezone failed', {
      utcDateString,
      userTimezone,
      error: error.message
    });
    return null;
  }
}

/**
 * Convert UTC date to user timezone for API responses
 *
 * @param {string|Date} utcDateString - UTC date
 * @param {string} userTimezone - IANA timezone identifier
 * @returns {Date|null} Date in user timezone or null if invalid
 *
 * @example
 * fromUTC('2024-01-15T19:30:00Z', 'America/New_York')
 * // Returns: Date object in EST (2024-01-15 14:30 EST)
 */


function fromUTC(utcDateString, userTimezone = 'UTC') {
  try {
    if (!utcDateString) {
      return null;
    }

    let date;
    if (utcDateString instanceof Date) {
      date = utcDateString;
    } else if (typeof utcDateString === 'string') {
      date = parseISO(utcDateString);
    } else if (typeof utcDateString === 'number') {
      date = new Date(utcDateString);
    } else {
      return null;
    }

    if (!isValid(date)) {
      logger.warn('Invalid UTC date provided to fromUTC', { utcDateString });
      return null;
    }

    const zonedDate = utcToZonedTime(date, userTimezone);
    return zonedDate;
  } catch (error) {
    logger.warn('Timezone conversion from UTC failed', {
      utcDateString,
      userTimezone,
      error: error.message
    });
    return null;
  }
}

/**
 * Format date with specified pattern and timezone
 *
 * @param {string|Date} date - Date to format
 * @param {string} formatPattern - Format pattern (use DATE_FORMATS constants)
 * @param {string} timezone - IANA timezone identifier
 * @returns {string|null} Formatted date string or null if invalid
 *
 * @example
 * formatDate(new Date(), DATE_FORMATS.LONG, 'America/New_York')
 * // Returns: "January 15, 2024"
 */


function formatDate(date, formatPattern = DATE_FORMATS.SHORT, timezone = 'UTC') {
  try {
    if (!date) {
      return null;
    }

    let parsedDate;
    if (date instanceof Date) {
      parsedDate = date;
    } else if (typeof date === 'string') {
      parsedDate = parseISO(date);
    } else if (typeof date === 'number') {
      parsedDate = new Date(date);
    } else {
      return null;
    }

    if (!isValid(parsedDate)) {
      return null;
    }

    const zonedDate = utcToZonedTime(parsedDate, timezone);
    return formatTz(zonedDate, formatPattern, { timeZone: timezone });
  } catch (error) {
    logger.warn('Date formatting failed', {
      date,
      formatPattern,
      timezone,
      error: error.message
    });
    return null;
  }
}

/**
 * Format date as relative time (e.g., "2 hours ago", "in 3 days")
 *
 * @param {string|Date} date - Date to format
 * @returns {string} Relative time string
 *
 * @example
 * formatRelativeTime(new Date(Date.now() - 7200000))
 * // Returns: "2 hours ago"
 */


function formatRelativeTime(date) {
  try {
    if (!date) {
      return 'unknown';
    }

    let parsedDate;
    if (date instanceof Date) {
      parsedDate = date;
    } else if (typeof date === 'string') {
      parsedDate = parseISO(date);
    } else if (typeof date === 'number') {
      parsedDate = new Date(date);
    } else {
      return 'unknown';
    }

    if (!isValid(parsedDate)) {
      return 'unknown';
    }

    const now = new Date();
    const diffMinutes = Math.abs(differenceInMinutes(parsedDate, now));

    if (diffMinutes < 1) {
      return 'just now';
    }

    return formatDistance(parsedDate, now, { addSuffix: true });
  } catch (error) {
    logger.warn('Relative time formatting failed', {
      date,
      error: error.message
    });
    return 'unknown';
  }
}

/**
 * Get due date status with days remaining
 *
 * @param {string|Date} dueDate - Task due date
 * @param {string} timezone - User timezone
 * @returns {Object} Status object { status: string, daysRemaining: number }
 *
 * @example
 * getDueDateStatus('2024-01-20', 'UTC')
 * // Returns: { status: 'due_soon', daysRemaining: 2 }
 */


function getDueDateStatus(dueDate, timezone = 'UTC') {
  try {
    if (!dueDate) {
      return { status: 'no_due_date', daysRemaining: null };
    }

    let parsedDate;
    if (dueDate instanceof Date) {
      parsedDate = dueDate;
    } else if (typeof dueDate === 'string') {
      parsedDate = parseISO(dueDate);
    } else if (typeof dueDate === 'number') {
      parsedDate = new Date(dueDate);
    } else {
      return { status: 'invalid', daysRemaining: null };
    }

    if (!isValid(parsedDate)) {
      return { status: 'invalid', daysRemaining: null };
    }

    const now = new Date();
    const zonedNow = utcToZonedTime(now, timezone);
    const zonedDue = utcToZonedTime(parsedDate, timezone);

    const startOfToday = startOfDay(zonedNow);
    const startOfDueDate = startOfDay(zonedDue);

    const daysRemaining = differenceInDays(startOfDueDate, startOfToday);

    if (daysRemaining < 0) {
      return { status: 'overdue', daysRemaining };
    } else if (daysRemaining === 0) {
      return { status: 'due_today', daysRemaining: 0 };
    } else if (daysRemaining <= 3) {
      return { status: 'due_soon', daysRemaining };
    } else {
      return { status: 'upcoming', daysRemaining };
    }
  } catch (error) {
    logger.warn('Due date status calculation failed', {
      dueDate,
      timezone,
      error: error.message
    });
    return { status: 'error', daysRemaining: null };
  }
}

/**
 * Check if task is overdue
 *
 * @param {string|Date} dueDate - Task due date
 * @param {string} timezone - User timezone
 * @returns {boolean} True if overdue
 *
 * @example
 * isOverdue('2024-01-10', 'UTC')
 * // Returns: true (if current date is after 2024-01-10)
 */


function isOverdue(dueDate, timezone = 'UTC') {
  const status = getDueDateStatus(dueDate, timezone);
  return status.status === 'overdue';
}

/**
 * Get time remaining until due date
 *
 * @param {string|Date} dueDate - Task due date
 * @returns {Object} Time remaining { days, hours, minutes, humanReadable }
 *
 * @example
 * getTimeRemaining('2024-01-20T14:30:00Z')
 * // Returns: { days: 2, hours: 3, minutes: 15, humanReadable: "2 days, 3 hours" }
 */


function getTimeRemaining(dueDate) {
  try {
    if (!dueDate) {
      return { days: 0, hours: 0, minutes: 0, humanReadable: 'No due date' };
    }

    let parsedDate;
    if (dueDate instanceof Date) {
      parsedDate = dueDate;
    } else if (typeof dueDate === 'string') {
      parsedDate = parseISO(dueDate);
    } else if (typeof dueDate === 'number') {
      parsedDate = new Date(dueDate);
    } else {
      return { days: 0, hours: 0, minutes: 0, humanReadable: 'Invalid date' };
    }

    if (!isValid(parsedDate)) {
      return { days: 0, hours: 0, minutes: 0, humanReadable: 'Invalid date' };
    }

    const now = new Date();
    const totalMinutes = differenceInMinutes(parsedDate, now);

    if (totalMinutes < 0) {
      const absTotalMinutes = Math.abs(totalMinutes);
      const days = Math.floor(absTotalMinutes / (24 * 60));
      const hours = Math.floor((absTotalMinutes % (24 * 60)) / 60);
      const minutes = absTotalMinutes % 60;

      let humanReadable = 'Overdue by ';
      if (days > 0) humanReadable += `${days} day${days > 1 ? 's' : ''}`;
      if (hours > 0) humanReadable += `${days > 0 ? ', ' : ''}${hours} hour${hours > 1 ? 's' : ''}`;
      if (days === 0 && hours === 0 && minutes > 0) humanReadable += `${minutes} minute${minutes > 1 ? 's' : ''}`;

      return { days: -days, hours: -hours, minutes: -minutes, humanReadable };
    }

    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const minutes = totalMinutes % 60;

    let humanReadable = '';
    if (days > 0) humanReadable += `${days} day${days > 1 ? 's' : ''}`;
    if (hours > 0) humanReadable += `${days > 0 ? ', ' : ''}${hours} hour${hours > 1 ? 's' : ''}`;
    if (days === 0 && hours === 0 && minutes > 0) humanReadable += `${minutes} minute${minutes > 1 ? 's' : ''}`;
    if (days === 0 && hours === 0 && minutes === 0) humanReadable = 'Due now';

    return { days, hours, minutes, humanReadable: humanReadable || 'Due now' };
  } catch (error) {

}}