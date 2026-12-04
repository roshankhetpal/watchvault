/**
 * WatchVault - Popup Script
 */

const PLATFORM_ICONS = {
  'YouTube':     '▶️',
  'Netflix':     '🎬',
  'Prime Video': '📦',
  'Disney+':     '✨',
  'Hotstar':     '⭐',
  'Hulu':        '📺',
  'Max':         '🎥',
  'Peacock':     '🦚',
  'Crunchyroll': '🍥',
  'Twitch':      '🟣',
  'Vimeo':       '🎞️',
};

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatRelativeTime(ts) {
  const diff = Date.now() - ts;
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7)   return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

function getProgress(entry) {
  if (!entry.duration || entry.duration === 0) return 0;
  return Math.min(100, Math.round((entry.currentTime / entry.duration) * 100));
}

function buildCard(entry) {
  const progress = getProgress(entry);
  const icon = PLATFORM_ICONS[entry.platform] || '📺';
  const timeStr = entry.duration
    ? `${formatTime(entry.currentTime)} / ${formatTime(entry.duration)} · ${progress}%`
    : formatTime(entry.currentTime);

  const card = document.createElement('div');
  card.className = 'history-card';
  card.dataset.platform = entry.platform;
  card.dataset.id = entry.id;

  // Thumbnail or placeholder
  let thumbHTML;
  if (entry.thumbnail && !entry.thumbnail.includes('favicon')) {
    thumbHTML = `<img class="card-thumb" src="${entry.thumbnail}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" />
                 <div class="card-thumb-placeholder" style="display:none">${icon}</div>`;
  } else {
    thumbHTML = `<div class="card-thumb-placeholder">${icon}</div>`;
  }

  card.innerHTML = `
    ${thumbHTML}
    <div class="card-info">
      <span class="card-platform">${entry.platform}</span>
      <span class="card-title" title="${entry.title}">${entry.title}</span>
      <span class="card-time">${timeStr} · ${formatRelativeTime(entry.updatedAt)}</span>
      <div class="progress-wrap">
        <div class="progress-bar" style="width: ${progress}%"></div>
      </div>
    </div>
    <button class="card-delete" data-id="${entry.id}" title="Remove">✕</button>
  `;

  // Open URL on card click (not on delete button)
  card.addEventListener('click', (e) => {
    if (e.target.classList.contains('card-delete')) return;
    chrome.tabs.create({ url: entry.url });
    window.close();
  });

  // Delete button
  card.querySelector('.card-delete').addEventListener('click', async (e) => {
    e.stopPropagation();
    await WatchVaultStorage.removeEntry(entry.id);
    renderHistory();
  });

  return card;
}

function populatePlatformFilter(history) {
  const filter = document.getElementById('platform-filter');
  const current = filter.value;
  const platforms = [...new Set(history.map((h) => h.platform))].sort();

  // Keep the "All Platforms" option, rebuild the rest
  filter.innerHTML = '<option value="">All Platforms</option>';
  platforms.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = p;
    filter.appendChild(opt);
  });

  if (platforms.includes(current)) filter.value = current;
}

async function renderHistory() {
  const list    = document.getElementById('history-list');
  const empty   = document.getElementById('empty-state');
  const count   = document.getElementById('entry-count');
  const search  = document.getElementById('search-input').value.toLowerCase();
  const platform = document.getElementById('platform-filter').value;
  const sort    = document.getElementById('sort-select').value;

  let history = await WatchVaultStorage.getHistory();

  populatePlatformFilter(history);

  // Filter
  if (platform) history = history.filter((h) => h.platform === platform);
  if (search)   history = history.filter((h) =>
    h.title.toLowerCase().includes(search) || h.platform.toLowerCase().includes(search)
  );

  // Sort
  if (sort === 'recent') {
    history.sort((a, b) => b.updatedAt - a.updatedAt);
  } else if (sort === 'progress') {
    history.sort((a, b) => getProgress(b) - getProgress(a));
  } else if (sort === 'title') {
    history.sort((a, b) => a.title.localeCompare(b.title));
  }

  count.textContent = `${history.length} video${history.length !== 1 ? 's' : ''}`;

  // Clear existing cards
  list.querySelectorAll('.history-card').forEach((el) => el.remove());

  if (history.length === 0) {
    empty.style.display = 'flex';
    return;
  }

  empty.style.display = 'none';
  history.forEach((entry) => list.appendChild(buildCard(entry)));
}

function showConfirm(message, onConfirm) {
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-box">
      <p>${message}</p>
      <div class="confirm-actions">
        <button class="btn btn-danger" id="confirm-yes">Clear All</button>
        <button class="btn btn-secondary" id="confirm-no">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector('#confirm-yes').addEventListener('click', () => {
    overlay.remove();
    onConfirm();
  });
  overlay.querySelector('#confirm-no').addEventListener('click', () => overlay.remove());
}

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  renderHistory();

  document.getElementById('search-input').addEventListener('input', renderHistory);
  document.getElementById('platform-filter').addEventListener('change', renderHistory);
  document.getElementById('sort-select').addEventListener('change', renderHistory);

  document.getElementById('btn-clear').addEventListener('click', () => {
    showConfirm('Clear all watch history? This cannot be undone.', async () => {
      await WatchVaultStorage.clearHistory();
      renderHistory();
    });
  });
});
