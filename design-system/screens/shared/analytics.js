/* Shared analysis for the spending and activity screens.
   Metrics use only the five transactions already present in the prototype ledger. */
(() => {
  'use strict';

  const T = window.Tallo;
  const AS_OF_DATE = '2026-12-02';
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const CATEGORY_PRESENTATION = {
    dining: { icon: 'i-utensils', tone: 'food' },
    entertainment: { icon: 'i-tv', tone: 'entertainment' },
    utilities: { icon: 'i-zap', tone: 'bills' },
    income: { icon: 'i-banknote', tone: 'income' },
    transfer: { icon: 'i-send', tone: 'transfer' },
  };

  const monthKey = (transaction) => String(transaction.date || '').slice(0, 7);
  const isPosted = (transaction) => transaction.status === 'posted';
  const isSpending = (transaction) => isPosted(transaction) && transaction.amount < 0 && transaction.type !== 'transfer';
  const isOutflow = (transaction) => isPosted(transaction) && transaction.amount < 0;
  const isInflow = (transaction) => isPosted(transaction) && transaction.amount > 0;
  const amountOf = (transaction) => Math.abs(transaction.amount);
  const REPORT_MONTHS = [...new Set(T.TRANSACTIONS.map(monthKey).filter(Boolean))].sort().reverse();
  const CATEGORY_NAMES = [...new Set(T.TRANSACTIONS.filter(isSpending).map((transaction) => transaction.category))];

  const CATEGORIES = CATEGORY_NAMES.map((name) => {
    const sample = T.TRANSACTIONS.find((transaction) => transaction.category === name);
    const presentation = CATEGORY_PRESENTATION[name.toLowerCase()] || {};
    return {
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      icon: presentation.icon || sample.icon || 'i-receipt',
      tone: presentation.tone || 'other',
    };
  });
  const CATEGORY_BY_SLUG = Object.fromEntries(CATEGORIES.map((category) => [category.slug, category]));

  function monthLabel(key) {
    if (!key || !/^\d{4}-\d{2}$/.test(key)) return 'Selected month';
    const [year, month] = key.split('-').map(Number);
    return `${MONTH_NAMES[month - 1]} ${year}`;
  }

  function shortMonthLabel(key) {
    if (!key || !/^\d{4}-\d{2}$/.test(key)) return '—';
    const [year, month] = key.split('-').map(Number);
    return `${MONTH_NAMES[month - 1].slice(0, 3)} '${String(year).slice(-2)}`;
  }

  function previousMonth(key) {
    if (!key || !/^\d{4}-\d{2}$/.test(key)) return '';
    const [year, month] = key.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 2, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  function monthTransactions(key) {
    return T.TRANSACTIONS.filter((transaction) => monthKey(transaction) === key);
  }

  function dateStamp(value) {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  }

  function timestamp(transaction) {
    const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(transaction.time || '12:00 AM');
    if (!match) return dateStamp(transaction.date);
    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === 'PM') hour += 12;
    const [year, month, day] = transaction.date.split('-').map(Number);
    return Date.UTC(year, month - 1, day, hour, Number(match[2]));
  }

  function sortedTransactions(transactions = T.TRANSACTIONS) {
    return [...transactions].sort((a, b) => timestamp(b) - timestamp(a));
  }

  function formatDate(value, options = {}) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Date unavailable';
    const [year, month, day] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short', day: 'numeric', ...(options.year ? { year: 'numeric' } : {}), timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
  }

  function groupDateLabel(value) {
    const today = dateStamp(AS_OF_DATE);
    const yesterday = today - 24 * 60 * 60 * 1000;
    const stamp = dateStamp(value);
    if (stamp === today) return 'Today';
    if (stamp === yesterday) return 'Yesterday';
    return formatDate(value, { year: true });
  }

  function getCategory(name) {
    const value = String(name || '').trim();
    const lower = value.toLowerCase();
    if (lower === 'food') return getCategory('Dining');
    const found = CATEGORIES.find((category) => category.name.toLowerCase() === lower)
      || CATEGORY_BY_SLUG[lower];
    if (found) return found;
    const sample = T.TRANSACTIONS.find((transaction) => transaction.category.toLowerCase() === lower);
    const presentation = CATEGORY_PRESENTATION[lower] || {};
    return {
      name: sample ? sample.category : value || 'Other',
      slug: lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other',
      icon: presentation.icon || (sample && sample.icon) || 'i-receipt',
      tone: presentation.tone || 'other',
    };
  }

  function spendTotal(key) {
    return monthTransactions(key).filter(isSpending).reduce((sum, transaction) => sum + amountOf(transaction), 0);
  }

  function incomeTotal(key) {
    return monthTransactions(key).filter(isInflow).reduce((sum, transaction) => sum + transaction.amount, 0);
  }

  function outflowTotal(key) {
    return monthTransactions(key).filter(isOutflow).reduce((sum, transaction) => sum + amountOf(transaction), 0);
  }

  function monthlyCashflow(key) {
    const incoming = incomeTotal(key);
    const outgoing = outflowTotal(key);
    return { incoming, outgoing, net: incoming - outgoing };
  }

  function categoryTotals(key) {
    const totals = new Map();
    monthTransactions(key).filter(isSpending).forEach((transaction) => {
      const current = totals.get(transaction.category) || { amount: 0, count: 0, transactions: [] };
      current.amount += amountOf(transaction);
      current.count += 1;
      current.transactions.push(transaction);
      totals.set(transaction.category, current);
    });
    const overall = [...totals.values()].reduce((sum, value) => sum + value.amount, 0);
    return [...totals.entries()]
      .map(([name, value]) => ({ ...getCategory(name), ...value, share: overall ? value.amount / overall * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
  }

  function categoryTotal(key, name) {
    const found = categoryTotals(key).find((category) => category.name.toLowerCase() === String(name || '').toLowerCase());
    return found || { ...getCategory(name), amount: 0, count: 0, share: 0, transactions: [] };
  }

  function merchantTotals(key, options = {}) {
    const transactions = monthTransactions(key)
      .filter(isSpending)
      .filter((transaction) => !options.category || transaction.category.toLowerCase() === options.category.toLowerCase());
    const overall = options.category
      ? transactions.reduce((sum, transaction) => sum + amountOf(transaction), 0)
      : spendTotal(key);
    const merchants = new Map();
    transactions.forEach((transaction) => {
      const current = merchants.get(transaction.merchantId) || {
        id: transaction.merchantId,
        name: transaction.merchant,
        category: transaction.category,
        icon: transaction.icon,
        amount: 0,
        count: 0,
        transactions: [],
      };
      current.amount += amountOf(transaction);
      current.count += 1;
      current.transactions.push(transaction);
      merchants.set(transaction.merchantId, current);
    });
    return [...merchants.values()]
      .map((merchant) => ({ ...merchant, share: overall ? merchant.amount / overall * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
  }

  function categoryTransactions(name, key) {
    return sortedTransactions(monthTransactions(key)
      .filter(isSpending)
      .filter((transaction) => transaction.category.toLowerCase() === String(name || '').toLowerCase()));
  }

  function merchantTransactions(id) {
    return sortedTransactions(T.TRANSACTIONS.filter((transaction) => transaction.merchantId === id));
  }

  // Only plot dates that actually have recorded purchases; an absent record is not treated as $0 spend.
  function recordedSpendByDate(key) {
    const byDate = new Map();
    monthTransactions(key).filter(isSpending).forEach((transaction) => {
      const current = byDate.get(transaction.date) || { date: transaction.date, amount: 0, count: 0 };
      current.amount += amountOf(transaction);
      current.count += 1;
      byDate.set(transaction.date, current);
    });
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).map((row) => ({
      ...row,
      label: formatDate(row.date),
      range: `${row.count} ${row.count === 1 ? 'purchase' : 'purchases'}`,
    }));
  }

  // With only this short sample, no month is complete enough for reliable month-over-month claims.
  function canCompareMonths() {
    return false;
  }

  function historyDisclosure(key) {
    const rows = key ? monthTransactions(key).filter(isPosted) : sortedTransactions();
    if (!rows.length) return `No ${key ? monthLabel(key) + ' ' : ''}transactions appear in the available mock history.`;
    const dates = rows.map((transaction) => transaction.date).sort();
    const dateRange = dates[0] === dates[dates.length - 1]
      ? formatDate(dates[0], { year: true })
      : `${formatDate(dates[0], { year: true })}–${formatDate(dates[dates.length - 1], { year: true })}`;
    return `${rows.length} transaction${rows.length === 1 ? '' : 's'} in the available sample${key ? ` for ${monthLabel(key)}` : ''} (${dateRange}). This is not a complete monthly history.`;
  }

  function historyRange() {
    const rows = T.TRANSACTIONS.filter(isPosted);
    if (!rows.length) return null;
    const dates = rows.map((transaction) => transaction.date).sort();
    return { start: dates[0], end: dates[dates.length - 1], count: rows.length };
  }

  function recurringPayments() {
    const grouped = new Map();
    T.TRANSACTIONS.filter(isSpending).forEach((transaction) => {
      const list = grouped.get(transaction.merchantId) || [];
      list.push(transaction);
      grouped.set(transaction.merchantId, list);
    });
    return [...grouped.values()]
      .map((transactions) => sortedTransactions(transactions))
      .filter((transactions) => {
        if (transactions.length < 3) return false;
        const monthly = transactions.slice(0, 3);
        const keys = [...new Set(monthly.map(monthKey))];
        const repeatableCharge = monthly.every((transaction) => transaction.type === 'subscription' || transaction.type === 'bill payment');
        return repeatableCharge && keys.length === 3 && keys.slice(0, 3).every((key, index) => index === 0 || previousMonth(keys[index - 1]) === key);
      })
      .map((transactions) => {
        const latest = transactions[0];
        const monthly = transactions.slice(0, 3);
        const days = monthly.map((transaction) => Number(transaction.date.slice(8, 10)));
        const stableDay = days.every((day) => Math.abs(day - days[0]) <= 2);
        const typicalAmount = monthly.reduce((sum, transaction) => sum + amountOf(transaction), 0) / monthly.length;
        let nextExpectedDate = null;
        if (stableDay) {
          const [year, month, day] = latest.date.split('-').map(Number);
          const nextMonthStart = new Date(Date.UTC(year, month, 1));
          const lastDay = new Date(Date.UTC(nextMonthStart.getUTCFullYear(), nextMonthStart.getUTCMonth() + 1, 0)).getUTCDate();
          const nextDay = Math.min(day, lastDay);
          nextExpectedDate = `${nextMonthStart.getUTCFullYear()}-${String(nextMonthStart.getUTCMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
        }
        return {
          id: latest.merchantId,
          name: latest.merchant,
          category: latest.category,
          icon: latest.icon,
          count: transactions.length,
          frequency: 'Monthly',
          typicalAmount,
          lastTransaction: latest,
          nextExpectedDate,
          transactions,
        };
      })
      .sort((a, b) => b.typicalAmount - a.typicalAmount);
  }

  function biggestCategoryChange(currentKey) {
    if (!canCompareMonths(currentKey)) return null;
    const priorKey = previousMonth(currentKey);
    const current = categoryTotals(currentKey);
    const previous = categoryTotals(priorKey);
    const names = new Set([...current, ...previous].map((category) => category.name));
    const changes = [...names].map((name) => ({
      name,
      current: categoryTotal(currentKey, name).amount,
      previous: categoryTotal(priorKey, name).amount,
    })).map((item) => ({ ...item, delta: item.current - item.previous }));
    return changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0] || null;
  }

  window.TalloAnalytics = {
    AS_OF_DATE,
    CATEGORIES,
    REPORT_MONTHS,
    monthLabel,
    shortMonthLabel,
    previousMonth,
    monthKey,
    monthTransactions,
    sortedTransactions,
    formatDate,
    groupDateLabel,
    getCategory,
    isPosted,
    isSpending,
    isOutflow,
    isInflow,
    amountOf,
    spendTotal,
    incomeTotal,
    outflowTotal,
    monthlyCashflow,
    categoryTotals,
    categoryTotal,
    merchantTotals,
    categoryTransactions,
    merchantTransactions,
    recordedSpendByDate,
    canCompareMonths,
    historyDisclosure,
    historyRange,
    recurringPayments,
    biggestCategoryChange,
  };
})();
