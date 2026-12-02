/* Tallo system states — the reusable pieces that any screen can ask for.

   Everything here is presentational and local. Nothing contacts a network,
   a bank, a biller or a carrier.

   API (window.TalloStates):
     timeout()              → session-expired screen, rendered into the current
                              document so the URL and history stay intact
     banner.render(options) → compact network banner, keeps the screen and its
                              entered values
     banner.clear()
     searchEmpty(options)   → no-results block with a clear-search action
     error(options)         → generic recoverable error with retry/return
     copyFeedback(ok, what) → the one toast used by every copy action
     comingSoonSheet(feature) → the shared "Coming soon." bottom sheet
     initGlobal()           → banner + connectivity listeners + session guard
*/
(() => {
  'use strict';

  const T = window.Tallo;
  const UI = window.TalloUI;
  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function icon(name, size = 20) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('ds-icon', `ds-icon--${size}`);
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `/icons/sprite.svg#${name}`);
    svg.appendChild(use);
    return svg;
  }

  const appRoot = () => document.querySelector('.app')
    || document.querySelector('.prg')
    || document.querySelector('.signin')
    || document.querySelector('.wlc')
    || null;

  /* The shell of the current screen. Every page already gives `.app`,
     `.prg`, `.signin` or `.wlc` `position: relative`, so a banner appended
     inside it spans exactly the phone frame on mobile and desktop. Docs
     pages have no shell, so they fall back to the body. */
  const container = () => appRoot() || document.body;

  /* ---------- 1. Compact network banner ----------
     Sits over the top of the phone frame, never re-flows the page, and leaves
     every entered value on the screen untouched. Only one banner exists at a
     time; `renderBanner` replaces any previous one. */

  let bannerNode = null;

  function clearBanner() {
    if (bannerNode) {
      bannerNode.classList.add('is-leaving');
      const node = bannerNode;
      bannerNode = null;
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => node.remove(), reduced ? 0 : 160);
    }
    const stale = document.querySelector('.tallo-network-banner:not(.is-leaving)');
    if (stale) stale.remove();
  }

  /* Replacing a banner is not an exit: drop the old node at once so the
     stack never briefly holds two announcements. */
  function removeBannerNow() {
    bannerNode = null;
    document.querySelectorAll('.tallo-network-banner').forEach((node) => node.remove());
  }

  function renderBanner({
    message = 'You’re offline. Some sample information may be out of date.',
    tone = 'offline',
    retryLabel = 'Retry',
    onRetry,
    dismissible = true,
  } = {}) {
    removeBannerNow();
    const node = create('div', `tallo-network-banner tallo-network-banner--${tone}`);
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    node.appendChild(icon(tone === 'online' ? 'i-circle-check' : 'i-triangle-alert', 20));
    node.lastElementChild.classList.add('tallo-network-banner__icon');
    node.appendChild(create('p', 'tallo-network-banner__copy', message));
    if (onRetry) {
      const retry = create('button', 'tallo-network-banner__retry', retryLabel);
      retry.type = 'button';
      retry.addEventListener('click', async () => {
        retry.disabled = true;
        retry.classList.add('is-loading');
        retry.textContent = 'Retrying…';
        let ok = false;
        try { ok = await onRetry(); } catch (error) { ok = false; }
        if (ok !== false) clearBanner();
        else {
          retry.disabled = false;
          retry.classList.remove('is-loading');
          retry.textContent = retryLabel;
        }
      });
      node.appendChild(retry);
    }
    if (dismissible) {
      const close = create('button', 'tallo-network-banner__close');
      close.type = 'button';
      close.setAttribute('aria-label', 'Dismiss network notice');
      close.appendChild(icon('i-x', 16));
      close.addEventListener('click', clearBanner);
      node.appendChild(close);
    }
    // Place it directly under the screen's top bar so it reads as a status
    // strip, and keep it ahead of the scrolling content rather than after the
    // footer (the shells are flex columns).
    const host = container();
    // Flow screens put `.app-top` directly under the shell; onboarding, Tali and
    // the info screens put their top bar inside the scrolling content instead.
    const directTop = host.querySelector(':scope > .app-top, :scope > .home-top, :scope > .signin__header');
    const scroller = host.querySelector(':scope > .app__scroll') || host.querySelector(':scope > .prg__content');
    const nestedTop = scroller && scroller.querySelector(':scope > .app-top, :scope > .prg-nav, :scope > header');
    if (directTop) host.insertBefore(node, directTop.nextSibling);
    else if (nestedTop) nestedTop.parentElement.insertBefore(node, nestedTop.nextSibling);
    else if (scroller) scroller.insertBefore(node, scroller.firstChild);
    else host.insertBefore(node, host.firstChild);
    bannerNode = node;
    return node;
  }

  /* ---------- 2. Session-expired screen (in place) ----------
     Shows the secure-expiry explanation without a redirect, so the current
     URL and history entry survive. "Sign in again" hands off to the existing
     returning-user journey. */

  function timeout() {
    if (document.querySelector('.tallo-timeout')) return;
    const overlay = create('div', 'tallo-timeout');
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'tallo-timeout-title');
    overlay.setAttribute('aria-describedby', 'tallo-timeout-copy');

    const panel = create('section', 'tallo-timeout__panel');
    const mark = create('span', 'tallo-timeout__icon');
    mark.appendChild(icon('i-lock', 24));
    const eyebrow = create('p', 'tallo-timeout__eyebrow', 'Secure session');
    const heading = create('h1', 'tallo-timeout__title', 'Your session has expired');
    heading.id = 'tallo-timeout-title';
    const copy = create('p', 'tallo-timeout__copy', 'For your security, this demo locks after a period of inactivity. Nothing you entered was saved to an account or sent anywhere.');
    copy.id = 'tallo-timeout-copy';
    const note = create('p', 'tallo-timeout__note');
    note.append(icon('i-shield-check', 16), create('span', '', 'Sign in again with the sample phone number and demo PIN 1234.'));

    const actions = create('div', 'tallo-timeout__actions');
    const again = create('a', 'ds-btn ds-btn--primary ds-btn--lg ds-btn--block');
    again.href = '/screens/sign-in/index.html?reason=timeout';
    again.appendChild(create('span', 'ds-btn__label', 'Sign in again'));
    const home = create('a', 'ds-btn ds-btn--ghost ds-btn--block');
    home.href = '/screens/welcome/index.html';
    home.appendChild(create('span', 'ds-btn__label', 'Back to welcome'));
    actions.append(again, home);

    const fineprint = create('p', 'tallo-timeout__fineprint', 'Prototype only. No real banking session was started or ended.');
    panel.append(mark, eyebrow, heading, copy, note, actions, fineprint);
    overlay.appendChild(panel);
    container().appendChild(overlay);

    document.body.classList.add('is-session-locked');
    // Make everything behind the lock inert so focus and taps cannot reach it.
    [...container().children].forEach((child) => {
      if (child !== overlay && !child.inert) child.inert = true;
    });
    // Move focus into the panel once it has entered.
    window.setTimeout(() => again.focus(), 60);
    return overlay;
  }

  /* ---------- 3. Empty search results ----------
     Used by Activity and the bank picker. Always offers the way back. */

  function searchEmpty({ query = '', title = 'No matches found', message = '', onClear, clearLabel = 'Clear search', iconName = 'i-search' } = {}) {
    const block = create('section', 'tallo-empty-state tallo-empty-state--search');
    block.setAttribute('aria-label', title);
    const mark = create('span', 'tallo-empty-state__icon');
    mark.appendChild(icon(iconName, 24));
    const heading = create('h2', 'tallo-empty-state__title', title);
    const copy = create('p', 'tallo-empty-state__copy', message || (query ? `Nothing in this sample matches “${query}”. Check the spelling or try a shorter word.` : 'Nothing matches the current filters. Remove one to see more.'));
    block.append(mark, heading, copy);
    if (onClear) {
      const clear = create('button', 'ds-btn ds-btn--secondary ds-btn--sm', clearLabel);
      clear.type = 'button';
      clear.addEventListener('click', onClear);
      block.appendChild(clear);
    }
    return block;
  }

  /* ---------- 4. Generic recoverable error ----------
     One layout for every "we couldn't do that" moment: what happened, that
     nothing was charged, and a retry plus an optional way back. */

  function error(options = {}) {
    // One implementation for the whole app lives in ui.js.
    return UI.showError(options);
  }

  /* ---------- 5. Copy feedback ----------
     One wording for every copy action: account number, reference, receipt. */

  function copyFeedback(ok, what = 'Details') {
    if (ok) T.toast(`${what} copied`, 'It’s on your clipboard. This is sample prototype data.');
    else T.toast('Couldn’t copy', `Select the ${what.toLowerCase()} and copy it manually.`);
  }

  /* ---------- 6. Coming soon sheet ----------
     The four feature sheets share one heading and one sentence, verbatim. */

  const COMING_SOON_ICONS = { Cards: 'i-credit-card', Loans: 'i-landmark', 'Savings goals': 'i-piggy-bank' };

  function comingSoonSheet(feature, opener) {
    const body = create('div', 'coming-soon');
    const mark = create('span', 'coming-soon__icon');
    mark.appendChild(icon(COMING_SOON_ICONS[feature] || 'i-sparkles', 24));
    const copy = create('p', 'coming-soon__copy', 'We’re working on something useful. You’ll be able to explore this feature here soon.');
    const note = create('p', 'coming-soon__note', 'This prototype does not open accounts, issue cards, lend money or create savings goals. Nothing you enter is sent anywhere.');
    const dismiss = create('button', 'ds-btn ds-btn--secondary ds-btn--block', 'Got it');
    dismiss.type = 'button';
    body.append(mark, copy, note);
    const sheet = UI.openSheet({
      title: 'Coming soon.',
      eyebrow: feature,
      iconName: COMING_SOON_ICONS[feature] || 'i-sparkles',
      content: body,
      opener,
    });
    dismiss.addEventListener('click', () => sheet.close(false));
    sheet.body.appendChild(dismiss);
    return sheet;
  }

  /* ---------- 7. Init ----------
     Adds the banner to every signed-in screen (and the offline listener) so
     the state is consistent wherever the user is. */

  /* ---------- 12A. App-wide network banner ----------
     Wired on every screen: `<body data-states-global>` + this file's `defer`
     script is enough. Home opts into its own richer copy through
     `data-states-banner="home"`, which keeps the "last updated" note in step. */
  function initGlobal({ banner = true, guard = true } = {}) {
    if (document.documentElement.dataset.statesGlobalDone) return { guard };
    if (document.body.classList.contains('motion-body') || !appRoot()) return { guard };
    document.documentElement.dataset.statesGlobalDone = '1';
    if (banner) {
      // A screen with its own richer wording (Home names the last-updated
      // time) registers `window.TalloPageBanner`; the global listeners then
      // defer to it so one screen never shows two competing messages.
      const page = window.TalloPageBanner || null;
      const offline = () => {
        if (page && typeof page.offline === 'function' && page.offline() !== false) return;
        renderBanner({
          message: 'You’re offline. Your entered details are safe; sample data may be out of date.',
          onRetry: async () => {
            if (navigator.onLine === false) return false;
            clearBanner();
            T.toast('Back online', 'The prototype is ready again.');
            return true;
          },
        });
      };
      if (navigator.onLine === false) offline();
      window.addEventListener('offline', offline);
      window.addEventListener('online', () => {
        if (page && typeof page.online === 'function') page.online();
        const visible = document.querySelector('.tallo-network-banner');
        if (visible) clearBanner();
      });
    }
    // The session guard lives in tallo.js and redirects with ?reason=timeout.
    // Callers that want the in-place screen call States.timeout() themselves.
    return { guard };
  }

  window.TalloStates = { timeout, renderBanner, clearBanner, searchEmpty, error, copyFeedback, comingSoonSheet, initGlobal };

  /* Boot: every page that loads this file gets the offline banner listener and
     the session guard. Home keeps its richer "last updated" copy by passing its
     own message, so `initGlobal` defers to the banner already on screen. */
  const boot = () => initGlobal();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
