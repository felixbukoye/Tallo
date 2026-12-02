/* Tali assistant entry point: a floating action button on each main screen.
   It opens Tali in a near-full-page modal, so the assistant is one tap away
   from anywhere in the app. Tali's own page is loaded in embedded mode. */
(() => {
  'use strict';

  if (document.body.classList.contains('is-embedded')) return;
  const host = document.querySelector('.app');
  if (!host || !document.querySelector('.tabbar') || window.TalloTali) return;

  const ICON = '/icons/sprite.svg';
  const svg = (name, cls = '') =>
    `<svg class="ds-icon ${cls}" aria-hidden="true"><use href="${ICON}#${name}"/></svg>`;

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'tali-fab';
  fab.className = 'tali-fab';
  fab.setAttribute('aria-label', 'Ask Tali');
  fab.setAttribute('aria-haspopup', 'dialog');
  fab.setAttribute('aria-expanded', 'false');
  fab.innerHTML = svg('i-bot');

  const modal = document.createElement('div');
  modal.className = 'tali-modal';
  modal.id = 'tali-modal';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="tali-modal__scrim" data-close></div>
    <section class="tali-modal__panel" role="dialog" aria-modal="true" aria-labelledby="tali-modal-title">
      <header class="tali-modal__head">
        <span class="tali-modal__mark">${svg('i-bot', 'ds-icon--20')}</span>
        <h2 class="tali-modal__title" id="tali-modal-title">Ask Tali</h2>
        <button class="ds-btn ds-btn--icon ds-btn--ghost tali-modal__close" type="button" data-close aria-label="Close Tali">${svg('i-x', 'ds-icon--24')}</button>
      </header>
      <iframe class="tali-modal__frame" title="Tali assistant" data-src="/screens/tali-chat/index.html?embed=1"></iframe>
    </section>`;

  const frame = modal.querySelector('.tali-modal__frame');
  let returnFocus = null;

  function open() {
    if (!modal.hidden) return;
    returnFocus = document.activeElement;
    // Load Tali on first open only; the conversation then stays put while the modal is closed.
    if (!frame.getAttribute('src')) frame.setAttribute('src', frame.dataset.src);
    modal.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    modal.querySelector('.tali-modal__close').focus();
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    (returnFocus && returnFocus.focus ? returnFocus : fab).focus();
  }

  fab.addEventListener('click', open);
  modal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  host.append(fab, modal);
  window.TalloTali = { open, close };
})();
