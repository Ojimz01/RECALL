/**
 * Pure card normalisation shared by the deck and card repositories.
 * Keeps derived card counts and card listings consistent for corrupt storage.
 */

import { createCard } from '../models/card.js';
import { validateCardSide } from '../utils/validation.js';

export function normalizeCard(record, validDeckIds) {
  if (!record || typeof record !== 'object') return null;
  if (typeof record.id !== 'string' || !record.id.trim()) return null;
  if (typeof record.deckId !== 'string' || !validDeckIds.has(record.deckId)) return null;
  if (!validateCardSide(record.front, 'Front').valid) return null;
  if (!validateCardSide(record.back, 'Back').valid) return null;

  const createdAt =
    typeof record.createdAt === 'string' && !Number.isNaN(Date.parse(record.createdAt))
      ? record.createdAt
      : new Date().toISOString();

  return createCard({
    id: record.id,
    deckId: record.deckId,
    front: record.front.trim(),
    back: record.back.trim(),
    createdAt,
    updatedAt:
      typeof record.updatedAt === 'string' && !Number.isNaN(Date.parse(record.updatedAt))
        ? record.updatedAt
        : createdAt,
  });
}

/** @returns {Array<object>} Unique, valid cards from an untrusted raw array. */
export function sanitizeCards(raw, validDeckIds) {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set();
  const cards = [];
  for (const entry of raw) {
    const card = normalizeCard(entry, validDeckIds);
    if (!card || seenIds.has(card.id)) continue;
    seenIds.add(card.id);
    cards.push(card);
  }
  return cards;
}
