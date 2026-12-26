/**
 * Recall data-layer and routing tests.
 * Run with: node --test tests/app.test.mjs
 * No dependencies: LocalStorage is stubbed in-process.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomStub, find, findAll } from './dom-stub.mjs';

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
  assert.equal(router.parseHash('#/generate').name, 'not-found');
  assert.equal(router.parseHash('#/decks/deck_1/generate').name, 'not-found');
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

/* -------------------------------------------------------------------------
   UI interaction tests — minimal in-process DOM stub, no dependencies.
   ------------------------------------------------------------------------- */

test('every deck card shows an Add cards link to its card manager', async () => {
  const { walk } = installDomStub();
  const [{ createDeckCard }, { renderDecksPage }] = await Promise.all([
    import('../js/components/deck-card.js'),
    import('../js/pages/dashboard.js'),
  ]);
  const deck = deckRepo.addDeck({ title: 'Biology' }).deck;

  const card = createDeckCard({ deck, cardCount: 0 });
  const addCards = find(card, walk, (n) => n.className.includes('deck-card__add-cards'), 'Add cards link');
  assert.equal(addCards.tagName, 'A');
  assert.match(addCards.textContent, /Add cards/);
  assert.equal(addCards.getAttribute('href'), `#/decks/${deck.id}/cards`);
  assert.equal(addCards.getAttribute('aria-label'), 'Add cards to Biology');

  const container = document.createElement('div');
  renderDecksPage(container, {
    getDecks: deckRepo.getDecks,
    getCardCountsByDeck: deckRepo.getCardCountsByDeck,
    getProgressByDeck: studyRepo.getProgressByDeck,
    getProgress: studyRepo.getProgress,
  });
  const links = findAll(container, walk, (n) => n.className.includes('deck-card__add-cards'));
  assert.equal(links.length, 1);
  assert.equal(links[0].getAttribute('href'), `#/decks/${deck.id}/cards`);
});

test('study flashcard flips accessible faces and preserves text and card identity', async () => {
  const { walk } = installDomStub();
  const { createFlashcard } = await import('../js/components/flashcard.js');
  const longQuestion = `What does the cell do? ${'A detailed prompt. '.repeat(24)}`;
  const longAnswer = `The complete explanation. ${'Supporting detail. '.repeat(40)}`;
  let flips = 0;
  const flashcard = createFlashcard({
    front: longQuestion,
    back: longAnswer,
    number: 7,
    deckTitle: 'Cell biology',
    onFlip: () => { flips += 1; },
  });

  assert.equal(flashcard.element.tagName, 'BUTTON');
  assert.equal(flashcard.element.getAttribute('aria-label'), 'Show answer');
  assert.equal(flashcard.element.getAttribute('aria-pressed'), 'false');
  const faces = findAll(flashcard.element, walk, (node) => node.className.includes('flashcard__face'));
  assert.equal(faces.length, 2);
  assert.equal(faces[0].getAttribute('aria-hidden'), 'false');
  assert.equal(faces[1].getAttribute('aria-hidden'), 'true');
  assert.match(flashcard.element.textContent, /question/i);
  assert.match(flashcard.element.textContent, /answer/i);
  assert.ok(flashcard.element.textContent.includes(longQuestion));
  assert.ok(flashcard.element.textContent.includes(longAnswer));
  assert.ok(flashcard.element.textContent.includes('07'));
  assert.ok(flashcard.element.textContent.includes('Cell biology'));

  flashcard.element.click();
  assert.equal(flips, 1);
  flashcard.update({ revealed: true });
  assert.equal(flashcard.element.classList.contains('is-revealed'), true);
  assert.equal(flashcard.element.getAttribute('aria-label'), 'Show question');
  assert.equal(flashcard.element.getAttribute('aria-pressed'), 'true');
  assert.equal(faces[0].getAttribute('aria-hidden'), 'true');
  assert.equal(faces[1].getAttribute('aria-hidden'), 'false');
});

test('study controls navigate, update progress, flip back and save an explicit rating', async () => {
  const { walk } = installDomStub();
  const { renderStudy } = await import('../js/pages/study.js');
  const deck = deckRepo.addDeck({ title: 'Cell biology' }).deck;
  const first = cardRepo.addCard({ deckId: deck.id, front: 'What is ATP?', back: 'An energy carrier.' }).card;
  const longAnswer = `Mitochondria produce ATP. ${'They support cellular energy production. '.repeat(24)}`;
  const second = cardRepo.addCard({
    deckId: deck.id,
    front: 'What is the role of mitochondria?',
    back: longAnswer,
  }).card;
  const container = document.createElement('div');

  renderStudy(container, {
    deckId: deck.id,
    getDeckById: deckRepo.getDeckById,
    getCardsByDeck: cardRepo.getCardsByDeck,
    getProgress: studyRepo.getProgress,
    onRateCard: ({ deckId, cardId, rating }) => studyRepo.createStudyResult({ deckId, cardId, rating }),
  });

  const progress = () => find(container, walk, (node) => node.getAttribute('role') === 'progressbar', 'study progress');
  const flashcard = () => find(container, walk, (node) => node.classList.contains('flashcard'), 'study flashcard');
  assert.equal(progress().getAttribute('aria-valuenow'), '1');
  assert.match(find(container, walk, (node) => node.className === 'study__position', 'card count').textContent, /Card 1 of 2/);

  find(container, walk, (node) => node.textContent === 'Next', 'Next control').click();
  assert.equal(progress().getAttribute('aria-valuenow'), '2');
  assert.ok(flashcard().textContent.includes('02'));
  assert.ok(flashcard().textContent.includes(longAnswer.trim()));

  flashcard().click();
  assert.equal(flashcard().getAttribute('aria-pressed'), 'true');
  find(container, walk, (node) => node.classList.contains('study__flip'), 'flip control').click();
  assert.equal(flashcard().getAttribute('aria-pressed'), 'false');
  assert.equal(studyRepo.getProgress({ deckId: deck.id }).cardsStudied, 0);

  flashcard().click();
  find(container, walk, (node) => node.textContent === 'Remembered', 'Remembered rating').click();
  assert.equal(studyRepo.getProgress({ deckId: deck.id }).cardsStudied, 1);
  assert.equal(studyRepo.getProgress({ deckId: deck.id }).remembered, 1);

  find(container, walk, (node) => node.textContent === 'Previous', 'Previous control').click();
  assert.equal(progress().getAttribute('aria-valuenow'), '1');
  assert.ok(flashcard().textContent.includes(first.front));
  assert.equal(flashcard().getAttribute('aria-pressed'), 'false');
});

test('card manager + Add flashcard opens the card dialog with labelled fields, Save Card and Cancel', async () => {
  const { walk } = installDomStub();
  const [{ renderCardEditor }, { createCardFormDialog }] = await Promise.all([
    import('../js/pages/card-editor.js'),
    import('../js/components/card-dialog.js'),
  ]);
  const deck = deckRepo.addDeck({ title: 'Biology' }).deck;
  const submitted = [];
  let dialog;
  dialog = createCardFormDialog({
    onSubmit: (payload) => {
      submitted.push(payload);
      return { ok: true };
    },
  });

  const container = document.createElement('div');
  renderCardEditor(container, {
    deckId: deck.id,
    getDeckById: deckRepo.getDeckById,
    getCardsByDeck: cardRepo.getCardsByDeck,
    getProgress: studyRepo.getProgress,
    onNewCard: (selected) => dialog.open({ mode: 'create', deck: selected }),
    onEditCard: () => {},
    onDeleteCard: () => {},
  });

  const addButton = find(container, walk, (n) => n.className.includes('card-editor__add-card'), '+ Add flashcard button');
  assert.equal(addButton.textContent.trim(), '+ Add flashcard');
  addButton.click();
  assert.equal(dialog.element.open, true);

  const labels = findAll(dialog.element, walk, (n) => n.tagName === 'LABEL').map((n) => n.textContent);
  assert.ok(labels.includes('Front (question)'));
  assert.ok(labels.includes('Back (answer)'));

  const inputs = findAll(dialog.element, walk, (n) => n.tagName === 'TEXTAREA');
  assert.equal(inputs.length, 2);
  inputs[0].value = 'What is ATP?';
  inputs[1].value = 'An energy-carrying molecule';

  const buttons = findAll(dialog.element, walk, (n) => n.tagName === 'BUTTON');
  assert.ok(buttons.some((b) => b.textContent === 'Save Card'));
  assert.ok(buttons.some((b) => b.textContent === 'Cancel'));

  find(dialog.element, walk, (n) => n.tagName === 'FORM', 'card form').requestSubmit();
  assert.equal(dialog.element.open, false);
  assert.deepEqual(submitted, [
    { mode: 'create', deckId: deck.id, cardId: null, front: 'What is ATP?', back: 'An energy-carrying molecule' },
  ]);

  // Cancel closes without submitting.
  addButton.click();
  find(dialog.element, walk, (n) => n.textContent === 'Cancel', 'Cancel button').click();
  assert.equal(dialog.element.open, false);
  assert.equal(submitted.length, 1);
});

test('saving, editing and deleting cards updates the card list and count immediately', async () => {
  const { walk } = installDomStub();
  const [{ renderCardEditor }, { createCardFormDialog }, { createDeleteDialog }] = await Promise.all([
    import('../js/pages/card-editor.js'),
    import('../js/components/card-dialog.js'),
    import('../js/components/deck-dialog.js'),
  ]);
  const deck = deckRepo.addDeck({ title: 'Biology' }).deck;
  const container = document.createElement('div');

  const cardDialog = createCardFormDialog({
    onSubmit: ({ mode, deckId, cardId, front, back }) => {
      const result = mode === 'edit'
        ? cardRepo.updateCard(cardId, { deckId, front, back })
        : cardRepo.addCard({ deckId, front, back });
      if (result.ok) render();
      return result;
    },
  });
  const deleteDialog = createDeleteDialog({
    onConfirm: ({ kind, id, deckId }) => {
      const result = kind === 'card'
        ? cardRepo.deleteCard(id, { deckId })
        : deckRepo.deleteDeck(id);
      if (result.ok) render();
      return result;
    },
  });

  function render() {
    renderCardEditor(container, {
      deckId: deck.id,
      getDeckById: deckRepo.getDeckById,
      getCardsByDeck: cardRepo.getCardsByDeck,
      getProgress: studyRepo.getProgress,
      onNewCard: (selected) => cardDialog.open({ mode: 'create', deck: selected }),
      onEditCard: (selected, card) => cardDialog.open({ mode: 'edit', deck: selected, card }),
      onDeleteCard: (selected, card) =>
        deleteDialog.open({ kind: 'card', id: card.id, deckId: selected.id, name: selected.title, detail: card.front }),
    });
  }

  function saveCard(front, back) {
    find(container, walk, (n) => n.className.includes('card-editor__add-card'), '+ Add flashcard').click();
    const inputs = findAll(cardDialog.element, walk, (n) => n.tagName === 'TEXTAREA');
    inputs[0].value = front;
    inputs[1].value = back;
    find(cardDialog.element, walk, (n) => n.tagName === 'FORM', 'card form').requestSubmit();
  }

  function cardSummary() {
    return find(container, walk, (n) => n.className === 'page__summary', 'card count summary').textContent;
  }

  render();
  assert.equal(cardSummary(), '0 cards in Biology');
  assert.equal(findAll(container, walk, (n) => n.className === 'card-item').length, 0);

  saveCard('What is a mitochondrion?', 'Powerhouse of the cell');
  assert.equal(cardSummary(), '1 card in Biology');
  assert.equal(deckRepo.getCardCountsByDeck().get(deck.id), 1);
  let items = findAll(container, walk, (n) => n.className === 'card-item');
  assert.equal(items.length, 1);
  assert.ok(find(items[0], walk, (n) => n.textContent === 'What is a mitochondrion?', 'saved front'));

  saveCard('Define osmosis.', 'Movement of water');
  assert.equal(cardSummary(), '2 cards in Biology');
  assert.equal(findAll(container, walk, (n) => n.className === 'card-item').length, 2);

  // Edit the first card.
  items = findAll(container, walk, (n) => n.className === 'card-item');
  find(items[0], walk, (n) => n.textContent === 'Edit card', 'Edit card action').click();
  assert.equal(cardDialog.element.open, true);
  const inputs = findAll(cardDialog.element, walk, (n) => n.tagName === 'TEXTAREA');
  assert.equal(inputs[0].value, 'What is a mitochondrion?');
  assert.equal(inputs[1].value, 'Powerhouse of the cell');
  inputs[0].value = 'What is a mitochondrion? (edited)';
  find(cardDialog.element, walk, (n) => n.tagName === 'FORM', 'card form').requestSubmit();
  assert.equal(cardSummary(), '2 cards in Biology');
  assert.ok(
    find(container, walk, (n) => n.textContent === 'What is a mitochondrion? (edited)', 'edited card front')
  );

  // Delete the first card.
  items = findAll(container, walk, (n) => n.className === 'card-item');
  find(items[0], walk, (n) => n.textContent === 'Delete card', 'Delete card action').click();
  assert.match(deleteDialog.element.textContent, /What is a mitochondrion\? \(edited\)/);
  find(deleteDialog.element, walk, (n) => n.className.includes('btn--danger'), 'confirm delete').click();
  assert.equal(cardSummary(), '1 card in Biology');
  assert.equal(deckRepo.getCardCountsByDeck().get(deck.id), 1);
  assert.equal(findAll(container, walk, (n) => n.className === 'card-item').length, 1);
});
