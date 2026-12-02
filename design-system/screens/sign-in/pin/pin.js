/* Returning-user PIN screen. Demo only: the code is checked in memory and never stored. */
(() => {
  'use strict';

  const T = window.Tallo;
  const P = window.TalloPreferences;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const IDENTIFIER_KEY = 'tallo.signin.identifier';
  const FAILURE_KEY = 'tallo.signin.pinFailures';
  const MOCK_PIN = '1234';
  const MAX_ATTEMPTS = 3;
  const dots = [...document.querySelectorAll('.signin-pin__dot')];
  const keys = [...document.querySelectorAll('.signin-pin__key[data-key]')];
  const entry = $('pin-entry');
  const entryControls = $('pin-entry-controls');
  const errorState = $('pin-error-state');
  const successState = $('pin-success-state');
  const status = $('pin-status');
  const feedback = $('pin-feedback');
  const biometric = $('biometric');
  let digits = '';
  let busy = false;
  let biometricPrompt = null;

  let identifier = null;
  try { identifier = JSON.parse(sessionStorage.getItem(IDENTIFIER_KEY)); } catch (error) { identifier = null; }
  if (!identifier || identifier.kind !== 'phone' || typeof identifier.value !== 'string') {
    window.location.replace('/screens/sign-in/index.html');
    return;
  }

  const phoneDigits = identifier.value.replace(/\D/g, '');
  $('pin-identity').textContent = `Phone ending in ${phoneDigits.slice(-4)}`;
  $('pin-title').textContent = `Welcome back, ${T.USER.firstName}.`;
  biometric.hidden = !(P && P.get().biometricEnabled && T.DEVICE.biometricsEnabled);

  function renderDigits() {
    dots.forEach((dot, index) => dot.classList.toggle('is-filled', index < digits.length));
    $('pin-dots').setAttribute('aria-label', `PIN, ${digits.length} of 4 digits entered`);
    keys.forEach((key) => { key.disabled = busy; });
    biometric.disabled = busy;
    $('signin-pin').classList.toggle('is-busy', busy);
  }

  function clearDigits() {
    digits = '';
    renderDigits();
  }

  function showSuccess() {
    busy = false;
    clearDigits();
    status.textContent = '';
    feedback.hidden = true;
    entry.hidden = true;
    entryControls.hidden = true;
    errorState.hidden = true;
    successState.hidden = false;
    $('pin-success-title').focus();
  }

  function showErrorState() {
    busy = false;
    clearDigits();
    status.textContent = '';
    entry.hidden = true;
    entryControls.hidden = true;
    errorState.hidden = false;
    successState.hidden = true;
    $('pin-error-title').focus();
  }

  function countFailures() {
    try { return Number(sessionStorage.getItem(FAILURE_KEY)) || 0; } catch (error) { return 0; }
  }
  function storeFailures(value) {
    try { sessionStorage.setItem(FAILURE_KEY, String(value)); } catch (error) { /* The current page still enforces its in-memory message. */ }
  }

  function verify() {
    if (busy || digits.length !== 4) return;
    busy = true;
    feedback.hidden = true;
    status.textContent = 'Checking your PIN…';
    renderDigits();
    const attempt = digits;
    digits = '';
    renderDigits();
    window.setTimeout(() => {
      if (attempt === MOCK_PIN) {
        try { sessionStorage.removeItem(FAILURE_KEY); } catch (error) { /* Ignore unavailable storage. */ }
        showSuccess();
        return;
      }
      const failures = countFailures() + 1;
      storeFailures(failures);
      busy = false;
      status.textContent = '';
      renderDigits();
      if (failures >= MAX_ATTEMPTS) {
        $('pin-error-copy').textContent = 'Sign-in is paused after three incorrect demo PIN attempts. Return to the phone step to restart this sample journey.';
        showErrorState();
        return;
      }
      feedback.textContent = `Incorrect PIN. ${MAX_ATTEMPTS - failures} ${MAX_ATTEMPTS - failures === 1 ? 'attempt' : 'attempts'} left.`;
      feedback.hidden = false;
      $('pin-dots').classList.add('is-error', 'is-shake');
      clearDigits();
      window.setTimeout(() => $('pin-dots').classList.remove('is-error', 'is-shake'), 450);
    }, 650);
  }

  function press(value) {
    if (busy || successState.hidden === false || errorState.hidden === false) return;
    if (value === 'delete') digits = digits.slice(0, -1);
    else if (/^\d$/.test(value) && digits.length < 4) digits += value;
    else return;
    feedback.hidden = true;
    renderDigits();
    if (digits.length === 4) verify();
  }

  keys.forEach((key) => key.addEventListener('click', () => press(key.dataset.key)));
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || biometricPrompt) return;
    if (/^\d$/.test(event.key)) { event.preventDefault(); press(event.key); }
    else if (event.key === 'Backspace') { event.preventDefault(); press('delete'); }
  });

  biometric.addEventListener('click', () => {
    if (busy || !UI) return;
    let live = true;
    const copy = document.createElement('p');
    copy.className = 'tallo-sheet__description';
    copy.textContent = 'This is a simulated device check. No fingerprint or face sensor is accessed.';
    const notice = document.createElement('p');
    notice.className = 'tallo-sheet__description';
    notice.textContent = 'Tap “Simulate success” to continue through the prototype.';
    const simulate = document.createElement('button');
    simulate.className = 'ds-btn ds-btn--primary ds-btn--block';
    simulate.type = 'button';
    simulate.textContent = 'Simulate success';
    const cancel = document.createElement('button');
    cancel.className = 'ds-btn ds-btn--secondary ds-btn--block';
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    const sheet = UI.openSheet({ title: 'Mock biometric check', eyebrow: 'Prototype only', iconName: 'i-fingerprint', content: copy, onClose: (approved) => {
      if (approved) return;
      live = false;
      biometricPrompt = null;
      busy = false;
      status.textContent = '';
      renderDigits();
    } });
    sheet.body.append(notice, simulate, cancel);
    biometricPrompt = sheet;
    cancel.addEventListener('click', () => sheet.close(false));
    simulate.addEventListener('click', async () => {
      simulate.disabled = true;
      cancel.disabled = true;
      simulate.textContent = 'Checking…';
      busy = true;
      status.textContent = 'Checking biometrics…';
      renderDigits();
      const result = await T.verifyBiometric();
      if (!live) return;
      biometricPrompt = null;
      sheet.close(true);
      if (result.ok) {
        try { sessionStorage.removeItem(FAILURE_KEY); } catch (error) { /* Ignore unavailable storage. */ }
        showSuccess();
      } else {
        busy = false;
        status.textContent = '';
        renderDigits();
        feedback.textContent = 'Biometric check wasn’t completed. Use your demo PIN instead.';
        feedback.hidden = false;
      }
    });
  });

  $('pin-retry').addEventListener('click', () => {
    try { sessionStorage.removeItem(FAILURE_KEY); } catch (error) { /* Ignore unavailable storage. */ }
    window.location.href = '/screens/sign-in/pin/index.html';
  });

  const preview = params.get('state');
  if (preview === 'error') {
    $('pin-error-copy').textContent = 'The demo sign-in could not be completed. Check your connection and try again.';
    showErrorState();
  } else if (preview === 'success') {
    showSuccess();
  } else if (preview === 'loading') {
    busy = true;
    status.textContent = 'Checking your sign-in…';
    renderDigits();
    window.setTimeout(() => { busy = false; status.textContent = ''; renderDigits(); }, 900);
  } else if (countFailures() >= MAX_ATTEMPTS) {
    $('pin-error-copy').textContent = 'Sign-in is paused after three incorrect demo PIN attempts. Return to the phone step to restart this sample journey.';
    showErrorState();
  } else {
    renderDigits();
  }
})();
