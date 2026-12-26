/**
 * Session summary view.
 *
 * Reports only what happened in the session plus the deck's cumulative study
 * progress derived from valid records. No percentages or mastery claims.
 */

import { el } from '../utils/dom.js';
import { STUDY_RATINGS } from '../utils/validation.js';

export function createSessionSummary({
  deck,
  deckUrl,
  ratedCount,
  remembered,
  reviewAgain,
  unrated,
  totalCards,
  progress,
  onStudyAgain,
  onShuffledAgain,
}) {
  const heading = el('h1', {
    id: 'summary-title',
    className: 'page__title',
    text: 'Session finished',
    tabindex: '-1',
  });

  const sentence =
    ratedCount === 0
      ? 'No cards were rated in this session.'
      : `You rated ${ratedCount} of ${totalCards} cards: ${remembered} remembered, ${reviewAgain} review again.`;

  return el('section', { className: 'study-summary', 'aria-labelledby': 'summary-title' }, [
    heading,
    el('p', { className: 'study-summary__lead', text: sentence }),
    unrated > 0
      ? el('p', {
          className: 'study-summary__note',
          text: `${unrated} ${unrated === 1 ? 'card was' : 'cards were'} left unrated.`,
        })
      : null,
    el('p', {
      className: 'progress-line progress-line--detail',
      text: `In this deck: ${progress.cardsStudied} studied · ${progress.remembered} remembered · ${progress.reviewAgain} review again`,
    }),
    el('div', { className: 'study-actions' }, [
      el('a', { className: 'btn btn--primary', href: deckUrl }, `Back to ${deck.title}`),
      el('button', { type: 'button', className: 'btn btn--secondary', onClick: onStudyAgain }, 'Study again'),
      el(
        'button',
        { type: 'button', className: 'btn btn--secondary', onClick: onShuffledAgain },
        'Shuffle and study again'
      ),
    ]),
  ]);
}

export function summarizeResults(results) {
  let remembered = 0;
  let reviewAgain = 0;
  for (const entry of results.values()) {
    if (entry.rating === STUDY_RATINGS.REMEMBERED) remembered += 1;
    else reviewAgain += 1;
  }
  return { ratedCount: results.size, remembered, reviewAgain };
}
