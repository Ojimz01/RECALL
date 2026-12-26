/**
 * Sidebar navigation component.
 * Renders workspace links and tracks the active route via aria-current.
 */

import { el, createIcon } from '../utils/dom.js';

const NAV_ITEMS = Object.freeze([
  { route: 'dashboard', label: 'Dashboard', hash: '#/', icon: 'grid' },
  { route: 'decks', label: 'Decks', hash: '#/decks', icon: 'layers' },
]);

export function createSidebar({ onNavigate } = {}) {
  const links = new Map();

  const list = el(
    'ul',
    { className: 'sidebar__list' },
    NAV_ITEMS.map((item) => {
      const link = el(
        'a',
        { className: 'sidebar__link', href: item.hash, 'data-route': item.route },
        [createIcon(item.icon, 'icon'), el('span', { text: item.label })]
      );
      if (onNavigate) link.addEventListener('click', onNavigate);
      links.set(item.route, link);
      return el('li', {}, link);
    })
  );

  const element = el(
    'aside',
    { id: 'sidebar', className: 'sidebar', 'aria-label': 'Workspace sidebar' },
    [
      el('div', { className: 'sidebar__brand' }, [
        el('img', {
          className: 'brand__mark',
          src: './assets/icons/recall-mark.svg',
          alt: '',
          width: 28,
          height: 28,
        }),
        el('span', { className: 'brand__name', text: 'Recall' }),
      ]),
      el('nav', { className: 'sidebar__nav', 'aria-label': 'Main navigation' }, [
        el('p', { className: 'sidebar__section-label', text: 'Workspace' }),
        list,
      ]),
      el('p', { className: 'sidebar__footer', text: 'Stored in this browser' }),
    ]
  );

  return {
    element,
    setActive(routeName) {
      for (const [name, link] of links) {
        const active = name === routeName;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    },
    focusFirstLink() {
      links.get('dashboard')?.focus();
    },
  };
}
