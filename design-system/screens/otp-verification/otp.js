/* OTP verification — cell handling, verification, resend timer and toast.
   Plain script; no dependencies.

   Prototype behaviour (no backend):
   - The code 123456 verifies. Any other six digits are rejected.
   - The code expires after 5 minutes; resend is available after 30 seconds.

   Design-review states: add ?state= to the URL.
   incomplete | incorrect | expired | success | countdown (default)
*/
(() => {
  'use strict';

  const CODE_LENGTH = 6;
  const DEMO_CODE = '123456';
  const RESEND_SECONDS = 30;
  const VALID_SECONDS = 300;
  const SIGNIN_IDENTIFIER_KEY = 'tallo.signin.identifier';

  const params = new URLSearchParams(window.location.search);
  const preview = params.get('state');
  const signInMode = params.get('mode') === 'signin';
  const dial = (params.get('dial') || '234').replace(/\D/g, '');
  const e164Digits = (params.get('phone') || '').replace(/\D/g, '');
  const national = e164Digits && e164Digits.startsWith(dial) ? e164Digits.slice(dial.length) : '';

  function readSigninIdentifier() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SIGNIN_IDENTIFIER_KEY));
      return saved && typeof saved.value === 'string' ? saved : null;
    } catch (error) {
      return null;
    }
  }
  const signinIdentifier = signInMode ? readSigninIdentifier() : null;
  const signinKind = (() => {
    if (!signinIdentifier) return 'phone';
    if (signinIdentifier.kind === 'email' || signinIdentifier.kind === 'phone') return signinIdentifier.kind;
    return signinIdentifier.value.includes('@') ? 'email' : 'phone';
  })();

  // Mask everything after the first two digits, grouped 3-3-4 for a 10-digit number.
  function maskNational(n) {
    const all = n.slice(0, 2) + 'X'.repeat(Math.max(0, n.length - 2));
    if (all.length === 10) return `${all.slice(0, 3)} ${all.slice(3, 6)} ${all.slice(6)}`;
    return all.replace(/(.{3})(?=.)/g, '$1 ');
  }
  function maskSigninPhone(value) {
    const digits = value.replace(/\D/g, '');
    const prefixLength = Math.min(3, Math.max(1, digits.length - 2));
    const prefix = digits.slice(0, prefixLength);
    const ending = digits.slice(-2);
    const hidden = '•'.repeat(Math.max(2, digits.length - prefix.length - ending.length));
    return `${value.trim().startsWith('+') ? '+' : ''}${prefix} ${hidden} ${ending}`;
  }
  function maskSigninEmail(value) {
    const at = value.lastIndexOf('@');
    if (at <= 0) return 'your email address';
    const local = value.slice(0, at);
    const domain = value.slice(at + 1);
    const hidden = '•'.repeat(Math.min(6, Math.max(3, Array.from(local).length - 1)));
    return `${Array.from(local)[0]}${hidden}@${domain}`;
  }
  const signupDisplayPhone = `+${dial} ${national ? maskNational(national) : '80X XXX XXXX'}`;
  const displayTarget = signInMode
    ? (signinIdentifier
      ? (signinKind === 'email' ? maskSigninEmail(signinIdentifier.value) : maskSigninPhone(signinIdentifier.value))
      : 'your Tallo account')
    : signupDisplayPhone;
  const NEXT_STEP_URL = signInMode ? '../home/index.html' : '../identity-verification/index.html';

  const $ = (id) => document.getElementById(id);
  const cells = [...document.querySelectorAll('.otp__cell')];
  const els = {
    group: $('otp-group'),
    form: $('otp-form'),
    verify: $('verify'),
    resend: $('resend'),
    msg: $('otp-msg'),
    msgText: $('otp-msg-text'),
    msgIcon: $('otp-msg-icon'),
    expiry: $('otp-expiry'),
    phone: $('otp-phone'),
    progress: $('otp-progress'),
    heading: $('otp-heading'),
    lede: $('otp-lede'),
    verifyLabel: $('verify-label'),
    done: $('otp-done'),
    doneTitle: $('otp-done-title'),
    doneLede: $('otp-done-lede'),
    content: $('content'),
    toastHost: $('toast-host'),
    back: $('back'),
    edit: $('edit-phone'),
  };

  const state = {
    resendLeft: RESEND_SECONDS,
    validLeft: VALID_SECONDS,
    expired: false,
    done: false,
    error: null,        // inline error message, or null
    timer: null,
  };

  /* ---------- helpers ---------- */

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const values = () => cells.map((c) => c.value.replace(/\D/g, ''));
  const code = () => values().join('');
  const filled = () => values().filter(Boolean).length;

  function setCell(i, digit) {
    const c = cells[i];
    const had = c.classList.contains('is-filled');
    c.value = digit;
    c.classList.toggle('is-filled', Boolean(digit));
    if (digit && !had) {
      c.classList.remove('is-pop');
      void c.offsetWidth; // restart the pop animation
      c.classList.add('is-pop');
    }
  }

  function clearCells() {
    cells.forEach((_, i) => setCell(i, ''));
  }

  function focusCell(i) {
    const idx = Math.max(0, Math.min(CODE_LENGTH - 1, i));
    cells[idx].focus();
    cells[idx].select();
  }

  function focusFirstEmpty() {
    const firstEmpty = values().findIndex((v) => !v);
    focusCell(firstEmpty === -1 ? CODE_LENGTH - 1 : firstEmpty);
  }

  // Write digits starting at a cell; move focus to the next empty cell or the last cell
  function fillFrom(start, digits) {
    for (let k = 0; k < digits.length && start + k < CODE_LENGTH; k++) {
      setCell(start + k, digits[k]);
    }
    focusCell(Math.min(start + digits.length, CODE_LENGTH - 1));
  }

  function clearError() { state.error = null; }

  function shake() {
    els.group.classList.remove('is-shake');
    void els.group.offsetWidth;
    els.group.classList.add('is-shake');
    els.group.addEventListener('animationend', () => els.group.classList.remove('is-shake'), { once: true });
  }

  /* ---------- render ---------- */

  function setMsg(text, kind) {
    els.msgText.textContent = text;
    els.msg.classList.toggle('is-error', kind === 'error');
    els.msg.classList.toggle('is-success', kind === 'success');
    els.msgIcon.hidden = kind === 'neutral';
    if (kind === 'error') els.msgIcon.querySelector('use').setAttribute('href', '../../icons/sprite.svg#i-circle-alert');
    if (kind === 'success') els.msgIcon.querySelector('use').setAttribute('href', '../../icons/sprite.svg#i-circle-check');
  }

  function renderStatus() {
    if (state.done) return;
    const n = filled();
    const locked = state.expired;
    els.group.classList.toggle('is-error', Boolean(state.error) && !locked);
    cells.forEach((c) => { c.disabled = locked; });

    if (state.error) {
      setMsg(state.error, 'error');
    } else if (n === 0) {
      setMsg(`Enter the ${CODE_LENGTH}-digit code.`, 'neutral');
    } else if (n < CODE_LENGTH) {
      setMsg(`${n} of ${CODE_LENGTH} digits entered.`, 'neutral');
    } else {
      setMsg(`All ${CODE_LENGTH} digits entered.`, 'neutral');
    }

    els.expiry.textContent = state.expired ? '' : `Code expires in ${fmt(state.validLeft)}`;
    els.verify.disabled = n !== CODE_LENGTH || locked;
  }

  function renderResend() {
    if (state.done) return;
    if (state.resendLeft > 0) {
      els.resend.disabled = true;
      els.resend.textContent = `Resend ${signInMode ? 'sign-in ' : ''}code in ${fmt(state.resendLeft)}`;
    } else {
      els.resend.disabled = false;
      els.resend.textContent = `Resend ${signInMode ? 'sign-in ' : ''}code`;
    }
  }

  function renderAll() {
    renderStatus();
    renderResend();
  }

  /* ---------- toast ---------- */

  function toast(title, message) {
    const el = document.createElement('div');
    el.className = 'ds-toast ds-toast--success';
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <span class="ds-toast__icon"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="../../icons/sprite.svg#i-circle-check"/></svg></span>
      <div class="ds-toast__body"><span class="ds-toast__title"></span><span class="ds-toast__message"></span></div>
      <button class="ds-btn ds-btn--icon ds-btn--ghost ds-toast__close" type="button" aria-label="Dismiss"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="../../icons/sprite.svg#i-x"/></svg></button>`;
    el.querySelector('.ds-toast__title').textContent = title;
    el.querySelector('.ds-toast__message').textContent = message;
    const remove = () => el.remove();
    el.querySelector('.ds-toast__close').addEventListener('click', remove);
    els.toastHost.innerHTML = '';
    els.toastHost.appendChild(el);
    setTimeout(remove, 4000);
  }

  /* ---------- timers ---------- */

  function tick() {
    if (state.done) return;
    if (state.resendLeft > 0) state.resendLeft -= 1;
    if (state.validLeft > 0) {
      state.validLeft -= 1;
      if (state.validLeft === 0) expire();
    }
    renderAll();
  }

  function startTimers() {
    clearInterval(state.timer);
    state.timer = setInterval(tick, 1000);
  }

  /* ---------- outcomes ---------- */

  function expire() {
    state.expired = true;
    state.error = 'This code has expired. Request a new code to continue.';
    renderAll();
  }

  function incorrect(opts = {}) {
    state.error = 'That code isn’t right. Check it and try again.';
    if (opts.clear !== false) {
      clearCells();
      if (!opts.preview) shake();
      focusCell(0);
    }
    renderAll();
  }

  function succeed() {
    state.done = true;
    clearInterval(state.timer);
    cells.forEach((c) => { c.disabled = true; });
    els.group.classList.add('is-success');
    els.form.hidden = true;
    els.done.hidden = false;
    els.doneTitle.focus();
    if (!preview) setTimeout(() => {
      if (signInMode) {
        try { sessionStorage.removeItem(SIGNIN_IDENTIFIER_KEY); } catch (error) { /* Storage is optional in the prototype. */ }
        window.location.href = NEXT_STEP_URL;
        return;
      }

      // Carry the phone number forward so identity verification can link back to it
      const carry = new URLSearchParams();
      ['phone', 'iso', 'dial'].forEach((k) => { if (params.get(k)) carry.set(k, params.get(k)); });
      window.location.href = NEXT_STEP_URL + (carry.toString() ? `?${carry}` : '');
    }, 1400);
  }

  function attemptVerify() {
    if (state.expired || state.done) return;
    if (code().length < CODE_LENGTH) {
      focusFirstEmpty();
      return;
    }
    if (code() === DEMO_CODE) {
      succeed();
    } else {
      incorrect();
    }
  }

  function resend() {
    if (state.resendLeft > 0 || state.done) return;
    state.resendLeft = RESEND_SECONDS;
    state.validLeft = VALID_SECONDS;
    state.expired = false;
    clearError();
    clearCells();
    renderAll();
    focusCell(0);
    toast(signInMode ? 'Sign-in code sent again' : 'Code sent again', `A new code was sent to ${displayTarget}.`);
  }

  /* ---------- cell input ---------- */

  cells.forEach((cell, i) => {
    cell.addEventListener('focus', () => cell.select());

    cell.addEventListener('input', () => {
      const digits = cell.value.replace(/\D/g, '');
      clearError();
      if (!digits) {
        setCell(i, '');
      } else if (digits.length === 1) {
        setCell(i, digits);
        if (i < CODE_LENGTH - 1) focusCell(i + 1);
      } else {
        // Typed over a filled cell, or autofilled by the OS with a full code
        fillFrom(i, digits);
      }
      renderAll();
    });

    cell.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && cell.value === '' && i > 0) {
        e.preventDefault();
        clearError();
        setCell(i - 1, '');
        focusCell(i - 1);
        renderAll();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        focusCell(i - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        focusCell(i + 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        attemptVerify();
      }
    });

    cell.addEventListener('paste', (e) => {
      e.preventDefault();
      const digits = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
      if (!digits) return;
      clearError();
      // A full code fills every cell from the start; partial digits fill from this cell
      const start = digits.length >= CODE_LENGTH ? 0 : i;
      fillFrom(start, digits.slice(0, CODE_LENGTH - start));
      renderAll();
    });
  });

  /* ---------- actions ---------- */

  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    attemptVerify();
  });
  els.resend.addEventListener('click', resend);

  // Returning customers can revise their sign-in identifier without exposing it in the URL.
  if (signInMode) {
    document.title = 'Verify your account · Tallo';
    els.progress.hidden = true;
    els.heading.textContent = 'Verify it’s you.';
    els.lede.firstChild.nodeValue = 'Enter the sign-in code sent to ';
    els.phone.classList.add(signinKind === 'email' ? 'is-email' : 'is-phone');
    els.edit.textContent = 'Change phone or email';
    els.edit.href = '../sign-in/index.html';
    els.back.href = '../sign-in/index.html';
    els.back.setAttribute('aria-label', 'Back to sign in');
    els.verifyLabel.textContent = 'Verify and sign in';
    els.doneTitle.textContent = 'You’re signed in.';
    els.doneLede.textContent = 'Welcome back. Opening your account…';
  } else if (e164Digits) {
    // Keep the edit link carrying the number so the phone screen can prefill it.
    const qs = `?iso=${encodeURIComponent(params.get('iso') || '')}&phone=${encodeURIComponent('+' + e164Digits)}`;
    els.edit.href = `../phone-registration/index.html${qs}`;
    els.back.href = els.edit.href;
  }

  /* ---------- init ---------- */

  els.phone.textContent = displayTarget;

  if (preview === 'incomplete') {
    fillFrom(0, '123');
  } else if (preview === 'incorrect') {
    fillFrom(0, '654321');
    incorrect({ clear: false, preview: true });
  } else if (preview === 'expired') {
    state.validLeft = 0;
    expire();
  } else if (preview === 'success') {
    fillFrom(0, DEMO_CODE);
    succeed();
    return;
  }

  renderAll();
  startTimers();
  if (!preview || preview === 'countdown' || preview === 'incomplete' || preview === 'incorrect') focusFirstEmpty();
})();
