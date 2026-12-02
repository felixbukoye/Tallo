/* Recurring charges are inferred from the repeated transactions in the mock ledger. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const previewLoading = params.get('state') === 'loading';
  const items = A.recurringPayments();
  const monthlyTotal = items.reduce((sum, item) => sum + item.typicalAmount, 0);
  const max = Math.max(1, ...items.map((item) => item.typicalAmount));
  const tones = ['slate', 'rose', 'mint', 'blue', 'amber'];

  function avatarTone(id) {
    return tones[[...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
  }

  function render() {
    $('recurring-skeleton').hidden = true;
    $('recurring-total-section').hidden = false;
    $('recurring-list-section').hidden = false;
    $('recurring-notice').hidden = false;
    $('recurring-total').textContent = items.length ? T.money(monthlyTotal) : '—';
    $('recurring-summary').textContent = items.length
      ? `${items.length} detected ${items.length === 1 ? 'payment' : 'payments'} · based on repeated history`
      : 'Not enough repeated history to confirm a recurring total';
    $('recurring-count').textContent = items.length ? `${items.length} ${items.length === 1 ? 'payment' : 'payments'}` : 'None confirmed';
    $('recurring-empty').hidden = items.length > 0;
    $('recurring-list').hidden = items.length === 0;
    $('ask-tali').hidden = false;

    $('recurring-chart').innerHTML = items.length ? items.map((item) => `
      <div class="recurring-bar" role="img" aria-label="${item.name}: ${T.money(item.typicalAmount)} monthly">
        <span class="recurring-bar__label">${item.name}</span><span class="recurring-bar__amount">${T.money(item.typicalAmount)}</span>
        <span class="bar-track"><span class="bar-fill bar-fill--neutral" style="--bar:${item.typicalAmount / max * 100}%"></span></span>
      </div>`).join('') : '<p class="recurring-chart-empty">A monthly summary needs more repeated transaction history.</p>';

    $('recurring-list').innerHTML = items.map((item) => {
      const lastDate = A.formatDate(item.lastTransaction.date, { year: true });
      const nextDate = item.nextExpectedDate && item.nextExpectedDate > A.AS_OF_DATE
        ? ` · Next expected ${A.formatDate(item.nextExpectedDate)}`
        : '';
      const category = A.getCategory(item.category);
      return `
        <a class="recurring-row" href="/screens/activity/index.html?merchant=${encodeURIComponent(item.id)}&amp;recurring=1" aria-label="${item.name}, typically ${T.money(item.typicalAmount)} monthly, last charged ${lastDate}${nextDate ? `, ${nextDate.replace(' · ', '')}` : ''}">
          <span class="category-icon category-icon--${category.tone}">${T.icon(item.icon, 20)}</span>
          <span class="recurring-row__main"><span class="recurring-row__name">${item.name}</span><span class="recurring-row__meta">${item.frequency} · ${category.name}</span><span class="recurring-row__dates">Last transaction ${lastDate}${nextDate}</span></span>
          <span class="recurring-row__amount">${T.money(item.typicalAmount)}<br><span class="recurring-row__meta">typical</span></span>
        </a>`;
    }).join('');

    const contextNames = items.map((item) => `${item.name} ${T.money(item.typicalAmount)}`).join(', ');
    const ask = items.length
      ? `Explain my recurring payments: ${contextNames}.`
      : 'Can you check whether there is enough history to identify recurring payments?';
    $('ask-tali').href = `/screens/tali-chat/index.html?${new URLSearchParams({ context: 'recurring', ask, back: '/screens/insights/recurring/index.html' }).toString()}`;
  }

  if (previewLoading) {
    $('recurring-skeleton').hidden = false;
    $('recurring-total-section').hidden = true;
    $('recurring-list-section').hidden = true;
    $('recurring-notice').hidden = true;
    $('ask-tali').hidden = true;
    $('recurring-empty').hidden = true;
    setTimeout(render, 900);
  } else {
    render();
  }
})();
