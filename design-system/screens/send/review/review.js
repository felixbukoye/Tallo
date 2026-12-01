/* Send money — transfer review.
   Confirm transfer goes to authorization. Nothing on this screen moves money. */
(() => {
  'use strict';

  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const draft = T.getDraft();
  const r = draft.recipient;

  // Guards: a verified recipient and an amount are required
  if (!r || !r.verified) { window.location.replace('/screens/send/recipient/index.html'); return; }
  if (!draft.amount) { window.location.replace('/screens/send/amount/index.html'); return; }

  // Mock processing estimate. Real timing comes from the transfer service.
  const ETA = 'Usually within minutes';

  const amount = draft.amount;
  const fee = T.FEE;
  const total = T.round2(amount + fee);

  const els = {
    confirm: $('confirm'),
    error: $('rev-error'),
  };

  $('sum-av').textContent = T.initials(r.name);
  $('sum-name').textContent = r.name;
  $('sum-meta').textContent = `${r.bankName} · ${T.maskAccount(r.account)}`;
  $('sum-amount').textContent = T.money(amount);
  $('sum-fee').textContent = T.money(fee);
  $('sum-narr').textContent = draft.narration || 'Not added';
  $('sum-eta').textContent = ETA;
  $('sum-total').textContent = T.money(total);

  // The balance may have changed since the amount was entered
  if (total > T.ACCOUNT.balance) {
    els.error.hidden = false;
    els.error.textContent = `Insufficient balance. You have ${T.money(T.ACCOUNT.balance)} available. Edit the amount to continue.`;
    els.confirm.disabled = true;
  }

  // Authorization is required before any transfer. Confirm never sends money by itself.
  els.confirm.addEventListener('click', () => {
    if (els.confirm.disabled) return;
    window.location.href = '/screens/send/authorize/index.html';
  });
})();
