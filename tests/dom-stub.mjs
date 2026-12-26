/**
 * Minimal in-process DOM stub for UI interaction tests.
 * Implements only what Recall's vanilla DOM helpers and pages need.
 */

export function installDomStub() {
  class StubText {
    constructor(text) {
      this.nodeType = 3;
      this.textContent = String(text);
      this.parentNode = null;
    }
  }

  class StubElement {
    constructor(tagName) {
      this.nodeType = 1;
      this.tagName = String(tagName).toUpperCase();
      this.className = '';
      this.children = [];
      this.parentNode = null;
      this.attributes = Object.create(null);
      this.dataset = Object.create(null);
      this.listeners = Object.create(null);
      this.isConnected = true;
      this.hidden = false;
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.open = false;
      this.classList = {
        toggle: (token, force) => {
          const classes = new Set(this.className.split(/\s+/).filter(Boolean));
          const shouldAdd = force === undefined ? !classes.has(token) : Boolean(force);
          if (shouldAdd) classes.add(token);
          else classes.delete(token);
          this.className = [...classes].join(' ');
          return shouldAdd;
        },
        contains: (token) => this.className.split(/\s+/).includes(token),
      };
    }

    get textContent() {
      return this.children.map((child) => child.textContent).join('');
    }

    set textContent(value) {
      this.children = [];
      const text = new StubText(value ?? '');
      text.parentNode = this;
      this.children.push(text);
    }

    append(...nodes) {
      for (const node of nodes) {
        if (Array.isArray(node)) {
          this.append(...node);
          continue;
        }
        if (node === null || node === undefined || node === false) continue;
        const child = typeof node === 'string' ? new StubText(node) : node;
        child.parentNode = this;
        this.children.push(child);
        if (this.tagName === 'SELECT' && child.tagName === 'OPTION' && child.getAttribute('selected') !== null) {
          this.value = child.value || child.getAttribute('value') || child.textContent;
        }
      }
    }

    replaceChildren(...nodes) {
      this.children = [];
      this.append(...nodes);
    }

    setAttribute(name, value) {
      const normalized = String(value);
      this.attributes[name] = normalized;
      if (name === 'hidden') this.hidden = true;
      if (name === 'value') this.value = normalized;
    }

    getAttribute(name) {
      return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null;
    }

    querySelector(selector) {
      return walk(this).find((node) => {
        if (selector.startsWith('.')) return node.className.split(/\s+/).includes(selector.slice(1));
        if (selector.startsWith('#')) return node.getAttribute('id') === selector.slice(1);
        return node.tagName.toLowerCase() === selector.toLowerCase();
      }) ?? null;
    }

    removeAttribute(name) {
      delete this.attributes[name];
      if (name === 'hidden') this.hidden = false;
    }

    addEventListener(type, handler) {
      (this.listeners[type] ??= []).push(handler);
    }

    dispatchEvent(event) {
      const payload = {
        target: this,
        preventDefault() {
          this.defaultPrevented = true;
        },
        ...event,
      };
      for (const handler of this.listeners[payload.type] ?? []) handler(payload);
      return payload;
    }

    click() {
      return this.dispatchEvent({ type: 'click' });
    }

    focus() {
      document.activeElement = this;
    }

    showModal() {
      this.open = true;
    }

    close() {
      if (!this.open) return;
      this.open = false;
      this.dispatchEvent({ type: 'close' });
    }

    reset() {
      for (const node of walk(this)) {
        if (node.tagName === 'TEXTAREA' || node.tagName === 'INPUT') node.value = '';
      }
    }

    requestSubmit() {
      return this.dispatchEvent({ type: 'submit' });
    }
  }

  function walk(root) {
    const result = [root];
    for (const child of root.children ?? []) {
      if (child.nodeType === 1) result.push(...walk(child));
    }
    return result;
  }

  const document = {
    activeElement: null,
    createElement: (tag) => new StubElement(tag),
    createElementNS: (_ns, tag) => new StubElement(tag),
    createTextNode: (text) => new StubText(text),
    listeners: Object.create(null),
    addEventListener(type, handler) {
      (this.listeners[type] ??= []).push(handler);
    },
    removeEventListener(type, handler) {
      this.listeners[type] = (this.listeners[type] ?? []).filter((entry) => entry !== handler);
    },
  };
  document.body = new StubElement('body');
  document.activeElement = document.body;
  globalThis.document = document;
  return { document, walk };
}

export function findAll(root, walk, predicate) {
  return walk(root).filter(predicate);
}

export function find(root, walk, predicate, description) {
  const match = findAll(root, walk, predicate)[0];
  assertFound(match, description);
  return match;
}

function assertFound(match, description) {
  if (!match) throw new Error(`Expected to find ${description}`);
}
