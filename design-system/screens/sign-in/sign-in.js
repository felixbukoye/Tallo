/* Returning-user sign-in entry. Registration keeps its own phone + OTP journey. */
(() => {
  'use strict';

  const IDENTIFIER_KEY = 'tallo.signin.identifier';
  const $ = (id) => document.getElementById(id);
  const els = {
    form: $('signin-form'),
    lede: $('signin-lede'),
    input: $('signin-identifier'),
    control: $('signin-control'),
    hint: $('signin-hint'),
    hintText: $('signin-hint-text'),
    hintIcon: $('signin-hint-icon'),
    submit: $('signin-submit'),
  };
  const state = { touched: false, submitted: false };

  function readSavedPhone() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(IDENTIFIER_KEY));
      return saved && saved.kind === 'phone' && typeof saved.value === 'string' ? saved.value : '';
    } catch (error) { return ''; }
  }

  function phoneDigits(value) { return String(value || '').replace(/\D/g, ''); }
  function validPhone(value) {
    const digits = phoneDigits(value);
    return /^\+?[\d\s().-]+$/.test(String(value || '').trim()) && digits.length >= 10 && digits.length <= 15;
  }

  function render() {
    const value = els.input.value.trim();
    const valid = validPhone(value);
    const error = (state.submitted || (state.touched && value.length > 0)) && !valid
      ? (!value ? 'Enter the phone number linked to your account.' : 'Enter 10 to 15 digits for a valid phone number.')
      : '';
    els.submit.disabled = !valid;
    els.input.setAttribute('aria-invalid', String(Boolean(error)));
    els.control.classList.toggle('is-error', Boolean(error));
    els.hint.classList.toggle('signin__hint--error', Boolean(error));
    els.hint.classList.toggle('ds-field__hint--error', Boolean(error));
    els.hintIcon.hidden = !error;
    els.hintText.textContent = error || 'This identifies a sample account. No SMS or OTP is sent.';
  }

  els.input.addEventListener('input', render);
  els.input.addEventListener('blur', () => { state.touched = true; render(); });
  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    state.submitted = true;
    render();
    const value = els.input.value.trim();
    if (!validPhone(value)) { els.input.focus(); return; }
    try { sessionStorage.setItem(IDENTIFIER_KEY, JSON.stringify({ value, kind: 'phone' })); } catch (error) { /* Prototype continues without persistent storage. */ }
    window.location.href = '/screens/sign-in/pin/index.html';
  });

  const reason = new URLSearchParams(window.location.search).get('reason');
  if (reason === 'timeout') els.lede.textContent = 'Your session timed out. Sign in again to continue securely.';
  else if (reason === 'signed-out') els.lede.textContent = 'You’re signed out. Enter the phone number linked to your sample account.';

  els.input.value = readSavedPhone();
  render();
})();
