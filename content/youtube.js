/**
 * WatchVault - YouTube Content Script
 * Tracks video progress on YouTube and saves to WatchVault history.
 */

(() => {
  const PLATFORM = 'YouTube';
  const SAVE_INTERVAL_MS = 5000; // Save every 5 seconds while playing
  const MIN_WATCH_SECONDS = 5;   // Don't save if watched less than this

  let saveTimer = null;
  let lastSavedTime = -1;
  let observer = null;

  function getVideoId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('v');
  }

  function getVideoTitle() {
    // Try multiple selectors as YouTube's DOM changes
    const selectors = [
      'h1.ytd-video-primary-info-renderer yt-formatted-string',
      'h1.title.style-scope.ytd-video-primary-info-renderer',
      '#title h1 yt-formatted-string',
      'ytd-video-primary-info-renderer h1',
      '#above-the-fold #title h1',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim()) return el.textContent.trim();
    }
    return document.title.replace(' - YouTube', '').trim() || 'Unknown Title';
  }

  function getThumbnail(videoId) {
    return `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
  }

  function getResumeUrl(videoId, currentTime) {
    const t = Math.floor(currentTime);
    return `https://www.youtube.com/watch?v=${videoId}&t=${t}s`;
  }

  function getVideoElement() {
    return document.querySelector('video.html5-main-video') || document.querySelector('video');
  }

  async function saveProgress(video, videoId) {
    const currentTime = video.currentTime;
    const duration = video.duration;

    if (!duration || isNaN(duration) || currentTime < MIN_WATCH_SECONDS) return;
    if (Math.abs(currentTime - lastSavedTime) < 1) return; // No change

    lastSavedTime = currentTime;

    const entry = {
      id: `youtube_${videoId}`,
      platform: PLATFORM,
      title: getVideoTitle(),
      url: getResumeUrl(videoId, currentTime),
      thumbnail: getThumbnail(videoId),
      currentTime: Math.floor(currentTime),
      duration: Math.floor(duration),
      updatedAt: Date.now(),
    };

    await WatchVaultStorage.saveEntry(entry);
  }

  function attachToVideo(video, videoId) {
    clearInterval(saveTimer);

    // Save on pause
    video.addEventListener('pause', () => saveProgress(video, videoId));

    // Save on page unload
    window.addEventListener('beforeunload', () => saveProgress(video, videoId));

    // Save periodically while playing
    saveTimer = setInterval(() => {
      if (!video.paused && !video.ended) {
        saveProgress(video, videoId);
      }
    }, SAVE_INTERVAL_MS);
  }

  function init() {
    const videoId = getVideoId();
    if (!videoId) return;

    // Wait for video element to appear
    const waitForVideo = setInterval(() => {
      const video = getVideoElement();
      if (video && video.readyState >= 1) {
        clearInterval(waitForVideo);
        attachToVideo(video, videoId);
      }
    }, 500);
  }

  // YouTube is a SPA — listen for navigation events
  function handleNavigation() {
    clearInterval(saveTimer);
    lastSavedTime = -1;
    // Small delay to let YouTube's DOM settle
    setTimeout(init, 1500);
  }

  // Observe URL changes via yt-navigate-finish event (YouTube custom event)
  window.addEventListener('yt-navigate-finish', handleNavigation);

  // Also handle initial load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
