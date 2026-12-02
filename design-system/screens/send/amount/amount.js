/* Send money — amount entry.
   Keypad or keyboard input in US dollars, quick chips, optional narration, balance validation. */
(() => {
  'use strict';

  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const draft = T.getDraft();
  const r = draft.recipient;

  // Never accept an amount without a verified recipient
  if (!r || !r.verified) { window.location.replace('/screens/send/recipient/index.html'); return; }

  const MAX_INT_DIGITS = 7;   // up to $9,999,999
  const els = {
    amt: $('amt'),
    val: $('amt-val'),
    sr: $('amt-sr'),
    avail: $('avail'),
    error: $('amt-error'),
    gate: $('gate'),
    review: $('review'),
    narr: $('narr'),
    chips: [...document.querySelectorAll('.chip')],
    keys: [...document.querySelectorAll('.key')],
  };

  // raw: digits with at most one decimal point and two decimal places, e.g. "1250.5". '' means no amount.
  let raw = draft.amount ? String(draft.amount) : '';

  $('am-av').textContent = T.initials(r.name);
  $('am-name').textContent = r.name;
  $('am-meta').textContent = `${r.bankName} · ${T.maskAccount(r.account)}`;
  els.avail.textContent = T.money(T.ACCOUNT.balance);
  els.narr.value = draft.narration || '';

  const value = () => (raw === '' || raw === '.' ? 0 : Number(raw));

  function display() {
    const [int, dec] = raw.split('.');
    const intFmt = (int || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return dec !== undefined ? `${intFmt}.${dec}` : intFmt;
  }

  // Money in the account must cover the amount plus the fee
  function insufficient() {
    const v = value();
    return v > 0 && v + T.FEE > T.ACCOUNT.balance;
  }

  function render() {
    const v = value();
    const isEmpty = raw === '' || v === 0;

    els.amt.classList.toggle('is-empty', raw === '');
    els.amt.classList.toggle('is-error', insufficient());
    els.val.textContent = raw === '' ? '0' : display();
    els.sr.textContent = raw === '' ? 'No amount entered' : T.money(v);

    els.error.hidden = !insufficient();
    els.error.textContent = insufficient()
      ? `Above the sample balance. The demo balance is ${T.money(T.ACCOUNT.balance)}, and the ${T.money(T.FEE)} demo fee is included in the total.`
      : '';

    // Empty amount blocks progress and says why
    els.gate.hidden = !isEmpty;
    els.gate.textContent = 'Enter an amount to continue.';
    els.review.disabled = isEmpty || insufficient();

    els.chips.forEach((c) => c.setAttribute('aria-pressed', String(raw !== '' && Number(c.dataset.amt) === v)));
    els.keys.forEach((k) => { if (k.dataset.k === '.') k.disabled = raw.includes('.'); });
  }

  function press(k) {
    if (k === 'back') {
      raw = raw.slice(0, -1);
    } else if (k === '.') {
      if (!raw.includes('.')) raw = (raw === '' ? '0' : raw) + '.';
    } else {
      const [int, dec] = raw.split('.');
      if (dec !== undefined) {
        if (dec.length < 2) raw += k;
      } else if (int.length < MAX_INT_DIGITS) {
        raw = raw === '0' ? k : raw + k;
      }
    }
    render();
  }

  els.keys.forEach((k) => k.addEventListener('click', () => press(k.dataset.k)));

  // Physical keyboard support, unless typing in the narration field
  document.addEventListener('keydown', (e) => {
    if (e.target === els.narr || e.metaKey || e.ctrlKey) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === '.' || e.key === ',') { e.preventDefault(); press('.'); }
    else if (e.key === 'Backspace') { e.preventDefault(); press('back'); }
  });

  els.chips.forEach((c) => c.addEventListener('click', () => {
    raw = c.dataset.amt;
    render();
  }));

  els.narr.addEventListener('input', () => { draft.narration = els.narr.value; });

  els.review.addEventListener('click', () => {
    if (raw === '' || value() <= 0 || insufficient()) { render(); return; }
    T.setDraft({
      amount: Math.round(value() * 100) / 100,
      narration: els.narr.value.trim(),
    });
    window.location.href = '/screens/send/review/index.html';
  });

  render();
})();
