/**
 * Recall — application entry point.
 *
 * Mounts the dashboard shell, wires hash routing and coordinates decks,
 * flashcards, study sessions and progress between the UI and repositories.
 */

import { isStorageAvailable } from './data/storage.js';
import {
  addDeck,
  updateDeck,
  deleteDeck,
  getDecks,
  getDeckById,
  getCardCountsByDeck,
} from './data/deck-repository.js';
import {
  addCard,
  updateCard,
  deleteCard,
  getCardsByDeck,
} from './data/card-repository.js';
import {
  createStudyResult,
  updateStudyResult,
  getProgress,
  getProgressByDeck,
} from './data/study-repository.js';
import { startRouter, navigateTo } from './router.js';
import { createSidebar } from './components/sidebar.js';
import { createHeader } from './components/header.js';
import { createDeckFormDialog, createDeleteDialog } from './components/deck-dialog.js';
import { createCardFormDialog } from './components/card-dialog.js';
import { renderDashboard, renderDecksPage, renderNotFound } from './pages/dashboard.js';
import { renderDeckDetails } from './pages/deck-details.js';
import { renderCardEditor } from './pages/card-editor.js';
import { renderStudy } from './pages/study.js';
import { el, createIcon } from './utils/dom.js';

const mountPoint = document.getElementById('app');
if (!mountPoint) throw new Error('Recall could not find the #app mount point.');

let currentRoute = { name: 'dashboard' };
let sidebarOpen = false;
let toastTimer = null;
let activePageCleanup = null;

const storageNotice = el(
  'div',
  { className: 'notice notice--warning', role: 'status', hidden: true },
  [
    createIcon('alert'),
    el('span', {
      text: 'Browser storage is unavailable. Changes cannot be saved.',
    }),
  ]
);

const pageView = el('div', { id: 'page-view' });
const main = el('main', { id: 'main', className: 'app-main', tabindex: '-1' }, [
  storageNotice,
  pageView,
]);

const footer = el('footer', { className: 'app-footer' }, [
  el('div', { className: 'app-footer__inner' }, [
    el('p', { text: 'Recall · Local-first study workspace' }),
  ]),
]);

const toast = el('div', {
  className: 'toast',
  role: 'status',
  'aria-live': 'polite',
  hidden: true,
});

const backdrop = el('div', {
  className: 'sidebar-backdrop',
  hidden: true,
  onClick: () => closeSidebar(),
});

const sidebar = createSidebar({ onNavigate: () => closeSidebar() });
const header = createHeader({
  onToggleSidebar: toggleSidebar,
  onNewDeck: () => {
    closeSidebar();
    deckFormDialog.open({ mode: 'create' });
  },
});

function showToast(message, variant = 'ok') {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = `toast toast--${variant}`;
  toast.hidden = false;
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}

function handleDeckSubmit({ mode, deckId, title, description }) {
  const result =
    mode === 'edit'
      ? updateDeck(deckId, { title, description })
      : addDeck({ title, description });

  if (result.ok) {
    showToast(mode === 'edit' ? 'Deck updated.' : 'Deck created.');
    renderRoute(currentRoute);
  }
  return result;
}

function handleCardSubmit({ mode, deckId, cardId, front, back }) {
  const result =
    mode === 'edit'
      ? updateCard(cardId, { deckId, front, back })
      : addCard({ deckId, front, back });

  if (result.ok) {
    showToast(mode === 'edit' ? 'Card updated.' : 'Card added.');
    renderRoute(currentRoute);
  }
  return result;
}

function handleDelete({ kind, id, deckId }) {
  const result =
    kind === 'card' ? deleteCard(id, { deckId }) : deleteDeck(id);

  if (result.ok) {
    showToast(kind === 'card' ? 'Card deleted.' : 'Deck deleted.');
    if (kind === 'deck' && currentRoute.name !== 'dashboard' && currentRoute.name !== 'decks') {
      navigateTo('#/decks');
    } else {
      renderRoute(currentRoute);
    }
  }
  return result;
}

function handleRateCard({ deckId, cardId, rating, recordId }) {
  return recordId
    ? updateStudyResult(recordId, { rating })
    : createStudyResult({ deckId, cardId, rating });
}

const deckFormDialog = createDeckFormDialog({ onSubmit: handleDeckSubmit });
const cardFormDialog = createCardFormDialog({ onSubmit: handleCardSubmit });
const deleteDialog = createDeleteDialog({ onConfirm: handleDelete });

const pageContext = {
  getDecks,
  getDeckById,
  getCardCountsByDeck,
  getCardsByDeck,
  getProgress,
  getProgressByDeck,
  onRateCard: handleRateCard,
  onNewDeck: () => {
    closeSidebar();
    deckFormDialog.open({ mode: 'create' });
  },
  onEditDeck: (deck) => {
    closeSidebar();
    deckFormDialog.open({ mode: 'edit', deck });
  },
  onDeleteDeck: (deck) => {
    closeSidebar();
    deleteDialog.open({ kind: 'deck', id: deck.id, name: deck.title });
  },
  onNewCard: (deck) => {
    closeSidebar();
    cardFormDialog.open({ mode: 'create', deck });
  },
  onEditCard: (deck, card) => {
    closeSidebar();
    cardFormDialog.open({ mode: 'edit', deck, card });
  },
  onDeleteCard: (deck, card) => {
    closeSidebar();
    deleteDialog.open({
      kind: 'card',
      id: card.id,
      deckId: deck.id,
      name: deck.title,
      detail: card.front.split('\n')[0],
    });
  },
};

function setSidebarOpen(open, { restoreFocus = false } = {}) {
  sidebarOpen = open;
  sidebar.element.classList.toggle('is-open', open);
  document.body.classList.toggle('sidebar-open', open);
  backdrop.hidden = !open;
  header.setMenuExpanded(open);

  if (open) sidebar.focusFirstLink();
  else if (restoreFocus) header.focusMenuButton();
}

function toggleSidebar() {
  setSidebarOpen(!sidebarOpen, { restoreFocus: !sidebarOpen });
}

function closeSidebar(options) {
  if (sidebarOpen) setSidebarOpen(false, options);
}

function renderRoute(route) {
  activePageCleanup?.();
  activePageCleanup = null;
  currentRoute = route;
  closeSidebar();
  storageNotice.hidden = isStorageAvailable();

  switch (route.name) {
    case 'dashboard':
      header.setTitle('Your decks');
      header.setNewDeckVisible(true);
      sidebar.setActive('dashboard');
      document.title = 'Dashboard — Recall';
      renderDashboard(pageView, pageContext);
      break;
    case 'decks':
      header.setTitle('All decks');
      header.setNewDeckVisible(true);
      sidebar.setActive('decks');
      document.title = 'Decks — Recall';
      renderDecksPage(pageView, pageContext);
      break;
    case 'deck-details': {
      const deck = getDeckById(route.deckId);
      header.setTitle(deck ? deck.title : 'Deck not found');
      header.setNewDeckVisible(false);
      sidebar.setActive('decks');
      document.title = deck ? `${deck.title} — Recall` : 'Deck not found — Recall';
      renderDeckDetails(pageView, { ...pageContext, deckId: route.deckId });
      break;
    }
    case 'cards': {
      const deck = getDeckById(route.deckId);
      header.setTitle(deck ? `${deck.title} · Cards` : 'Deck not found');
      header.setNewDeckVisible(false);
      sidebar.setActive('decks');
      document.title = deck ? `Cards · ${deck.title} — Recall` : 'Deck not found — Recall';
      renderCardEditor(pageView, { ...pageContext, deckId: route.deckId });
      break;
    }
    case 'study': {
      const deck = getDeckById(route.deckId);
      header.setTitle(deck ? `Studying · ${deck.title}` : 'Deck not found');
      header.setNewDeckVisible(false);
      sidebar.setActive('decks');
      document.title = deck ? `Study · ${deck.title} — Recall` : 'Deck not found — Recall';
      activePageCleanup = renderStudy(pageView, { ...pageContext, deckId: route.deckId });
      break;
    }
    default:
      header.setTitle('Not found');
      header.setNewDeckVisible(true);
      sidebar.setActive(null);
      document.title = 'Page not found — Recall';
      renderNotFound(pageView);
  }

  window.scrollTo?.(0, 0);
}

function anyDialogOpen() {
  return (
    deckFormDialog.element.open ||
    cardFormDialog.element.open ||
    deleteDialog.element.open
  );
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && sidebarOpen && !anyDialogOpen()) {
    closeSidebar({ restoreFocus: true });
  }
});

globalThis.matchMedia?.('(min-width: 56rem)')?.addEventListener?.('change', (event) => {
  if (event.matches) closeSidebar();
});

mountPoint.replaceChildren(
  sidebar.element,
  backdrop,
  el('div', { className: 'app-column' }, [header.element, main, footer]),
  deckFormDialog.element,
  cardFormDialog.element,
  deleteDialog.element,
  toast
);

startRouter(renderRoute);
