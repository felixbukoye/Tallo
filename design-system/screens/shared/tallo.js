/* Tallo shared helpers and MOCK data for the home and Send Money screens.
   Nothing here is a real account, bank, or transaction. Replace with API calls later. */
(() => {
  'use strict';

  const ICON = '/icons/sprite.svg';
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  // $24,850.00 — US dollars only
  const money = (n) => usd.format(n);
  // +$458.90 / −$7.99 (true minus sign, not a hyphen)
  const moneySigned = (n) => (n < 0 ? '−' : '+') + usd.format(Math.abs(n));
  const icon = (name, size = 20) =>
    `<svg class="ds-icon ds-icon--${size}" aria-hidden="true"><use href="${ICON}#${name}"/></svg>`;
  const maskAccount = (num) => '••••••' + num.slice(-4);
  const initials = (name) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  /* ---------- mock configuration ---------- */

  const USER = { firstName: 'Ada', initial: 'A', unread: 2 };

  const ACCOUNT = {
    name: 'Tallo Savings',
    number: '2038471625',           // mock account number
    balance: 24850,
    lastUpdated: 'today at 9:41 AM',
  };

  // Mock transfer fee. Real pricing comes from the product spec.
  const FEE = 1.5;

  // Mock bank configuration. `length` is the account-number length used for validation.
  const BANKS = [
    { id: 'access', name: 'Access Bank', mono: 'AB', length: 10 },
    { id: 'zenith', name: 'Zenith Bank', mono: 'ZB', length: 10 },
    { id: 'gtb', name: 'GTBank', mono: 'GT', length: 10 },
    { id: 'firstbank', name: 'First Bank', mono: 'FB', length: 10 },
    { id: 'uba', name: 'UBA', mono: 'UB', length: 10 },
    { id: 'kuda', name: 'Kuda', mono: 'KD', length: 10 },
    { id: 'opay', name: 'Opay', mono: 'OP', length: 10 },
    { id: 'moniepoint', name: 'Moniepoint', mono: 'MP', length: 10 },
    { id: 'sterling', name: 'Sterling Bank', mono: 'SB', length: 10 },
    { id: 'wema', name: 'Wema Bank', mono: 'WB', length: 9 },
  ];

  const RECIPIENTS = [
    { id: 'r1', name: 'Tunde Adeyemi', initials: 'TA', bank: 'access', account: '0123456784' },
    { id: 'r2', name: 'Chioma Eze', initials: 'CE', bank: 'zenith', account: '2045561193' },
    { id: 'r3', name: 'Ibrahim Musa', initials: 'IM', bank: 'firstbank', account: '3098765415' },
    { id: 'r4', name: 'Maya Chen', initials: 'MC', bank: 'kuda', account: '8012345672' },
  ];

  // Names returned for account numbers that are not in RECIPIENTS
  const NAMES = [
    'Ngozi Okafor', 'Emeka Nwosu', 'Fatima Bello', 'Samuel Ojo', 'Grace Obi',
    'Kola Balogun', 'Aisha Garba', 'David Eze', 'Chinwe Ali', 'Peter Udo',
  ];

  const TRANSACTIONS = [
    { id: 't1', merchant: 'Tunde Adeyemi', category: 'Transfer', icon: 'i-send', when: 'Today, 9:14 AM', amount: -250.0 },
    { id: 't2', merchant: 'Ledger Coffee', category: 'Dining', icon: 'i-utensils', when: 'Yesterday, 7:42 PM', amount: -7.99 },
    { id: 't3', merchant: 'Netflix', category: 'Entertainment', icon: 'i-tv', when: 'Yesterday, 6:00 AM', amount: -15.49 },
    { id: 't4', merchant: 'Northwind Refund', category: 'Income', icon: 'i-banknote', when: 'Nov 28, 11:20 AM', amount: 458.9 },
    { id: 't5', merchant: 'Metro Power', category: 'Utilities', icon: 'i-zap', when: 'Nov 26, 8:05 AM', amount: -62.4 },
  ];

  /* ---------- mock account-name resolution ----------
     Prototype rule: the last digit decides the outcome.
       0 → unresolved (no account found)
       9 → unavailable (name check failed, try again)
       anything else → resolved */
  function resolveAccount(bankId, account) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const last = account.slice(-1);
        if (last === '0') return resolve({ status: 'unresolved' });
        if (last === '9') return resolve({ status: 'unavailable' });
        const known = RECIPIENTS.find((r) => r.account === account && r.bank === bankId);
        const name = known ? known.name : NAMES[Number(last) % NAMES.length];
        resolve({ status: 'resolved', name });
      }, 1600);
    });
  }

  /* ---------- transfer draft (kept for the duration of the tab) ---------- */

  const DRAFT_KEY = 'tallo.transfer';
  function getDraft() {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || {}; } catch (e) { return {}; }
  }
  function setDraft(patch) {
    const next = { ...getDraft(), ...patch };
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    return next;
  }
  function clearDraft() { sessionStorage.removeItem(DRAFT_KEY); }

  /* ---------- clipboard and toast ---------- */

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function toast(title, message, { top = false } = {}) {
    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.className = 'app-toast';
      (document.querySelector('.app') || document.body).appendChild(host);
    }
    host.classList.toggle('app-toast--top', top);
    host.innerHTML =
      `<div class="ds-toast ds-toast--success" role="status">` +
      `<span class="ds-toast__icon">${icon('i-circle-check')}</span>` +
      `<div class="ds-toast__body"><span class="ds-toast__title"></span><span class="ds-toast__message"></span></div>` +
      `</div>`;
    host.querySelector('.ds-toast__title').textContent = title;
    host.querySelector('.ds-toast__message').textContent = message;
    clearTimeout(host._timer);
    host._timer = setTimeout(() => { host.innerHTML = ''; }, 3200);
  }

  window.Tallo = {
    ICON, money, moneySigned, icon, maskAccount, initials,
    USER, ACCOUNT, FEE, BANKS, RECIPIENTS, NAMES, TRANSACTIONS,
    resolveAccount, getDraft, setDraft, clearDraft,
    copyText, toast,
  };
})();
