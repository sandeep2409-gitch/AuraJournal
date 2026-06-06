/**
 * dateUtils.js - Safe date utilities for AuraJournal
 */

/**
 * Returns the current date as a YYYY-MM-DD string.
 */
export function getTodayDateString() {
  return formatDateISO(new Date());
}

/**
 * Formats a Date object to YYYY-MM-DD.
 * @param {Date} d 
 */
export function formatDateISO(d) {
  if (!d || isNaN(d.getTime())) d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Safely parses a string date (preferably YYYY-MM-DD) into a Date object.
 * @param {string} dateStr 
 */
export function parseDateString(dateStr) {
  if (!dateStr) return new Date();
  
  // Try matching standard YYYY-MM-DD
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const parsed = new Date(year, month, day);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  
  const fallback = new Date(dateStr);
  return isNaN(fallback.getTime()) ? new Date() : fallback;
}

/**
 * Returns a readable localized date representation (e.g. Jun 6, 2026).
 * @param {string} dateStr 
 */
export function getReadableDate(dateStr) {
  const d = parseDateString(dateStr);
  return d.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

/**
 * Returns the Month and Year (e.g. June 2026) for timelines.
 * @param {string} dateStr 
 */
export function getMonthYearString(dateStr) {
  const d = parseDateString(dateStr);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

/**
 * Returns a short day label representation (e.g. Sat, 06).
 * @param {string} dateStr 
 */
export function getDayLabel(dateStr) {
  const d = parseDateString(dateStr);
  return d.toLocaleDateString(undefined, { day: '2-digit', weekday: 'short' });
}
