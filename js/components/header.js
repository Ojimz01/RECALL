/**
 * Application header component.
 * Shows the mobile drawer toggle, current page title and the "New deck" action.
 */

import { el, createIcon } from '../utils/dom.js';

export function createHeader({ onToggleSidebar, onNewDeck } = {}) {
  const menuButton = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn app-header__menu',
      'aria-label': 'Open navigation menu',
      'aria-controls': 'sidebar',
      'aria-expanded': 'false',
      onClick: () => onToggleSidebar?.(),
    },
    [createIcon('menu')]
  );

  const pageTitle = el('p', { className: 'app-header__title', text: 'Your decks' });

  const newDeckButton = el(
    'button',
    {
      type: 'button',
      className: 'btn btn--primary app-header__new-deck',
      'aria-label': 'Create deck',
      onClick: () => onNewDeck?.(),
    },
    [createIcon('plus'), el('span', { text: 'Create deck' })]
  );

  const element = el('header', { className: 'app-header' }, [
    el('div', { className: 'app-header__inner' }, [
      menuButton,
      el(
        'a',
        { className: 'brand app-header__brand', href: '#/', 'aria-label': 'Recall home' },
        [
          el('img', {
            className: 'brand__mark',
            src: './assets/icons/recall-mark.svg',
            alt: '',
            width: 28,
            height: 28,
          }),
          el('span', { className: 'brand__name', text: 'Recall' }),
        ]
      ),
      pageTitle,
      el('div', { className: 'app-header__actions' }, [newDeckButton]),
    ]),
  ]);

  return {
    element,
    setTitle(title) {
      pageTitle.textContent = title;
    },
    setNewDeckVisible(visible) {
      newDeckButton.hidden = !visible;
    },
    setMenuExpanded(expanded) {
      menuButton.setAttribute('aria-expanded', String(expanded));
      menuButton.setAttribute(
        'aria-label',
        expanded ? 'Close navigation menu' : 'Open navigation menu'
      );
    },
    focusMenuButton() {
      menuButton.focus();
    },
  };
}
