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
    window.location.href = '/screens/send/recipient/index.html';
  }

  function cancel() {
    // Returns to the conversation. No money moves.
    window.location.href = '../tali-chat/index.html';
  }

  /* ---------- init ---------- */

  function init() {
    els.review.addEventListener('click', reviewTransfer);
    els.cancel.addEventListener('click', cancel);
  }

  init();

})();
