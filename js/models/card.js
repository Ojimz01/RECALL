/**
 * Flashcard data shape.
 * Models are pure factories: no storage access, no DOM access.
 */

import { generateId } from '../utils/helpers.js';

export function createCard({
  id = generateId('card'),
  deckId,
  front,
  back,
  createdAt = new Date().toISOString(),
  updatedAt = null,
} = {}) {
  return {
    id,
    deckId: deckId ?? '',
    front: typeof front === 'string' ? front.trim() : '',
    back: typeof back === 'string' ? back.trim() : '',
    createdAt,
    updatedAt: updatedAt ?? createdAt,
  };
}
