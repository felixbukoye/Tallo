/* Category detail: totals, comparison, transaction frequency and merchant mix. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const category = A.getCategory(params.get('category') || 'food');
  let selectedMonth = A.REPORT_MONTHS.includes(params.get('month')) ? params.get('month') : A.REPORT_MONTHS[0];
  let lastOpener = null;

  const els = {
    back: $('back-link'),
    monthTrigger: $('month-trigger'),
    monthLabel: $('month-label'),
    monthSheet: $('month-sheet'),
    monthScrim: $('month-scrim'),
    monthOptions: $('month-options'),
    monthClose: $('month-close'),
    name: $('category-name'),
    summary: $('category-summary'),
    icon: $('category-icon'),
    total: $('category-total'),
    share: $('category-share'),
    change: $('category-change'),
    chartCaption: $('category-chart-caption'),
    chart: $('category-chart'),
    trendEmpty: $('trend-empty'),
    frequency: $('frequency-value'),
    average: $('average-value'),
    largest: $('largest-transactions'),
    merchantCount: $('merchant-count'),
    merchants: $('category-merchants'),
    empty: $('category-empty'),
    emptyCopy: $('empty-copy'),
    emptyIcon: $('empty-category-icon'),
    ask: $('ask-tali'),
    chartSection: $('category-chart-section'),
    metrics: $('category-metrics'),
    largestSection: $('largest-section'),
    merchantSection: $('category-merchants-section'),
  };

  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const money = T.money;

  function detailUrl(transaction) {
    const from = `/screens/insights/category/index.html?category=${encodeURIComponent(category.slug)}&month=${encodeURIComponent(selectedMonth)}`;
    return `/screens/activity/transaction/index.html?id=${encodeURIComponent(transaction.id)}&from=${encodeURIComponent(from)}`;
  }

  function renderMonthOptions() {
    els.monthOptions.innerHTML = A.REPORT_MONTHS.map((month) => `
      <button class="opt period-option" type="button" role="option" data-month="${month}" aria-selected="${month === selectedMonth}">
        <span class="opt__body"><span class="opt__name">${A.monthLabel(month)}</span><span class="opt__meta">${A.monthTransactions(month).filter(A.isPosted).length} posted transactions</span></span>
        <svg class="ds-icon ds-icon--20 opt__check" aria-hidden="true"><use href="/icons/sprite.svg#i-check"/></svg>
      </button>`).join('');
    els.monthOptions.querySelectorAll('[data-month]').forEach((button) => {
      button.addEventListener('click', () => {
        selectedMonth = button.dataset.month;
        history.replaceState(null, '', `?category=${encodeURIComponent(category.slug)}&month=${encodeURIComponent(selectedMonth)}`);
        render();
        closeSheet();
      });
    });
  }

  function renderCategoryChart() {
    els.chartCaption.textContent = `Monthly comparison · ${category.name}`;
    els.chart.hidden = true;
    els.trendEmpty.hidden = false;
    els.trendEmpty.querySelector('p').textContent = `The available sample is too short to show a meaningful ${category.name.toLowerCase()} trend. Monthly history is incomplete, so no comparison is shown.`;
  }

  function renderTransactions(transactions) {
    const largest = [...transactions].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 3);
    els.largest.innerHTML = largest.length ? largest.map((transaction) => `
      <a class="transaction-row" href="${detailUrl(transaction)}" aria-label="${esc(transaction.merchant)}, ${money(transaction.amount)}, ${A.formatDate(transaction.date, { year: true })}">
        <span class="transaction-row__icon">${T.icon(transaction.icon, 20)}</span>
        <span class="transaction-row__body"><span class="transaction-row__name">${esc(transaction.merchant)}</span><span class="transaction-row__meta">${A.formatDate(transaction.date)} · ${esc(transaction.time)}</span></span>
        <span class="transaction-row__right"><span class="transaction-row__amount">${T.moneySigned(transaction.amount)}</span></span>
      </a>`).join('') : '<div class="analytics-empty analytics-empty--compact"><p>No transactions in this category for the selected month.</p></div>';
  }

  function renderMerchants() {
    const merchants = A.merchantTotals(selectedMonth, { category: category.name });
    els.merchantCount.textContent = `${merchants.length} ${merchants.length === 1 ? 'merchant' : 'merchants'}`;
    if (!merchants.length) {
      els.merchants.innerHTML = '<div class="analytics-empty analytics-empty--compact"><p>No merchant details to show yet.</p></div>';
      return;
    }
    const toneList = ['slate', 'rose', 'mint', 'blue', 'amber'];
    els.merchants.innerHTML = merchants.map((merchant) => {
      const tone = toneList[[...merchant.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % toneList.length];
      return `
        <a class="merchant-row" href="/screens/activity/index.html?merchant=${encodeURIComponent(merchant.id)}&amp;category=${encodeURIComponent(category.slug)}&amp;month=${encodeURIComponent(selectedMonth)}" aria-label="${esc(merchant.name)}, ${money(merchant.amount)} spent">
          <span class="merchant-avatar merchant-avatar--${tone}" aria-hidden="true">${T.initials(merchant.name)}</span>
          <span class="merchant-row__main"><span class="merchant-row__name">${esc(merchant.name)}</span><span class="merchant-row__meta">${merchant.count} ${merchant.count === 1 ? 'purchase' : 'purchases'} · ${merchant.share.toFixed(1)}% of ${esc(category.name)}</span></span>
          <span class="merchant-row__amount">${money(merchant.amount)}</span>
        </a>`;
    }).join('');
  }

  function render() {
    const details = A.categoryTotal(selectedMonth, category.name);
    const total = details.amount;
    const hasData = details.count > 0;
    const transactions = A.categoryTransactions(category.name, selectedMonth);

    document.title = `${category.name} spending breakdown · Tallo`;
    $('top-title').textContent = category.name;
    els.back.href = `/screens/insights/index.html?month=${encodeURIComponent(selectedMonth)}`;
    els.monthLabel.textContent = A.monthLabel(selectedMonth);
    els.name.textContent = category.name;
    els.icon.className = `category-icon category-icon--${category.tone}`;
    els.icon.innerHTML = T.icon(category.icon, 20);
    els.emptyIcon.className = `category-icon category-icon--${category.tone}`;
    els.emptyIcon.innerHTML = T.icon(category.icon, 24);
    els.summary.textContent = `${details.count} recorded ${details.count === 1 ? 'purchase' : 'purchases'} in ${A.monthLabel(selectedMonth)} · partial sample`;
    els.total.textContent = money(total);
    els.share.textContent = `${details.share.toFixed(1)}% of recorded spending`;
    els.change.textContent = 'Not enough history to compare';
    els.change.className = 'change-pill change-pill--neutral';
    els.frequency.textContent = `${details.count} recorded ${details.count === 1 ? 'purchase' : 'purchases'}`;
    els.average.textContent = details.count ? money(total / details.count) : '—';
    els.emptyCopy.textContent = `No ${category.name.toLowerCase()} purchases appear in the available mock history for ${A.monthLabel(selectedMonth)}. The sample is incomplete, so this does not mean there was no spending.`;
    els.ask.querySelector('.ask__title').textContent = `Ask Tali about ${category.name}`;
    els.ask.querySelector('.ask__sub').textContent = `Explore your ${category.name.toLowerCase()} spending in ${A.monthLabel(selectedMonth)}.`;
    const ask = `How much did I spend on ${category.name} in ${A.monthLabel(selectedMonth)}?`;
    const back = `/screens/insights/category/index.html?category=${encodeURIComponent(category.slug)}&month=${encodeURIComponent(selectedMonth)}`;
    els.ask.href = `/screens/tali-chat/index.html?${new URLSearchParams({ context: 'category', category: category.name, month: selectedMonth, ask, back }).toString()}`;

    const unavailable = !hasData;
    els.empty.hidden = !unavailable;
    els.categoryFocus?.toggleAttribute('hidden', unavailable);
    els.total.closest('.detail-total').hidden = unavailable;
    els.chartSection.hidden = unavailable;
    els.metrics.hidden = unavailable;
    els.largestSection.hidden = unavailable;
    els.merchantSection.hidden = unavailable;
    els.ask.hidden = unavailable;
    if (unavailable) {
      renderMonthOptions();
      return;
    }

    renderCategoryChart();
    renderTransactions(transactions);
    renderMerchants();
    renderMonthOptions();
  }

  function openSheet() {
    lastOpener = document.activeElement;
    els.monthScrim.hidden = false;
    els.monthSheet.hidden = false;
    els.monthTrigger.setAttribute('aria-expanded', 'true');
    (els.monthOptions.querySelector('[aria-selected="true"]') || els.monthClose).focus();
  }
  function closeSheet() {
    els.monthSheet.hidden = true;
    els.monthScrim.hidden = true;
    els.monthTrigger.setAttribute('aria-expanded', 'false');
    (lastOpener || els.monthTrigger).focus();
  }

  els.monthTrigger.addEventListener('click', openSheet);
  els.monthClose.addEventListener('click', closeSheet);
  els.monthScrim.addEventListener('click', closeSheet);
  els.monthSheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeSheet(); }
  });

  // set below for the empty-state toggle
  els.categoryFocus = $('category-focus');
  render();
})();
