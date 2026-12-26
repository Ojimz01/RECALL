/**
 * Deck card component.
 * Shows the deck title, optional description, card count and actions.
 */

import { el, createIcon } from '../utils/dom.js';
import { formatDate } from '../utils/helpers.js';

export function createDeckCard({ deck, cardCount = 0, progress = null, onEdit, onDelete } = {}) {
  const titleLink = el('a', {
    className: 'deck-card__title',
    href: `#/decks/${encodeURIComponent(deck.id)}`,
    text: deck.title,
  });

  const editButton = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn deck-card__action',
      'aria-label': `Edit ${deck.title}`,
      title: 'Edit deck',
      onClick: () => onEdit?.(deck),
    },
    [createIcon('pencil')]
  );

  const deleteButton = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn deck-card__action deck-card__action--danger',
      'aria-label': `Delete ${deck.title}`,
      title: 'Delete deck',
      onClick: () => onDelete?.(deck),
    },
    [createIcon('trash')]
  );

  const updatedText = formatDate(deck.updatedAt);

  return el(
    'article',
    { className: 'deck-card', 'data-deck-id': deck.id },
    [
      el('div', { className: 'deck-card__heading' }, [
        el('h3', {}, titleLink),
        el('div', { className: 'deck-card__actions' }, [editButton, deleteButton]),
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
    ]
  );
}
