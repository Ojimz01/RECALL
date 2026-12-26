/**
 * Deck details page.
 * Shows one deck's description, progress and actions, with a short preview of
 * its cards and a link to the full card manager.
 */

import { el } from '../utils/dom.js';
import { formatDate } from '../utils/helpers.js';

function missingDeck(container) {
  container.replaceChildren(
    el('div', { className: 'page' }, [
      el('a', { className: 'back-link', href: '#/decks' }, 'Back to decks'),
      el('section', { className: 'empty-state', 'aria-labelledby': 'missing-deck-title' }, [
        el('h1', {
          id: 'missing-deck-title',
          className: 'empty-state__title',
          text: 'Deck not found',
        }),
        el('p', {
          className: 'empty-state__text',
          text: 'It may have been deleted, or the link is no longer valid.',
        }),
      ]),
    ])
  );
}

export function renderDeckDetails(container, { deckId, ...context }) {
  const deck = context.getDeckById(deckId);
  if (!deck) {
    missingDeck(container);
    return;
  }

  const cardsUrl = `#/decks/${encodeURIComponent(deck.id)}/cards`;
  const studyUrl = `#/decks/${encodeURIComponent(deck.id)}/study`;
  const cardCount = context.getCardCountsByDeck().get(deck.id) ?? 0;
  const progress = context.getProgress({ deckId: deck.id });
  const cards = context.getCardsByDeck(deck.id);
  const createdText = formatDate(deck.createdAt);
  const updatedText = formatDate(deck.updatedAt);
  const facts = [
    `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`,
    createdText ? `Created ${createdText}` : null,
    updatedText ? `Edited ${updatedText}` : null,
  ].filter(Boolean);

  const actions = el('div', { className: 'deck-detail__actions' }, [
    cardCount > 0
      ? el('a', { className: 'btn btn--primary', href: studyUrl }, 'Start studying')
      : null,
    el('a', { className: 'btn btn--secondary', href: cardsUrl },
      cardCount > 0 ? 'Manage flashcards' : 'Add flashcards'
    ),
    el(
      'button',
      { type: 'button', className: 'btn btn--secondary', onClick: () => context.onEditDeck(deck) },
      'Edit deck'
    ),
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn--ghost-danger',
        onClick: () => context.onDeleteDeck(deck),
      },
      'Delete'
    ),
  ]);

  const cardPreview =
    cards.length === 0
      ? el('section', { className: 'empty-state', 'aria-labelledby': 'no-cards-title' }, [
          el('h2', {
            id: 'no-cards-title',
            className: 'empty-state__title',
            text: 'No cards yet',
          }),
          el('p', {
            className: 'empty-state__text',
            text: 'Add a question or term on the front and an answer or explanation on the back. Line breaks are kept. Once you have one card, you can start studying.',
          }),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--primary',
              onClick: () => context.onNewCard(deck),
            },
            'Add your first flashcard'
          ),
        ])
      : el('section', { className: 'deck-preview', 'aria-labelledby': 'deck-preview-title' }, [
          el('div', { className: 'deck-preview__heading' }, [
            el('h2', { id: 'deck-preview-title', className: 'section-title', text: 'Cards' }),
            el('a', { className: 'text-link', href: cardsUrl },
              cards.length > 3 ? `View all ${cards.length} cards` : 'Manage cards'
            ),
          ]),
          el(
            'ul',
            { className: 'deck-preview__list' },
            cards.slice(0, 3).map((card) =>
              el('li', { className: 'deck-preview__item', text: card.front.split('\n')[0] })
            )
          ),
        ]);

  container.replaceChildren(
    el('div', { className: 'page' }, [
      el('a', { className: 'back-link', href: '#/decks' }, 'All decks'),
      el('section', { className: 'deck-detail', 'aria-labelledby': 'deck-detail-title' }, [
        el('div', { className: 'deck-detail__header' }, [
          el('h1', { id: 'deck-detail-title', className: 'page__title', text: deck.title }),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--primary',
              onClick: () => context.onNewCard(deck),
            },
            'Add flashcard'
          ),
        ]),
        deck.description
          ? el('p', { className: 'deck-detail__description', text: deck.description })
          : null,
        el('p', { className: 'deck-detail__facts', text: facts.join(' · ') }),
        el('p', {
          className: 'progress-line progress-line--detail',
          text: `Study progress · ${progress.cardsStudied} studied · ${progress.remembered} remembered · ${progress.reviewAgain} review again`,
        }),
        actions,
        cardPreview,
      ]),
    ])
  );
}
