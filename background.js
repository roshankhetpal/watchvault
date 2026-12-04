/**
 * WatchVault - Service Worker (Background)
 * Handles badge updates and cleanup tasks.
 */

const STORAGE_KEY = 'watchvault_history';

// Update badge with total count of history entries
async function updateBadge() {
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    const history = result[STORAGE_KEY] || [];
    const count = history.length;
    chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
    chrome.action.setBadgeBackgroundColor({ color: '#E50914' });
  });
}

// Listen for storage changes to keep badge in sync
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    updateBadge();
  }
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_TAB_URL') {
    sendResponse({ url: sender.tab?.url || '' });
  }
  return true;
});

// Initialize badge on extension startup
chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(() => {
  updateBadge();
  console.log('WatchVault installed.');
});
