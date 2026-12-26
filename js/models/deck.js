/**
 * Deck data shape.
 * Models are pure factories: no storage access, no DOM access.
 */

import { generateId } from '../utils/helpers.js';

export function createDeck({
  id = generateId('deck'),
  title,
  description = '',
  createdAt = new Date().toISOString(),
  updatedAt = null,
} = {}) {
  return {
    id,
    title: typeof title === 'string' ? title.trim() : '',
    description: typeof description === 'string' ? description.trim() : '',
    createdAt,
    updatedAt: updatedAt ?? createdAt,
  };
}
