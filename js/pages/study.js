/**
 * Study session page.
 *
 * One card at a time: flip to reveal, move previous/next, shuffle the order,
 * and rate Remembered or Review again. Flipping and navigating never record a
 * result; only an explicit rating does, and changing a rating updates that
 * card's existing record rather than creating duplicates.
 */

import { createFlashcard } from '../components/flashcard.js';
import { createSessionSummary, summarizeResults } from './summary.js';
import { el } from '../utils/dom.js';
import { STUDY_RATINGS } from '../utils/validation.js';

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

function emptyDeck(container, deck) {
  const cardsUrl = `#/decks/${encodeURIComponent(deck.id)}/cards`;
  container.replaceChildren(
    el('div', { className: 'page', dataset: { page: 'study' } }, [
      el('a', { className: 'back-link', href: `#/decks/${encodeURIComponent(deck.id)}` }, deck.title),
      el('section', { className: 'empty-state', 'aria-labelledby': 'study-empty-title' }, [
        el('h1', { id: 'study-empty-title', className: 'empty-state__title', text: 'Nothing to study yet' }),
        el('p', {
          className: 'empty-state__text',
          text: `Add at least one card to ${deck.title} before starting a session.`,
        }),
        el('a', { className: 'btn btn--primary', href: cardsUrl }, 'Add a card'),
      ]),
    ])
  );
}

function shuffle(cards) {
  const copy = cards.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function renderStudy(container, { deckId, ...context }) {
  const deck = context.getDeckById(deckId);
  if (!deck) {
    missingDeck(container);
    return;
  }
  const sourceCards = context.getCardsByDeck(deck.id);
  if (sourceCards.length === 0) {
    emptyDeck(container, deck);
    return;
  }

  let order = sourceCards.slice();
  let index = 0;
  let revealed = false;
  let shuffled = false;
  let finished = false;
  let errorMessage = '';
  const results = new Map(); // cardId -> { rating, recordId }

  const deckUrl = `#/decks/${encodeURIComponent(deck.id)}`;
  const backLink = el('a', { className: 'back-link', href: deckUrl }, `Back to ${deck.title}`);
  const phase = el('div', { className: 'study-phase' });
  const page = el('div', { className: 'page page--study', dataset: { page: 'study' } }, [
    backLink,
    phase,
  ]);
  container.replaceChildren(page);

  function renderSummary() {
    const ratings = summarizeResults(results);
    const progress = context.getProgress({ deckId: deck.id });
    const summary = createSessionSummary({
      deck,
      deckUrl,
      ratedCount: ratings.ratedCount,
      remembered: ratings.remembered,
      reviewAgain: ratings.reviewAgain,
      unrated: order.length - ratings.ratedCount,
      totalCards: order.length,
      progress,
      onStudyAgain: () => startSession(false),
      onShuffledAgain: () => startSession(true),
    });
    phase.replaceChildren(summary);
    summary.querySelector('#summary-title')?.focus();
  }

  function startSession(withShuffle) {
    order = withShuffle ? shuffle(sourceCards) : sourceCards.slice();
    index = 0;
    revealed = false;
    shuffled = withShuffle;
    finished = false;
    errorMessage = '';
    results.clear();
    renderSession();
  }

  function renderSession() {
    if (finished) {
      renderSummary();
      return;
    }

    const card = order[index];
    const flashcard = createFlashcard({
      front: card.front,
      back: card.back,
      revealed,
      number: index + 1,
      deckTitle: deck.title,
      onFlip: flipCard,
    });

    const shuffleButton = el(
      'button',
      {
        type: 'button',
        className: 'btn btn--secondary study__shuffle',
        'aria-pressed': String(shuffled),
        onClick: () => {
          // Keep the current card in view so a shuffle never loses the user's place.
          const currentCardId = order[index]?.id;
          order = shuffle(order);
          index = Math.max(0, order.findIndex((card) => card.id === currentCardId));
          shuffled = true;
          errorMessage = '';
          renderSession();
          page.querySelector('.flashcard')?.focus();
        },
      },
      'Shuffle order'
    );

    const controls = el('div', { className: 'study-controls' });

    function flipCard() {
      revealed = !revealed;
      errorMessage = '';
      flashcard.update({ revealed });
      renderControls();
    }

    function renderControls() {
      const status = results.get(card.id);
      const rememberedButton = el(
        'button',
        {
          type: 'button',
          className: `btn study__rate${status?.rating === STUDY_RATINGS.REMEMBERED ? ' is-selected' : ''}`,
          'aria-pressed': String(status?.rating === STUDY_RATINGS.REMEMBERED),
          onClick: () => rate(STUDY_RATINGS.REMEMBERED),
        },
        'Remembered'
      );

      const againButton = el(
        'button',
        {
          type: 'button',
          className: `btn study__rate study__rate--again${status?.rating === STUDY_RATINGS.AGAIN ? ' is-selected' : ''}`,
          'aria-pressed': String(status?.rating === STUDY_RATINGS.AGAIN),
          onClick: () => rate(STUDY_RATINGS.AGAIN),
        },
        'Review again'
      );

      const ratingArea = revealed
        ? el('div', { className: 'study__rating' }, [
            el('p', { className: 'study__prompt', text: 'How did that go?' }),
            el('div', { className: 'study__rating-buttons' }, [rememberedButton, againButton]),
            status
              ? el('p', {
                  className: 'study__status',
                  text:
                    status.rating === STUDY_RATINGS.REMEMBERED
                      ? 'Marked Remembered. You can change it before moving on.'
                      : 'Marked Review again. You can change it before moving on.',
                })
              : null,
            errorMessage ? el('p', { className: 'form-error', role: 'alert', text: errorMessage }) : null,
          ])
        : el('p', {
            className: 'study__hint',
            text: 'Tap the card, choose Flip card or press Space when focused.',
          });

      controls.replaceChildren(
        el('div', { className: 'study__flip-row' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--primary study__flip',
              onClick: flipCard,
            },
            revealed ? 'Show question' : 'Flip card'
          ),
        ]),
        ratingArea,
        el('div', { className: 'study__navigation' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--secondary',
              disabled: index === 0 || undefined,
              onClick: () => goTo(index - 1),
            },
            'Previous'
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--secondary',
              disabled: index === order.length - 1 || undefined,
              onClick: () => goTo(index + 1),
            },
            'Next'
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--ghost',
              onClick: () => {
                finished = true;
                renderSummary();
              },
            },
            'Finish session'
          ),
        ])
      );
    }

    function goTo(nextIndex) {
      if (nextIndex < 0 || nextIndex >= order.length) return;
      index = nextIndex;
      revealed = false;
      errorMessage = '';
      renderSession();
      page.querySelector('.flashcard')?.focus();
    }

    function rate(rating) {
      errorMessage = '';
      const existing = results.get(card.id);
      const response = context.onRateCard({
        deckId: deck.id,
        cardId: card.id,
        rating,
        recordId: existing?.recordId ?? null,
      });
      if (!response?.ok) {
        errorMessage = response?.error ?? 'Could not save your rating.';
        renderControls();
        return;
      }
      results.set(card.id, { rating, recordId: response.record.id });
      renderControls();
    }

    phase.replaceChildren(
      el('div', { className: 'study__header' }, [
        el('div', {}, [
          el('h1', { className: 'page__title study__title', text: deck.title }),
          el('p', {
            className: 'study__position',
            'aria-live': 'polite',
            text: `Card ${index + 1} of ${order.length}${shuffled ? ' · Shuffled' : ''}`,
          }),
        ]),
        shuffleButton,
      ]),
      el(
        'div',
        {
          className: 'study__progress',
          role: 'progressbar',
          'aria-label': 'Study session progress',
          'aria-valuemin': '1',
          'aria-valuemax': String(order.length),
          'aria-valuenow': String(index + 1),
          'aria-valuetext': `Card ${index + 1} of ${order.length}`,
        },
        el('span', {
          className: 'study__progress-fill',
          style: `width: ${((index + 1) / order.length) * 100}%`,
        })
      ),
      el('div', { className: 'study__stage' }, [flashcard.element]),
      controls
    );
    renderControls();
  }

  function onKeyDown(event) {
    if (!page.isConnected) {
      document.removeEventListener('keydown', onKeyDown);
      return;
    }
    if (phase.closest('[data-page="study"]') !== page) return;
    if (finished) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) return;
    if (document.querySelector('dialog[open]')) return;

    if (event.key === ' ' || event.key === 'Enter') {
      // Focused buttons/links handle Space/Enter natively; avoid flipping twice.
      if (event.target?.closest?.('button, a, input, textarea, select')) return;
      event.preventDefault();
      phase.querySelector('.flashcard')?.click();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      index -= 1;
      revealed = false;
      errorMessage = '';
      renderSession();
      page.querySelector('.flashcard')?.focus();
    } else if (event.key === 'ArrowRight' && index < order.length - 1) {
      event.preventDefault();
      index += 1;
      revealed = false;
      errorMessage = '';
      renderSession();
      page.querySelector('.flashcard')?.focus();
    }
  }

  document.addEventListener('keydown', onKeyDown);
  renderSession();
  return () => document.removeEventListener('keydown', onKeyDown);
}
