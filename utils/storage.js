/**
 * WatchVault - Storage Utility
 * Shared between content scripts and popup.
 */

const WatchVaultStorage = (() => {
  const STORAGE_KEY = 'watchvault_history';
  const MAX_ENTRIES = 500;

  /**
   * Load all history entries, sorted newest first.
   */
  async function getHistory() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        resolve(result[STORAGE_KEY] || []);
      });
    });
  }

  /**
   * Save or update a watch history entry.
   * @param {Object} entry
   * @param {string} entry.id          - Unique ID (platform + video ID)
   * @param {string} entry.platform    - e.g. "YouTube", "Netflix"
   * @param {string} entry.title       - Video title
   * @param {string} entry.url         - Full URL to resume
   * @param {string} entry.thumbnail   - Thumbnail image URL
   * @param {number} entry.currentTime - Seconds watched
   * @param {number} entry.duration    - Total duration in seconds
   * @param {number} entry.updatedAt   - Unix timestamp (ms)
   */
  async function saveEntry(entry) {
    const history = await getHistory();
    const existingIndex = history.findIndex((h) => h.id === entry.id);

    const updatedEntry = {
      ...entry,
      updatedAt: Date.now(),
    };

    if (existingIndex !== -1) {
      history[existingIndex] = { ...history[existingIndex], ...updatedEntry };
    } else {
      history.unshift(updatedEntry);
    }

    // Keep only the latest MAX_ENTRIES
    const trimmed = history.slice(0, MAX_ENTRIES);

    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: trimmed }, resolve);
    });
  }

  /**
   * Remove a single entry by ID.
   */
  async function removeEntry(id) {
    const history = await getHistory();
    const filtered = history.filter((h) => h.id !== id);
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: filtered }, resolve);
    });
  }

  /**
   * Clear all history.
   */
  async function clearHistory() {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: [] }, resolve);
    });
  }

  return { getHistory, saveEntry, removeEntry, clearHistory };
})();
