/**
 * Study record repository — the only module that reads/writes study records.
 *
 * Records follow the `createStudyRecord` model: unique ID, deckId, cardId,
 * rating ('remembered' or 'again') and reviewedAt timestamp.
 * Invalid or orphaned records are ignored so progress is always derived from
 * valid references to existing decks and cards.
 *
 * This module has no DOM access.
 */

import { STORAGE_KEYS, readJSON, writeJSON } from './storage.js';
import { getDeckIds } from './deck-repository.js';
import { getCards } from './card-repository.js';
import { createStudyRecord } from '../models/study-record.js';
import { generateId } from '../utils/helpers.js';
import { STUDY_RATINGS, validateStudyRating } from '../utils/validation.js';

const SAVE_ERROR = 'Could not save your changes. Check that browser storage is available.';

function normalizeRecord(record, cardsById, validDeckIds) {
  if (!record || typeof record !== 'object') return null;
  if (typeof record.id !== 'string' || !record.id.trim()) return null;
  if (typeof record.deckId !== 'string' || !validDeckIds.has(record.deckId)) return null;
  if (typeof record.cardId !== 'string') return null;
  if (typeof record.reviewedAt !== 'string' || Number.isNaN(Date.parse(record.reviewedAt))) {
    return null;
  }

  const card = cardsById.get(record.cardId);
  if (!card || card.deckId !== record.deckId) return null;
  if (!validateStudyRating(record.rating).valid) return null;

  return createStudyRecord({
    id: record.id,
    deckId: record.deckId,
    cardId: record.cardId,
    rating: record.rating,
    reviewedAt: record.reviewedAt,
  });
}

function generateUniqueRecordId(existingRecords) {
  const ids = new Set(existingRecords.map((record) => record.id));
  let id = generateId('review');
  while (ids.has(id)) id = generateId('review');
  return id;
}

function isValidTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

/** @returns {Array<object>} Valid study records; corrupt or orphaned entries are ignored. */
export function getStudyRecords() {
  const raw = readJSON(STORAGE_KEYS.studyRecords, []);
  if (!Array.isArray(raw)) return [];

  const validDeckIds = getDeckIds();
  const cardsById = new Map(getCards().map((card) => [card.id, card]));
  const seenIds = new Set();
  const records = [];
  for (const entry of raw) {
    const record = normalizeRecord(entry, cardsById, validDeckIds);
    if (!record || seenIds.has(record.id)) continue;
    seenIds.add(record.id);
    records.push(record);
  }
  return records;
}

/**
 * Record one rated card.
 * @returns {{ ok: boolean, record?: object, error?: string }}
 */
export function createStudyResult({ deckId, cardId, rating } = {}) {
  if (!validateStudyRating(rating).valid) {
    return { ok: false, error: 'Choose Remembered or Review again.' };
  }

  const validDeckIds = getDeckIds();
  const card = getCards().find((entry) => entry.id === cardId);
  if (!validDeckIds.has(deckId) || !card || card.deckId !== deckId) {
    return { ok: false, error: 'This card is no longer available to study.' };
  }

  const records = getStudyRecords();
  const record = createStudyRecord({
    id: generateUniqueRecordId(records),
    deckId,
    cardId,
    rating,
    reviewedAt: new Date().toISOString(),
  });

  if (!writeJSON(STORAGE_KEYS.studyRecords, [...records, record])) {
    return { ok: false, error: SAVE_ERROR };
  }
  return { ok: true, record };
}

/**
 * Change the rating on an existing record instead of adding a duplicate row.
 * @returns {{ ok: boolean, record?: object, error?: string }}
 */
export function updateStudyResult(id, { rating } = {}) {
  if (!validateStudyRating(rating).valid) {
    return { ok: false, error: 'Choose Remembered or Review again.' };
  }

  const records = getStudyRecords();
  const index = records.findIndex((record) => record.id === id);
  if (index === -1) return { ok: false, error: 'This study record no longer exists.' };

  const updated = createStudyRecord({
    ...records[index],
    rating,
    reviewedAt: new Date().toISOString(),
  });

  const nextRecords = records.slice();
  nextRecords[index] = updated;
  if (!writeJSON(STORAGE_KEYS.studyRecords, nextRecords)) {
    return { ok: false, error: SAVE_ERROR };
  }
  return { ok: true, record: updated };
}

/**
 * Derive honest progress from valid records.
 * Counts use the most recent result per card so a card is never counted twice:
 * `cardsStudied` = distinct cards with a record,
 * `remembered` / `reviewAgain` = latest rating for those cards.
 * No percentages or mastery claims.
 */
export function getProgress({ deckId = null } = {}) {
  const latestByCard = new Map();
  let totalReviews = 0;

  for (const record of getStudyRecords()) {
    if (deckId !== null && record.deckId !== deckId) continue;
    totalReviews += 1;
    const previous = latestByCard.get(record.cardId);
    if (
      !previous ||
      Date.parse(record.reviewedAt) >= Date.parse(previous.reviewedAt)
    ) {
      latestByCard.set(record.cardId, record);
    }
  }

  let remembered = 0;
  let reviewAgain = 0;
  for (const record of latestByCard.values()) {
    if (record.rating === STUDY_RATINGS.REMEMBERED) remembered += 1;
    else reviewAgain += 1;
  }

  return {
    cardsStudied: latestByCard.size,
    remembered,
    reviewAgain,
    totalReviews,
  };
}

/** @returns {Map<string, { cardsStudied: number, remembered: number, reviewAgain: number }>} */
export function getProgressByDeck() {
  const byDeck = new Map();
  for (const deckId of getDeckIds()) {
    byDeck.set(deckId, getProgress({ deckId }));
  }
  return byDeck;
}
