/* Mock bill outcome receipt. All three statuses remain local and never call a provider. */
(() => {
  'use strict';

  const B = window.TalloBills;
  const T = window.Tallo;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const result = B.getResult();
  const biller = result && B.billerById(result.billerId);
  const category = result && B.categoryById(result.category);

  if (!result || !['success', 'pending', 'failed'].includes(result.status) || !biller || !category) {
    window.location.replace('/screens/bills/index.html');
    return;
  }

  const copy = {
    success: {
      status: 'Simulated success', icon: 'i-circle-check', title: 'Demo payment simulated successfully.',
      message: 'This is a simulated success. No biller was contacted and no money moved.',
      next: 'This reference is not a live provider confirmation.',
    },
    pending: {
      status: 'Simulated pending', icon: 'i-clock', title: 'Demo payment is still pending.',
      message: 'The simulation returned a pending state. No biller was contacted and no money moved.',
      next: 'This screen cannot check a provider, so this is not a live payment status.',
    },
    failed: {
      status: 'Simulated failure', icon: 'i-circle-x', title: 'Demo payment failed.',
      message: 'The simulation did not complete. No biller was contacted and no money moved.',
      next: 'You can review the same details and try again, or return Home.',
    },
  }[result.status];

  document.title = `${copy.status} · Tallo`;
  $('result-status').textContent = copy.status;
  $('result-status').classList.add(`bill-result__status--${result.status}`);
  $('result-icon').innerHTML = T.icon(copy.icon, 24);
  $('result-icon').classList.add(`bill-result__icon--${result.status}`);
  $('result-title').textContent = copy.title;
  $('result-copy').textContent = copy.message;
  $('result-next-step').textContent = copy.next;

  const rows = [
    ['Biller', biller.name],
    ['Service', biller.service],
    ['Category', category.name],
    ['Customer reference', B.maskReference(result.customerReference)],
    ['Amount', T.money(result.amount)],
    ['Service fee', T.money(result.fee)],
    ['Total (amount + fee)', T.money(result.total)],
    ['Demo reference', result.reference],
    ['Created', T.dateTime(result.createdAt)],
  ];
  $('result-rows').replaceChildren();
  rows.forEach(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'bill-result__row';
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    $('result-rows').appendChild(row);
  });

  const retry = $('retry-bill');
  const check = $('check-bill-status');
  const another = $('another-bill');
  retry.hidden = result.status !== 'failed' || !result.retryable;
  check.hidden = result.status !== 'pending';
  another.classList.toggle('ds-btn--secondary', result.status === 'failed' || result.status === 'pending');
  another.classList.toggle('ds-btn--primary', result.status === 'success');

  retry.addEventListener('click', async () => {
    const confirmed = await UI.confirm({
      title: 'Retry this demo payment?',
      message: 'This only creates a new local simulation. Review the bill details again first; no live payment will be made.',
      details: [['Biller', biller.name], ['Amount', T.money(result.amount)], ['Previous reference', result.reference]],
      confirmLabel: 'Review demo payment',
      cancelLabel: 'Not now',
      iconName: 'i-repeat',
      destructive: false,
      opener: retry,
    });
    if (confirmed) window.location.href = '/screens/bills/review/index.html';
  });

  check.addEventListener('click', () => {
    if (check.getAttribute('aria-busy') === 'true') return;
    const label = check.querySelector('.ds-btn__label') || check;
    const text = label.textContent;
    check.setAttribute('aria-busy', 'true');
    check.classList.add('is-loading');
    check.disabled = true;
    label.textContent = 'Checking demo status…';
    window.setTimeout(() => {
      check.classList.remove('is-loading');
      check.removeAttribute('aria-busy');
      check.disabled = false;
      label.textContent = text;
      T.toast('Still pending in this demo', 'No biller or live status service is connected.');
    }, 600);
  });

  const done = $('done');
  another.addEventListener('click', () => B.clearFlow());
  done.addEventListener('click', () => B.clearFlow());
})();
