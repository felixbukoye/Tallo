/* Receipt-style detail view for one transaction from the ledger. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const transaction = T.TRANSACTIONS.find((item) => item.id === params.get('id'));
  const fallback = '/screens/activity/index.html';

  function safeBackTarget(value) {
    if (!value) return fallback;
    try {
      const target = new URL(value, location.origin);
      if (target.origin !== location.origin || !target.pathname.startsWith('/screens/')) return fallback;
      return `${target.pathname}${target.search}${target.hash}`;
    } catch (error) {
      return fallback;
    }
  }

  const backTarget = safeBackTarget(params.get('from'));
  $('detail-back').href = backTarget;
  $('detail-back').setAttribute('aria-label', backTarget.startsWith('/screens/activity') ? 'Back to activity' : 'Back to previous screen');

  if (!transaction) {
    $('transaction-detail').hidden = false;
    document.querySelectorAll('.receipt-hero, .receipt-card, .receipt-copy, .transaction-actions').forEach((element) => { element.hidden = true; });
    $('transaction-not-found').hidden = false;
    document.title = 'Transaction not found · Tallo';
    return;
  }

  const statusLabels = { posted: 'Posted', pending: 'Pending', failed: 'Failed' };
  const statusIcons = { posted: 'i-circle-check', pending: 'i-clock', failed: 'i-circle-x' };
  const statusClass = transaction.status === 'posted' ? 'status-tag--posted' : transaction.status === 'pending' ? 'status-tag--pending' : 'status-tag--failed';
  const direction = transaction.amount > 0 ? 'Money in' : 'Money out';
  const typeLabel = transaction.type.charAt(0).toUpperCase() + transaction.type.slice(1);
  const dateTime = `${A.formatDate(transaction.date, { year: true })} · ${transaction.time}`;
  const amount = T.moneySigned(transaction.amount);

  function receiptRow(label, value, className = '') {
    return `<div class="receipt-row"><dt>${label}</dt><dd${className ? ` class="${className}"` : ''}>${value}</dd></div>`;
  }

  function transactionText() {
    const lines = [
      'Tallo transaction details',
      `Status: ${statusLabels[transaction.status] || 'Posted'}`,
      `Merchant or recipient: ${transaction.merchant}`,
      `Amount: ${amount} (${direction})`,
      `Type: ${typeLabel}`,
      `Category: ${transaction.category}`,
      `Date: ${dateTime}`,
      `Reference: ${transaction.reference}`,
      `Payment method: ${transaction.paymentMethod}`,
    ];
    if (transaction.description) lines.push(`Description: ${transaction.description}`);
    if (transaction.narration) lines.push(`Narration: ${transaction.narration}`);
    return lines.join('\n');
  }

  function toast(title, message) {
    T.toast(title, message);
  }

  function render() {
    document.title = 'Transaction details · Tallo';
    $('transaction-detail').hidden = false;
    $('transaction-not-found').hidden = true;
    const detailLogo = T.merchantLogo(transaction.merchantId);
    $('detail-icon').innerHTML = detailLogo ? `<img class="txn__logo" src="${detailLogo}" alt="">` : T.icon(transaction.icon, 24);
    $('detail-icon').classList.toggle('receipt-hero__icon--logo', Boolean(detailLogo));
    $('detail-amount').textContent = amount;
    $('detail-amount').classList.toggle('is-in', transaction.amount > 0);
    $('transaction-merchant').textContent = transaction.merchant;
    const statusTag = $('transaction-status');
    statusTag.className = `status-tag ${statusClass}`;
    statusTag.innerHTML = `${T.icon(statusIcons[transaction.status] || 'i-circle-check', 16)}<span>${statusLabels[transaction.status] || 'Posted'}</span>`;
    // Re-rendering a status counts as a change: let the chip re-enter once.
    statusTag.classList.add('is-updated');

    const rows = [
      receiptRow('Direction', direction),
      receiptRow('Transaction type', typeLabel),
      receiptRow('Category', transaction.category),
      receiptRow('Date and time', dateTime),
      receiptRow('Reference', `<span id="reference-value">${transaction.reference}</span>`, 'is-ref'),
      receiptRow('Payment method', transaction.paymentMethod),
      receiptRow('Status', statusLabels[transaction.status] || 'Posted'),
    ];
    if (transaction.description) rows.push(receiptRow('Description', transaction.description));
    if (transaction.narration) rows.push(receiptRow('Narration', transaction.narration));
    $('receipt-rows').innerHTML = rows.join('');

    const prompt = `Can you explain this ${transaction.type} to ${transaction.merchant} for ${amount} on ${A.formatDate(transaction.date, { year: true })}?`;
    $('ask-tali').href = `/screens/tali-chat/index.html?${new URLSearchParams({ context: 'transaction', transaction: transaction.id, ask: prompt, back: backTarget }).toString()}`;
  }

  const share = {
    open: $('share-open'),
    sheet: $('share-sheet'),
    scrim: $('share-scrim'),
    close: $('share-close'),
  };

  function openShare() {
    share.scrim.hidden = false;
    share.sheet.hidden = false;
    share.open.setAttribute('aria-expanded', 'true');
    share.sheet.querySelector('.share-opt').focus();
  }
  function closeShare() {
    share.sheet.hidden = true;
    share.scrim.hidden = true;
    share.open.setAttribute('aria-expanded', 'false');
    share.open.focus();
  }

  $('copy-reference').addEventListener('click', async () => {
    const copied = await T.copyText(transaction.reference);
    if (window.TalloStates) window.TalloStates.copyFeedback(copied, 'Reference');
    else if (copied) toast('Reference copied', 'The transaction reference is on your clipboard.');
    else toast('Couldn’t copy reference', 'Select the reference and copy it manually.');
  });

  share.open.addEventListener('click', openShare);
  share.close.addEventListener('click', closeShare);
  share.scrim.addEventListener('click', closeShare);
  share.sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeShare(); }
  });

  document.querySelectorAll('[data-share]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (button.dataset.share === 'copy') {
        const copied = await T.copyText(transactionText());
        closeShare();
        toast(copied ? 'Details copied' : 'Couldn’t copy details', copied ? 'Transaction details are ready to share.' : 'Select the receipt details and copy them manually.');
        return;
      }
      if (navigator.share) {
        try {
          await navigator.share({ title: 'Tallo transaction', text: transactionText() });
        } catch (error) {
          if (error.name !== 'AbortError') toast('Share unavailable', 'You can copy the transaction details instead.');
        }
      } else {
        await T.copyText(transactionText());
        toast('Details ready to share', 'Your device does not support the native share menu, so the receipt details were copied.');
      }
      closeShare();
    });
  });

  render();
})();
