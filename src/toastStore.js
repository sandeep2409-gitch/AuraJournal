import { writable } from 'svelte/store';

export const toasts = writable([]);

/**
 * Triggers a global toast notification.
 * @param {string} message - Notification text
 * @param {'success' | 'info' | 'error' | 'warning'} type - Visual category
 * @param {number} duration - Time before dismissing (ms)
 */
export function showToast(message, type = 'success', duration = 3000) {
  const id = Date.now() + Math.random();
  toasts.update(list => [...list, { id, message, type }]);
  
  setTimeout(() => {
    toasts.update(list => list.filter(t => t.id !== id));
  }, duration);
}
