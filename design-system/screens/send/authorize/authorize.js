/* Transfer authorization: PIN or biometrics.
   The entered PIN is never rendered, logged, or stored. Only the number of digits is shown, as dots.
   There is no route that skips this step. Processing only starts from a one-time grant issued here. */
(() => {
  'use strict';

  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const draft = T.getDraft();
  const r = draft.recipient;

  if (!r || !r.verified) { window.location.replace('/screens/send/recipient/index.html'); return; }
  if (!draft.amount) { window.location.replace('/screens/send/amount/index.html'); return; }

  const PIN_LENGTH = T.AUTH.pinLength;
  const total = T.round2(draft.amount + T.FEE);

  const els = {
    amount: $('auth-amount'),
    to: $('auth-to'),
    total: $('auth-total'),
    pin: $('pin'),
    dots: [...document.querySelectorAll('.pin__dot')],
    error: $('auth-error'),
    warning: $('auth-warning'),
    locked: $('auth-locked'),
    keys: [...document.querySelectorAll('#keys .key')],
    bio: $('bio'),
    status: $('auth-status'),
    scrim: $('dev-scrim'),
    dev: $('dev'),
    devIcon: $('dev-icon'),
    devCopy: $('dev-copy'),
    devCancel: $('dev-cancel'),
  };

  let pin = '';           // held in memory only; never rendered
  let error = null;       // inline error text for the last wrong PIN
  let busy = false;       // a PIN check or biometric check is running
  let bioRun = 0;         // identifies the current biometric prompt, so a cancelled prompt cannot resolve later

  els.amount.textContent = T.money(draft.amount);
  els.to.textContent = `to ${r.name} · ${r.bankName}`;
  els.total.textContent = `Total ${T.money(total)} including ${T.money(T.FEE)} fee`;
  els.bio.hidden = !T.DEVICE.biometricsEnabled;

  function render() {
    const locked = T.isPinLocked();
    const failures = T.pinState().failures;

    els.dots.forEach((d, i) => d.classList.toggle('is-filled', i < pin.length));
    els.pin.classList.toggle('is-error', Boolean(error));

    els.error.hidden = !error;
    els.error.textContent = error || '';
    els.warning.hidden = locked || failures < T.AUTH.maxAttempts - 1;
    els.locked.hidden = !locked;

    els.keys.forEach((k) => { k.disabled = locked || busy; });
    els.bio.disabled = locked || busy;
    els.status.textContent = busy ? 'Checking the demo PIN.' : '';
  }

  // Brief sideways movement on a wrong PIN. Subtle, and disabled under reduced motion in CSS.
  function shake() {
    els.pin.classList.remove('is-shake');
    void els.pin.offsetWidth;
    els.pin.classList.add('is-shake');
  }
  els.pin.addEventListener('animationend', () => els.pin.classList.remove('is-shake'));

  function grant() {
    T.grantAuthorization(draft);
    window.location.replace('/screens/send/processing/index.html');
  }

  function submitPin() {
    busy = true;
    render();
    const res = T.checkPin(pin);
    pin = '';
    if (res.ok) { grant(); return; }

    busy = false;
    error = res.locked ? null : `Incorrect demo PIN. ${res.attemptsLeft} ${res.attemptsLeft === 1 ? 'attempt' : 'attempts'} left.`;
    shake();
    render();
  }

  function press(k) {
    if (busy || T.isPinLocked()) return;
    if (k === 'del') {
      pin = pin.slice(0, -1);
    } else if (/^\d$/.test(k) && pin.length < PIN_LENGTH) {
      pin += k;
      error = null;
    } else {
      return;
    }
    render();
    if (pin.length === PIN_LENGTH) submitPin();
  }

  els.keys.forEach((k) => k.addEventListener('click', () => press(k.dataset.k)));

  // Physical keyboard, while no prompt is open
  document.addEventListener('keydown', (e) => {
    if (!els.dev.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
  });

  /* ---------- biometrics (mock device prompt) ---------- */

  function openDevice() {
    els.dev.hidden = false;
    els.scrim.hidden = false;
    els.devIcon.classList.add('is-busy');
    els.devCopy.textContent = 'This simulated device prompt does not access a fingerprint or face sensor. No real transfer is approved.';
    els.devCancel.focus();
  }

  function closeDevice() {
    els.dev.hidden = true;
    els.scrim.hidden = true;
    els.devIcon.classList.remove('is-busy');
  }

  els.bio.addEventListener('click', async () => {
    if (busy || T.isPinLocked()) return;
    const run = ++bioRun;
    busy = true;
    render();
    openDevice();

    const result = await T.verifyBiometric();
    if (run !== bioRun) return;          // cancelled while the prompt was open

    if (result.ok) {
      els.devCopy.textContent = 'Mock check complete. Starting the local simulation.';
      grant();
      return;
    }
    busy = false;
    closeDevice();
    render();
  });

  els.devCancel.addEventListener('click', () => {
    bioRun++;
    busy = false;
    closeDevice();
    render();
    els.bio.focus();
  });

  els.dev.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); els.devCancel.click(); }
  });

  render();
})();
