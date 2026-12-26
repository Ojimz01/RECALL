# Recall

A local-first flashcard and study web application. Built with **HTML5, CSS3,
Vanilla JavaScript and ES Modules**, with **LocalStorage** for persistence.

Recall keeps the essentials: decks, flashcards, a focused study session, and
honest study progress. There are no accounts, no cloud sync and no build step.

## Features

- **Decks:** create, edit and delete decks; required unique titles and optional
  descriptions; search by title; sort by recently updated, title A–Z or card
  count; useful empty states for an empty workspace and for no search matches.
- **Flashcards:** create, edit and delete cards inside a deck; view every card
  with both sides; required front and back; whitespace-only content rejected;
  line breaks preserved; delete confirmation; deck ownership enforced so a card
  cannot be edited or deleted from another deck.
- **Study mode:** one card at a time; flip to reveal the answer; previous/next
  navigation; shuffle the study order; rate **Remembered** or **Review again**;
  change a rating before moving on; finish anytime to see a session summary;
  start another session. Empty decks cannot be studied, and a one-card deck
  works cleanly.
- **Study progress:** total cards studied, remembered and review again counts,
  overall and per deck, derived from valid study records using the most recent
  result per card. No percentages, mastery scores or misleading claims.
- **Reliability:** all persistence goes through one defensive LocalStorage
  layer under the `recall:` namespace. Corrupt, duplicate-ID or orphaned
  records are ignored; unavailable storage shows a warning and reports failed
  writes; unrelated LocalStorage keys are untouched. Deleting a card removes
  its study records; deleting a deck removes its cards and study records.
- **Accessibility:** semantic landmarks, skip link, visible focus rings, native
  `<dialog>` modals, `aria-current` navigation, `aria-live` feedback, keyboard
  navigation (Enter/Space to flip, arrow keys for previous/next) and
  `prefers-reduced-motion` support. User text is always inserted with
  `textContent`, never unsafe HTML.

## Why this stack

- **No framework or build step:** the browser loads `index.html`, CSS and ES
  modules directly. That keeps the feedback loop fast and the fundamentals
  visible.
- **ES Modules (`type="module"`):** each file has one clear responsibility and
  imports only what it needs. `"type": "module"` in `package.json` also lets
  Node import the same files for tests.
- **Hash routing:** `#/`, `#/decks`, `#/decks/:id`, `#/decks/:id/cards` and
  `#/decks/:id/study` work on any static server and never 404 on refresh. No
  router library needed.
- **Zero runtime dependencies:** `dev-server.mjs` uses Node's built-in `http`
  and `fs` modules. There is no application backend, API or database — only a
  static file server for local development.
- **Separation of concerns:** repositories under `js/data/` own validation and
  persistence; `js/pages/` and `js/components/` own DOM and events; `js/models/`
  and `js/utils/` stay pure.
- **No sample data in the UI:** `js/data/sample-data.js` is intentionally empty.
  A fresh install starts with a clean workspace.

## Folder structure

```text
RECALL/
├── index.html                  # Semantic HTML entry point; links CSS + app.js
├── dev-server.mjs              # Zero-dependency static file server for `npm run dev`
├── assets/
│   ├── images/                 # Image assets (empty for now)
│   ├── icons/                  # recall-mark.svg favicon/brand mark
│   └── fonts/                  # Self-hosted font files (empty for now)
├── css/
│   ├── style.css               # Design tokens, reset, shared UI primitives
│   ├── dashboard.css           # App shell, sidebar, header, responsive drawer
│   ├── decks.css               # Deck grid, deck cards, deck details
│   ├── cards.css               # Search/sort toolbar, card list, card dialog
│   └── study.css               # Study screen, flashcard, rating, summary
├── js/
│   ├── app.js                  # Entry module: mounts shell, wires router and dialogs
│   ├── router.js               # Hash route parser and subscription
│   ├── data/
│   │   ├── storage.js          # Namespaced, defensive LocalStorage wrapper
│   │   ├── deck-repository.js  # Deck CRUD, validation, cleanup, touchDeck
│   │   ├── card-schema.js      # Pure card normalisation shared by repositories
│   │   ├── card-repository.js  # Card CRUD, validation, ownership, cleanup
│   │   ├── study-repository.js # Study records and derived progress
│   │   └── sample-data.js      # Empty by design (no sample data in the UI)
│   ├── components/
│   │   ├── sidebar.js          # Workspace navigation with active state
│   │   ├── header.js           # Page title, mobile drawer toggle, New deck button
│   │   ├── deck-card.js        # Deck tile with card count, progress and actions
│   │   ├── deck-dialog.js      # Deck form dialog and deck/card delete confirmation
│   │   ├── card-dialog.js      # Card form dialog
│   │   ├── card-item.js        # Card list row with front/back and actions
│   │   └── flashcard.js        # Study flip card
│   ├── pages/
│   │   ├── dashboard.js        # Dashboard, decks catalog, search/sort, empty states
│   │   ├── deck-details.js     # Single deck overview and actions
│   │   ├── card-editor.js      # Card manager for a deck
│   │   ├── study.js            # Study session controller
│   │   └── summary.js          # Session summary view and rating tallies
│   ├── utils/
│   │   ├── dom.js              # Safe el() and inline SVG icon helpers
│   │   ├── helpers.js          # generateId, escapeHtml, formatDate
│   │   └── validation.js       # Pure form and rating validation helpers
│   └── models/
│       ├── deck.js             # Deck object factory
│       ├── card.js             # Card object factory
│       └── study-record.js     # Study record object factory
├── tests/
│   └── app.test.mjs            # Node built-in test runner: data rules and routing
├── README.md
├── .gitignore
└── package.json
```

Empty asset folders contain `.gitkeep` so Git preserves them.

## Run locally

### Prerequisites

- **Node.js 18+** (Node 22+ recommended) and **npm** (included with Node).
  No `npm install` is needed — there are no dependencies.

### Start the development server

From the `RECALL/` folder:

```bash
npm run dev
```

Then open **http://127.0.0.1:5173** in your browser.

> **Why an HTTP server?** Browsers block ES module imports from `file://` URLs
> for security reasons. `dev-server.mjs` serves static files over HTTP so
> `<script type="module">` works. It is not an application backend.

You can change the port with `PORT=8080 npm run dev` (PowerShell:
`$env:PORT = 8080; npm run dev`).

### Run the automated tests

```bash
node --test tests/app.test.mjs
```

The tests cover routing, deck/card CRUD, validation, deck ownership, study
records, progress derivation, cleanup, corrupt storage and unavailable storage.

## Routes (hash routing)

| Hash | View |
|---|---|
| `#/` | Dashboard — decks sorted by recently updated, with search and sorting |
| `#/decks` | All decks — same collection, defaults to title A–Z |
| `#/decks/:id` | Deck overview — description, progress, actions and card preview |
| `#/decks/:id/cards` | Card manager — all cards, create/edit/delete |
| `#/decks/:id/study` | Study session — flip, navigate, shuffle, rate and summary |

## Quick start

1. Click **Create deck** in the header or empty state and give it a title.
2. Click **Add cards** on a deck card to open its card manager, then use
   **+ Add flashcard** and **Save Card** to enter a question on the front and
   an answer on the back.
3. Click **Start studying**, flip each card (click or press Space), then choose
   **Remembered** or **Review again**.
4. Check **Study progress** on the dashboard or deck pages; counts come from
   your saved reviews and update after a refresh.

## Design system

Defined as CSS custom properties in `css/style.css`:

- **Surfaces:** white `#ffffff` with soft grey `#f7f7f9` and `#e6e5ec` borders.
- **Accent:** violet `#6d4aff`, soft tint `#f2eeff`.
- **Text:** `#1e1d28` primary, `#666477` secondary, `#8f8d9e` subtle.
- **Spacing:** 4px-based scale (`--space-1` … `--space-8`).
- **Design intent:** no decorative KPI cards, icon badges, hover lifts or
  marketing copy. Text, spacing and hierarchy carry the interface; violet is
  used for primary actions, active navigation and the revealed card edge.
- **Accessibility:** semantic landmarks, skip link, visible focus rings,
  native `<dialog>` modals, `aria-current` navigation, `aria-live` feedback and
  `prefers-reduced-motion` support.

## Data storage

All application data lives in the browser's LocalStorage under the `recall:`
namespace, accessed only through `js/data/storage.js`:

| Key | Contents |
|---|---|
| `recall:decks` | Deck objects (`id`, `title`, `description`, `createdAt`, `updatedAt`) |
| `recall:cards` | Card objects (`id`, `deckId`, `front`, `back`, `createdAt`, `updatedAt`) |
| `recall:study-records` | Study records (`id`, `deckId`, `cardId`, `rating`, `reviewedAt`) |
| `recall:preferences` | Reserved (unused) |

Rules:

- IDs are generated once with `generateId()` and never reused on edit.
- Deck titles are required, trimmed and unique (case-insensitive); descriptions
  are optional (max 280 characters). Card front and back are required, trimmed,
  max 2000 characters each; internal line breaks are preserved.
- Ratings are `remembered` or `again` (shown as **Remembered** and
  **Review again**). Flipping or navigating never creates a record. Changing a
  rating updates that card's existing session record.
- Progress counts use the latest record per card, so a card is counted once
  regardless of how many sessions it has been reviewed in.
- Corrupt, duplicate-ID or orphaned rows are ignored. Deleting a card removes
  its study records; deleting a deck removes its cards and study records.
- Nothing outside `recall:*` is read or modified. Session state (order, current
  card, ratings in progress) is kept in memory only.

## Current limitations

- **Browser-local only:** data does not sync across devices or browsers, and
  clearing site data deletes it. No accounts, cloud storage or offline service
  worker cache is included in this release.
- **Storage quotas:** LocalStorage is typically around 5 MB per origin; very
  large decks may hit browser limits. Failed writes show a clear error.
- **No spaced-repetition scheduling:** ratings record study history and simple
  progress counts, not an algorithm for due dates.
- **Session state is in memory:** refreshing during a study session returns to
  a fresh session; saved study records and progress remain intact.

## Deployment

Recall is live at **https://recall-ojimz.vercel.app**, deployed from the
`main` branch of **https://github.com/Ojimz01/RECALL** via the existing Vercel
GitHub integration.

- All asset paths in `index.html` are relative (`./css/...`, `./js/...`,
  `./assets/...`), so serving the `RECALL/` folder as the site root works.
- Hash routing means the browser never sends `#/...` to the server; refreshing
  any route requests `/` (`index.html`), so no rewrite rules are needed.
- No `vercel.json` is needed for a plain static site with hash routing.
- Vercel uses **Framework Preset: Other**, **Build Command:** empty,
  **Output Directory:** `.` (root), and no environment variables.
  `npm run dev` remains for local development only.
- Pushing to `main` triggers the existing Vercel deployment automatically.
- LocalStorage is per-origin: data created on `127.0.0.1:5173` will not appear
  on the deployed domain, and vice versa.
