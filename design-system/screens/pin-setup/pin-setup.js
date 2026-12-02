/* PIN setup screen — create and confirm a 4-digit transaction PIN (the same demo PIN
   used for sign-in and transfer approval), then
   optional biometric authentication. Plain script; no dependencies.

   Prototype behaviour (no backend):
   - PIN digits are never displayed in plain text (type="password" masks them natively).
   - After creating a PIN, the user must confirm it. Mismatch → clear error + retry.
   - On success, a confirmation animation plays, then the biometric section appears.
   - Choosing "Enable biometrics" requests mock permission, then continues to home.
   - Choosing "Maybe later" continues to home without biometrics.
   - "Continue to home dashboard" happens after setup is complete.

   Design-review states: add ?state= to the URL.
   created | confirmed | done | bio-enabled | bio-skipped (default)
*/

(() => {
  'use strict';

  const PIN_LENGTH = 4;
  const NEXT_STEP_URL = '../home/index.html';

  const params = new URLSearchParams(window.location.search);
  const preview = params.get('state');

  const $ = (id) => document.getElementById(id);

  const els = {
    // Sections
    pinSection: $('pin-section'),
    bioSection: $('bio-section'),
    pinDone: $('pin-done'),
    content: $('content'),
    toastHost: $('toast-host'),

    // Step 1: Create
    createGroup: $('pin-create-group'),
    createForm: $('form-create'),
    createCells: [...document.querySelectorAll('#pin-create-group .pin__cell')],
    createStatus: $('pin-create-status'),
    createMsg: $('pin-create-msg'),
    createMsgText: $('pin-create-msg-text'),
    createMsgIcon: $('pin-create-msg-icon'),

    // Step 2: Confirm
    confirmGroup: $('pin-confirm-group'),
    confirmForm: $('form-confirm'),
    confirmCells: [...document.querySelectorAll('#pin-confirm-group .pin__cell')],
    confirmStatus: $('pin-confirm-status'),
    confirmMsg: $('pin-confirm-msg'),
    confirmMsgText: $('pin-confirm-msg-text'),
    confirmMsgIcon: $('pin-confirm-msg-icon'),

    // Biometric
    enableBio: $('enable-biometrics'),
    skipBio: $('skip-biometrics'),

    // Done
    doneTitle: $('pin-done-title'),
  };

  const state = {
    step: 'create',            // 'create' | 'confirm' | 'done' | 'bio'
    createdPin: null,          // stored in memory only, never displayed
    done: false,
    error: null,
    timer: null,
  };

  /* ---------- helpers ---------- */

  const valuesOf = (cells) => cells.map((c) => c.value.replace(/\D/g, ''));
  const codeOf = (cells) => valuesOf(cells).join('');
  const filledOf = (cells) => valuesOf(cells).filter(Boolean).length;

  function setCell(cell, digit) {
    const had = cell.classList.contains('is-filled');
    cell.value = digit;
    cell.classList.toggle('is-filled', Boolean(digit));
    if (digit && !had) {
      cell.classList.remove('is-pop');
      void cell.offsetWidth; // restart the pop animation
      cell.classList.add('is-pop');
    }
  }

  function clearCells(cells) {
    cells.forEach((c) => setCell(c, ''));
  }

  function focusCell(cells, i) {
    const idx = Math.max(0, Math.min(PIN_LENGTH - 1, i));
    cells[idx].focus();
    cells[idx].select();
  }

  function focusFirstEmpty(cells) {
    const firstEmpty = valuesOf(cells).findIndex((v) => !v);
    focusCell(cells, firstEmpty === -1 ? PIN_LENGTH - 1 : firstEmpty);
  }

  function fillFrom(cells, start, digits) {
    for (let k = 0; k < digits.length && start + k < PIN_LENGTH; k++) {
      setCell(cells[start + k], digits[k]);
    }
    focusCell(cells, Math.min(start + digits.length, PIN_LENGTH - 1));
  }

  /* ---------- status rendering ---------- */

  function setMsg(msgEl, msgTextEl, msgIconEl, text, kind) {
    msgTextEl.textContent = text;
    msgEl.classList.toggle('is-error', kind === 'error');
    msgEl.classList.toggle('is-success', kind === 'success');
    msgIconEl.hidden = kind === 'neutral';
    if (kind === 'error') msgIconEl.querySelector('use').setAttribute('href', '../../icons/sprite.svg#i-circle-alert');
    if (kind === 'success') msgIconEl.querySelector('use').setAttribute('href', '../../icons/sprite.svg#i-circle-check');
  }

  function renderCreate() {
    const n = filledOf(els.createCells);
    const locked = state.done;
    els.createGroup.classList.toggle('is-error', Boolean(state.error) && state.step === 'create' && !locked);
    els.createCells.forEach((c) => { c.disabled = locked; });

    if (state.error && state.step === 'create') {
      setMsg(els.createStatus, els.createMsgText, els.createMsgIcon, state.error, 'error');
    } else if (n === 0) {
      setMsg(els.createStatus, els.createMsgText, els.createMsgIcon, 'Set a 4-digit PIN.', 'neutral');
    } else if (n < PIN_LENGTH) {
      setMsg(els.createStatus, els.createMsgText, els.createMsgIcon, `${n} of ${PIN_LENGTH} digits entered.`, 'neutral');
    } else {
      setMsg(els.createStatus, els.createMsgText, els.createMsgIcon, `All ${PIN_LENGTH} digits entered.`, 'neutral');
    }
  }

  function renderConfirm() {
    const n = filledOf(els.confirmCells);
    const locked = state.done;
    els.confirmGroup.classList.toggle('is-error', Boolean(state.error) && state.step === 'confirm' && !locked);
    els.confirmCells.forEach((c) => { c.disabled = locked; });

    if (state.error && state.step === 'confirm') {
      setMsg(els.confirmStatus, els.confirmMsgText, els.confirmMsgIcon, state.error, 'error');
    } else if (n === 0) {
      setMsg(els.confirmStatus, els.confirmMsgText, els.confirmMsgIcon, 'Re-enter your PIN to confirm.', 'neutral');
    } else if (n < PIN_LENGTH) {
      setMsg(els.confirmStatus, els.confirmMsgText, els.confirmMsgIcon, `${n} of ${PIN_LENGTH} digits entered.`, 'neutral');
    } else {
      setMsg(els.confirmStatus, els.confirmMsgText, els.confirmMsgIcon, `All ${PIN_LENGTH} digits entered.`, 'neutral');
    }
  }

  function renderAll() {
    if (state.step === 'create') renderCreate();
    else if (state.step === 'confirm') renderConfirm();
  }

  function clearError() { state.error = null; renderAll(); }

  function shake(groupEl) {
    groupEl.classList.remove('is-shake');
    void groupEl.offsetWidth;
    groupEl.classList.add('is-shake');
    groupEl.addEventListener('animationend', () => groupEl.classList.remove('is-shake'), { once: true });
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

  /* ---------- step transitions ---------- */

  function showConfirmStep() {
    state.step = 'confirm';
    clearError();
    els.pinSection.hidden = false;
    els.bioSection.hidden = true;
    els.pinDone.hidden = true;
    document.getElementById('step-create').hidden = true;
    document.getElementById('step-confirm').hidden = false;
    renderAll();
    focusFirstEmpty(els.confirmCells);
    toast('PIN created', 'Now confirm your PIN to finish.');
  }

  function showSuccess() {
    state.step = 'done';
    state.done = true;
    els.pinSection.hidden = true;
    els.bioSection.hidden = true;
    els.pinDone.hidden = false;
    els.doneTitle.focus();
    toast('PIN set', 'Your transaction PIN is ready.');
  }

  function showBiometric() {
    state.step = 'bio';
    els.pinSection.hidden = true;
    els.bioSection.hidden = false;
    els.pinDone.hidden = true;
    renderAll();
  }

  function goHome() {
    state.done = true;
    clearInterval(state.timer);
    window.location.href = NEXT_STEP_URL;
  }

  /* ---------- outcomes ---------- */

  function incorrect(groupEl, cells, opts = {}) {
    state.error = "That PIN doesn't match. Try again.";
    if (opts.clear !== false) {
      clearCells(cells);
      if (!opts.preview) shake(groupEl);
      focusCell(cells, 0);
    }
    renderAll();
  }

  function confirmPin() {
    if (state.done || state.step !== 'confirm') return;
    if (codeOf(els.confirmCells).length < PIN_LENGTH) {
      focusFirstEmpty(els.confirmCells);
      return;
    }
    if (codeOf(els.confirmCells) === state.createdPin) {
      // Success — show confirmation animation, then biometric section
      els.confirmGroup.classList.add('is-success');
      els.confirmForm.hidden = true;
      setTimeout(() => {
        showBiometric();
      }, 900);
    } else {
      incorrect(els.confirmGroup, els.confirmCells);
    }
  }

  /* ---------- cell input ---------- */

  function setupCellInput(cells, groupEl, onComplete) {
    cells.forEach((cell, i) => {
      cell.addEventListener('focus', () => cell.select());

      cell.addEventListener('input', () => {
        const digits = cell.value.replace(/\D/g, '');
        clearError();
        if (!digits) {
          setCell(cell, '');
        } else if (digits.length === 1) {
          setCell(cell, digits);
          if (i < PIN_LENGTH - 1) {
            focusCell(cells, i + 1);
          } else if (onComplete) {
            // Last cell filled — trigger completion
            onComplete();
          }
        } else {
          fillFrom(cells, i, digits);
        }
        renderAll();
      });

      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && cell.value === '' && i > 0) {
          e.preventDefault();
          clearError();
          setCell(cells[i - 1], '');
          focusCell(cells, i - 1);
          renderAll();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          focusCell(cells, i - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          focusCell(cells, i + 1);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (onComplete) onComplete();
        }
      });

      cell.addEventListener('paste', (e) => {
        e.preventDefault();
        const digits = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
        if (!digits) return;
        clearError();
        const start = digits.length >= PIN_LENGTH ? 0 : i;
        fillFrom(cells, start, digits.slice(0, PIN_LENGTH - start));
        renderAll();
      });
    });
  }

  /* ---------- biometric (mock) ---------- */

  function requestBiometric() {
    // Mock biometric permission dialog
    const granted = confirm('Tallo would like to use your fingerprint or face to securely access your account.');
    if (granted) {
      window.TalloPreferences?.update({ biometricEnabled: true });
      state.step = 'bio-enabled';
      toast('Biometrics enabled', 'You can now sign in with your fingerprint or face.');
      setTimeout(goHome, 800);
    } else {
      window.TalloPreferences?.update({ biometricEnabled: false });
      state.step = 'bio-skipped';
      toast('Biometrics skipped', 'You can enable biometrics in settings later.');
      setTimeout(goHome, 800);
    }
  }

  /* ---------- init ---------- */

  function init() {
    // Wire up create step
    setupCellInput(els.createCells, els.createGroup, () => {
      if (state.done || state.step !== 'create') return;
      if (codeOf(els.createCells).length < PIN_LENGTH) return;
      state.createdPin = codeOf(els.createCells);
      els.createGroup.classList.add('is-success');
      els.createForm.hidden = true;
      setTimeout(showConfirmStep, 700);
    });

    // Wire up confirm step
    setupCellInput(els.confirmCells, els.confirmGroup, confirmPin);

    els.confirmForm.addEventListener('submit', (e) => {
      e.preventDefault();
      confirmPin();
    });

    // Biometric actions
    els.enableBio.addEventListener('click', requestBiometric);
    els.skipBio.addEventListener('click', () => {
      window.TalloPreferences?.update({ biometricEnabled: false });
      state.step = 'bio-skipped';
      toast('Biometrics skipped', 'You can enable biometrics in settings later.');
      setTimeout(goHome, 800);
    });

    // Preview states for design review
    if (preview === 'created') {
      fillFrom(els.createCells, 0, '1234');
      state.createdPin = '1234';
      els.createGroup.classList.add('is-success');
      els.createForm.hidden = true;
      setTimeout(showConfirmStep, 0);
    } else if (preview === 'confirmed') {
      fillFrom(els.createCells, 0, '1234');
      fillFrom(els.confirmCells, 0, '1234');
      state.createdPin = '1234';
      els.createGroup.classList.add('is-success');
      els.createForm.hidden = true;
      els.confirmGroup.classList.add('is-success');
      els.confirmForm.hidden = true;
      document.getElementById('step-create').hidden = true;
      document.getElementById('step-confirm').hidden = true;
      setTimeout(showBiometric, 0);
    } else if (preview === 'done') {
      showSuccess();
    } else if (preview === 'bio-enabled') {
      showBiometric();
      requestBiometric();
    } else if (preview === 'bio-skipped') {
      showBiometric();
      window.TalloPreferences?.update({ biometricEnabled: false });
      state.step = 'bio-skipped';
      setTimeout(goHome, 800);
    }

    renderAll();
    if (!preview || preview === 'default') focusFirstEmpty(els.createCells);
  }

  init();

})();
