/**
 * Single card row in the deck's card list.
 * Shows both sides with line breaks intact and deck-scoped,
 * clearly labelled edit/delete actions.
 */

import { el, createIcon } from '../utils/dom.js';

export function createCardItem({ card, deckTitle, number, onEdit, onDelete } = {}) {
  const label = `Card ${number} in ${deckTitle}`;

  const editButton = el(
    'button',
    {
      type: 'button',
      className: 'action-btn card-item__action',
      'aria-label': `Edit ${label}`,
      title: `Edit ${label}`,
      onClick: () => onEdit?.(card),
    },
    [createIcon('pencil'), el('span', { text: 'Edit card' })]
  );

  const deleteButton = el(
    'button',
    {
      type: 'button',
      className: 'action-btn action-btn--danger card-item__action',
      'aria-label': `Delete ${label}`,
      title: `Delete ${label}`,
      onClick: () => onDelete?.(card),
    },
    [createIcon('trash'), el('span', { text: 'Delete card' })]
  );

  return el(
    'article',
    { className: 'card-item', 'data-card-id': card.id },
    [
      el('div', { className: 'card-item__heading' }, [
        el('span', { className: 'card-item__number', text: `Card ${number}` }),
        el('div', { className: 'card-item__actions' }, [editButton, deleteButton]),
      ]),
      el('div', { className: 'card-item__sides' }, [
        el('div', { className: 'card-item__side' }, [
          el('h3', { className: 'card-item__label', text: 'Front' }),
          el('p', { className: 'card-item__text', text: card.front }),
        ]),
        el('div', { className: 'card-item__side' }, [
          el('h3', { className: 'card-item__label', text: 'Back' }),
          el('p', { className: 'card-item__text', text: card.back }),
        ]),
      ]),
    ]
  );
}
