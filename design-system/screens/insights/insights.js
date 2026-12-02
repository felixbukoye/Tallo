/* Spending overview: selected period, known transaction dates, categories, merchants and data limits. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const T = window.Tallo;
  const UI = window.TalloUI;
  const P = window.TalloPreferences;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const requestedMonth = params.get('month');
  let selectedMonth = A.REPORT_MONTHS.includes(requestedMonth) ? requestedMonth : A.REPORT_MONTHS[0];
  let lastOpener = null;

  const els = {
    monthTrigger: $('month-trigger'),
    monthLabel: $('month-label'),
    monthSheet: $('month-sheet'),
    monthScrim: $('month-scrim'),
    monthOptions: $('month-options'),
    monthClose: $('month-close'),
    spendTotal: $('spend-total'),
    spendChange: $('spend-change'),
    spendFoot: $('spend-foot'),
    weeklyCaption: $('weekly-caption'),
    weeklyChart: $('weekly-chart'),
    categoryCount: $('category-count'),
    categoryList: $('category-list'),
    topMerchants: $('top-merchants'),
    trendLink: $('trend-link'),
    merchantLink: $('merchant-link'),
    recurringMeta: $('recurring-meta'),
    recurringLink: $('recurring-link'),
    askTali: $('ask-tali'),
    paused: $('insights-paused'),
  };

  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const percent = (value) => `${value.toFixed(1)}%`;

  function updatePeriodLinks() {
    const month = encodeURIComponent(selectedMonth);
    els.trendLink.href = `/screens/insights/trends/index.html?month=${month}`;
    els.merchantLink.href = `/screens/insights/merchants/index.html?month=${month}`;
    els.recurringLink.href = `/screens/insights/recurring/index.html?month=${month}`;
    const ask = `Where did my money go in ${A.monthLabel(selectedMonth)}?`;
    const taliParams = new URLSearchParams({ context: 'spending', month: selectedMonth, ask, back: `/screens/insights/index.html?month=${selectedMonth}` });
    els.askTali.href = `/screens/tali-chat/index.html?${taliParams.toString()}`;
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
        history.replaceState(null, '', `?month=${encodeURIComponent(selectedMonth)}`);
        render();
        closeMonthSheet();
      });
    });
  }

  function renderChange() {
    els.spendChange.textContent = 'Not enough history to compare';
    els.spendChange.className = 'change-pill change-pill--neutral';
    const purchases = A.monthTransactions(selectedMonth).filter(A.isSpending).length;
    els.spendFoot.textContent = purchases
      ? `${purchases} recorded ${purchases === 1 ? 'purchase' : 'purchases'} · ${A.historyDisclosure(selectedMonth)}`
      : A.historyDisclosure(selectedMonth);
  }

  function renderWeeklyChart() {
    const days = A.recordedSpendByDate(selectedMonth);
    const max = Math.max(1, ...days.map((day) => day.amount));
    els.weeklyCaption.textContent = `Recorded spending by date · ${A.monthLabel(selectedMonth)}`;
    els.weeklyChart.setAttribute('aria-label', 'Recorded spending by date in the available mock history');
    els.weeklyChart.innerHTML = days.length ? days.map((day) => {
      const width = day.amount ? Math.max(3, day.amount / max * 100) : 0;
      return `
        <div class="bar-row weekly-bar" role="img" aria-label="${esc(day.label)}, ${esc(day.range)}: ${T.money(day.amount)} recorded spending">
          <div class="bar-row__top"><span class="bar-row__label">${esc(day.label)} <span class="bar-row__range">${esc(day.range)}</span></span><span class="bar-row__value">${T.money(day.amount)}</span></div>
          <div class="bar-track"><span class="bar-fill bar-fill--pink" style="--bar:${width}%"></span></div>
        </div>`;
    }).join('') : '<div class="analytics-empty analytics-empty--compact"><p>No purchases appear in the available history for this month.</p></div>';
  }

  function renderCategories() {
    const categories = A.categoryTotals(selectedMonth);
    els.categoryCount.textContent = `${categories.length} ${categories.length === 1 ? 'category' : 'categories'} in sample`;
    if (!categories.length) {
      els.categoryList.innerHTML = '<div class="analytics-empty analytics-empty--compact"><svg class="ds-icon ds-icon--24" aria-hidden="true"><use href="/icons/sprite.svg#i-receipt"/></svg><p>No purchases for this month appear in the available history.</p></div>';
      return;
    }
    els.categoryList.innerHTML = categories.map((category) => `
      <a class="category-row" href="/screens/insights/category/index.html?category=${encodeURIComponent(category.slug)}&amp;month=${encodeURIComponent(selectedMonth)}" aria-label="${esc(category.name)}, ${T.money(category.amount)}, ${percent(category.share)} of recorded spending">
        <span class="category-icon category-icon--${esc(category.tone)}">${T.icon(category.icon, 20)}</span>
        <span class="category-row__main">
          <span class="category-row__top"><span class="category-row__name">${esc(category.name)}</span><span class="category-row__amount">${T.money(category.amount)}</span></span>
          <span class="category-row__bottom"><span class="category-row__share">${percent(category.share)} of recorded spend</span><span class="category-progress" role="meter" aria-label="${esc(category.name)} share of recorded spending" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${category.share.toFixed(1)}"><span class="category-progress__fill category-progress__fill--${esc(category.tone)}" style="--bar:${category.share}%"></span></span></span>
        </span>
        <svg class="ds-icon ds-icon--20 category-row__chevron" aria-hidden="true"><use href="/icons/sprite.svg#i-chevron-right"/></svg>
      </a>`).join('');
  }

  function avatarTone(id) {
    const tones = ['slate', 'rose', 'mint', 'blue', 'amber'];
    const hash = [...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return tones[hash % tones.length];
  }

  function renderTopMerchants() {
    const merchants = A.merchantTotals(selectedMonth).slice(0, 3);
    if (!merchants.length) {
      els.topMerchants.innerHTML = '<div class="analytics-empty analytics-empty--compact"><p>No purchases from this month appear in the available history.</p></div>';
      return;
    }
    els.topMerchants.innerHTML = merchants.map((merchant, index) => `
      <a class="merchant-row" href="/screens/activity/index.html?merchant=${encodeURIComponent(merchant.id)}&amp;month=${encodeURIComponent(selectedMonth)}" aria-label="${esc(merchant.name)}, ${T.money(merchant.amount)}, ${percent(merchant.share)} of recorded spending">
        <span class="merchant-rank">${index + 1}</span>
        <span class="merchant-avatar merchant-avatar--${avatarTone(merchant.id)}" aria-hidden="true">${T.initials(merchant.name)}</span>
        <span class="merchant-row__main"><span class="merchant-row__name">${esc(merchant.name)}</span><span class="merchant-row__meta">${merchant.count} ${merchant.count === 1 ? 'transaction' : 'transactions'} · ${percent(merchant.share)} of recorded spend</span></span>
        <span class="merchant-row__amount">${T.money(merchant.amount)}</span>
      </a>`).join('');
  }

  function renderRecurringPeek() {
    const recurring = A.recurringPayments();
    const monthlyTotal = recurring.reduce((sum, item) => sum + item.typicalAmount, 0);
    els.recurringMeta.textContent = recurring.length
      ? `${recurring.length} detected · about ${T.money(monthlyTotal)} a month`
      : 'Not enough history to detect a pattern';
  }

  function render() {
    els.monthLabel.textContent = A.monthLabel(selectedMonth);
    els.spendTotal.textContent = T.money(A.spendTotal(selectedMonth));
    renderChange();
    renderWeeklyChart();
    renderCategories();
    renderTopMerchants();
    renderRecurringPeek();
    updatePeriodLinks();
    renderMonthOptions();
    // Re-index the newly rendered bars so they grow again, in order, after a
    // period change. The figures themselves never animate.
    if (window.TalloMotion) window.TalloMotion.indexCharts();
  }

  function openMonthSheet() {
    lastOpener = document.activeElement;
    els.monthScrim.hidden = false;
    els.monthSheet.hidden = false;
    els.monthTrigger.setAttribute('aria-expanded', 'true');
    const selected = els.monthOptions.querySelector('[aria-selected="true"]');
    (selected || els.monthClose).focus();
  }

  function closeMonthSheet() {
    els.monthSheet.hidden = true;
    els.monthScrim.hidden = true;
    els.monthTrigger.setAttribute('aria-expanded', 'false');
    (lastOpener || els.monthTrigger).focus();
  }

  /* Settings and the Tali privacy sheet can pause financial insights. The
     recorded numbers stay (they are the user's own history); only Tali's
     spending notes stop. Re-render if the preference changes in another tab. */
  function renderInsightPreference() {
    if (!els.paused) return;
    const on = P ? P.get().taliInsights : true;
    els.paused.hidden = on;
    els.askTali.hidden = !on;
  }
  window.addEventListener('tallo:preferences-changed', renderInsightPreference);
  renderInsightPreference();

  els.monthTrigger.addEventListener('click', openMonthSheet);
  els.monthClose.addEventListener('click', closeMonthSheet);
  els.monthScrim.addEventListener('click', closeMonthSheet);
  els.monthSheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMonthSheet();
    }
  });

  render();

  if (params.get('state') === 'loading') {
    const host = $('insights-skeleton-host');
    const live = $('insights-live');
    host.replaceChildren(UI.skeleton('insights'));
    host.hidden = false;
    live.hidden = true;
    window.setTimeout(() => {
      host.hidden = true;
      live.hidden = false;
    }, 900);
  }
})();
