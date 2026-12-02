/* Tali evidence screen — the sample records behind the saved answer.

   Categories and transactions are computed from the shared mock ledger
   (window.Tallo.TRANSACTIONS) through window.TalloAnalytics, so every figure
   matches Activity and Insights. Transaction rows open their transaction detail.

   Interactions:
   - Category and transaction sections expand and collapse.
   - Transaction rows navigate to the transaction detail screen.
*/

(() => {
  'use strict';

  const T = window.Tallo;
  const A = window.TalloAnalytics;
  const $ = (id) => document.getElementById(id);

  const els = {
    categoriesList: $('categories-list'),
    transactionsList: $('transactions-list'),
    categoriesToggle: $('categories-toggle'),
    categoriesBody: $('categories-body'),
    transactionsToggle: $('transactions-toggle'),
    transactionsBody: $('transactions-body'),
  };

  const state = {
    categoriesExpanded: true,
    transactionsExpanded: true,
  };

  /* ---------- data (computed from the sample ledger) ---------- */

  const BAR_TONES = ['var(--color-brand-primary)', 'var(--color-brand-coral)', 'var(--color-brand-primary-dark)', 'var(--color-pink-800)', 'var(--color-text-secondary)'];

  const month = A.REPORT_MONTHS[0];
  const records = A.monthTransactions(month).filter(A.isSpending);
  const categories = A.categoryTotals(month);
  const total = records.reduce((sum, item) => sum + Math.abs(item.amount), 0);

  /* ---------- render ---------- */

  function renderCategories() {
    if (!categories.length) {
      els.categoriesList.innerHTML = '<li class="tali-evidence__empty">No recorded purchases for December 2026.</li>';
      return;
    }
    categories.slice(0, 5).forEach((cat, index) => {
      const li = document.createElement('li');
      li.className = 'tali-evidence__category';
      const pct = total ? Math.round((cat.amount / total) * 100) : 0;
      li.innerHTML = `
        <span class="tali-evidence__category__name">${escapeHtml(cat.name)}</span>
        <div class="tali-evidence__category__bar">
          <div class="tali-evidence__category__bar__fill" style="background-color: ${BAR_TONES[index % BAR_TONES.length]}; width: 0;" data-pct="${pct}" role="presentation"></div>
        </div>
        <span class="tali-evidence__category__pct">${pct}% <span style="font-variant-numeric:tabular-nums;">${T.money(cat.amount)}</span></span>
      `;
      els.categoriesList.appendChild(li);
    });
    requestAnimationFrame(() => {
      els.categoriesList.querySelectorAll('.tali-evidence__category__bar__fill').forEach((fill) => {
        fill.style.width = fill.getAttribute('data-pct') + '%';
      });
    });
  }

  function renderTransactions() {
    if (!records.length) {
      els.transactionsList.innerHTML = '<li class="tali-evidence__empty">No recorded purchases for December 2026.</li>';
      return;
    }
    const back = encodeURIComponent('/screens/tali-evidence/index.html');
    [...records].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).forEach((txn) => {
      const li = document.createElement('li');
      li.className = 'tali-evidence__txn ds-press';
      li.innerHTML = `
        <a class="tali-evidence__txn__link" href="/screens/activity/transaction/index.html?id=${encodeURIComponent(txn.id)}&amp;from=${back}"
           aria-label="${escapeHtml(txn.merchant)}, ${T.money(Math.abs(txn.amount))}, ${A.formatDate(txn.date, { year: true })}, ${escapeHtml(txn.category)}">
          <span class="tali-evidence__txn__marker" aria-hidden="true"></span>
          <div class="tali-evidence__txn__info">
            <span class="tali-evidence__txn__merchant">${escapeHtml(txn.merchant)}</span>
            <div class="tali-evidence__txn__meta">
              <span>${escapeHtml(A.formatDate(txn.date, { year: true }))}</span>
              <span>${escapeHtml(txn.category)}</span>
            </div>
          </div>
          <span class="tali-evidence__txn__amount">−${T.money(Math.abs(txn.amount))}</span>
        </a>
      `;
      els.transactionsList.appendChild(li);
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- interactions ---------- */

  function toggleSection(toggleEl, bodyEl, key) {
    state[key] = !state[key];
    const open = state[key];
    toggleEl.setAttribute('aria-expanded', String(open));
    const icon = toggleEl.querySelector('use');
    icon.setAttribute('href', open ? '../../icons/sprite.svg#i-chevron-up' : '../../icons/sprite.svg#i-chevron-down');
    // The body is a .ds-collapse grid, so height animates. Content stays in the
    // DOM for the duration, then hidden so it leaves the tab order and a11y tree.
    if (bodyEl.classList.contains('ds-collapse')) {
      bodyEl.dataset.open = String(open);
      window.clearTimeout(bodyEl._hideTimer);
      if (open) bodyEl.hidden = false;
      else bodyEl._hideTimer = window.setTimeout(() => { bodyEl.hidden = true; }, 200);
    } else {
      bodyEl.hidden = !open;
    }
  }

  /* ---------- init ---------- */

  function init() {
    renderCategories();
    renderTransactions();

    els.categoriesToggle.addEventListener('click', () => toggleSection(els.categoriesToggle, els.categoriesBody, 'categoriesExpanded'));
    els.transactionsToggle.addEventListener('click', () => toggleSection(els.transactionsToggle, els.transactionsBody, 'transactionsExpanded'));
  }

  init();

})();
