/* Tali answer evidence screen — prototype behaviour only, no backend.

   Interactions:
   - Transaction rows open their transaction detail (stub toast in prototype).
   - Back returns to the conversation.
   - Data sections expand and collapse.
   - Long lists scroll smoothly.
   - Clear statement that these are actual mock account records, not invented examples.
*/

(() => {
  'use strict';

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

  /* ---------- mock data (actual account records used in the answer) ---------- */

  const CATEGORIES = [
    { name: 'Food', amount: 980, pct: 40, color: '#DD2580' },
    { name: 'Transport', amount: 612, pct: 25, color: '#D12A4D' },
    { name: 'Bills', amount: 410, pct: 17, color: '#B80B60' },
    { name: 'Subscriptions', amount: 248, pct: 10, color: '#840845' },
    { name: 'Other', amount: 200, pct: 8, color: '#6B7280' },
  ];

  const TRANSACTIONS = [
    { merchant: 'SuperMart Grocers', date: '28 Dec', time: '14:20', amount: -85.00, category: 'Food', color: '#DD2580' },
    { merchant: 'City Ride', date: '27 Dec', time: '08:15', amount: -12.50, category: 'Transport', color: '#D12A4D' },
    { merchant: 'PowerCo Electric', date: '25 Dec', time: '09:00', amount: -110.00, category: 'Bills', color: '#B80B60' },
    { merchant: 'StreamFlix', date: '24 Dec', time: '21:30', amount: -15.99, category: 'Subscriptions', color: '#840845' },
    { merchant: 'GreenLeaf Cafe', date: '23 Dec', time: '13:05', amount: -24.00, category: 'Food', color: '#DD2580' },
    { merchant: 'Metro Bus Pass', date: '22 Dec', time: '07:45', amount: -45.00, category: 'Transport', color: '#D12A4D' },
    { merchant: 'QuickMart', date: '21 Dec', time: '18:40', amount: -38.50, category: 'Food', color: '#DD2580' },
    { merchant: 'GymFlex Membership', date: '20 Dec', time: '06:00', amount: -35.00, category: 'Subscriptions', color: '#840845' },
  ];

  /* ---------- render ---------- */

  function renderCategories() {
    CATEGORIES.forEach((cat) => {
      const li = document.createElement('li');
      li.className = 'tali-evidence__category';
      li.innerHTML = `
        <span class="tali-evidence__category__name">${escapeHtml(cat.name)}</span>
        <div class="tali-evidence__category__bar">
          <div class="tali-evidence__category__bar__fill" style="background-color: ${cat.color}; width: 0;" data-pct="${cat.pct}"></div>
        </div>
        <span class="tali-evidence__category__pct">${cat.pct}% <span style="font-variant-numeric:tabular-nums;">${formatMoney(cat.amount)}</span></span>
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
    TRANSACTIONS.forEach((txn) => {
      const li = document.createElement('li');
      li.className = 'tali-evidence__txn';
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.setAttribute('aria-label', `${txn.merchant}, ${formatMoney(Math.abs(txn.amount))}, ${txn.date}`);
      li.innerHTML = `
        <span class="tali-evidence__txn__marker" style="background-color:${txn.color}" aria-hidden="true"></span>
        <div class="tali-evidence__txn__info">
          <span class="tali-evidence__txn__merchant">${escapeHtml(txn.merchant)}</span>
          <div class="tali-evidence__txn__meta">
            <span>${escapeHtml(txn.date)}</span>
            <span>${escapeHtml(txn.category)}</span>
          </div>
        </div>
        <span class="tali-evidence__txn__amount">-${formatMoney(Math.abs(txn.amount))}</span>
      `;
      li.addEventListener('click', () => openTransactionDetail(txn));
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openTransactionDetail(txn);
        }
      });
      els.transactionsList.appendChild(li);
    });
  }

  function formatMoney(n) {
    return n.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- interactions ---------- */

  function openTransactionDetail(txn) {
    // Stub: in a real app this opens the transaction detail screen.
    toast('Transaction detail', `${txn.merchant} · ${formatMoney(Math.abs(txn.amount))} · ${txn.date}`);
  }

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

  /* ---------- toast ---------- */

  function toast(title, message) {
    const host = document.createElement('div');
    host.style.position = 'absolute';
    host.style.left = 'var(--space-16)';
    host.style.right = 'var(--space-16)';
    host.style.bottom = 'max(var(--space-24), env(safe-area-inset-bottom))';
    host.style.zIndex = 'var(--z-toast)';
    host.innerHTML = `
      <div class="ds-toast ds-toast--success" role="status">
        <span class="ds-toast__icon"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="../../icons/sprite.svg#i-circle-check"/></svg></span>
        <div class="ds-toast__body"><span class="ds-toast__title"></span><span class="ds-toast__message"></span></div>
        <button class="ds-btn ds-btn--icon ds-btn--ghost ds-toast__close" type="button" aria-label="Dismiss"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="../../icons/sprite.svg#i-x"/></svg></button>
      </div>`;
    host.querySelector('.ds-toast__title').textContent = title;
    host.querySelector('.ds-toast__message').textContent = message;
    const remove = () => host.remove();
    host.querySelector('.ds-toast__close').addEventListener('click', remove);
    document.getElementById('content').appendChild(host);
    setTimeout(remove, 4000);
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
