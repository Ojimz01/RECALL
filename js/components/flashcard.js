/**
 * Study flashcard component.
 *
 * A native button flips between two safely-rendered faces. Both faces occupy
 * the same fixed card surface so long text can scroll without resizing it.
 */

import { el } from '../utils/dom.js';

export function createFlashcard({
  front = '',
  back = '',
  revealed = false,
  number = 1,
  deckTitle = '',
  onFlip,
} = {}) {
  const frontLabel = el('span', { className: 'flashcard__label', text: 'Question' });
  const frontNumber = el('span', { className: 'flashcard__number' });
  const frontText = el('span', { className: 'flashcard__text' });
  const backLabel = el('span', { className: 'flashcard__label', text: 'Answer' });
  const backNumber = el('span', { className: 'flashcard__number' });
  const backText = el('span', { className: 'flashcard__text flashcard__text--answer' });
  const frontDeck = el('span', { className: 'flashcard__deck' });
  const backDeck = el('span', { className: 'flashcard__deck' });

  const frontFace = el(
    'span',
    { className: 'flashcard__face flashcard__face--front', 'aria-hidden': String(revealed) },
    [
      el('span', { className: 'flashcard__topline' }, [
        frontLabel,
        frontNumber,
      ]),
      el('span', { className: 'flashcard__content' }, frontText),
      el('span', { className: 'flashcard__footer' }, [
        frontDeck,
        el('span', { className: 'flashcard__hint', text: 'Tap to reveal' }),
      ]),
    ]
  );
  const backFace = el(
    'span',
    { className: 'flashcard__face flashcard__face--back', 'aria-hidden': String(!revealed) },
    [
      el('span', { className: 'flashcard__topline' }, [
        backLabel,
        backNumber,
      ]),
      el('span', { className: 'flashcard__content' }, backText),
      el('span', { className: 'flashcard__footer' }, [
        backDeck,
        el('span', { className: 'flashcard__hint', text: 'Tap to see question' }),
      ]),
    ]
  );

  const inner = el('span', { className: 'flashcard__inner' }, [frontFace, backFace]);
  const element = el(
    'button',
    {
      type: 'button',
      className: 'flashcard',
      'aria-pressed': String(revealed),
      'aria-label': revealed ? 'Show question' : 'Show answer',
      onClick: () => onFlip?.(),
    },
    inner
  );

  function update({
    front: nextFront = front,
    back: nextBack = back,
    revealed: nextRevealed = revealed,
    number: nextNumber = number,
    deckTitle: nextDeckTitle = deckTitle,
  } = {}) {
    front = nextFront;
    back = nextBack;
    revealed = nextRevealed;
    number = nextNumber;
    deckTitle = nextDeckTitle;
    const formattedNumber = String(number).padStart(2, '0');

    frontText.textContent = front;
    backText.textContent = back;
    frontNumber.textContent = formattedNumber;
    backNumber.textContent = formattedNumber;
    frontDeck.textContent = deckTitle;
    backDeck.textContent = deckTitle;
    element.classList.toggle('is-revealed', revealed);
    element.setAttribute('aria-pressed', String(revealed));
    element.setAttribute('aria-label', revealed ? 'Show question' : 'Show answer');
    frontFace.setAttribute('aria-hidden', String(revealed));
    backFace.setAttribute('aria-hidden', String(!revealed));
  }

  update({ front, back, revealed, number, deckTitle });
  return { element, update };
}
