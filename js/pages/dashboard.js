/**
 * Dashboard and decks pages.
 *
 * Both views share one deck collection with title search and sorting.
 * Dashboard defaults to recently updated; All decks defaults to title A–Z.
 * Changing search or sort updates only the results region so keyboard focus
 * stays in the control being used.
 */

import { createDeckCard } from '../components/deck-card.js';
import { el } from '../utils/dom.js';

const SORT_OPTIONS = Object.freeze([
  { value: 'updated', label: 'Recently updated' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'cards', label: 'Most cards' },
]);

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function sortDecks(decks, sort, counts) {
  return decks.slice().sort((a, b) => {
    if (sort === 'updated') {
      return (
        String(b.updatedAt).localeCompare(String(a.updatedAt)) || a.title.localeCompare(b.title)
      );
    }
    if (sort === 'cards') {
      return (
        (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.title.localeCompare(b.title)
      );
    }
    return a.title.localeCompare(b.title);
  });
}

function formatProgress(progress) {
  return `${progress.cardsStudied} studied · ${progress.remembered} remembered · ${progress.reviewAgain} review again`;
}

function renderDeckList({ heading, caption, defaultSort, context }) {
  const allDecks = context.getDecks();
  const counts = context.getCardCountsByDeck();
  const progressByDeck = context.getProgressByDeck();
  const overallProgress = context.getProgress();
  const state = { query: '', sort: defaultSort };

  const header = el('div', { className: 'page__header page__header--with-action' }, [
    el('div', {}, [
      el('h1', { className: 'page__title', text: heading }),
      el('p', { className: 'page__summary', text: caption }),
    ]),
    el('button', {
      type: 'button',
      className: 'btn btn--primary',
      onClick: () => context.onNewDeck(),
      text: 'Create deck',
    }),
  ]);

  const results = el('div', { className: 'deck-results' });

  function renderResults() {
    const query = state.query.trim().toLocaleLowerCase();
    const matching = query
      ? allDecks.filter((deck) => deck.title.toLocaleLowerCase().includes(query))
      : allDecks;
    const sorted = sortDecks(matching, state.sort, counts);
    const totalCards = sorted.reduce((sum, deck) => sum + (counts.get(deck.id) ?? 0), 0);

    if (allDecks.length === 0) {
      results.replaceChildren(
        el('section', { className: 'empty-state', 'aria-labelledby': 'empty-state-title' }, [
          el('h2', {
            id: 'empty-state-title',
            className: 'empty-state__title',
            text: 'No decks yet',
          }),
          el('p', {
            className: 'empty-state__text',
            text: 'Recall keeps your flashcards in this browser. Start with one deck, then build it up.',
          }),
          el(
            'ol',
            { className: 'quick-start' },
            [
              ['Create deck', 'Give it a title and an optional description.'],
              ['Add flashcard', 'Write a question on the front and an answer on the back.'],
              ['Start studying', 'Flip each card, rate how you did and track your progress.'],
            ].map(([step, text]) =>
              el('li', {}, [
                el('strong', { text: step }),
                el('span', { text: ` — ${text}` }),
              ])
            )
          ),
          el(
            'button',
            { type: 'button', className: 'btn btn--primary', onClick: () => context.onNewDeck() },
            'Create deck'
          ),
        ])
      );
      return;
    }

    if (sorted.length === 0) {
      results.replaceChildren(
        el('section', { className: 'empty-state', 'aria-labelledby': 'no-match-title' }, [
          el('h2', {
            id: 'no-match-title',
            className: 'empty-state__title',
            text: `No decks match "${state.query.trim()}"`,
          }),
          el('p', {
            className: 'empty-state__text',
            text: 'Try another title or clear the search.',
          }),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--secondary',
              onClick: () => {
                state.query = '';
                searchInput.value = '';
                renderResults();
                searchInput.focus();
              },
            },
            'Clear search'
          ),
        ])
      );
      return;
    }

    const grid = el(
      'div',
      { className: 'deck-grid' },
      sorted.map((deck) =>
        createDeckCard({
          deck,
          cardCount: counts.get(deck.id) ?? 0,
          progress: progressByDeck.get(deck.id),
          onEdit: context.onEditDeck,
          onDelete: context.onDeleteDeck,
        })
      )
    );

    results.replaceChildren(
      el('p', {
        className: 'collection-summary',
        text: `${plural(sorted.length, 'deck')} · ${plural(totalCards, 'card')}`,
      }),
      grid,
      el('p', {
        className: 'progress-line',
        text: `Study progress · ${formatProgress(overallProgress)}`,
      })
    );
  }

  const searchInput = el('input', {
    id: 'deck-search',
    className: 'input deck-toolbar__search',
    type: 'search',
    placeholder: 'Search decks by title',
    'aria-label': 'Search decks by title',
    autocomplete: 'off',
    onInput: (event) => {
      state.query = event.target.value;
      renderResults();
    },
  });

  const sortSelect = el(
    'select',
    {
      id: 'deck-sort',
      className: 'input deck-toolbar__sort',
      'aria-label': 'Sort decks',
      onChange: (event) => {
        state.sort = event.target.value;
        renderResults();
      },
    },
    SORT_OPTIONS.map((option) =>
      el('option', {
        value: option.value,
        text: option.label,
        selected: option.value === state.sort || undefined,
      })
    )
  );

  const toolbar = el('div', { className: 'deck-toolbar' }, [searchInput, sortSelect]);
  toolbar.hidden = allDecks.length === 0;

  renderResults();
  return el('div', { className: 'page' }, [header, toolbar, results]);
}

export function renderDashboard(container, context) {
  container.replaceChildren(
    renderDeckList({
      heading: 'Your decks',
      caption: 'Recently edited first.',
      defaultSort: 'updated',
      context,
    })
  );
}

export function renderDecksPage(container, context) {
  container.replaceChildren(
    renderDeckList({
      heading: 'All decks',
      caption: 'Find a deck by name or sort it your way.',
      defaultSort: 'title',
      context,
    })
  );
}

export function renderNotFound(container) {
  container.replaceChildren(
    el('div', { className: 'page' }, [
      el('section', { className: 'empty-state', 'aria-labelledby': 'not-found-title' }, [
        el('h1', { id: 'not-found-title', className: 'empty-state__title', text: 'Page not found' }),
        el('p', {
          className: 'empty-state__text',
          text: 'That address does not match a page in Recall.',
        }),
        el('a', { className: 'btn btn--primary', href: '#/' }, 'Go to dashboard'),
      ]),
    ])
  );
}
