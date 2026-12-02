/* Sign-in entry point for returning Tallo customers.
   This is a front-end prototype: a valid phone/email continues to the mock OTP step. */
(() => {
  'use strict';

  const IDENTIFIER_KEY = 'tallo.signin.identifier';
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const $ = (id) => document.getElementById(id);
  const els = {
    form: $('signin-form'),
    input: $('signin-identifier'),
    control: $('signin-control'),
    hint: $('signin-hint'),
    hintText: $('signin-hint-text'),
    hintIcon: $('signin-hint-icon'),
    fieldIcon: $('signin-field-icon'),
    submit: $('signin-submit'),
  };

  const state = { touched: false, submitted: false };

  function readSavedIdentifier() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(IDENTIFIER_KEY));
      return saved && typeof saved.value === 'string' ? saved.value : '';
    } catch (error) {
      return '';
    }
  }

  function classifyIdentifier(value) {
    const clean = value.trim();
    if (!clean) return null;

    if (clean.includes('@')) return EMAIL_PATTERN.test(clean) ? 'email' : null;

    // Allow a country prefix and common phone-number separators, but never treat arbitrary text as a number.
    if (!/^\+?[\d\s().-]+$/.test(clean)) return null;
    const digitCount = clean.replace(/\D/g, '').length;
    return digitCount >= 7 && digitCount <= 15 ? 'phone' : null;
  }

  function render() {
    const value = els.input.value.trim();
    const kind = classifyIdentifier(value);
    const shouldShowError = state.submitted || (state.touched && value.length > 0 && !kind);
    let error = '';

    if (shouldShowError) {
      if (!value) error = 'Enter your phone number or email address.';
      else if (value.includes('@')) error = 'Enter a valid email address, or use your phone number.';
      else error = 'Enter a valid phone number or email address.';
    }

    els.submit.disabled = !kind;
    els.input.setAttribute('aria-invalid', error ? 'true' : 'false');
    els.control.classList.toggle('is-error', Boolean(error));
    els.hint.classList.toggle('signin__hint--error', Boolean(error));
    els.hint.classList.toggle('ds-field__hint--error', Boolean(error));
    els.hintIcon.hidden = !error;

    if (error) {
      els.hintText.textContent = error;
    } else if (kind === 'email') {
      els.hintText.textContent = 'We’ll email a one-time code to verify it’s you.';
    } else if (kind === 'phone') {
      els.hintText.textContent = 'We’ll text a one-time code to verify it’s you.';
    } else {
      els.hintText.textContent = 'We’ll send a one-time code to verify it’s you.';
    }

    const icon = kind === 'email' ? 'i-mail' : kind === 'phone' ? 'i-smartphone' : 'i-user-round';
    els.fieldIcon.querySelector('use').setAttribute('href', `../../icons/sprite.svg#${icon}`);
  }

  els.input.addEventListener('input', () => render());
  els.input.addEventListener('blur', () => {
    state.touched = true;
    render();
  });

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    state.submitted = true;
    render();

    const value = els.input.value.trim();
    const kind = classifyIdentifier(value);
    if (!kind) {
      els.input.focus();
      return;
    }

    try {
      sessionStorage.setItem(IDENTIFIER_KEY, JSON.stringify({ value, kind }));
    } catch (error) {
      // The prototype can still continue when browser storage is unavailable.
    }
    window.location.href = '../otp-verification/index.html?mode=signin';
  });

  els.input.value = readSavedIdentifier();
  render();
})();
