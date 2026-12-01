/* Identity verification — method choice, number validation, outcomes.
   Plain script; no dependencies.

   Prototype behaviour (no backend, nothing is sent anywhere):
   - Continue checks for exactly 11 digits.
   - After a short check, the last digit decides the outcome:
       0 → pending (still in progress)
       9 → failed (retry or use the other method)
       any other digit → verified

   Design-review states: add ?state= to the URL.
   selected | invalid | loading | pending | failed | success
*/
(() => {
  'use strict';

  const DIGITS = 11;
  const CHECK_MS = 1800;
  const NEXT_STEP_URL = '../next-step/index.html';
  const OUTCOME_DIGIT = { pending: '0', failed: '9' };
  const METHODS = {
    bvn: { noun: 'BVN', label: 'Bank Verification Number (BVN)', alt: 'nin' },
    nin: { noun: 'NIN', label: 'National Identification Number (NIN)', alt: 'bvn' },
  };

  const params = new URLSearchParams(window.location.search);
  const preview = params.get('state');

  const $ = (id) => document.getElementById(id);
  const els = {
    form: $('idv-form'),
    radios: [...document.querySelectorAll('input[name="method"]')],
    options: [...document.querySelectorAll('.idv-option')],
    field: $('id-field'),
    label: $('id-label'),
    input: $('id-number'),
    control: $('id-control'),
    hint: $('id-hint'),
    hintIcon: $('id-hint-icon'),
    hintText: $('id-hint-text'),
    toggle: $('id-toggle'),
    toggleIcon: $('id-toggle-icon'),
    cta: $('continue'),
    loading: $('loading-msg'),
    panels: {
      failed: $('panel-failed'),
      pending: $('panel-pending'),
      success: $('panel-success'),
    },
    failedTitle: $('failed-title'),
    failedBody: $('failed-body'),
    retry: $('retry'),
    useOther: $('use-other'),
    check: $('check-status'),
    pendingResult: $('pending-result'),
    back: $('back'),
  };

  const state = {
    method: null,   // 'bvn' | 'nin' | null
    error: null,    // inline error message or null
    busy: false,    // verification in progress
    shown: false,   // number visible
  };

  const digitsOf = (v) => v.replace(/\D/g, '');
  const meta = () => METHODS[state.method];

  function validate() {
    const d = digitsOf(els.input.value);
    if (!d) return `Enter your ${DIGITS}-digit ${meta().noun}.`;
    if (d.length !== DIGITS) {
      return `That’s ${d.length} digit${d.length === 1 ? '' : 's'}. A ${meta().noun} has ${DIGITS}.`;
    }
    return null;
  }

  /* ---------- render ---------- */

  function renderHint() {
    const invalid = Boolean(state.error);
    els.control.classList.toggle('is-error', invalid);
    els.input.setAttribute('aria-invalid', String(invalid));
    els.hint.classList.toggle('ds-field__hint--error', invalid);
    els.hintIcon.hidden = !invalid;
    els.hintText.textContent = invalid ? state.error : `${DIGITS} digits. It stays masked on screen.`;
  }

  function renderCta() {
    els.cta.disabled = !state.method;
  }

  function setBusy(on) {
    state.busy = on;
    els.cta.classList.toggle('is-loading', on);
    els.cta.setAttribute('aria-busy', String(on));
    els.loading.hidden = !on;
    els.input.disabled = on;
    els.toggle.disabled = on;
    els.radios.forEach((r) => { r.disabled = on; });
  }

  function renderFailed() {
    const alt = METHODS[state.method].alt;
    els.failedTitle.textContent = `We couldn’t confirm your ${meta().noun}.`;
    els.failedBody.textContent =
      `Check that the ${DIGITS} digits are correct and try again. If it still doesn’t work, you can verify with your ${METHODS[alt].noun} instead.`;
    els.useOther.textContent = `Verify with ${METHODS[alt].noun} instead`;
  }

  // name: 'failed' | 'pending' | 'success' | null (null = back to the form)
  function showPanel(name) {
    Object.entries(els.panels).forEach(([key, el]) => { el.hidden = key !== name; });
    els.form.hidden = name === 'success';
    els.cta.hidden = name !== null;

    const locked = name === 'pending' || name === 'success';
    els.input.disabled = locked || state.busy;
    els.toggle.disabled = locked || state.busy;
    els.radios.forEach((r) => { r.disabled = locked || state.busy; });

    if (name === 'failed') renderFailed();
    if (name) {
      const heading = els.panels[name].querySelector('h2');
      if (heading) heading.focus();
    }
  }

  /* ---------- method ---------- */

  function selectMethod(method, { focus = true } = {}) {
    const changed = state.method !== method;
    state.method = method;
    els.radios.forEach((r) => { r.checked = r.value === method; });
    els.options.forEach((o) => o.classList.toggle('is-selected', o.dataset.method === method));
    els.label.textContent = METHODS[method].label;
    els.input.placeholder = `${DIGITS} digits`;
    els.field.hidden = false;
    if (changed) {
      // A BVN and a NIN are different numbers, so start the field again
      els.input.value = '';
      state.error = null;
    }
    showPanel(null);
    renderHint();
    renderCta();
    if (focus) els.input.focus();
  }

  els.radios.forEach((r) => {
    r.addEventListener('change', () => { if (r.checked) selectMethod(r.value); });
  });

  /* ---------- number input ---------- */

  els.input.addEventListener('input', () => {
    const d = digitsOf(els.input.value);
    if (els.input.value !== d) els.input.value = d;
    // Once an error is showing, keep it accurate as the user types
    if (state.error) state.error = validate();
    renderHint();
  });

  els.input.addEventListener('blur', () => {
    if (digitsOf(els.input.value)) {
      state.error = validate();
      renderHint();
    }
  });

  els.toggle.addEventListener('click', () => {
    state.shown = !state.shown;
    els.input.type = state.shown ? 'text' : 'password';
    els.toggle.setAttribute('aria-pressed', String(state.shown));
    els.toggle.setAttribute('aria-label', state.shown ? 'Hide number' : 'Show number');
    els.toggleIcon.setAttribute('href', state.shown ? '../../icons/sprite.svg#i-eye-off' : '../../icons/sprite.svg#i-eye');
  });

  /* ---------- verification ---------- */

  function applyOutcome(outcome) {
    setBusy(false);
    if (outcome === 'success') {
      showPanel('success');
      if (!preview) setTimeout(() => { window.location.href = NEXT_STEP_URL; }, 1400);
      return;
    }
    showPanel(outcome);
  }

  function finish() {
    const last = digitsOf(els.input.value).slice(-1);
    if (last === OUTCOME_DIGIT.failed) applyOutcome('failed');
    else if (last === OUTCOME_DIGIT.pending) applyOutcome('pending');
    else applyOutcome('success');
  }

  function startVerification({ hold = false } = {}) {
    setBusy(true);
    renderCta();
    if (!hold) setTimeout(finish, CHECK_MS);
  }

  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.method || state.busy) return;
    state.error = validate();
    renderHint();
    if (state.error) {
      els.input.focus();
      return;
    }
    startVerification();
  });

  els.retry.addEventListener('click', () => {
    state.error = null;
    showPanel(null);
    renderHint();
    els.input.focus();
    els.input.select();
  });

  els.useOther.addEventListener('click', () => {
    selectMethod(METHODS[state.method].alt);
  });

  els.check.addEventListener('click', () => {
    els.check.disabled = true;
    els.check.textContent = 'Checking…';
    els.pendingResult.textContent = '';
    setTimeout(() => {
      els.check.disabled = false;
      els.check.textContent = 'Check status';
      els.pendingResult.textContent = 'Still in progress. Check again in a few minutes.';
    }, 1200);
  });

  /* ---------- carry the phone number back to code entry ---------- */

  const carry = new URLSearchParams();
  ['phone', 'iso', 'dial'].forEach((k) => { if (params.get(k)) carry.set(k, params.get(k)); });
  els.back.href = `../otp-verification/index.html${carry.toString() ? `?${carry}` : ''}`;

  /* ---------- design-review states ---------- */

  function setupPreview(s) {
    if (s === 'selected') { selectMethod('bvn', { focus: false }); return; }
    if (s === 'invalid') {
      selectMethod('bvn', { focus: false });
      els.input.value = '1234';
      els.form.requestSubmit();
      return;
    }
    if (s === 'loading') {
      selectMethod('bvn', { focus: false });
      els.input.value = '12345678901';
      startVerification({ hold: true });
      return;
    }
    const values = { pending: '12345678900', failed: '12345678909', success: '12345678901' };
    if (values[s]) {
      selectMethod('bvn', { focus: false });
      els.input.value = values[s];
      applyOutcome(s);
    }
  }

  /* ---------- init ---------- */

  renderHint();
  renderCta();
  if (preview) setupPreview(preview);
})();
