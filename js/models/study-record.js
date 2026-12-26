/**
 * Study record data shape (one reviewed card attempt).
 * Models are pure factories: no storage access, no DOM access.
 */

import { generateId } from '../utils/helpers.js';

export function createStudyRecord({
  id = generateId('review'),
  deckId,
  cardId,
  rating = 'again',
  reviewedAt = new Date().toISOString(),
} = {}) {
  return {
    id,
    deckId: deckId ?? '',
    cardId: cardId ?? '',
    rating,
    reviewedAt,
  };
}
