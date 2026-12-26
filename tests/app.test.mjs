/**
 * Recall data-layer and routing tests.
 * Run with: node --test tests/app.test.mjs
 * No dependencies: LocalStorage is stubbed in-process.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

function createStorageStub(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
    snapshot: () => Object.fromEntries(map),
  };
}

function installStorage(storage) {
  globalThis.localStorage = storage;
}

let storage;
let deckRepo;
let cardRepo;
let studyRepo;
let router;
let validation;

test.before(async () => {
  storage = createStorageStub();
  installStorage(storage);
  [deckRepo, cardRepo, studyRepo, router, validation] = await Promise.all([
    import('../js/data/deck-repository.js'),
    import('../js/data/card-repository.js'),
    import('../js/data/study-repository.js'),
    import('../js/router.js'),
    import('../js/utils/validation.js'),
  ]);
});

test.beforeEach(() => {
  storage.clear();
  storage.setItem('unrelated:keep', 'untouched');
});

test('hash router parses all application routes and rejects bad IDs', () => {
  assert.deepEqual(router.parseHash(''), { name: 'dashboard' });
  assert.deepEqual(router.parseHash('#/'), { name: 'dashboard' });
  assert.deepEqual(router.parseHash('#/decks'), { name: 'decks' });
  assert.deepEqual(router.parseHash('#/decks/deck_1'), {
    name: 'deck-details',
    deckId: 'deck_1',
  });
  assert.deepEqual(router.parseHash('#/decks/deck%201/cards'), {
    name: 'cards',
    deckId: 'deck 1',
  });
  assert.deepEqual(router.parseHash('#/decks/deck_1/study'), {
    name: 'study',
    deckId: 'deck_1',
  });
  assert.equal(router.parseHash('#/decks/deck_1/other').name, 'not-found');
  assert.equal(router.parseHash('#/nope').name, 'not-found');
  assert.equal(router.parseHash('#/decks/%E0%A4%A').name, 'not-found');
});

test('deck CRUD enforces unique titles, preserves IDs and unrelated keys', () => {
  const first = deckRepo.addDeck({ title: ' Biology ', description: 'Cells' });
  assert.equal(first.ok, true);
  assert.equal(first.deck.title, 'Biology');
  assert.match(first.deck.id, /^deck_/);

  const duplicate = deckRepo.addDeck({ title: 'biology' });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.field, 'title');

  assert.equal(deckRepo.addDeck({ title: '   ' }).ok, false);

  const second = deckRepo.addDeck({ title: 'History' });
  assert.equal(second.ok, true);
  assert.equal(deckRepo.getDecks().length, 2);

  const updated = deckRepo.updateDeck(first.deck.id, {
    title: 'Cell Biology',
    description: '',
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.deck.id, first.deck.id);
  assert.equal(updated.deck.createdAt, first.deck.createdAt);

  assert.equal(deckRepo.deleteDeck(first.deck.id).ok, true);
  assert.deepEqual(
    deckRepo.getDecks().map((deck) => deck.title),
    ['History']
  );
  assert.equal(storage.snapshot()['unrelated:keep'], 'untouched');
});

test('card CRUD validates sides, preserves line breaks and guards deck ownership', () => {
  const deckA = deckRepo.addDeck({ title: 'A' }).deck;
  const deckB = deckRepo.addDeck({ title: 'B' }).deck;

  const emptyFront = cardRepo.addCard({ deckId: deckA.id, front: '   ', back: 'Answer' });
  assert.equal(emptyFront.ok, false);
  assert.equal(emptyFront.field, 'front');

  const emptyBack = cardRepo.addCard({ deckId: deckA.id, front: 'Question', back: '\n\t ' });
  assert.equal(emptyBack.ok, false);
  assert.equal(emptyBack.field, 'back');

  const longSide = cardRepo.addCard({
    deckId: deckA.id,
    front: 'Q',
    back: 'x'.repeat(2001),
  });
  assert.equal(longSide.ok, false);
  assert.equal(longSide.field, 'back');

  assert.equal(cardRepo.addCard({ deckId: 'missing', front: 'Q', back: 'A' }).ok, false);

  const card = cardRepo.addCard({
    deckId: deckA.id,
    front: '  Line one\nLine two  ',
    back: 'Answer line 1\n\nAnswer line 3',
  }).card;
  assert.equal(card.front, 'Line one\nLine two');
  assert.equal(card.back, 'Answer line 1\n\nAnswer line 3');
  assert.equal(cardRepo.getCardsByDeck(deckA.id).length, 1);
  assert.equal(cardRepo.getCardsByDeck(deckB.id).length, 0);

  const wrongDeckUpdate = cardRepo.updateCard(card.id, {
    deckId: deckB.id,
    front: 'Hijack',
    back: 'Hijack',
  });
  assert.equal(wrongDeckUpdate.ok, false);
  assert.match(wrongDeckUpdate.error, /different deck/i);

  const wrongDeckDelete = cardRepo.deleteCard(card.id, { deckId: deckB.id });
  assert.equal(wrongDeckDelete.ok, false);
  assert.equal(cardRepo.getCardsByDeck(deckA.id).length, 1);

  const updated = cardRepo.updateCard(card.id, {
    deckId: deckA.id,
    front: 'New question',
    back: 'New answer',
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.card.id, card.id);
  assert.equal(updated.card.deckId, deckA.id);
  assert.equal(updated.card.createdAt, card.createdAt);
});

test('study records validate references, avoid duplicates on rating change and derive honest progress', () => {
  const deck = deckRepo.addDeck({ title: 'Deck' }).deck;
  const card1 = cardRepo.addCard({ deckId: deck.id, front: 'Q1', back: 'A1' }).card;
  const card2 = cardRepo.addCard({ deckId: deck.id, front: 'Q2', back: 'A2' }).card;

  assert.equal(studyRepo.createStudyResult({ deckId: deck.id, cardId: card1.id, rating: 'mastered' }).ok, false);
  assert.equal(studyRepo.createStudyResult({ deckId: 'bogus', cardId: card1.id, rating: 'remembered' }).ok, false);

  const r1 = studyRepo.createStudyResult({
    deckId: deck.id,
    cardId: card1.id,
    rating: validation.STUDY_RATINGS.REMEMBERED,
  });
  assert.equal(r1.ok, true);
  assert.match(r1.record.id, /^review_/);

  const changed = studyRepo.updateStudyResult(r1.record.id, {
    rating: validation.STUDY_RATINGS.AGAIN,
  });
  assert.equal(changed.ok, true);
  assert.equal(changed.record.id, r1.record.id);
  assert.equal(studyRepo.getStudyRecords().length, 1);

  studyRepo.createStudyResult({ deckId: deck.id, cardId: card2.id, rating: 'remembered' });
  assert.deepEqual(studyRepo.getProgress({ deckId: deck.id }), {
    cardsStudied: 2,
    remembered: 1,
    reviewAgain: 1,
    totalReviews: 2,
  });
  assert.equal(studyRepo.getProgressByDeck().get(deck.id).cardsStudied, 2);
});

test('deleting a card removes its study records; deleting a deck removes cards and records', () => {
  const deck = deckRepo.addDeck({ title: 'Deck' }).deck;
  const otherDeck = deckRepo.addDeck({ title: 'Other' }).deck;
  const card = cardRepo.addCard({ deckId: deck.id, front: 'Q', back: 'A' }).card;
  const otherCard = cardRepo.addCard({ deckId: otherDeck.id, front: 'Q2', back: 'A2' }).card;
  studyRepo.createStudyResult({ deckId: deck.id, cardId: card.id, rating: 'remembered' });
  studyRepo.createStudyResult({ deckId: otherDeck.id, cardId: otherCard.id, rating: 'again' });

  assert.equal(cardRepo.deleteCard(card.id, { deckId: deck.id }).ok, true);
  assert.equal(studyRepo.getStudyRecords().length, 1);
  assert.equal(studyRepo.getProgress().cardsStudied, 1);

  assert.equal(deckRepo.deleteDeck(otherDeck.id).ok, true);
  assert.equal(cardRepo.getCards().length, 0);
  assert.equal(studyRepo.getStudyRecords().length, 0);
  assert.equal(studyRepo.getProgress().cardsStudied, 0);
  assert.equal(storage.snapshot()['unrelated:keep'], 'untouched');
});

test('corrupt, duplicate-ID and orphaned stored data is ignored', () => {
  storage.setItem(
    'recall:decks',
    JSON.stringify([
      { id: 'd1', title: 'Valid' },
      { id: 'd1', title: 'Duplicate ID' },
      null,
      { id: '', title: 'No ID' },
    ])
  );
  storage.setItem(
    'recall:cards',
    JSON.stringify([
      { id: 'c1', deckId: 'd1', front: 'Q1', back: 'A1' },
      { id: 'c1', deckId: 'd1', front: 'Duplicate', back: 'A' },
      { id: 'c2', deckId: 'ghost', front: 'Orphan', back: 'A' },
      { id: 'c3', deckId: 'd1', front: '  ', back: 'A' },
    ])
  );
  storage.setItem(
    'recall:study-records',
    JSON.stringify([
      { id: 'r1', deckId: 'd1', cardId: 'c1', rating: 'remembered', reviewedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'r2', deckId: 'ghost', cardId: 'c2', rating: 'remembered', reviewedAt: '2026-01-02T00:00:00.000Z' },
      { id: 'r3', deckId: 'd1', cardId: 'ghost', rating: 'remembered', reviewedAt: '2026-01-03T00:00:00.000Z' },
      { id: 'r4', deckId: 'd1', cardId: 'c1', rating: 'bogus', reviewedAt: '2026-01-04T00:00:00.000Z' },
      { id: 'r5', deckId: 'd1', cardId: 'c1', rating: 'remembered', reviewedAt: 'not-a-date' },
    ])
  );

  assert.equal(deckRepo.getDecks().length, 1);
  assert.equal(cardRepo.getCards().length, 1);
  assert.equal(deckRepo.getCardCountsByDeck().get('d1'), 1);
  assert.equal(studyRepo.getStudyRecords().length, 1);
  assert.equal(studyRepo.getProgress().cardsStudied, 1);
});

test('unavailable storage reports failure without throwing', () => {
  globalThis.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };

  assert.equal(deckRepo.addDeck({ title: 'Deck' }).ok, false);
  assert.deepEqual(deckRepo.getDecks(), []);
  assert.deepEqual(cardRepo.getCards(), []);
  assert.deepEqual(studyRepo.getStudyRecords(), []);
  installStorage(storage);
});

test('routing tolerates trailing slashes and preserves encoded deck IDs', () => {
  assert.deepEqual(router.parseHash('#/decks/deck_1/'), {
    name: 'deck-details',
    deckId: 'deck_1',
  });
  assert.deepEqual(router.parseHash('#/decks/deck%201/cards/'), {
    name: 'cards',
    deckId: 'deck 1',
  });
  assert.deepEqual(router.parseHash('#/decks/deck_1/study/'), {
    name: 'study',
    deckId: 'deck_1',
  });
});

test('corrupt deck dates, oversized text and duplicate titles are ignored on read', () => {
  storage.setItem(
    'recall:decks',
    JSON.stringify([
      { id: 'd1', title: 'Valid', createdAt: 'not-a-date', updatedAt: 'also-bad' },
      { id: 'd2', title: 'valid', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'd3', title: 'x'.repeat(121) },
      { id: 'd4', title: 'Good', description: 'y'.repeat(281) },
    ])
  );

  const decks = deckRepo.getDecks();
  assert.equal(decks.length, 1);
  assert.equal(decks[0].id, 'd1');
  assert.equal(Number.isNaN(Date.parse(decks[0].createdAt)), false);
  assert.equal(Number.isNaN(Date.parse(decks[0].updatedAt)), false);
  assert.equal(decks[0].createdAt, decks[0].updatedAt);
});

test('validation enforces documented length limits', () => {
  assert.equal(validation.validateDeckTitle('x'.repeat(120)).valid, true);
  assert.equal(validation.validateDeckTitle('x'.repeat(121)).valid, false);
  assert.equal(validation.validateDeckDescription('y'.repeat(280)).valid, true);
  assert.equal(validation.validateDeckDescription('y'.repeat(281)).valid, false);
  assert.equal(validation.validateCardSide('z'.repeat(2000), 'Front').valid, true);
  assert.equal(validation.validateCardSide('z'.repeat(2001), 'Front').valid, false);
});

test('latest valid review determines current status, and corrupt JSON is safe', () => {
  storage.setItem('recall:study-records', '{not valid json');
  assert.deepEqual(studyRepo.getStudyRecords(), []);
  assert.deepEqual(studyRepo.getProgress(), {
    cardsStudied: 0,
    remembered: 0,
    reviewAgain: 0,
    totalReviews: 0,
  });

  const deck = deckRepo.addDeck({ title: 'Deck' }).deck;
  const card = cardRepo.addCard({ deckId: deck.id, front: 'Q', back: 'A' }).card;
  storage.setItem(
    'recall:study-records',
    JSON.stringify([
      { id: 'r1', deckId: deck.id, cardId: card.id, rating: 'again', reviewedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'r2', deckId: deck.id, cardId: card.id, rating: 'remembered', reviewedAt: '2026-01-03T00:00:00.000Z' },
      { id: 'r3', deckId: deck.id, cardId: card.id, rating: 'again', reviewedAt: '2026-01-02T00:00:00.000Z' },
      { id: 'r4', deckId: deck.id, cardId: card.id, rating: 'remembered', reviewedAt: 'bad-timestamp' },
    ])
  );

  assert.equal(studyRepo.getStudyRecords().length, 3);
  assert.deepEqual(studyRepo.getProgress({ deckId: deck.id }), {
    cardsStudied: 1,
    remembered: 1,
    reviewAgain: 0,
    totalReviews: 3,
  });
  assert.equal(storage.snapshot()['unrelated:keep'], 'untouched');
});

test('deleting one deck leaves other decks, cards, records and preferences intact', () => {
  storage.setItem('recall:preferences', JSON.stringify({ theme: 'light' }));
  const first = deckRepo.addDeck({ title: 'First' }).deck;
  const second = deckRepo.addDeck({ title: 'Second' }).deck;
  const firstCard = cardRepo.addCard({ deckId: first.id, front: 'Q1', back: 'A1' }).card;
  const secondCard = cardRepo.addCard({ deckId: second.id, front: 'Q2', back: 'A2' }).card;
  studyRepo.createStudyResult({ deckId: first.id, cardId: firstCard.id, rating: 'remembered' });
  studyRepo.createStudyResult({ deckId: second.id, cardId: secondCard.id, rating: 'again' });

  assert.equal(deckRepo.deleteDeck(first.id).ok, true);
  assert.deepEqual(deckRepo.getDecks().map((deck) => deck.title), ['Second']);
  assert.deepEqual(cardRepo.getCardsByDeck(second.id).map((card) => card.id), [secondCard.id]);
  assert.equal(studyRepo.getStudyRecords().length, 1);
  assert.equal(studyRepo.getStudyRecords()[0].cardId, secondCard.id);
  assert.deepEqual(studyRepo.getProgress({ deckId: first.id }).cardsStudied, 0);
  assert.equal(storage.snapshot()['recall:preferences'], '{"theme":"light"}');
});
