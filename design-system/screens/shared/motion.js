/* Tallo motion controller — the behavioural half of styles/motion.css.
   - Direction is set by screens/shared/nav-dir.js in <head>, before paint.
   - Cross-document slide/fade happens in CSS via the View Transitions API. Where it
     is unavailable, the CSS entrance on .ds-screen is the fallback.
   - Adds press feedback to tappable rows and links that do not use .ds-btn.
   - Staggers list items through --i, so no per-screen animation-delay is hard-coded.
   - Guards against duplicate submissions and plays the loading state on buttons.
   - Close helpers for toasts and overlays, so exits are animated rather than cut.
   - Everything reduces to an instant state change under prefers-reduced-motion. */
(() => {
  'use strict';

  const reduceMotion = () => window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Press feedback for non-button rows ---------- */

  const PRESSABLE = [
    '.txn', '.person', '.opt', '.category-row', '.merchant-row', '.transaction-row',
    '.recurring-row', '.recurring-peek__link', '.recent-biller', '.bill-provider', '.bill-category',
    '.airtime-network__card', '.airtime-chip', '.qa__item', '.home-explore__item', '.tali-suggestion',
    '.tali-msg__action', '.tali-history-item', '.notification-card__link', '.notification-card__read',
    '.settings-row', '.settings-inline-link', '.support-link', '.support-card', '.share-opt', '.chip',
    '.key', '.signin-pin__key', '.prg-opt', '.period-trigger', '.filter-button', '.ds-menu__item',
    '.ds-card--interactive', '.ds-payment', '.ds-txn--action',
  ].join(',');

  document.querySelectorAll(PRESSABLE).forEach((element) => {
    element.classList.add('ds-press');
    // Icon-only controls press a little deeper than full-width rows.
    if (element.matches('.key, .signin-pin__key, .qa__item, .home-explore__item')) {
      element.classList.add('ds-press--icon');
    }
  });

  // Rows injected after load (chat messages, filtered lists, sheets) get the same treatment.
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          const mark = (element) => {
            element.classList.add('ds-press');
            if (element.matches('.key, .signin-pin__key, .qa__item, .home-explore__item')) {
              element.classList.add('ds-press--icon');
            }
          };
          if (node.matches && node.matches(PRESSABLE)) mark(node);
          if (node.querySelectorAll) node.querySelectorAll(PRESSABLE).forEach(mark);
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Stagger lists through an index custom property ----------
     Only --i is written. The delay is computed in CSS from the stagger token,
     so every list shares one rhythm. */

  function stagger(selector, cap = 8) {
    document.querySelectorAll(selector).forEach((item, index) => {
      // CSS multiplies the index by the stagger token; no ms values here.
      if (!item.style.getPropertyValue('--i')) item.style.setProperty('--i', String(Math.min(index, cap)));
    });
  }
  stagger('.txn, .notification-card, .category-row, .merchant-row, .bar-row, .recurring-row, .bill-category, .airtime-network__card');

  // Charts redraw when a period changes, so their bars need a fresh index.
  function indexCharts(scope = document) {
    const selectors = '.bar-row, .category-row, .merchant-row';
    scope.querySelectorAll(selectors).forEach((row, index) => {
      if (!row.style.getPropertyValue('--i')) row.style.setProperty('--i', String(Math.min(index, 8)));
    });
  }
  indexCharts();

  /* ---------- Duplicate-submission guard ---------- */

  const busy = new WeakSet();
  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || event.defaultPrevented) return;
    const submit = form.querySelector('[type="submit"]');
    if (!submit) return;
    if (busy.has(submit)) { event.preventDefault(); return; }
    // Forms that cancel submission themselves are untouched; the guard only
    // stops a second click while the first is still being handled.
    busy.add(submit);
    window.setTimeout(() => busy.delete(submit), 1200);
  }, true);

  /* ---------- Loading state helper ----------
     Screens that do asynchronous work call TalloMotion.loading(button, true|false)
     so the label is replaced by the ring and the button cannot be pressed twice. */

  function loading(button, on) {
    if (!button) return;
    button.classList.toggle('is-loading', Boolean(on));
    if (on) button.setAttribute('aria-busy', 'true');
    else button.removeAttribute('aria-busy');
    button.toggleAttribute('data-motion-locked', Boolean(on));
  }

  /* ---------- Toast exit ----------
     Tallo.toast builds the toast; this only adds the smooth dismissal. */

  const toastHost = () => document.getElementById('toast-host');
  function dismissToast(host = toastHost()) {
    if (!host || !host.firstElementChild) return;
    const toast = host.firstElementChild;
    if (toast.classList.contains('is-leaving')) return;
    toast.classList.add('is-leaving');
    window.setTimeout(() => {
      if (toast.classList.contains('is-leaving')) host.replaceChildren();
    }, reduceMotion() ? 0 : 140);
  }

  /* ---------- Initial entrance ---------- */

  function enter() {
    // The main scroll region gets the shared entrance. Static chrome, headers
    // and the tab bar stay still so the page never appears to float.
    const screen = document.querySelector('.app__scroll, .prg__content, .signin, .settings-scroll');
    if (screen) screen.classList.add('ds-screen');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enter, { once: true });
  else enter();

  window.TalloMotion = { loading, dismissToast, stagger, indexCharts, reduceMotion };
})();
