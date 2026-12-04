# WatchVault

A Chrome extension that remembers where you left off across streaming platforms YouTube, Netflix, Prime Video, Disney+, and more. No account needed, everything stays local.

---

## Why I built this

Browser history tells you what you watched, not where you stopped. Netflix has its own continue watching feature, but it only works within Netflix. If you're jumping between platforms or switching devices on the same browser, you're on your own. WatchVault fixes that by keeping a unified watch history with timestamps in one place.

---

## What it does

- Tracks your playback position on supported streaming sites
- Saves progress automatically every 5 seconds while playing, and again when you pause or close the tab
- Shows a popup with your watch history — searchable, filterable by platform, sortable by date, progress, or title
- Click any entry to jump back to exactly where you left off
- Stores up to 500 entries, all in Chrome's local storage (never leaves your browser)

---

## Supported platforms

| Platform | Resume support |
|---|---|
| YouTube | ✅ Timestamp in URL (`?t=`) |
| Netflix | ✅ Timestamp in URL (`?t=`) |
| Prime Video | ✅ Best effort |
| Disney+ | ✅ Best effort |
| Hotstar | ✅ Best effort |
| Hulu | ✅ Best effort |
| Max (HBO) | ✅ Best effort |
| Peacock | ✅ Best effort |
| Crunchyroll | ✅ Best effort |
| Twitch | ✅ Timestamp in URL (`?t=`) |
| Vimeo | ✅ Timestamp in URL (`#t=`) |

> **Note:** YouTube and Netflix have dedicated content scripts with platform-specific logic. All other platforms use a generic script that finds the video element and reads metadata from the page.

---

## Installation

Install directly from the [Chrome Web Store](#) *(link coming soon)*.


---

## How it works

Each content script listens to the `<video>` element on the page. Progress is saved on pause, on page unload, and on a 5-second interval while the video is playing. The data is stored with `chrome.storage.local` — it never leaves your machine.

YouTube and Netflix have their own scripts because both are SPAs with custom players and their DOM structures need specific handling. Everything else goes through the generic script, which uses OG/Twitter meta tags to pull the title and thumbnail, and a scoring heuristic to pick the right `<video>` element when a page has multiple.

The popup badge shows your total entry count. Inside the popup you can search, filter, sort, and delete individual entries or clear everything.

---

## Project structure

```
watchvault/
├── manifest.json
├── background.js          # Service worker — badge updates, message handling
├── content/
│   ├── youtube.js         # YouTube-specific tracking
│   ├── netflix.js         # Netflix-specific tracking
│   └── generic.js         # Everything else
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
└── utils/
    └── storage.js         # Shared storage API (saveEntry, getHistory, etc.)
```

---

## Known limitations

- Some platforms (Disney+, Prime Video) don't always resume at the exact second because they don't support a standard timestamp query param. The entry still saves your position.
- Netflix thumbnails aren't publicly accessible, so entries show a placeholder.
- Progress won't sync across different browsers or devices — this is intentional, everything is local.

---

## Contributing

PRs are welcome. If a platform isn't tracking correctly or a selector breaks after a site redesign, feel free to open an issue or submit a fix.

---

## License

MIT — see [LICENSE](./LICENSE)
