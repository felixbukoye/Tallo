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

  document.title = 'Review demo bill payment · Tallo';
  const amount = T.round2(Number(draft.amount));
  const fee = T.FEE;
  const total = T.round2(amount + fee);
  $('review-biller').textContent = biller.name;
  $('review-service').textContent = `${biller.service} · fictional demo biller`;
  $('review-category').textContent = category.name;
  $('review-reference').textContent = B.maskReference(draft.customerReference);
  $('review-amount').textContent = T.money(amount);
  $('review-fee').textContent = T.money(fee);
  $('review-total').textContent = T.money(total);
  $('review-icon').innerHTML = T.icon(category.icon, 24);
  $('edit-bill').href = draft.formUrl || `/screens/bills/form/index.html?category=${encodeURIComponent(category.id)}&biller=${encodeURIComponent(biller.id)}`;
  $('review-back').href = $('edit-bill').href;

  const confirm = $('confirm-demo');
  confirm.addEventListener('click', () => {
    if (confirm.disabled) return;
    confirm.disabled = true;
    confirm.setAttribute('aria-busy', 'true');
    confirm.classList.add('is-loading');
    confirm.querySelector('.ds-btn__label').textContent = 'Preparing demo result…';

    window.setTimeout(() => {
      const lastDigit = Math.floor(amount) % 10;
      const status = lastDigit === 7 ? 'pending' : lastDigit === 9 ? 'failed' : 'success';
      const reference = `DEMO-BILL-${T.makeReference().replace(/^TLO-/, '')}`;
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
      if (!saved) {
        confirm.disabled = false;
        confirm.removeAttribute('aria-busy');
        confirm.classList.remove('is-loading');
        confirm.querySelector('.ds-btn__label').textContent = 'Confirm demo payment';
        T.toast('Demo result not saved', 'This browser could not store the simulated result. No payment was made.');
        return;
      }
      window.location.href = '/screens/bills/result/index.html';
    }, 650);
  });
})();
