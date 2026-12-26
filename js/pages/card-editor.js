/**
 * Card manager page for a single deck.
 * Lists every card with its front and back, and provides create, edit and
 * delete actions through callbacks supplied by the application shell.
 */

import { createCardItem } from '../components/card-item.js';
import { el } from '../utils/dom.js';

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

export function renderCardEditor(container, { deckId, ...context }) {
  const deck = context.getDeckById(deckId);
  if (!deck) {
    missingDeck(container);
    return;
  }

  const deckUrl = `#/decks/${encodeURIComponent(deck.id)}`;
  const studyUrl = `#/decks/${encodeURIComponent(deck.id)}/study`;
  const cards = context.getCardsByDeck(deck.id);
  const progress = context.getProgress({ deckId: deck.id });

  const actions = el('div', { className: 'page-actions' }, [
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn--primary card-editor__add-card',
        onClick: () => context.onNewCard(deck),
      },
      '+ Add flashcard'
    ),
    cards.length > 0
      ? el('a', { className: 'btn btn--secondary', href: studyUrl }, 'Start studying')
      : null,
  ]);

  const content =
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
      : el(
          'div',
          { className: 'card-list' },
          cards.map((card, index) =>
            createCardItem({
              card,
              deckTitle: deck.title,
              number: index + 1,
              onEdit: (selected) => context.onEditCard(deck, selected),
              onDelete: (selected) => context.onDeleteCard(deck, selected),
            })
          )
        );

  container.replaceChildren(
    el('div', { className: 'page' }, [
      el('a', { className: 'back-link', href: deckUrl }, deck.title),
      el('div', { className: 'page__header card-editor__header' }, [
        el('div', {}, [
          el('h1', { className: 'page__title', text: 'Cards' }),
          el('p', {
            className: 'page__summary',
            text: `${cards.length} ${cards.length === 1 ? 'card' : 'cards'} in ${deck.title}`,
          }),
        ]),
        actions,
      ]),
      el('p', {
        className: 'progress-line',
        text: `Study progress · ${progress.cardsStudied} studied · ${progress.remembered} remembered · ${progress.reviewAgain} review again`,
      }),
      content,
    ])
  );
}
