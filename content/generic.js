/**
 * WatchVault - Generic Content Script
 * Works on Prime Video, Disney+, Hotstar, Hulu, Max, Peacock,
 * Crunchyroll, Twitch, Vimeo, and any other video platform.
 * Uses heuristics to find the <video> element and page metadata.
 */

(() => {
  const SAVE_INTERVAL_MS = 5000;
  const MIN_WATCH_SECONDS = 5;

  let saveTimer = null;
  let lastSavedTime = -1;
  let attachedVideo = null;

  // Platform detection
  const PLATFORM_MAP = [
    { host: 'primevideo.com',   name: 'Prime Video' },
    { host: 'amazon.com',       name: 'Prime Video' },
    { host: 'disneyplus.com',   name: 'Disney+' },
    { host: 'hotstar.com',      name: 'Hotstar' },
    { host: 'hulu.com',         name: 'Hulu' },
    { host: 'hbomax.com',       name: 'Max' },
    { host: 'max.com',          name: 'Max' },
    { host: 'peacocktv.com',    name: 'Peacock' },
    { host: 'crunchyroll.com',  name: 'Crunchyroll' },
    { host: 'twitch.tv',        name: 'Twitch' },
    { host: 'vimeo.com',        name: 'Vimeo' },
  ];

  function getPlatformName() {
    const host = window.location.hostname;
    for (const p of PLATFORM_MAP) {
      if (host.includes(p.host)) return p.name;
    }
    return host.replace('www.', '');
  }

  function getTitle() {
    // Try OG title, then Twitter title, then document title
    const og = document.querySelector('meta[property="og:title"]');
    if (og && og.content) return og.content.trim();

    const tw = document.querySelector('meta[name="twitter:title"]');
    if (tw && tw.content) return tw.content.trim();

    const h1 = document.querySelector('h1');
    if (h1 && h1.textContent.trim()) return h1.textContent.trim();

    return document.title.trim() || 'Unknown Video';
  }

  function getThumbnail() {
    const og = document.querySelector('meta[property="og:image"]');
    if (og && og.content) return og.content;

    const tw = document.querySelector('meta[name="twitter:image"]');
    if (tw && tw.content) return tw.content;

    return '';
  }

  function getEntryId(platform) {
    // Use the full path as a stable ID per video page
    const path = window.location.pathname + window.location.search;
    return `${platform.toLowerCase().replace(/\s+/g, '_')}_${btoa(path).replace(/[^a-z0-9]/gi, '').slice(0, 32)}`;
  }

  /**
   * Build a resume URL.
   * Different platforms handle timestamp query params differently.
   * We store currentTime and let the platform handle it on open,
   * but we also try common formats.
   */
  function getResumeUrl(currentTime) {
    const host = window.location.hostname;
    const base = window.location.href.split('?')[0].split('#')[0];
    const t = Math.floor(currentTime);

    // Vimeo: #t=Xs
    if (host.includes('vimeo.com')) return `${base}#t=${t}s`;

    // Twitch clips/VODs: ?t=0h0m0s
    if (host.includes('twitch.tv')) {
      const h = Math.floor(t / 3600);
      const m = Math.floor((t % 3600) / 60);
      const s = t % 60;
      return `${base}?t=${h}h${m}m${s}s`;
    }

    // Generic: ?t=seconds (works for many platforms)
    return `${base}?t=${t}`;
  }

  function getBestVideoElement() {
    const videos = Array.from(document.querySelectorAll('video'));
    if (!videos.length) return null;

    // Prefer the longest-duration, non-muted, visible video
    return videos.sort((a, b) => {
      const aScore = (a.duration || 0) + (a.muted ? 0 : 100);
      const bScore = (b.duration || 0) + (b.muted ? 0 : 100);
      return bScore - aScore;
    })[0];
  }

  async function saveProgress(video) {
    const platform = getPlatformName();
    const currentTime = video.currentTime;
    const duration = video.duration;

    if (!duration || isNaN(duration) || currentTime < MIN_WATCH_SECONDS) return;
    if (Math.abs(currentTime - lastSavedTime) < 1) return;

    lastSavedTime = currentTime;

    const entry = {
      id: getEntryId(platform),
      platform,
      title: getTitle(),
      url: getResumeUrl(currentTime),
      thumbnail: getThumbnail(),
      currentTime: Math.floor(currentTime),
      duration: Math.floor(duration),
      updatedAt: Date.now(),
    };

    await WatchVaultStorage.saveEntry(entry);
  }

  function attachToVideo(video) {
    if (attachedVideo === video) return;
    attachedVideo = video;

    video.addEventListener('pause', () => saveProgress(video));
    window.addEventListener('beforeunload', () => saveProgress(video));

    clearInterval(saveTimer);
    saveTimer = setInterval(() => {
      if (!video.paused && !video.ended) saveProgress(video);
    }, SAVE_INTERVAL_MS);
  }

  function findAndAttach() {
    const video = getBestVideoElement();
    if (video) {
      attachToVideo(video);
      return true;
    }
    return false;
  }

  // Poll for video element appearing (SPAs load video late)
  let attempts = 0;
  const MAX_ATTEMPTS = 60; // 30 seconds

  const findTimer = setInterval(() => {
    attempts++;
    if (findAndAttach() || attempts >= MAX_ATTEMPTS) {
      clearInterval(findTimer);
    }
  }, 500);

  // Also watch for new video elements added dynamically
  const domObserver = new MutationObserver(() => {
    if (!attachedVideo) findAndAttach();
  });

  domObserver.observe(document.body, { childList: true, subtree: true });

  // SPA navigation: watch URL changes
  let lastUrl = window.location.href;
  setInterval(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      lastSavedTime = -1;
      attachedVideo = null;
      clearInterval(saveTimer);
    }
  }, 1000);
})();
