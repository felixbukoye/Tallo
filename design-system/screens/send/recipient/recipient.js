/* Send money — recipient selection.
   Bank dropdown, account validation by bank length, recent recipients, mock name resolution. */
(() => {
  'use strict';

  const T = window.Tallo;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  if (params.get('new') === '1') T.clearDraft();
  const draft = T.getDraft();

  const els = {
    form: $('rec-form'),
    trigger: $('bank-trigger'),
    mono: $('bank-mono'),
    bankValue: $('bank-value'),
    acct: $('acct'),
    acctControl: $('acct-control'),
    hint: $('acct-hint'),
    hintIcon: $('acct-hint-icon'),
    hintText: $('acct-hint-text'),
    people: $('people'),
    cta: $('cta'),
    status: $('status'),
    main: $('scroll'),
    footer: $('footer'),
    scrim: $('bank-scrim'),
    sheet: $('bank-sheet'),
    close: $('bank-close'),
    search: $('bank-search'),
    list: $('bank-list'),
    empty: $('bank-empty'),
  };

  const state = {
    bank: null,       // selected bank object
    account: '',      // digits only
    error: null,      // inline message or null
    busy: false,
    recentId: null,
  };

  const bankById = (id) => T.BANKS.find((b) => b.id === id) || null;
  const isComplete = () => Boolean(state.bank) && state.account.length === state.bank.length;

  /* ---------- validation ---------- */

  // Length errors. Too-long shows straight away; too-short shows on blur, submit, or once one is showing.
  function refreshError(force = false) {
    const b = state.bank;
    const n = state.account.length;
    if (!b || n === 0 || n === b.length) { state.error = null; return; }
    if (n > b.length) {
      state.error = `That’s ${n} digits. ${b.name} accounts have ${b.length}.`;
      return;
    }
    if (force || state.error) state.error = `Enter all ${b.length} digits of the account number.`;
  }

  /* ---------- render ---------- */

  function render() {
    const b = state.bank;

    els.mono.innerHTML = b ? b.mono : T.icon('i-landmark', 20);
    els.mono.classList.toggle('is-empty', !b);
    els.bankValue.textContent = b ? b.name : 'Select bank';
    els.bankValue.classList.toggle('is-placeholder', !b);

    els.acct.disabled = !b || state.busy;
    if (els.acct.value !== state.account) els.acct.value = state.account;

    const invalid = Boolean(state.error);
    els.acctControl.classList.toggle('is-error', invalid);
    els.acct.setAttribute('aria-invalid', String(invalid));
    els.hint.classList.toggle('ds-field__hint--error', invalid);
    els.hintIcon.hidden = !invalid;
    els.hintText.textContent = state.error
      || (b ? `${b.length} digits for ${b.name} accounts.` : 'Choose a bank first.');

    els.cta.disabled = !isComplete();
    els.cta.classList.toggle('is-loading', state.busy);
    els.cta.setAttribute('aria-busy', String(state.busy));
    const ctaLabel = els.cta.querySelector('.ds-btn__label');
    if (ctaLabel) ctaLabel.textContent = state.busy ? 'Checking sample name…' : 'Continue';
    els.status.hidden = !state.busy;

    els.people.querySelectorAll('.person').forEach((p) => {
      p.setAttribute('aria-pressed', String(p.dataset.id === state.recentId));
    });
  }

  function chooseBank(b) {
    const changed = !state.bank || state.bank.id !== b.id;
    state.bank = b;
    if (changed) {
      state.recentId = null;
      state.error = null;
      T.setDraft({ recipient: null });   // a different bank needs a fresh name check
      refreshError(false);
    }
    render();
  }

  /* ---------- account input ---------- */

  els.acct.addEventListener('input', () => {
    const d = els.acct.value.replace(/\D/g, '');
    state.account = d.slice(0, 20);
    state.recentId = null;
    T.setDraft({ recipient: null });
    refreshError(false);
    render();
  });

  els.acct.addEventListener('blur', () => {
    if (state.account) { refreshError(true); render(); }
  });

  /* ---------- recent recipients ---------- */

  function renderPeople() {
    els.people.innerHTML = T.RECIPIENTS.map((r) => {
      const bank = bankById(r.bank);
      return `<button type="button" class="person" data-id="${r.id}" aria-pressed="false" aria-label="${r.name}, ${bank ? bank.name : ''}">
        <span class="av">${r.initials}</span>
        <span class="person__name">${r.name}</span>
        <span class="person__bank">${bank ? bank.name : ''}</span>
      </button>`;
    }).join('');
  }

  els.people.addEventListener('click', (e) => {
    const btn = e.target.closest('.person');
    if (!btn) return;
    const r = T.RECIPIENTS.find((x) => x.id === btn.dataset.id);
    const b = bankById(r.bank);
    state.bank = null;
    chooseBank(b);
    state.account = r.account;
    state.recentId = r.id;
    state.error = null;
    T.setDraft({ recipient: null });
    render();
    els.cta.focus();
  });

  // Leaving a started transfer discards the draft, so it asks first.
  const exit = document.getElementById('send-exit');
  if (exit) {
    exit.addEventListener('click', async (event) => {
      const started = Boolean(state.bank || state.account || state.recentId);
      if (!started) return; // Nothing to lose: follow the link normally.
      event.preventDefault();
      const saved = T.getDraft().recipient;
      const confirmed = await UI.confirm({
        title: 'Cancel this transfer?',
        message: 'Your unfinished sample transfer details will be discarded. Nothing has been sent and no money has moved.',
        details: [
          ['Recipient', saved ? saved.name : 'Not checked yet'],
          ['Bank', state.bank ? state.bank.name : 'Not chosen yet'],
        ],
        confirmLabel: 'Cancel transfer',
        cancelLabel: 'Continue transfer',
        iconName: 'i-triangle-alert',
        destructive: true,
        opener: exit,
      });
      if (!confirmed) return;
      T.clearDraft();
      window.location.href = '/screens/home/index.html';
    });
  }

  /* ---------- bank sheet ---------- */

  function renderList(query) {
    const q = query.trim().toLowerCase();
    const list = T.BANKS.filter((b) => b.name.toLowerCase().includes(q));
    els.list.innerHTML = list.map((b) => {
      const selected = Boolean(state.bank) && state.bank.id === b.id;
      return `<button type="button" role="option" class="opt" data-id="${b.id}" aria-selected="${selected}">
        <span class="mono">${b.mono}</span>
        <span class="opt__body">
          <span class="opt__name">${b.name}</span>
          <span class="opt__meta">${b.length}-digit account numbers</span>
        </span>
        <svg class="ds-icon ds-icon--20 opt__check" aria-hidden="true"><use href="/icons/sprite.svg#i-check"/></svg>
      </button>`;
    }).join('');
    els.empty.hidden = list.length > 0;
    els.empty.replaceChildren();
    if (!list.length) {
      els.empty.appendChild(UI.emptyState({
        title: 'No banks match that search',
        message: `Nothing in the sample bank list matches “${query.trim()}”. Check the spelling, or clear the search to see all ${T.BANKS.length} banks.`,
        iconName: 'i-search',
        actionLabel: 'Clear search',
        onAction: () => {
          els.search.value = '';
          renderList('');
          els.search.focus();
        },
      }));
    }
  }

  function openSheet() {
    els.search.value = '';
    renderList('');
    els.scrim.hidden = false;
    els.sheet.hidden = false;
    els.trigger.setAttribute('aria-expanded', 'true');
    els.main.inert = true;
    els.footer.inert = true;
    els.search.focus();
  }

  function closeSheet() {
    els.sheet.hidden = true;
    els.scrim.hidden = true;
    els.trigger.setAttribute('aria-expanded', 'false');
    els.main.inert = false;
    els.footer.inert = false;
    els.trigger.focus();
  }

  els.trigger.addEventListener('click', openSheet);
  els.close.addEventListener('click', closeSheet);
  els.scrim.addEventListener('click', closeSheet);
  els.search.addEventListener('input', () => renderList(els.search.value));

  els.list.addEventListener('click', (e) => {
    const opt = e.target.closest('.opt');
    if (!opt) return;
    chooseBank(bankById(opt.dataset.id));
    closeSheet();
    els.acct.focus();
  });

  els.sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Enter' && document.activeElement === els.search) {
      const first = els.list.querySelector('.opt');
      if (first) { e.preventDefault(); first.click(); }
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = [els.search, els.close];
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- continue: mock account-name resolution ---------- */

  els.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busy) return;
    if (!isComplete()) {
      refreshError(true);
      render();
      els.acct.focus();
      return;
    }

    state.busy = true;
    state.error = null;
    render();

    const result = await T.resolveAccount(state.bank.id, state.account);
    state.busy = false;

    if (result.status === 'resolved') {
      T.setDraft({
        recipient: {
          name: result.name,
          bankId: state.bank.id,
          bankName: state.bank.name,
          account: state.account,
          verified: true,
        },
      });
      window.location.href = '/screens/send/confirm/index.html';
      return;
    }

    state.error = result.status === 'unavailable'
      ? 'The sample name check is unavailable for this demo number. Try a different sample number.'
      : `The sample check found no name for this number at ${state.bank.name}. No bank was contacted; adjust the demo number and try again.`;
    render();
    els.acct.focus();
  });

  /* ---------- init: restore an earlier draft (Edit details) ---------- */

  renderPeople();
  if (draft.recipient) {
    state.bank = bankById(draft.recipient.bankId);
    state.account = draft.recipient.account || '';
  }
  render();
})();
