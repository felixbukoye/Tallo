/* Transfer result receipt: success, pending, or failed.
   Status is always stated in words, not only by colour or icon.
   Pending is never presented as success. Failed is never presented as completed.
   ?state=success|pending|failed previews a variant with sample data, for design review. */
(() => {
  'use strict';

  const T = window.Tallo;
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

  // A successful transfer has been sent. Clear the draft so the next transfer starts fresh.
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
      badge: ['rcpt-badge--success', 'Successful'],
      title: 'Money sent successfully.',
      copy: `${T.money(receipt.amount)} has been sent to ${receipt.recipient.name}.`,
    },
    pending: {
      mark: iconMark('i-clock', 'rcpt-icon--pending'),
      badge: ['rcpt-badge--pending', 'Pending'],
      title: 'Your transfer is still processing.',
      copy: 'We haven’t received a final status for this transfer yet. Check its status before you try another transfer.',
    },
    failed: {
      mark: iconMark('i-circle-x', 'rcpt-icon--failed'),
      badge: ['rcpt-badge--failed', 'Failed'],
      title: 'Your transfer couldn’t go through.',
      copy: 'Here’s what happened, and what you can do next.',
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
  rows.push(row('Amount sent', T.money(receipt.amount)));
  rows.push(row('Recipient', receipt.recipient.name));
  rows.push(row('Bank', bankLine));
  if (status === 'success') {
    rows.push(row('Transfer fee', T.money(receipt.fee)));
    rows.push(row('Total debit', T.money(receipt.total), { total: true }));
  }
  rows.push(row('Reference', receipt.reference, { ref: true }));
  rows.push(row('Date and time', when));

  $('rows').innerHTML = rows.join('');
  // Details fade in one after another. Reduced motion is handled in CSS.
  [...$('rows').children].forEach((el, i) => {
    el.classList.add('stg');
    el.style.setProperty('--d', `${240 + i * 90}ms`);
  });

  if (status === 'pending') $('pending-note').hidden = false;
  if (status === 'failed') {
    $('failed-note').hidden = false;
    $('failed-title').textContent = receipt.error ? receipt.error.title : 'The transfer couldn’t be completed';
    $('failed-message').textContent = receipt.error ? ` ${receipt.error.message}` : '';
  }

  /* ---------- actions by variant ---------- */

  const actions = $('actions');
  const home = '<a class="ds-btn ds-btn--%s ds-btn--lg ds-btn--block" href="/screens/home/index.html"><span class="ds-btn__label">Back to home</span></a>';

  if (status === 'success') {
    actions.innerHTML = `
      <button type="button" class="ds-btn ds-btn--secondary ds-btn--lg ds-btn--block" id="share-open">
        <span class="ds-btn__label">Share receipt</span>
      </button>` + home.replace('%s', 'primary');
  } else if (status === 'pending') {
    actions.innerHTML = `
      <button type="button" class="ds-btn ds-btn--primary ds-btn--lg ds-btn--block" id="check">
        <span class="ds-btn__label">Check status</span>
        <span class="ds-spinner" aria-hidden="true"></span>
      </button>` + home.replace('%s', 'secondary');
  } else {
    const retry = receipt.error && receipt.error.retryable
      ? '<a class="ds-btn ds-btn--primary ds-btn--lg ds-btn--block" id="retry" href="/screens/send/review/index.html"><span class="ds-btn__label">Try again</span></a>'
      : '';
    actions.innerHTML = retry + home.replace('%s', retry ? 'secondary' : 'primary');
  }

  /* ---------- check status (pending only) ---------- */

  const checkBtn = $('check');
  if (checkBtn) {
    checkBtn.addEventListener('click', async () => {
      if (checkBtn.getAttribute('aria-busy') === 'true') return;
      checkBtn.setAttribute('aria-busy', 'true');
      checkBtn.classList.add('is-loading');
      checkBtn.disabled = true;
      const res = await T.checkStatus();
      checkBtn.classList.remove('is-loading');
      checkBtn.removeAttribute('aria-busy');
      checkBtn.disabled = false;

      // Status moved on: show the receipt again so the new status is explicit
      if (res.status !== 'pending') { window.location.reload(); return; }
      const msg = $('check-msg');
      msg.hidden = false;
      msg.textContent = `Still processing as of ${T.dateTime(res.checkedAt).split(', ').slice(-1)[0]}. We haven’t received a final status yet. Don’t send this transfer again.`;
    });
  }

  /* ---------- share sheet (mock) ---------- */

  function receiptText() {
    const label = { success: 'Successful', pending: 'Pending', failed: 'Failed' }[status];
    const lines = [
      'Tallo transfer receipt',
      `Status: ${label}`,
      `Amount sent: ${T.money(receipt.amount)}`,
    ];
    if (status === 'success') {
      lines.push(`Transfer fee: ${T.money(receipt.fee)}`, `Total debit: ${T.money(receipt.total)}`);
    }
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
        if (ok) T.toast('Receipt copied', 'The details are on your clipboard.');
        else T.toast('Couldn’t copy', 'Try again in a moment.');
        return;
      }
      closeShare();
      T.toast('Sharing isn’t connected', 'This prototype can only copy the receipt details.');
    });
  });

  $('title').focus({ preventScroll: true });
})();
