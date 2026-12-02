/* Month-over-month cash flow and category comparisons stay unavailable until the ledger has complete months. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  let selectedMonth = A.REPORT_MONTHS.includes(params.get('month')) ? params.get('month') : A.REPORT_MONTHS[0];
  let lastOpener = null;

  const els = {
    back: $('back-link'),
    trigger: $('month-trigger'),
    label: $('period-label'),
    sheet: $('month-sheet'),
    scrim: $('month-scrim'),
    options: $('month-options'),
    close: $('month-close'),
    empty: $('trends-empty'),
    summary: $('trends-summary'),
    chartSection: $('spending-chart-section'),
    comparisonSection: $('category-comparison-section'),
    insight: $('trend-insight'),
    insightTitle: $('trend-insight-title'),
    insightCopy: $('trend-insight-copy'),
    ask: $('ask-tali'),
  };

  function renderOptions() {
    els.options.innerHTML = A.REPORT_MONTHS.map((month) => `
      <button class="opt period-option" type="button" role="option" data-month="${month}" aria-selected="${month === selectedMonth}">
        <span class="opt__body"><span class="opt__name">${A.monthLabel(month)} vs ${A.monthLabel(A.previousMonth(month))}</span><span class="opt__meta">Full-month comparison unavailable in this sample</span></span>
        <svg class="ds-icon ds-icon--20 opt__check" aria-hidden="true"><use href="/icons/sprite.svg#i-check"/></svg>
      </button>`).join('');
    els.options.querySelectorAll('[data-month]').forEach((button) => button.addEventListener('click', () => {
      selectedMonth = button.dataset.month;
      history.replaceState(null, '', `?month=${encodeURIComponent(selectedMonth)}`);
      render();
      closeSheet();
    }));
  }

  function render() {
    const priorMonth = A.previousMonth(selectedMonth);
    const comparisonUnavailable = !A.canCompareMonths(selectedMonth);
    const emptyPreview = params.get('state') === 'empty';
    const empty = emptyPreview || comparisonUnavailable;

    els.label.textContent = `${A.monthLabel(selectedMonth)} vs ${A.monthLabel(priorMonth)}`;
    els.back.href = `/screens/insights/index.html?month=${encodeURIComponent(selectedMonth)}`;
    els.empty.hidden = !empty;
    els.summary.hidden = empty;
    els.chartSection.hidden = empty;
    els.comparisonSection.hidden = empty;

    if (empty) {
      const detail = A.historyDisclosure();
      els.empty.querySelector('h2').textContent = 'More history will make this clearer';
      els.empty.querySelector('p').textContent = `${detail} Neither month is complete, so a full-month cash-flow or category comparison would be misleading.`;
      els.insightTitle.textContent = 'There is not enough history for a trend insight.';
      els.insightCopy.textContent = detail;
      els.insight.hidden = false;
      const ask = `Can you explain what the available transaction history shows for ${A.monthLabel(selectedMonth)}, and what cannot be compared yet?`;
      const back = `/screens/insights/trends/index.html?month=${encodeURIComponent(selectedMonth)}`;
      els.ask.href = `/screens/tali-chat/index.html?${new URLSearchParams({ context: 'trends', month: selectedMonth, ask, back }).toString()}`;
    }
    renderOptions();
  }

  function openSheet() {
    lastOpener = document.activeElement;
    els.scrim.hidden = false;
    els.sheet.hidden = false;
    els.trigger.setAttribute('aria-expanded', 'true');
    (els.options.querySelector('[aria-selected="true"]') || els.close).focus();
  }
  function closeSheet() {
    els.sheet.hidden = true;
    els.scrim.hidden = true;
    els.trigger.setAttribute('aria-expanded', 'false');
    (lastOpener || els.trigger).focus();
  }
  els.trigger.addEventListener('click', openSheet);
  els.close.addEventListener('click', closeSheet);
  els.scrim.addEventListener('click', closeSheet);
  els.sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeSheet(); }
  });

  render();
})();
