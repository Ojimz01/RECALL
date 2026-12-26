/**
 * Study flashcard component.
 *
 * A single native button flips between front and back; text is inserted with
 * textContent and rendered with `white-space: pre-wrap` so line breaks survive.
 * Flipping is purely visual — it never records a study result.
 */

import { el } from '../utils/dom.js';

export function createFlashcard({ front = '', back = '', revealed = false, onFlip } = {}) {
  const label = el('span', { className: 'flashcard__label' });
  const text = el('span', { className: 'flashcard__text' });

  const element = el(
    'button',
    {
      type: 'button',
      className: 'flashcard',
      'aria-pressed': String(revealed),
      onClick: () => onFlip?.(),
    },
    [label, text]
  );

  function update({ front: nextFront = front, back: nextBack = back, revealed: nextRevealed = revealed } = {}) {
    label.textContent = nextRevealed ? 'Back' : 'Front';
    text.textContent = nextRevealed ? nextBack : nextFront;
    element.classList.toggle('is-revealed', nextRevealed);
    element.setAttribute('aria-pressed', String(nextRevealed));
  }

  update({ front, back, revealed });
  return { element, update };
}
