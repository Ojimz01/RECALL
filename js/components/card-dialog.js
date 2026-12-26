/**
 * Card form dialog.
 *
 * Uses the native <dialog> element for focus handling and Escape dismissal.
 * Text is read from plain textareas and validated by the card repository via
 * `onSubmit`; this component owns no storage logic.
 */

import { el } from '../utils/dom.js';

export function createCardFormDialog({ onSubmit }) {
  const frontInput = el('textarea', {
    id: 'card-front',
    className: 'textarea textarea--card',
    name: 'front',
    rows: '4',
    maxlength: '2000',
    placeholder: 'Question or term',
    'aria-describedby': 'card-form-error',
  });

  const backInput = el('textarea', {
    id: 'card-back',
    className: 'textarea textarea--card',
    name: 'back',
    rows: '6',
    maxlength: '2000',
    placeholder: 'Answer or explanation',
    'aria-describedby': 'card-form-error',
  });

  const errorNode = el('p', {
    id: 'card-form-error',
    className: 'form-error',
    role: 'alert',
    hidden: true,
  });

  const dialogTitle = el('h2', { id: 'card-dialog-title', className: 'dialog__title' });
  const submitButton = el('button', {
    type: 'submit',
    className: 'btn btn--primary',
    text: 'Add flashcard',
  });

  const form = el('form', { className: 'form', novalidate: true }, [
    el('div', { className: 'form-field' }, [
      el('label', {
        className: 'form-label',
        for: 'card-front',
        text: 'Front — Question or term',
      }),
      frontInput,
      el('p', { className: 'form-hint', text: 'Required. Line breaks are kept.' }),
    ]),
    el('div', { className: 'form-field' }, [
      el('label', {
        className: 'form-label',
        for: 'card-back',
        text: 'Back — Answer or explanation',
      }),
      backInput,
      el('p', { className: 'form-hint', text: 'Required. Line breaks are kept.' }),
    ]),
    errorNode,
    el('div', { className: 'dialog__footer' }, [
      el('button', {
        type: 'button',
        className: 'btn btn--secondary',
        text: 'Cancel',
        onClick: () => dialog.close(),
      }),
      submitButton,
    ]),
  ]);

  const dialog = el(
    'dialog',
    { className: 'dialog dialog--card', 'aria-labelledby': 'card-dialog-title' },
    [el('div', { className: 'dialog__body' }, [dialogTitle, form])]
  );

  let mode = 'create';
  let deckId = null;
  let cardId = null;
  let returnFocusTo = null;

  function setError(message) {
    errorNode.textContent = message ?? '';
    errorNode.hidden = !message;
    frontInput.removeAttribute('aria-invalid');
    backInput.removeAttribute('aria-invalid');
  }

  function open({ mode: nextMode = 'create', deck, card = null } = {}) {
    returnFocusTo = document.activeElement;
    mode = nextMode;
    deckId = deck?.id ?? card?.deckId ?? null;
    cardId = card?.id ?? null;
    form.reset();
    setError('');
    frontInput.value = card?.front ?? '';
    backInput.value = card?.back ?? '';
    dialogTitle.textContent = mode === 'edit' ? 'Edit card' : `Add flashcard to ${deck?.title ?? 'deck'}`;
    submitButton.textContent = mode === 'edit' ? 'Save changes' : 'Add flashcard';
    dialog.showModal();
    frontInput.focus();
  }

  dialog.addEventListener('close', () => {
    if (returnFocusTo?.isConnected) returnFocusTo.focus();
    returnFocusTo = null;
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    setError('');

    const result = onSubmit?.({
      mode,
      deckId,
      cardId,
      front: frontInput.value,
      back: backInput.value,
    });

    if (result && !result.ok) {
      setError(result.error);
      const field = result.field === 'back' ? backInput : frontInput;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    dialog.close();
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  return { element: dialog, open, close: () => dialog.close() };
}
