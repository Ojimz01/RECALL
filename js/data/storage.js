/**
 * LocalStorage persistence layer.
 *
 * All keys are namespaced so Recall never collides with other apps on the same
 * origin. Every read/write is defensive: corrupt JSON or blocked storage
 * degrades gracefully instead of crashing the app.
 */

export const STORAGE_NAMESPACE = 'recall';

export const STORAGE_KEYS = Object.freeze({
  decks: `${STORAGE_NAMESPACE}:decks`,
  cards: `${STORAGE_NAMESPACE}:cards`,
  studyRecords: `${STORAGE_NAMESPACE}:study-records`,
  preferences: `${STORAGE_NAMESPACE}:preferences`,
});

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** @returns {boolean} Whether LocalStorage can be written to and removed from. */
export function isStorageAvailable() {
  const storage = getStorage();
  if (!storage) return false;

  try {
    const probe = `${STORAGE_NAMESPACE}:probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/** Read and parse JSON, returning `fallback` when absent or invalid. */
export function readJSON(key, fallback = null) {
  const storage = getStorage();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Serialise and persist JSON. @returns {boolean} Whether the write succeeded. */
export function writeJSON(key, value) {
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove entries from a namespaced JSON array.
 * Returns false when storage is unavailable or the stored value is not an array.
 */
export function filterJSONArray(key, predicate) {
  const raw = readJSON(key, []);
  if (!Array.isArray(raw)) return false;
  return writeJSON(key, raw.filter(predicate));
}

/** Remove a single namespaced key. @returns {boolean} Whether removal succeeded. */
export function removeKey(key) {
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
