/**
 * Deck form and delete-confirmation dialogs.
 *
 * Uses the native <dialog> element for accessible focus handling, Escape to
 * dismiss and a modal backdrop without adding any dependency.
 * This component owns no storage logic: it delegates results to callbacks.
 */

import { el } from '../utils/dom.js';

export function createDeckFormDialog({ onSubmit }) {
  const titleInput = el('input', {
    id: 'deck-title',
    className: 'input',
    type: 'text',
    name: 'title',
    maxlength: '120',
    placeholder: 'e.g. Biology — Cell Structure',
    autocomplete: 'off',
    'aria-describedby': 'deck-form-error',
  });

  const descriptionInput = el('textarea', {
    id: 'deck-description',
    className: 'textarea',
    name: 'description',
    rows: '3',
    maxlength: '280',
    placeholder: 'Optional — what will you learn from this deck?',
    'aria-describedby': 'deck-form-error',
  });

  const errorNode = el('p', {
    id: 'deck-form-error',
    className: 'form-error',
    role: 'alert',
    hidden: true,
  });

  const dialogTitle = el('h2', { id: 'deck-dialog-title', className: 'dialog__title' });
  const submitButton = el('button', {
    type: 'submit',
    className: 'btn btn--primary',
    text: 'Create deck',
  });

  const form = el(
    'form',
    { className: 'form', novalidate: true },
    [
      el('div', { className: 'form-field' }, [
        el('label', { className: 'form-label', for: 'deck-title', text: 'Title' }),
        titleInput,
        el('p', { className: 'form-hint', text: 'Required. Deck titles must be unique.' }),
      ]),
      el('div', { className: 'form-field' }, [
        el('label', { className: 'form-label', for: 'deck-description', text: 'Description' }),
        descriptionInput,
        el('p', { className: 'form-hint', text: 'Optional, up to 280 characters.' }),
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
    ]
  );

  const dialog = el(
    'dialog',
    { className: 'dialog', 'aria-labelledby': 'deck-dialog-title' },
    [
      el('div', { className: 'dialog__body' }, [dialogTitle, form]),
    ]
  );

  let mode = 'create';
  let deckId = null;
  let returnFocusTo = null;

  function setError(message) {
    errorNode.textContent = message ?? '';
    errorNode.hidden = !message;
    titleInput.removeAttribute('aria-invalid');
    descriptionInput.removeAttribute('aria-invalid');
  }

  function open({ mode: nextMode = 'create', deck = null } = {}) {
    returnFocusTo = document.activeElement;
    mode = nextMode;
    deckId = deck?.id ?? null;
    form.reset();
    setError('');
    titleInput.value = deck?.title ?? '';
    descriptionInput.value = deck?.description ?? '';
    dialogTitle.textContent = mode === 'edit' ? 'Edit deck' : 'Create deck';
    submitButton.textContent = mode === 'edit' ? 'Save changes' : 'Create deck';
    dialog.showModal();
    titleInput.focus();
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
      title: titleInput.value,
      description: descriptionInput.value,
    });

    if (result && !result.ok) {
      setError(result.error);
      const field = result.field === 'description' ? descriptionInput : titleInput;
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

/**
 * General delete confirmation for decks and cards.
 * `open` receives `{ kind, id, name }`; the wording reflects what will be removed.
 */
export function createDeleteDialog({ onConfirm } = {}) {
  const title = el('h2', {
    id: 'delete-dialog-title',
    className: 'dialog__title',
  });
  const message = el('p', { className: 'dialog__subtitle' });
  const hint = el('p', { className: 'form-hint' });
  const errorNode = el('p', { className: 'form-error', role: 'alert', hidden: true });
  const confirmButton = el('button', {
    type: 'button',
    className: 'btn btn--danger',
    onClick: () => {
      errorNode.hidden = true;
      const result = onConfirm?.(target);
      if (result && !result.ok) {
        errorNode.textContent = result.error;
        errorNode.hidden = false;
        return;
      }
      dialog.close();
    },
  });

  let target = null;
  let returnFocusTo = null;
  const cancelButton = el('button', {
    type: 'button',
    className: 'btn btn--secondary',
    text: 'Cancel',
    onClick: () => dialog.close(),
  });

  const dialog = el(
    'dialog',
    { className: 'dialog dialog--confirm', 'aria-labelledby': 'delete-dialog-title' },
    [
      el('div', { className: 'dialog__body' }, [
        title,
        message,
        errorNode,
        hint,
        el('div', { className: 'dialog__footer' }, [cancelButton, confirmButton]),
      ]),
    ]
  );

  function open({ kind = 'deck', id, deckId = null, name = '', detail = '' } = {}) {
    returnFocusTo = document.activeElement;
    target = { kind, id, deckId };
    if (kind === 'card') {
      const preview = detail.length > 80 ? `${detail.slice(0, 79)}…` : detail;
      title.textContent = 'Delete card?';
      message.replaceChildren(
        'Are you sure you want to delete ',
        preview ? el('strong', { text: `"${preview}"` }) : 'this card',
        ' from ',
        el('strong', { text: name }),
        '?'
      );
      hint.textContent = 'This also removes its study records. This cannot be undone.';
      confirmButton.textContent = 'Delete card';
    } else {
      title.textContent = 'Delete deck?';
      message.replaceChildren('Are you sure you want to delete ', el('strong', { text: name }), '?');
      hint.textContent = 'This removes the deck, its cards and study records. This cannot be undone.';
      confirmButton.textContent = 'Delete deck';
    }
    errorNode.hidden = true;
    dialog.showModal();
    cancelButton.focus();
  }

  dialog.addEventListener('close', () => {
    if (returnFocusTo?.isConnected) returnFocusTo.focus();
    returnFocusTo = null;
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  return { element: dialog, open, close: () => dialog.close() };
}
