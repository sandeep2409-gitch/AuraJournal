/**
 * db.js - Offline-first IndexedDB Database API for Daily Journal
 */

const DB_NAME = 'DailyJournalDB';
const DB_VERSION = 1;
const STORE_NAME = 'entries';

let dbPromise = null;

/**
 * Initializes and returns a connection to the IndexedDB database.
 */
export function openDB() {
  if (dbPromise) return dbPromise;

  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.reject(new Error('IndexedDB is not supported or is disabled in this browser.'));
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('IndexedDB open error:', event.target.error);
      reject(event.target.error);
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        
        // Indexes to support sorting, searching, and calendar queries
        store.createIndex('date', 'date', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
        store.createIndex('tags', 'tags', { unique: false, multiEntry: true });
      }
    };
  });

  return dbPromise;
}

/**
 * Saves or updates a journal entry.
 */
export async function saveEntry(entry) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(entry);

    request.onsuccess = () => resolve(entry);
    request.onerror = (event) => reject(event.target.error);
  });
}

/**
 * Deletes a journal entry by ID.
 */
export async function deleteEntry(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => resolve(id);
    request.onerror = (event) => reject(event.target.error);
  });
}

/**
 * Gets a single journal entry by ID.
 */
export async function getEntry(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => resolve(request.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

/**
 * Gets all journal entries sorted by timestamp descending.
 */
export async function getAllEntries() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('timestamp');
    // Open cursor in reverse order to sort descending
    const request = index.openCursor(null, 'prev');
    
    const entries = [];
    request.onsuccess = (event) => {
      const cursor = event.target.result;
      if (cursor) {
        entries.push(cursor.value);
        cursor.continue();
      } else {
        resolve(entries);
      }
    };
    request.onerror = (event) => reject(event.target.error);
  });
}

/**
 * Searches entries by text querying title, content, or tags.
 */
export async function searchEntries(query) {
  const entries = await getAllEntries();
  if (!query || !query.trim()) return entries;
  
  const lowerQuery = query.toLowerCase().trim();
  return entries.filter(entry => {
    const titleMatch = entry.title && entry.title.toLowerCase().includes(lowerQuery);
    const contentMatch = entry.content && entry.content.toLowerCase().includes(lowerQuery);
    const tagMatch = entry.tags && entry.tags.some(tag => tag.toLowerCase().includes(lowerQuery));
    return titleMatch || contentMatch || tagMatch;
  });
}

/**
 * Retrieves all unique tags and counts of their frequencies.
 */
export async function getTagStats() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('tags');
    const request = index.openCursor();
    
    const tagsMap = {};
    request.onsuccess = (event) => {
      const cursor = event.target.result;
      if (cursor) {
        const tag = cursor.key;
        tagsMap[tag] = (tagsMap[tag] || 0) + 1;
        cursor.continue();
      } else {
        resolve(tagsMap);
      }
    };
    request.onerror = (event) => reject(event.target.error);
  });
}
