/* Review step for a local-only bill payment simulation. */
(() => {
  'use strict';

  const B = window.TalloBills;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const draft = B.getDraft();
  const biller = draft && B.billerById(draft.billerId);
  const category = draft && B.categoryById(draft.category);

  if (!draft || !biller || !category || !(Number(draft.amount) > 0)) {
    window.location.replace('/screens/bills/index.html');
    return;
  }

  document.title = 'Review bill payment · Tallo';
  const amount = T.round2(Number(draft.amount));
  const fee = T.FEE;
  const total = T.round2(amount + fee);
  $('review-biller').textContent = biller.name;
  $('review-service').textContent = `${biller.service}`;
  $('review-category').textContent = category.name;
  $('review-reference').textContent = B.maskReference(draft.customerReference);
  $('review-amount').textContent = T.money(amount);
  $('review-fee').textContent = T.money(fee);
  $('review-total').textContent = T.money(total);
  $('review-icon').innerHTML = biller.logo
    ? `<img class="txn__logo" src="${biller.logo}" alt="">`
    : T.icon(category.icon, 24);
  $('review-icon').classList.toggle('bill-review-card__icon--logo', Boolean(biller.logo));
  $('edit-bill').href = draft.formUrl || `/screens/bills/form/index.html?category=${encodeURIComponent(category.id)}&biller=${encodeURIComponent(biller.id)}`;
  $('review-back').href = $('edit-bill').href;

  const confirm = $('confirm-demo');
  confirm.addEventListener('click', () => {
    if (confirm.disabled) return;
    confirm.disabled = true;
    confirm.setAttribute('aria-busy', 'true');
    confirm.classList.add('is-loading');
    confirm.querySelector('.ds-btn__label').textContent = 'Processing…';

    window.setTimeout(() => {
      const lastDigit = Math.floor(amount) % 10;
      const status = lastDigit === 7 ? 'pending' : lastDigit === 9 ? 'failed' : 'success';
      const reference = `BILL-${T.makeReference().replace(/^TLO-/, '')}`;
      const saved = B.saveResult({
        status,
        retryable: status === 'failed',
        reference,
        category: category.id,
        billerId: biller.id,
        customerReference: draft.customerReference,
        amount,
        fee,
        total,
        createdAt: Date.now(),
        outcomeRule: 'whole-dollar digit: 7 pending, 9 failed, otherwise success',
      });
      // Record the demo payment in the shared ledger: it shows up in recent
      // activity and moves the sample balance and spending. Failed attempts
      // record nothing. The reference makes replays idempotent.
      if (saved && status !== 'failed') {
        T.recordActivity({
          ref: reference,
          merchant: biller.name,
          merchantId: biller.id,
          category: biller.txnCategory,
          icon: biller.txnIcon,
          amount: -total,
          type: 'bill payment',
          status: status === 'pending' ? 'pending' : 'posted',
        });
      }
      if (!saved) {
        confirm.disabled = false;
        confirm.removeAttribute('aria-busy');
        confirm.classList.remove('is-loading');
        confirm.querySelector('.ds-btn__label').textContent = 'Confirm payment';
        T.toast('Result not saved', 'This browser couldn’t save the result. No payment was made.');
        return;
      }
      window.location.href = '/screens/bills/result/index.html';
    }, 650);
  });
})();
