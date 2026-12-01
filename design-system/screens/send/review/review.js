/* Send money — transfer review and transaction authentication (mock). */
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
  const total = Math.round((amount + fee) * 100) / 100;

  const els = {
    confirm: $('confirm'),
    error: $('rev-error'),
    scrim: $('auth-scrim'),
    sheet: $('auth'),
    close: $('auth-close'),
    copy: $('auth-copy'),
    form: $('auth-form'),
    pin: $('pin'),
    pinControl: $('pin-control'),
    submit: $('auth-submit'),
    main: document.querySelector('.app__scroll'),
    footer: document.querySelector('.app__footer'),
  };

  $('sum-av').textContent = T.initials(r.name);
  $('sum-name').textContent = r.name;
  $('sum-meta').textContent = `${r.bankName} · ${T.maskAccount(r.account)}`;
  $('sum-amount').textContent = T.money(amount);
  $('sum-fee').textContent = T.money(fee);
  $('sum-narr').textContent = draft.narration || 'Not added';
  $('sum-eta').textContent = ETA;
  $('sum-total').textContent = T.money(total);
  els.copy.textContent = `Enter your 4-digit transaction PIN to send ${T.money(amount)} to ${r.name}.`;

  // Balance may have changed since the amount was entered
  if (total > T.ACCOUNT.balance) {
    els.error.hidden = false;
    els.error.textContent = `Insufficient balance. You have ${T.money(T.ACCOUNT.balance)} available. Edit the amount to continue.`;
    els.confirm.disabled = true;
  }

  /* ---------- transaction authentication sheet ---------- */

  function syncSubmit() {
    const ok = /^\d{4}$/.test(els.pin.value);
    els.submit.disabled = !ok || els.submit.getAttribute('aria-busy') === 'true';
  }

  function openSheet() {
    els.pin.value = '';
    syncSubmit();
    els.scrim.hidden = false;
    els.sheet.hidden = false;
    els.main.inert = true;
    els.footer.inert = true;
    setTimeout(() => els.pin.focus(), 0);
  }

  function closeSheet() {
    if (els.submit.classList.contains('is-loading')) return;
    els.sheet.hidden = true;
    els.scrim.hidden = true;
    els.main.inert = false;
    els.footer.inert = false;
    els.confirm.focus();
  }

  els.confirm.addEventListener('click', openSheet);
  els.close.addEventListener('click', closeSheet);
  els.scrim.addEventListener('click', closeSheet);
  els.pin.addEventListener('input', () => {
    els.pin.value = els.pin.value.replace(/\D/g, '').slice(0, 4);
    // Clear a PIN error only once the user starts typing again
    els.pinControl.classList.remove('is-error');
    els.pin.setAttribute('aria-invalid', 'false');
    syncSubmit();
  });

  els.sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
  });

  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    // Block repeat submits with aria-busy. Not `disabled`, so the button keeps its primary treatment while loading.
    if (els.submit.getAttribute('aria-busy') === 'true' || !/^\d{4}$/.test(els.pin.value)) return;

    els.submit.classList.add('is-loading');
    els.submit.setAttribute('aria-busy', 'true');
    els.pin.disabled = true;
    els.close.disabled = true;

    setTimeout(() => {
      els.submit.classList.remove('is-loading');
      els.submit.removeAttribute('aria-busy');
      els.pin.disabled = false;
      els.close.disabled = false;

      if (els.pin.value === '0000') {
        els.pinControl.classList.add('is-error');
        els.pin.setAttribute('aria-invalid', 'true');
        els.pin.value = '';
        syncSubmit();
        els.pin.focus();
        return;
      }

      // Success: clear the draft and return home with a confirmation
      T.clearDraft();
      window.location.href = `/screens/home/index.html?sent=${encodeURIComponent(
        `${T.money(amount)} to ${r.name}`)}`;
    }, 1400);
  });
})();
