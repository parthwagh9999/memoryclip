# MemoryClip — Web-to-Spaced-Repetition Flashcard Studio

> Turn any highlighted fact or vocabulary term on the web into a real SM-2 spaced-repetition flashcard and review right inside Chrome.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![MemoryClip Preview](docs/preview.png)

## Overview
Clip highlighted web facts into SM-2 spaced-repetition flashcards and review right inside Chrome. Built using `Toolbar Action Popup, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Right-click any highlighted text -> Smart Cloze / Excerpt Flashcard with source URL
- Real SM-2 Spaced Repetition engine (Again re-queues in-session + 1m retry / Hard / Good / Easy)
- Study arena with Space-to-flip, 1–4 keyboard rating, Undo Last Rating, and clickable source link
- Searchable Deck manager with inline Edit Card, TSV/JSON Import & Export, Reset Progress, and Clear Deck
- Toolbar due-card badge count

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Undo Rating`
- `Reset Progress (Due Now)`
- `Clear Deck`
- `Reset Progress`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `storage, contextMenus, alarms`

- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`contextMenus`**: Adds right-click browser context menu actions for quick workflows.
- **`alarms`**: Schedules periodic background timers and non-blocking reminders cleanly under Manifest V3.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/memoryclip.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `memoryclip` folder.

## Project Structure
```text
memoryclip/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
docs/
  preview.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
