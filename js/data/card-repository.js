/**
 * Flashcard repository — the only module that reads/writes card data.
 *
 * Responsibilities:
 * - Sanitise malformed LocalStorage card rows and drop cards with unknown decks.
 * - Enforce front/back validation and deck ownership on create, edit and delete.
 * - Assign unique IDs via the pure `createCard` model factory.
 * - Clean up study records when a card is deleted.
 *
 * This module has no DOM access. Pages and components receive plain data.
 */

import { STORAGE_KEYS, readJSON, writeJSON, filterJSONArray } from './storage.js';
import { getDeckIds, touchDeck } from './deck-repository.js';
import { createCard } from '../models/card.js';
import { sanitizeCards } from './card-schema.js';
import { generateId } from '../utils/helpers.js';
import { validateCardSide } from '../utils/validation.js';

const SAVE_ERROR = 'Could not save your changes. Check that browser storage is available.';

function generateUniqueCardId(existingCards) {
  const ids = new Set(existingCards.map((card) => card.id));
  let id = generateId('card');
  while (ids.has(id)) id = generateId('card');
  return id;
}

function validateCardFields({ front, back }) {
  const frontResult = validateCardSide(front, 'Front');
  if (!frontResult.valid) return { valid: false, field: 'front', error: frontResult.error };
  const backResult = validateCardSide(back, 'Back');
  if (!backResult.valid) return { valid: false, field: 'back', error: backResult.error };
  return { valid: true, field: null, error: null };
}

/** @returns {Array<object>} Valid cards; corrupt or orphaned entries are ignored. */
export function getCards() {
  return sanitizeCards(readJSON(STORAGE_KEYS.cards, []), getDeckIds());
}

/** @returns {Array<object>} Cards belonging to one deck, in creation order. */
export function getCardsByDeck(deckId) {
  if (typeof deckId !== 'string' || !deckId) return [];
  return getCards().filter((card) => card.deckId === deckId);
}

/** @returns {object|null} */
export function getCardById(id, deckId = null) {
  if (typeof id !== 'string' || !id) return null;
  return (
    getCards().find((card) => card.id === id && (deckId === null || card.deckId === deckId)) ??
    null
  );
}

/**
 * Create and persist a card inside an existing deck.
 * @returns {{ ok: boolean, card?: object, field?: string, error?: string }}
 */
export function addCard({ deckId, front, back } = {}) {
  if (!getDeckIds().has(deckId)) {
    return { ok: false, error: 'This deck no longer exists.' };
  }

  const validation = validateCardFields({ front, back });
  if (!validation.valid) return { ok: false, field: validation.field, error: validation.error };

  const cards = getCards();
  const card = createCard({
    id: generateUniqueCardId(cards),
    deckId,
    front: front.trim(),
    back: back.trim(),
  });

  if (!writeJSON(STORAGE_KEYS.cards, [...cards, card])) {
    return { ok: false, error: SAVE_ERROR };
  }
  touchDeck(deckId);
  return { ok: true, card };
}

/**
 * Update a card. `deckId`, when supplied, must match the card's current deck so
 * a card can never be silently moved or edited from an unrelated deck view.
 * @returns {{ ok: boolean, card?: object, field?: string, error?: string }}
 */
export function updateCard(id, { deckId = null, front, back } = {}) {
  const cards = getCards();
  const index = cards.findIndex((card) => card.id === id);
  if (index === -1) return { ok: false, error: 'This card no longer exists.' };
  if (deckId !== null && cards[index].deckId !== deckId) {
    return { ok: false, error: 'This card belongs to a different deck.' };
  }
  if (!getDeckIds().has(cards[index].deckId)) {
    return { ok: false, error: 'This deck no longer exists.' };
  }

  const validation = validateCardFields({ front, back });
  if (!validation.valid) return { ok: false, field: validation.field, error: validation.error };

  const updated = createCard({
    id,
    deckId: cards[index].deckId,
    front: front.trim(),
    back: back.trim(),
    createdAt: cards[index].createdAt,
    updatedAt: new Date().toISOString(),
  });

  const nextCards = cards.slice();
  nextCards[index] = updated;
  if (!writeJSON(STORAGE_KEYS.cards, nextCards)) {
    return { ok: false, error: SAVE_ERROR };
  }
  touchDeck(updated.deckId);
  return { ok: true, card: updated };
}

/**
 * Delete one card and its study records. `deckId`, when supplied, is checked
 * against the card's real deck before anything is removed.
 * @returns {{ ok: boolean, error?: string }}
 */
export function deleteCard(id, { deckId = null } = {}) {
  const cards = getCards();
  const card = cards.find((entry) => entry.id === id);
  if (!card) return { ok: false, error: 'This card no longer exists.' };
  if (deckId !== null && card.deckId !== deckId) {
    return { ok: false, error: 'This card belongs to a different deck.' };
  }

  if (!writeJSON(STORAGE_KEYS.cards, cards.filter((entry) => entry.id !== id))) {
    return { ok: false, error: SAVE_ERROR };
  }
  filterJSONArray(STORAGE_KEYS.studyRecords, (record) => !(record && record.cardId === id));
  touchDeck(card.deckId);
  return { ok: true };
}
