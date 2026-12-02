/* Searchable, filterable transaction history with date grouping and detail navigation. */
(() => {
  'use strict';

  const A = window.TalloAnalytics;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const previewEmpty = params.get('state') === 'empty';
  const recurringIds = new Set(A.recurringPayments().map((item) => item.id));
  const dateOptions = [...new Set(T.TRANSACTIONS.map(A.monthKey))].sort().reverse();
  const categoryOptions = [...new Set([...A.CATEGORIES.map((item) => item.name), 'Income', 'Transfer'])];
  const merchantFromQuery = params.get('merchant') || '';
  const initialCategory = (value) => {
    if (!value) return 'all';
    const lower = value.toLowerCase();
    if (lower === 'income') return 'Income';
    if (lower === 'transfer') return 'Transfer';
    return A.getCategory(value).name;
  };

  const state = {
    date: dateOptions.includes(params.get('month')) ? params.get('month') : 'all',
    category: initialCategory(params.get('category')),
    type: ['in', 'out'].includes(params.get('type')) ? params.get('type') : 'all',
    merchant: merchantFromQuery,
    recurring: params.get('recurring') === '1',
    search: '',
    sheet: null,
    lastOpener: null,
  };

  const els = {
    search: $('activity-search'),
    searchClear: $('search-clear'),
    dateButton: $('date-filter-button'),
    categoryButton: $('category-filter-button'),
    typeButton: $('type-filter-button'),
    chips: $('filter-chips'),
    count: $('activity-count'),
    dataNote: $('activity-data-note'),
    list: $('activity-list'),
    empty: $('activity-empty'),
    emptyTitle: $('activity-empty-title'),
    emptyCopy: $('activity-empty-copy'),
    clearFilters: $('clear-filters'),
    clearSearch: $('clear-search'),
    emptyIcon: document.querySelector('.activity-empty__icon use'),
    skeleton: $('activity-skeleton'),
    sheet: $('filter-sheet'),
    scrim: $('filter-scrim'),
    sheetTitle: $('filter-sheet-title'),
    options: $('filter-options'),
    close: $('filter-close'),
  };

  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function merchantName(id) {
    const transaction = T.TRANSACTIONS.find((item) => item.merchantId === id);
    return transaction ? transaction.merchant : id;
  }

  function serializeFilters() {
    const next = new URLSearchParams();
    if (state.date !== 'all') next.set('month', state.date);
    if (state.category !== 'all') next.set('category', state.category.toLowerCase());
    if (state.type !== 'all') next.set('type', state.type);
    if (state.merchant) next.set('merchant', state.merchant);
    if (state.recurring) next.set('recurring', '1');
    history.replaceState(null, '', `${location.pathname}${next.toString() ? `?${next}` : ''}`);
  }

  function updateFilterButtons() {
    els.dateButton.classList.toggle('is-active', state.date !== 'all');
    els.categoryButton.classList.toggle('is-active', state.category !== 'all');
    els.typeButton.classList.toggle('is-active', state.type !== 'all');
  }

  function removeFilter(kind) {
    if (kind === 'date') state.date = 'all';
    if (kind === 'category') state.category = 'all';
    if (kind === 'type') state.type = 'all';
    if (kind === 'merchant') state.merchant = '';
    if (kind === 'recurring') state.recurring = false;
    serializeFilters();
    render();
  }

  function renderChips() {
    const chips = [];
    if (state.date !== 'all') chips.push(['date', A.monthLabel(state.date)]);
    if (state.category !== 'all') chips.push(['category', state.category]);
    if (state.type !== 'all') chips.push(['type', state.type === 'in' ? 'Money in' : 'Money out']);
    if (state.merchant) chips.push(['merchant', `Merchant: ${merchantName(state.merchant)}`]);
    if (state.recurring) chips.push(['recurring', 'Recurring']);
    els.chips.hidden = chips.length === 0;
    els.chips.innerHTML = chips.map(([kind, label]) => `
      <span class="filter-chip">${esc(label)}<button type="button" data-remove="${kind}" aria-label="Remove ${esc(label)} filter"><svg class="ds-icon ds-icon--16" aria-hidden="true"><use href="/icons/sprite.svg#i-x"/></svg></button></span>`).join('');
    els.chips.querySelectorAll('[data-remove]').forEach((button) => button.addEventListener('click', () => removeFilter(button.dataset.remove)));
    updateFilterButtons();
  }

  function matchingTransactions() {
    const query = state.search.trim().toLowerCase();
    const source = previewEmpty ? [] : T.TRANSACTIONS;
    return A.sortedTransactions(source.filter((transaction) => {
      if (state.date !== 'all' && A.monthKey(transaction) !== state.date) return false;
      if (state.category !== 'all' && transaction.category.toLowerCase() !== state.category.toLowerCase()) return false;
      if (state.type === 'in' && transaction.amount <= 0) return false;
      if (state.type === 'out' && transaction.amount >= 0) return false;
      if (state.merchant && transaction.merchantId !== state.merchant) return false;
      if (state.recurring && !recurringIds.has(transaction.merchantId)) return false;
      if (query) {
        const haystack = [transaction.merchant, transaction.category, transaction.description, transaction.reference, T.moneySigned(transaction.amount)]
          .filter(Boolean).join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    }));
  }

  function transactionRow(transaction) {
    const isIncoming = transaction.amount > 0;
    const status = transaction.status !== 'posted'
      ? `<span class="transaction-row__status${transaction.status === 'failed' ? ' transaction-row__status--failed' : ''}">${transaction.status === 'failed' ? 'Failed' : 'Pending'}</span>`
      : '';
    const from = `${location.pathname}${location.search}`;
    const href = `/screens/activity/transaction/index.html?id=${encodeURIComponent(transaction.id)}&from=${encodeURIComponent(from)}`;
    return `
      <a class="transaction-row" href="${href}" aria-label="${esc(transaction.merchant)}, ${isIncoming ? 'money in' : 'money out'}, ${T.moneySigned(transaction.amount)}, ${esc(transaction.category)}, ${A.formatDate(transaction.date, { year: true })}${transaction.status !== 'posted' ? `, ${transaction.status}` : ''}">
        <span class="transaction-row__icon" data-tone="${transaction.tone}">${T.icon(transaction.icon, 20)}</span>
        <span class="transaction-row__body"><span class="transaction-row__name">${esc(transaction.merchant)}</span><span class="transaction-row__meta">${esc(transaction.category)} · ${esc(transaction.time)}</span></span>
        <span class="transaction-row__right"><span class="transaction-row__amount${isIncoming ? ' is-in' : ''}">${T.moneySigned(transaction.amount)}</span><span class="transaction-row__direction">${isIncoming ? 'Money in' : 'Money out'}</span>${status}</span>
      </a>`;
  }

  function renderList(transactions) {
    const groups = new Map();
    transactions.forEach((transaction) => {
      const rows = groups.get(transaction.date) || [];
      rows.push(transaction);
      groups.set(transaction.date, rows);
    });
    els.list.innerHTML = [...groups.entries()].map(([date, rows]) => `
      <section class="date-group" aria-label="${A.groupDateLabel(date)}">
        <h2 class="date-group__title">${A.groupDateLabel(date)}</h2>
        <div class="activity-transactions">${rows.map(transactionRow).join('')}</div>
      </section>`).join('');
  }

  function render() {
    renderChips();
    els.dataNote.textContent = A.historyDisclosure(state.date === 'all' ? undefined : state.date);
    els.searchClear.hidden = !state.search;
    const transactions = matchingTransactions();
    els.count.textContent = `${transactions.length} ${transactions.length === 1 ? 'transaction' : 'transactions'}`;
    els.list.hidden = transactions.length === 0;
    els.empty.hidden = transactions.length > 0;
    if (!transactions.length) {
      const showHistoryEmpty = previewEmpty && !state.search;
      els.emptyTitle.textContent = showHistoryEmpty ? 'No transactions yet' : 'No matching transactions';
      els.emptyCopy.textContent = showHistoryEmpty
        ? 'This is an empty history preview. It does not represent a real account balance or activity.'
        : state.search
          ? `No results for “${state.search}”. Try a different search or remove a filter.`
          : 'Try another search or remove a filter to see more activity.';
      els.clearFilters.textContent = showHistoryEmpty ? 'Back to Home' : 'Clear filters';
      // The search-specific action only appears when a query caused the gap.
      els.clearSearch.hidden = !state.search || showHistoryEmpty;
      if (els.emptyIcon) els.emptyIcon.setAttribute('href', `/icons/sprite.svg#${showHistoryEmpty ? 'i-receipt' : 'i-search'}`);
    } else {
      renderList(transactions);
    }
  }

  function getOptions(kind) {
    if (kind === 'date') {
      return [['all', 'All dates', 'Every available transaction'], ...dateOptions.map((month) => [month, A.monthLabel(month), `${A.monthTransactions(month).length} transactions`])];
    }
    if (kind === 'category') {
      return [['all', 'All categories', ''], ...categoryOptions.map((category) => [category, category, ''])];
    }
    return [['all', 'All types', ''], ['in', 'Money in', 'Deposits and refunds'], ['out', 'Money out', 'Purchases, bills and transfers']];
  }

  function selectedOption(kind) {
    if (kind === 'date') return state.date;
    if (kind === 'category') return state.category;
    return state.type;
  }

  function openFilter(kind, opener) {
    state.sheet = kind;
    state.lastOpener = opener;
    els.sheetTitle.textContent = kind === 'date' ? 'Filter by date' : kind === 'category' ? 'Filter by category' : 'Filter by transaction type';
    const current = selectedOption(kind);
    els.options.innerHTML = getOptions(kind).map(([value, label, hint]) => `
      <button class="opt" type="button" role="option" data-value="${esc(value)}" aria-selected="${value === current}">
        <span class="opt__body"><span class="opt__name">${esc(label)}</span>${hint ? `<span class="opt__meta">${esc(hint)}</span>` : ''}</span>
        <svg class="ds-icon ds-icon--20 opt__check" aria-hidden="true"><use href="/icons/sprite.svg#i-check"/></svg>
      </button>`).join('');
    els.options.querySelectorAll('[data-value]').forEach((button) => button.addEventListener('click', () => {
      const value = button.dataset.value;
      if (kind === 'date') state.date = value;
      else if (kind === 'category') state.category = value;
      else state.type = value;
      serializeFilters();
      closeFilter();
      render();
    }));
    els.scrim.hidden = false;
    els.sheet.hidden = false;
    const active = els.options.querySelector('[aria-selected="true"]');
    (active || els.close).focus();
    opener.setAttribute('aria-expanded', 'true');
  }

  function closeFilter() {
    els.sheet.hidden = true;
    els.scrim.hidden = true;
    if (state.lastOpener) state.lastOpener.setAttribute('aria-expanded', 'false');
    (state.lastOpener || els.dateButton).focus();
    state.sheet = null;
  }

  els.dateButton.addEventListener('click', () => openFilter('date', els.dateButton));
  els.categoryButton.addEventListener('click', () => openFilter('category', els.categoryButton));
  els.typeButton.addEventListener('click', () => openFilter('type', els.typeButton));
  els.close.addEventListener('click', closeFilter);
  els.scrim.addEventListener('click', closeFilter);
  els.sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeFilter(); }
  });

  els.search.addEventListener('input', () => {
    state.search = els.search.value;
    render();
    els.search.focus();
    els.search.setSelectionRange(els.search.value.length, els.search.value.length);
  });
  els.searchClear.addEventListener('click', () => {
    state.search = '';
    els.search.value = '';
    render();
    els.search.focus();
  });
  els.clearSearch.addEventListener('click', () => {
    state.search = '';
    els.search.value = '';
    render();
    els.search.focus();
  });
  els.clearFilters.addEventListener('click', () => {
    if (previewEmpty && !state.search) { window.location.href = '/screens/home/index.html'; return; }
    state.date = 'all';
    state.category = 'all';
    state.type = 'all';
    state.merchant = '';
    state.recurring = false;
    state.search = '';
    els.search.value = '';
    serializeFilters();
    render();
  });

  function init() {
    state.search = '';
    if (params.get('state') === 'loading') {
      els.skeleton.hidden = false;
      els.list.hidden = true;
      els.empty.hidden = true;
      els.count.textContent = 'Loading transactions…';
      setTimeout(() => {
        els.skeleton.hidden = true;
        render();
      }, 900);
    } else {
      els.skeleton.hidden = true;
      render();
    }
  }

  init();
})();
