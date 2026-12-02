/* Send money — transfer review. Confirmation leads to secure authorization; no money moves here. */
(() => {
  'use strict';

  const T = window.Tallo;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const draft = T.getDraft();
  const recipient = draft.recipient;

  if (!recipient || !recipient.verified) { window.location.replace('/screens/send/recipient/index.html'); return; }
  if (!draft.amount) { window.location.replace('/screens/send/amount/index.html'); return; }

  const amount = draft.amount;
  const fee = T.FEE;
  const total = T.round2(amount + fee);
  const elements = { confirm: $('confirm'), error: $('rev-error') };

  $('sum-av').textContent = T.initials(recipient.name);
  $('sum-name').textContent = recipient.name;
  $('sum-meta').textContent = `${recipient.bankName} · ${T.maskAccount(recipient.account)}`;
  $('sum-amount').textContent = T.money(amount);
  $('sum-fee').textContent = T.money(fee);
  $('sum-narr').textContent = draft.narration || 'Not added';
  $('sum-eta').textContent = 'Not estimated · local demo only';
  $('sum-total').textContent = T.money(total);

  if (total > T.ACCOUNT.balance) {
    elements.error.hidden = false;
    elements.error.textContent = `Insufficient sample balance. The total is ${T.money(total)} including the ${T.money(fee)} fee; the sample balance is ${T.money(T.ACCOUNT.balance)}.`;
    elements.confirm.disabled = true;
  }

  elements.confirm.addEventListener('click', () => {
    if (elements.confirm.disabled) return;
    window.location.href = '/screens/send/authorize/index.html';
  });

  $('cancel-transfer').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const confirmed = await UI.confirm({
      title: 'Cancel this transfer?',
      message: 'Your unfinished sample transfer details will be discarded. Nothing has been sent and no money has moved.',
      details: [['Recipient', recipient.name], ['Sample amount', T.money(amount)]],
      confirmLabel: 'Cancel transfer',
      cancelLabel: 'Continue transfer',
      iconName: 'i-triangle-alert',
      destructive: true,
      opener: button,
    });
    if (!confirmed) return;
    T.clearDraft();
    try { sessionStorage.removeItem('tallo.grant'); } catch (error) { /* No grant is normally present at review. */ }
    window.location.href = '/screens/home/index.html';
  });
})();
