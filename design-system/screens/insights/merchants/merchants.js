/* Merchant spending rankings based on recorded transactions in the selected month. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  let selectedMonth = A.REPORT_MONTHS.includes(params.get('month')) ? params.get('month') : A.REPORT_MONTHS[0];
  let lastOpener = null;
  const previewLoading = params.get('state') === 'loading';
  const tones = ['slate', 'rose', 'mint', 'blue', 'amber'];

  const els = {
    back: $('back-link'),
    monthTrigger: $('month-trigger'),
    monthLabel: $('month-label'),
    monthSheet: $('month-sheet'),
    monthScrim: $('month-scrim'),
    monthOptions: $('month-options'),
    monthClose: $('month-close'),
    summary: $('merchant-summary'),
    topAvatar: $('top-avatar'),
    topName: $('top-name'),
    topAmount: $('top-amount'),
    total: $('merchant-period-total'),
    list: $('merchant-list'),
    skeleton: $('merchant-skeleton'),
    empty: $('merchant-empty'),
  };

  function avatarTone(id) {
    return tones[[...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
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
        closeSheet();
      });
    });
  }

  function render() {
    const merchants = A.merchantTotals(selectedMonth);
    const total = A.spendTotal(selectedMonth);
    const top = merchants[0];
    els.monthLabel.textContent = A.monthLabel(selectedMonth);
    $('merchant-data-note').textContent = A.historyDisclosure(selectedMonth);
    els.back.href = `/screens/insights/index.html?month=${encodeURIComponent(selectedMonth)}`;
    els.total.textContent = `${merchants.length} ${merchants.length === 1 ? 'merchant' : 'merchants'} · ${T.money(total)} recorded`;
    els.empty.hidden = merchants.length > 0;
    els.summary.hidden = !top;
    els.list.hidden = !top;

    if (top) {
      els.topAvatar.className = `merchant-avatar merchant-avatar--${avatarTone(top.id)}`;
      els.topAvatar.textContent = T.initials(top.name);
      els.topName.textContent = top.name;
      els.topAmount.textContent = T.money(top.amount);
      els.list.innerHTML = merchants.map((merchant, index) => `
        <a class="merchant-row" href="/screens/activity/index.html?merchant=${encodeURIComponent(merchant.id)}&amp;month=${encodeURIComponent(selectedMonth)}" aria-label="Rank ${index + 1}: ${merchant.name}, ${merchant.count} transactions, ${T.money(merchant.amount)}, ${merchant.share.toFixed(1)} percent of recorded spending">
          <span class="merchant-rank">${index + 1}</span>
          <span class="merchant-avatar merchant-avatar--${avatarTone(merchant.id)}" aria-hidden="true">${T.initials(merchant.name)}</span>
          <span class="merchant-row__main"><span class="merchant-row__name">${merchant.name}</span><span class="merchant-row__meta">${merchant.count} ${merchant.count === 1 ? 'transaction' : 'transactions'} <span aria-hidden="true">·</span> <span class="merchant-row__share">${merchant.share.toFixed(1)}% of recorded spend</span></span></span>
          <span class="merchant-row__amount">${T.money(merchant.amount)}</span>
        </a>`).join('');
    } else {
      els.list.innerHTML = '';
    }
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

  render();
  if (previewLoading) {
    els.summary.hidden = true;
    els.list.hidden = true;
    els.empty.hidden = true;
    els.skeleton.hidden = false;
  } else {
    els.skeleton.hidden = true;
  }
})();
