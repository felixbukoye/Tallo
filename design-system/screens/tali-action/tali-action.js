/* Tali action preparation state — prototype behaviour only, no backend.

   Demonstrates that AI can prepare an action without independently executing it.

   Interactions:
   - "Review transfer" hands off to the standard Tallo recipient and transfer review flow.
   - "Cancel" returns to the conversation.
   - No money moves inside the Tali interface.
   - PIN or biometric authentication remains part of the normal transfer flow.
   - Prepared action card animates in with a restrained slide-up effect.
*/

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const els = {
    review: $('review'),
    cancel: $('cancel'),
  };

  /* ---------- interactions ---------- */

  function reviewTransfer() {
    // Hands off to the standard Tallo recipient and transfer review flow.
    // Prototype: navigate to the recipient selection screen as the next step.
    window.location.href = '../screens/send/recipient/index.html';
  }

  function cancel() {
    // Returns to the conversation. No money moves.
    window.location.href = '../tali-chat/index.html';
  }

  /* ---------- toast ---------- */

  function toast(title, message) {
    const host = document.createElement('div');
    host.style.position = 'absolute';
    host.style.left = 'var(--space-16)';
    host.style.right = 'var(--space-16)';
    host.style.bottom = 'max(var(--space-24), env(safe-area-inset-bottom))';
    host.style.zIndex = 'var(--z-toast)';
    host.innerHTML = `
      <div class="ds-toast ds-toast--success" role="status">
        <span class="ds-toast__icon"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="../../icons/sprite.svg#i-circle-check"/></svg></span>
        <div class="ds-toast__body"><span class="ds-toast__title"></span><span class="ds-toast__message"></span></div>
        <button class="ds-btn ds-btn--icon ds-btn--ghost ds-toast__close" type="button" aria-label="Dismiss"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="../../icons/sprite.svg#i-x"/></svg></button>
      </div>`;
    host.querySelector('.ds-toast__title').textContent = title;
    host.querySelector('.ds-toast__message').textContent = message;
    const remove = () => host.remove();
    host.querySelector('.ds-toast__close').addEventListener('click', remove);
    document.getElementById('content').appendChild(host);
    setTimeout(remove, 4000);
  }

  /* ---------- init ---------- */

  function init() {
    els.review.addEventListener('click', reviewTransfer);
    els.cancel.addEventListener('click', cancel);
  }

  init();

})();
