/* Home dashboard — balance visibility, copy, transactions, offline and empty states, tab indicator.
   Design-review states via ?state=  default | hidden | loading | empty | offline */
(() => {
  'use strict';

  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const mode = new URLSearchParams(window.location.search).get('state') || 'default';
  const isEmpty = mode === 'empty';
  const balance = isEmpty ? 0 : T.ACCOUNT.balance;
  let hidden = mode === 'hidden';

  const els = {
    live: $('live'),
    skeleton: $('skeleton'),
    net: $('net'),
    netText: $('net-text'),
    retry: $('retry'),
    value: $('bal-value'),
    toggle: $('bal-toggle'),
    toggleIcon: $('bal-icon'),
    updated: $('bal-updated'),
    acct: $('acct-num'),
    copy: $('copy'),
    insight: $('insight'),
    insightEmpty: $('insight-empty'),
    txns: $('txns'),
    txnsWrap: $('txns-wrap'),
    empty: $('empty'),
    tabs: [...document.querySelectorAll('.tabbar__item')],
    indicator: $('tab-ind'),
  };

  /* ---------- balance visibility ---------- */

  function renderBalance() {
    els.value.textContent = hidden ? '••••••••' : T.money(balance);
    const label = hidden ? 'Show balance' : 'Hide balance';
    els.toggle.setAttribute('aria-label', label);
    els.toggle.title = label;
    els.toggleIcon.setAttribute('href', `${T.ICON}#${hidden ? 'i-eye-off' : 'i-eye'}`);
  }

  // Fade the figure out, swap it, then fade it back in
  els.toggle.addEventListener('click', () => {
    els.value.classList.add('is-fading');
    setTimeout(() => {
      hidden = !hidden;
      renderBalance();
      requestAnimationFrame(() => els.value.classList.remove('is-fading'));
    }, 170);
  });

  /* ---------- copy account number ---------- */

  els.copy.addEventListener('click', async () => {
    const ok = await T.copyText(T.ACCOUNT.number);
    if (ok) T.toast('Account number copied', 'It’s on your clipboard, ready to share.');
    else T.toast('Couldn’t copy', 'Select the number and copy it manually.');
  });

  /* ---------- offline (last-known balance) ---------- */

  function showOffline(on) {
    els.net.hidden = !on;
    els.updated.hidden = !on;
    if (on) {
      els.netText.textContent = `You’re offline. Showing your last known balance from ${T.ACCOUNT.lastUpdated}.`;
      els.updated.textContent = `Last updated ${T.ACCOUNT.lastUpdated}`;
    }
  }

  els.retry.addEventListener('click', () => {
    els.retry.disabled = true;
    els.retry.textContent = 'Retrying…';
    setTimeout(() => {
      showOffline(false);
      els.retry.disabled = false;
      els.retry.textContent = 'Retry';
      T.toast('Back online', 'Your balance and activity are up to date.');
    }, 1200);
  });

  /* ---------- transactions and insight ---------- */

  const row = (t) => `
    <a class="txn" href="/screens/activity/transaction/index.html?id=${encodeURIComponent(t.id)}&amp;from=%2Fscreens%2Fhome%2Findex.html">
      <span class="txn__icon">${T.icon(t.icon, 20)}</span>
      <span class="txn__body">
        <span class="txn__merchant">${t.merchant}</span>
        <span class="txn__meta">${t.category} · ${t.when}</span>
      </span>
      <span class="txn__amount${t.amount > 0 ? ' is-in' : ''}">${T.moneySigned(t.amount)}</span>
    </a>`;

  function renderActivity() {
    if (isEmpty) {
      els.txnsWrap.hidden = true;
      els.empty.hidden = false;
      els.insight.hidden = true;
      els.insightEmpty.hidden = false;
      return;
    }
    els.txns.innerHTML = T.TRANSACTIONS.slice(0, 5).map(row).join('');
  }

  /* ---------- bottom navigation: smooth indicator, then navigate ---------- */

  const active = Math.max(0, els.tabs.findIndex((t) => t.getAttribute('aria-current') === 'page'));
  els.indicator.style.setProperty('--i', String(active));

  els.tabs.forEach((tab, i) => {
    tab.addEventListener('click', (e) => {
      e.preventDefault();
      if (tab.getAttribute('aria-current') === 'page') return;
      els.tabs.forEach((t) => t.removeAttribute('aria-current'));
      tab.setAttribute('aria-current', 'page');
      els.indicator.style.setProperty('--i', String(i));
      setTimeout(() => { window.location.href = tab.href; }, 300);
    });
  });

  /* ---------- init ---------- */

  if (mode === 'loading') {
    els.skeleton.hidden = false;
    els.live.hidden = true;
  }
  if (mode === 'offline') showOffline(true);
  renderBalance();
  renderActivity();

  // Arrived from a completed transfer
  const sent = new URLSearchParams(window.location.search).get('sent');
  if (sent) {
    window.history.replaceState(null, '', window.location.pathname);
    setTimeout(() => T.toast('Transfer sent', `${sent} is on its way.`), 300);
  }
})();
