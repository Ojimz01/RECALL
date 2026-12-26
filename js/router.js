/**
 * Minimal hash router.
 *
 * Hash URLs (#/) work with any static file server and never trigger a 404 on
 * refresh, which makes them a good fit for a local-first browser app.
 */

function decodeDeckId(raw) {
  try {
    const id = decodeURIComponent(raw);
    return id || null;
  } catch {
    return null;
  }
}

export function parseHash(hash = '') {
  const raw = String(hash || '').replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean);

  if (parts.length === 0) return { name: 'dashboard' };
  if (parts.length === 1 && parts[0] === 'decks') return { name: 'decks' };

  if (parts[0] === 'decks') {
    const deckId = parts[1] ? decodeDeckId(parts[1]) : null;
    if (!deckId) return { name: 'not-found' };

    if (parts.length === 2) return { name: 'deck-details', deckId };
    if (parts.length === 3 && parts[2] === 'cards') {
      return { name: 'cards', deckId };
    }
    if (parts.length === 3 && parts[2] === 'study') {
      return { name: 'study', deckId };
    }
  }

  return { name: 'not-found' };
}

/** Navigate by updating location.hash. */
export function navigateTo(hash) {
  const normalized = hash.startsWith('#') ? hash : `#${hash}`;
  if (globalThis.location) globalThis.location.hash = normalized;
}

/** Subscribe to hash changes; invokes the callback immediately for the initial route. */
export function startRouter(onRouteChange) {
  const notify = () => onRouteChange(parseHash(globalThis.location?.hash ?? ''));
  globalThis.addEventListener?.('hashchange', notify);
  notify();
  return () => globalThis.removeEventListener?.('hashchange', notify);
}
