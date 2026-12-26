/**
 * Deck repository — the only module that reads/writes deck data.
 *
 * Responsibilities:
 * - Sanitise malformed LocalStorage records into valid deck objects.
 * - Enforce validation and case-insensitive unique deck titles.
 * - Assign unique IDs via the pure `createDeck` model factory.
 * - Keep card counts and deck deletion cleanup consistent.
 *
 * This module has no DOM access. Pages and components receive plain data.
 */

import { STORAGE_KEYS, readJSON, writeJSON, filterJSONArray } from './storage.js';
import { createDeck } from '../models/deck.js';
import { sanitizeCards } from './card-schema.js';
import { generateId } from '../utils/helpers.js';
import {
  validateDeckTitle,
  validateDeckDescription,
} from '../utils/validation.js';

const SAVE_ERROR = 'Could not save your changes. Check that browser storage is available.';

function validTimestamp(value, fallback) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

function normalizeDeck(record) {
  if (!record || typeof record !== 'object') return null;
  if (typeof record.id !== 'string' || !record.id.trim()) return null;
  if (!validateDeckTitle(record.title).valid) return null;
  if (!validateDeckDescription(record.description).valid) return null;

  const createdAt = validTimestamp(record.createdAt, new Date().toISOString());
  return createDeck({
    id: record.id,
    title: record.title,
    description: typeof record.description === 'string' ? record.description : '',
    createdAt,
    updatedAt: validTimestamp(record.updatedAt, createdAt),
  });
}

function generateUniqueDeckId(existingDecks) {
  const ids = new Set(existingDecks.map((deck) => deck.id));
  let id = generateId('deck');
  while (ids.has(id)) id = generateId('deck');
  return id;
}

function validateDeckFields({ title, description }) {
  const titleResult = validateDeckTitle(title);
  if (!titleResult.valid) return { valid: false, field: 'title', error: titleResult.error };

  const descriptionResult = validateDeckDescription(description);
  if (!descriptionResult.valid) {
    return { valid: false, field: 'description', error: descriptionResult.error };
  }
  return { valid: true, field: null, error: null };
}

/** @returns {Array<object>} Valid decks, with corrupt/duplicate-id entries ignored. */
export function getDecks() {
  const raw = readJSON(STORAGE_KEYS.decks, []);
  if (!Array.isArray(raw)) return [];

  const seenIds = new Set();
  const seenTitles = new Set();
  const decks = [];
  for (const entry of raw) {
    const deck = normalizeDeck(entry);
    const titleKey = deck?.title.toLocaleLowerCase();
    if (!deck || seenIds.has(deck.id) || seenTitles.has(titleKey)) continue;
    seenIds.add(deck.id);
    seenTitles.add(titleKey);
    decks.push(deck);
  }
  return decks;
}

/** @returns {object|null} */
export function getDeckById(id) {
  if (typeof id !== 'string' || !id) return null;
  return getDecks().find((deck) => deck.id === id) ?? null;
}

/** @returns {Set<string>} IDs of all valid decks. */
export function getDeckIds() {
  return new Set(getDecks().map((deck) => deck.id));
}

/** @returns {Map<string, number>} Card count keyed by deckId, ignoring orphaned cards. */
export function getCardCountsByDeck() {
  const counts = new Map();
  for (const card of sanitizeCards(readJSON(STORAGE_KEYS.cards, []), getDeckIds())) {
    counts.set(card.deckId, (counts.get(card.deckId) ?? 0) + 1);
  }
  return counts;
}

/**
 * Refresh a deck's updated timestamp after its cards change.
 * Used by the card repository so "recently updated" stays accurate.
 * @returns {boolean}
 */
export function touchDeck(id) {
  const decks = getDecks();
  const index = decks.findIndex((deck) => deck.id === id);
  if (index === -1) return false;

  const next = decks.slice();
  next[index] = createDeck({
    ...decks[index],
    updatedAt: new Date().toISOString(),
  });
  return writeJSON(STORAGE_KEYS.decks, next);
}

function hasDuplicateTitle(title, decks, excludeId = null) {
  const candidate = title.trim().toLocaleLowerCase();
  return decks.some(
    (deck) => deck.id !== excludeId && deck.title.toLocaleLowerCase() === candidate
  );
}

/**
 * Create and persist a deck.
 * @returns {{ ok: boolean, deck?: object, field?: string, error?: string }}
 */
export function addDeck({ title, description = '' } = {}) {
  const validation = validateDeckFields({ title, description });
  if (!validation.valid) return { ok: false, field: validation.field, error: validation.error };

  const decks = getDecks();
  const cleanTitle = title.trim();
  if (hasDuplicateTitle(cleanTitle, decks)) {
    return {
      ok: false,
      field: 'title',
      error: `A deck named "${cleanTitle}" already exists.`,
    };
  }

  const deck = createDeck({
    id: generateUniqueDeckId(decks),
    title: cleanTitle,
    description: description.trim(),
  });

  if (!writeJSON(STORAGE_KEYS.decks, [...decks, deck])) {
    return { ok: false, error: SAVE_ERROR };
  }
  return { ok: true, deck };
}

/**
 * Update an existing deck, preserving its ID and creation date.
 * @returns {{ ok: boolean, deck?: object, field?: string, error?: string }}
 */
export function updateDeck(id, { title, description = '' } = {}) {
  const validation = validateDeckFields({ title, description });
  if (!validation.valid) return { ok: false, field: validation.field, error: validation.error };

  const decks = getDecks();
  const index = decks.findIndex((deck) => deck.id === id);
  if (index === -1) return { ok: false, error: 'This deck no longer exists.' };

  const cleanTitle = title.trim();
  if (hasDuplicateTitle(cleanTitle, decks, id)) {
    return {
      ok: false,
      field: 'title',
      error: `A deck named "${cleanTitle}" already exists.`,
    };
  }

  const updated = createDeck({
    id,
    title: cleanTitle,
    description: description.trim(),
    createdAt: decks[index].createdAt,
    updatedAt: new Date().toISOString(),
  });

  const nextDecks = decks.slice();
  nextDecks[index] = updated;
  if (!writeJSON(STORAGE_KEYS.decks, nextDecks)) {
    return { ok: false, error: SAVE_ERROR };
  }
  return { ok: true, deck: updated };
}

/** Delete a deck with its cards and study records. @returns {{ ok: boolean, error?: string }} */
export function deleteDeck(id) {
  const decks = getDecks();
  if (!decks.some((deck) => deck.id === id)) {
    return { ok: false, error: 'This deck no longer exists.' };
  }

  const remainingDecks = decks.filter((deck) => deck.id !== id);
  if (!writeJSON(STORAGE_KEYS.decks, remainingDecks)) {
    return { ok: false, error: SAVE_ERROR };
  }

  filterJSONArray(STORAGE_KEYS.cards, (card) => !(card && card.deckId === id));
  filterJSONArray(STORAGE_KEYS.studyRecords, (record) => !(record && record.deckId === id));

  return { ok: true };
}
