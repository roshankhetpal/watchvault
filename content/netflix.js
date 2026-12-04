/**
 * WatchVault - Netflix Content Script
 * Tracks video progress on Netflix.
 * Note: Netflix uses DRM and a custom player. We read from the <video> element
 * and reconstruct resume URLs using the /watch/<id>?t=<seconds> format.
 */

(() => {
  const PLATFORM = 'Netflix';
  const SAVE_INTERVAL_MS = 5000;
  const MIN_WATCH_SECONDS = 5;

  let saveTimer = null;
  let lastSavedTime = -1;
  let currentVideoId = null;

  function getNetflixVideoId() {
    // Netflix watch URLs: /watch/12345678
    const match = window.location.pathname.match(/\/watch\/(\d+)/);
    return match ? match[1] : null;
  }

  function getVideoTitle() {
    // Netflix title selectors (may change with Netflix UI updates)
    const selectors = [
      '.video-title h4',
      '.ellipsize-text h4',
      '[data-uia="video-title"]',
      '.title-card-title-text',
      '.PlayerControlsNeo__title',
      '.watch-title',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim()) return el.textContent.trim();
    }
    // Fallback: parse from document title
    return document.title.replace(' | Netflix', '').replace('Netflix - ', '').trim() || 'Netflix Video';
  }

  function getThumbnail(videoId) {
    // Netflix doesn't expose public thumbnails; use a branded placeholder
    return `https://www.netflix.com/favicon.ico`;
  }

  function getResumeUrl(videoId, currentTime) {
    return `https://www.netflix.com/watch/${videoId}?t=${Math.floor(currentTime)}`;
  }

  function getVideoElement() {
    return document.querySelector('video');
  }

  async function saveProgress() {
    const videoId = getNetflixVideoId();
    if (!videoId) return;

    const video = getVideoElement();
    if (!video) return;

    const currentTime = video.currentTime;
    const duration = video.duration;

    if (!duration || isNaN(duration) || currentTime < MIN_WATCH_SECONDS) return;
    if (Math.abs(currentTime - lastSavedTime) < 1) return;

    lastSavedTime = currentTime;

    const entry = {
      id: `netflix_${videoId}`,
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

  function attachSaveListeners(video) {
    video.addEventListener('pause', saveProgress);
    window.addEventListener('beforeunload', saveProgress);

    clearInterval(saveTimer);
    saveTimer = setInterval(() => {
      if (!video.paused && !video.ended) saveProgress();
    }, SAVE_INTERVAL_MS);
  }

  function waitForVideo() {
    const interval = setInterval(() => {
      const video = getVideoElement();
      if (video) {
        clearInterval(interval);
        attachSaveListeners(video);
      }
    }, 500);
  }

  // Netflix is a SPA — watch for URL changes
  let lastPath = window.location.pathname;

  const urlObserver = new MutationObserver(() => {
    if (window.location.pathname !== lastPath) {
      lastPath = window.location.pathname;
      lastSavedTime = -1;
      clearInterval(saveTimer);
      if (getNetflixVideoId()) {
        setTimeout(waitForVideo, 1500);
      }
    }
  });

  urlObserver.observe(document.body, { childList: true, subtree: true });

  // Initial load
  if (getNetflixVideoId()) {
    waitForVideo();
  }
})();
