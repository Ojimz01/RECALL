/**
 * Deck card component.
 * Shows the deck title, optional description, card count, progress and
 * clearly labelled add-cards, edit and delete actions.
 */

import { el, createIcon } from '../utils/dom.js';
import { formatDate } from '../utils/helpers.js';

export function createDeckCard({ deck, cardCount = 0, progress = null, onEdit, onDelete } = {}) {
  const titleLink = el('a', {
    className: 'deck-card__title',
    href: `#/decks/${encodeURIComponent(deck.id)}`,
    text: deck.title,
  });

  const addCardsLink = el(
    'a',
    {
      className: 'action-btn action-btn--primary deck-card__action deck-card__add-cards',
      href: `#/decks/${encodeURIComponent(deck.id)}/cards`,
      'aria-label': `Add cards to ${deck.title}`,
      title: `Add flashcards to ${deck.title}`,
    },
    [createIcon('plus'), el('span', { text: 'Add cards' })]
  );

  const editButton = el(
    'button',
    {
      type: 'button',
      className: 'action-btn deck-card__action',
      'aria-label': `Edit deck ${deck.title}`,
      title: `Edit ${deck.title}`,
      onClick: () => onEdit?.(deck),
    },
    [createIcon('pencil'), el('span', { text: 'Edit deck' })]
  );

  const deleteButton = el(
    'button',
    {
      type: 'button',
      className: 'action-btn action-btn--danger deck-card__action',
      'aria-label': `Delete deck ${deck.title}`,
      title: `Delete ${deck.title}`,
      onClick: () => onDelete?.(deck),
    },
    [createIcon('trash'), el('span', { text: 'Delete deck' })]
  );

  const updatedText = formatDate(deck.updatedAt);

  return el(
    'article',
    { className: 'deck-card', 'data-deck-id': deck.id },
    [
      el('div', { className: 'deck-card__heading' }, [
        el('h3', {}, titleLink),
      ]),
      deck.description
        ? el('p', { className: 'deck-card__description', text: deck.description })
        : null,
      el('div', { className: 'deck-card__meta' }, [
        el('span', {
          className: 'deck-card__count',
          text: `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`,
        }),
        updatedText
          ? el('span', { className: 'deck-card__date', text: `Edited ${updatedText}` })
          : null,
      ]),
      progress && progress.cardsStudied > 0
        ? el('p', {
            className: 'deck-card__progress',
            text: `${progress.cardsStudied} studied · ${progress.remembered} remembered · ${progress.reviewAgain} review again`,
          })
        : null,
      el('div', { className: 'deck-card__actions' }, [addCardsLink, editButton, deleteButton]),
    ]
  );
}
