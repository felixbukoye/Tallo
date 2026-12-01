/* Processing: runs the mock transfer exactly once.
   - Needs a one-time grant from authorization, or an existing attempt to resume.
   - Reloading resumes the same transfer and reference. It never starts a second one.
   - Only a settled outcome leaves this screen, and it goes to the receipt. */
(() => {
  'use strict';

  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);

  let attempt = T.getAttempt();
  let grant = null;

  if (!attempt) {
    grant = T.takeGrant();
    // No authorization and no transfer in progress: send the user back to authorize the payment
    if (!grant || !grant.recipient || !grant.amount) {
      window.location.replace('/screens/send/review/index.html');
      return;
    }
    attempt = T.startTransfer(grant);
  }

  const shown = attempt || grant;
  $('proc-amount').textContent = T.money(shown.amount);
  $('proc-to').textContent = `to ${shown.recipient.name}`;

  T.settleTransfer().then((receipt) => {
    if (!receipt) { window.location.replace('/screens/send/review/index.html'); return; }
    $('proc').setAttribute('aria-busy', 'false');
    window.location.replace('/screens/send/result/index.html');
  });
})();
