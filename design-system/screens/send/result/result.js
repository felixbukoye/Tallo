/* Local demo transfer result: success, pending, or failed.
   Status is always stated in words, not only by colour or icon.
   No state is a bank confirmation or represents real money movement.
   ?state=success|pending|failed previews a variant with sample data. */
(() => {
  'use strict';

  const T = window.Tallo;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const preview = new URLSearchParams(window.location.search).get('state');

  function sampleReceipt(status) {
    const amount = 250;
    const fee = T.FEE;
    return {
      reference: 'TLO-7K2M-Q9WX34',
      status,
      amount,
      fee,
      total: T.round2(amount + fee),
      narration: '',
      recipient: { name: 'Chioma Eze', bankName: 'GTBank', account: '2045561193' },
      settledAt: Date.now(),
      error: status === 'failed' ? T.MOCK_ERROR : null,
    };
  }

  const receipt = preview ? sampleReceipt(['success', 'pending', 'failed'].includes(preview) ? preview : 'success') : T.getReceipt();
  if (!receipt) { window.location.replace('/screens/home/index.html'); return; }

  const status = receipt.status;
  const when = T.dateTime(receipt.settledAt || receipt.startedAt || Date.now());
  const bankLine = `${receipt.recipient.bankName} · ${T.maskAccount(receipt.recipient.account)}`;

  // A completed local simulation clears the draft so the next demo starts fresh.
  if (!preview && status === 'success') T.clearDraft();

  /* ---------- status mark, badge and copy ---------- */

  const RING_TICK = `
    <svg class="rcpt-mark" viewBox="0 0 96 96" aria-hidden="true">
      <circle class="rcpt-mark__ring" cx="48" cy="48" r="44" pathLength="1"/>
      <path class="rcpt-mark__tick" d="M30 49.5l12 12 24-26" pathLength="1"/>
    </svg>`;
  const iconMark = (name, cls) => `
    <span class="rcpt-icon ${cls}" aria-hidden="true">
      <svg class="ds-icon ds-icon--32" aria-hidden="true"><use href="${T.ICON}#${name}"/></svg>
    </span>`;

  const VARIANTS = {
    success: {
      mark: RING_TICK,
      badge: ['rcpt-badge--success', 'Demo success'],
      title: 'Demo transfer simulated successfully.',
      copy: `The local simulation completed for ${T.money(receipt.amount)} to ${receipt.recipient.name}. No real money was sent.`,
    },
    pending: {
      mark: iconMark('i-clock', 'rcpt-icon--pending'),
      badge: ['rcpt-badge--pending', 'Demo pending'],
      title: 'The demo transfer is still pending.',
      copy: 'The local simulation returned a pending result. No real transfer was made and no bank status is available.'
    },
    failed: {
      mark: iconMark('i-circle-x', 'rcpt-icon--failed'),
      badge: ['rcpt-badge--failed', 'Demo failed'],
      title: 'The demo transfer did not complete.',
      copy: 'The local simulation failed. No real money was sent or moved.'
    },
  };
  const v = VARIANTS[status] || VARIANTS.failed;

  $('mark').innerHTML = v.mark;
  $('badge').className = `rcpt-badge ${v.badge[0]}`;
  $('badge').textContent = v.badge[1];
  $('title').textContent = v.title;
  $('copy').textContent = v.copy;

  /* ---------- receipt rows ---------- */

  const row = (label, value, opts = {}) =>
    `<div class="rcpt__row${opts.total ? ' rcpt__row--total' : ''}"><dt>${label}</dt><dd${opts.ref ? ' class="rcpt__ref"' : ''}>${value}</dd></div>`;

  const rows = [];
  rows.push(row('Demo amount', T.money(receipt.amount)));
  rows.push(row('Recipient', receipt.recipient.name));
  rows.push(row('Sample bank', bankLine));
  rows.push(row('Demo fee', T.money(receipt.fee)));
  rows.push(row('Demo total (amount + fee)', T.money(receipt.total), { total: true }));
  rows.push(row('Reference', receipt.reference, { ref: true }));
  rows.push(row('Date and time', when));

  $('rows').innerHTML = rows.join('');
  // Details fade in one after another. Reduced motion is handled in CSS.
  [...$('rows').children].forEach((el, i) => {
    el.classList.add('stg');
    el.style.setProperty('--i', String(Math.min(i, 8)));
  });

  if (status === 'pending') $('pending-note').hidden = false;
  if (status === 'failed' && !preview) {
    // A failed outcome shakes once, after the screen has settled. Previews stay still.
    const failedMark = $('mark').querySelector('.rcpt-icon--failed');
    if (failedMark) window.setTimeout(() => failedMark.classList.add('is-shake'), 240);
  }
  if (status === 'failed') {
    $('failed-note').hidden = false;
    $('failed-title').textContent = receipt.error ? receipt.error.title : 'The demo transfer couldn’t be completed';
    $('failed-message').textContent = receipt.error ? ` ${receipt.error.message}` : '';
  }

  /* ---------- actions by variant ---------- */

  const actions = $('actions');
  const home = '<a class="ds-btn ds-btn--%s ds-btn--lg ds-btn--block" href="/screens/home/index.html"><span class="ds-btn__label">Back to home</span></a>';

  if (status === 'success') {
    // A simulated completion lands on Home with a short confirmation toast.
    const sent = encodeURIComponent(`${T.money(receipt.amount)} to ${receipt.recipient.name}`);
    const homeLink = `<a class="ds-btn ds-btn--primary ds-btn--lg ds-btn--block" href="/screens/home/index.html?sent=${sent}"><span class="ds-btn__label">Back to home</span></a>`;
    actions.innerHTML = `
      <button type="button" class="ds-btn ds-btn--secondary ds-btn--lg ds-btn--block" id="share-open">
        <span class="ds-btn__label">Share receipt</span>
      </button>` + homeLink;
  } else if (status === 'pending') {
    actions.innerHTML = `
      <button type="button" class="ds-btn ds-btn--primary ds-btn--lg ds-btn--block" id="check" aria-live="polite">
        <span class="ds-btn__label">Check demo status</span>
        <span class="ds-spinner" aria-hidden="true"></span>
      </button>` + home.replace('%s', 'secondary');
  } else {
    const retry = receipt.error && receipt.error.retryable
      ? '<button type="button" class="ds-btn ds-btn--primary ds-btn--lg ds-btn--block" id="retry"><span class="ds-btn__label">Try again</span></button>'
      : '';
    actions.innerHTML = retry + home.replace('%s', retry ? 'secondary' : 'primary');
    const retryButton = $('retry');
    if (retryButton) retryButton.addEventListener('click', async () => {
      const confirmed = await UI.confirm({
        title: 'Retry this demo transfer?',
        message: 'Review the sample details again and confirm with the demo PIN or mock biometrics. A new attempt will have a new reference.',
        details: [['Recipient', receipt.recipient.name], ['Sample amount', T.money(receipt.amount)], ['Previous demo reference', receipt.reference]],
        confirmLabel: 'Review demo',
        cancelLabel: 'Not now',
        iconName: 'i-repeat',
        destructive: false,
        opener: retryButton,
      });
      if (confirmed) window.location.href = '/screens/send/review/index.html';
    });
  }

  /* ---------- check status (pending only) ---------- */

  const checkBtn = $('check');
  if (checkBtn) {
    checkBtn.addEventListener('click', async () => {
      if (checkBtn.getAttribute('aria-busy') === 'true') return;
      const checkLabel = checkBtn.querySelector('.ds-btn__label');
      const checkText = checkLabel.textContent;
      checkBtn.setAttribute('aria-busy', 'true');
      checkBtn.classList.add('is-loading');
      checkBtn.disabled = true;
      checkLabel.textContent = 'Checking demo status…';
      // In a preview route there is no stored receipt to poll, so answer from
      // the previewed record: a preview must never look like a dead button.
      const res = preview
        ? await new Promise((resolve) => setTimeout(() => resolve({ status, checkedAt: Date.now() }), 900))
        : await T.checkStatus();
      checkBtn.classList.remove('is-loading');
      checkBtn.removeAttribute('aria-busy');
      checkBtn.disabled = false;
      checkLabel.textContent = checkText;

      // Status moved on: show the receipt again so the new status is explicit.
      // In a preview the record is fixed, so there is nothing to reload.
      if (res.status !== 'pending') {
        if (!preview) window.location.reload();
        else T.toast('Still a preview', 'This sample result stays pending until you pick another outcome.');
        return;
      }
      const msg = $('check-msg');
      msg.hidden = false;
      msg.textContent = `Still pending in this local demo as of ${T.dateTime(res.checkedAt)}. No real transfer was made or checked with a bank.`;
    });
  }

  /* ---------- share sheet (mock) ---------- */

  function receiptText() {
    const label = { success: 'Demo success', pending: 'Demo pending', failed: 'Demo failed' }[status];
    const lines = [
      'Tallo demo transfer result',
      `Status: ${label}`,
      `Demo amount: ${T.money(receipt.amount)}`,
      `Demo fee: ${T.money(receipt.fee)}`,
      `Demo total: ${T.money(receipt.total)}`,
    ];
    lines.push(
      `Recipient: ${receipt.recipient.name}, ${bankLine}`,
      `Reference: ${receipt.reference}`,
      `Date and time: ${when}`,
    );
    return lines.join('\n');
  }

  const shareEls = {
    open: $('share-open'),
    scrim: $('share-scrim'),
    sheet: $('share'),
    close: $('share-close'),
  };

  function openShare() {
    shareEls.scrim.hidden = false;
    shareEls.sheet.hidden = false;
    shareEls.sheet.querySelector('.share-opt').focus();
  }
  function closeShare() {
    shareEls.sheet.hidden = true;
    shareEls.scrim.hidden = true;
    if (shareEls.open) shareEls.open.focus();
  }

  if (shareEls.open) shareEls.open.addEventListener('click', openShare);
  shareEls.close.addEventListener('click', closeShare);
  shareEls.scrim.addEventListener('click', closeShare);
  shareEls.sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeShare(); }
  });

  document.querySelectorAll('.share-opt').forEach((opt) => {
    opt.addEventListener('click', async () => {
      const kind = opt.dataset.share;
      if (kind === 'copy') {
        const ok = await T.copyText(receiptText());
        closeShare();
        if (window.TalloStates) window.TalloStates.copyFeedback(ok, 'Receipt');
        else if (ok) T.toast('Receipt copied', 'The details are on your clipboard.');
        else T.toast('Couldn’t copy', 'Try again in a moment.');
        return;
      }
      closeShare();
      T.toast('Sharing isn’t connected', 'This prototype can only copy the receipt details.');
    });
  });

  $('title').focus({ preventScroll: true });
})();
