/* Home dashboard — mock balance/activity, funding options, notifications, coming-soon sheets and system previews. */
(() => {
  'use strict';

  const T = window.Tallo;
  const P = window.TalloPreferences;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('state') || 'default';
  const isEmpty = mode === 'empty';
  const balance = isEmpty ? 0 : T.ACCOUNT.balance;
  let hidden = mode === 'hidden';
  let notificationSheet = null;
  // The notifications error preview recovers once, so the retry path is reviewable.
  let recovered = false;

  const els = {
    live: $('live'),
    skeleton: $('skeleton'),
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
    notificationOpen: $('notifications-open'),
    notificationDot: $('notification-dot'),
    addMoney: $('add-money-open'),
    emptyAddMoney: $('empty-add-money'),
    systemError: $('home-system-error'),
    tabs: [...document.querySelectorAll('.tabbar__item')],
    indicator: $('tab-ind'),
  };

  const NOTIFICATION_KEY = 'tallo.notifications.read.v1';
  // Notifications mirror the sample activity used across the prototype:
  // the same recipient, merchant, amount and date appear in Activity.
  const NOTIFICATIONS = [
    {
      id: 'transfer-t1', tone: 'success', icon: 'i-send',
      title: 'Transfer to Tunde Adeyemi recorded',
      body: 'A $250.00 demo transfer appears in your sample activity.',
      time: 'Today · 9:14 AM', group: 'Today',
      href: '/screens/activity/transaction/index.html?id=t1&from=%2Fscreens%2Fhome%2Findex.html',
      action: 'View sample transfer',
    },
    {
      id: 'bill-pending', tone: 'pending', icon: 'i-clock',
      title: 'Metro Power payment is pending',
      body: 'A $62.40 demo payment is still marked pending. No biller was contacted.',
      time: 'Today · 8:52 AM', group: 'Today',
      href: '/screens/bills/result/index.html',
      action: 'See demo result',
    },
    {
      id: 'airtime-failed', tone: 'failed', icon: 'i-circle-x',
      title: 'Airtime top-up failed in the demo',
      body: 'The $10.00 top-up simulation did not complete. No carrier was contacted.',
      time: 'Today · 8:40 AM', group: 'Today',
      href: '/screens/airtime/index.html',
      action: 'Open airtime',
    },
    {
      id: 'activity-t3', tone: 'info', icon: 'i-tv',
      title: 'New transaction in your sample history',
      body: 'Netflix · $15.49 was recorded on Dec 1 at 6:00 AM.',
      time: 'Yesterday · 6:00 AM', group: 'Yesterday',
      href: '/screens/activity/transaction/index.html?id=t3&from=%2Fscreens%2Fhome%2Findex.html',
      action: 'View sample record',
    },
    {
      id: 'insight-weekly', tone: 'insight', icon: 'i-sparkles',
      title: 'Tali: Dining is your largest recorded category',
      body: 'A $7.99 Ledger Coffee purchase is the largest in the short sample.',
      time: 'Yesterday · 7:00 AM', group: 'Yesterday',
      href: '/screens/insights/index.html',
      action: 'Open insights',
    },
    {
      id: 'refund-t4', tone: 'success', icon: 'i-banknote',
      title: 'Incoming activity recorded',
      body: 'Northwind Refund · $458.90 appears in the sample history.',
      time: 'Nov 28 · 11:20 AM', group: 'This week',
      href: '/screens/activity/transaction/index.html?id=t4&from=%2Fscreens%2Fhome%2Findex.html',
      action: 'View sample record',
    },
    {
      id: 'budget-reminder', tone: 'info', icon: 'i-calendar',
      title: 'December sample report is ready',
      body: 'See how $23.48 of recorded spending is split by category.',
      time: 'Nov 26 · 9:00 AM', group: 'This week',
      href: '/screens/insights/index.html',
      action: 'Open insights',
    },
    {
      id: 'security-reminder', tone: 'info', icon: 'i-shield-check',
      title: 'Keep your sign-in private',
      body: 'This demo never asks for a real PIN or one-time code.',
      time: 'Nov 25 · 4:32 PM', group: 'Earlier',
      href: '/screens/settings/index.html',
      action: 'Open settings',
    },
  ];
  const DEFAULT_READ = ['refund-t4', 'security-reminder', 'insight-weekly'];

  function readNotifications() {
    try {
      const value = JSON.parse(localStorage.getItem(NOTIFICATION_KEY));
      return Array.isArray(value) ? value.filter((id) => NOTIFICATIONS.some((item) => item.id === id)) : [...DEFAULT_READ];
    } catch (error) { return [...DEFAULT_READ]; }
  }
  function saveNotifications(readIds) {
    try { localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(readIds)); } catch (error) { /* Keep state in memory when browser storage is restricted. */ }
  }
  let readIds = readNotifications();

  function renderNotificationBadge() {
    const unread = NOTIFICATIONS.filter((item) => !readIds.includes(item.id)).length;
    els.notificationDot.hidden = unread === 0;
    els.notificationOpen.setAttribute('aria-label', unread ? `Notifications, ${unread} unread` : 'Notifications, no unread items');
  }

  /* ---------- balance visibility ---------- */

  function renderBalance() {
    els.value.textContent = hidden ? '••••••••' : T.money(balance);
    const label = hidden ? 'Show balance' : 'Hide balance';
    els.toggle.setAttribute('aria-label', label);
    els.toggle.title = label;
    els.toggleIcon.setAttribute('href', `${T.ICON}#${hidden ? 'i-eye-off' : 'i-eye'}`);
  }

  // Fade the figure out, swap it, then fade it back in. Timing follows the
  // motion tokens; the figure's layout size never changes, so the card is still.
  els.toggle.addEventListener('click', () => {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { hidden = !hidden; renderBalance(); return; }
    els.value.classList.add('is-fading');
    setTimeout(() => {
      hidden = !hidden;
      renderBalance();
      requestAnimationFrame(() => els.value.classList.remove('is-fading'));
    }, 120);
  });

  /* ---------- copy account number ---------- */

  els.copy.addEventListener('click', async () => {
    const ok = await T.copyText(T.ACCOUNT.number);
    if (window.TalloStates) window.TalloStates.copyFeedback(ok, 'Account number');
    else if (ok) T.toast('Account number copied', 'It’s on your clipboard, ready to share.');
  });

  /* ---------- offline / network banner ---------- */

  function showOffline(on) {
    els.updated.hidden = !on;
    if (on) {
      els.updated.textContent = `Last updated ${T.ACCOUNT.lastUpdated}`;
      (window.TalloStates ? window.TalloStates.renderBanner : UI.showNetworkBanner)({
        message: `You’re offline. Showing the last known sample data from ${T.ACCOUNT.lastUpdated}.`,
        onRetry: async () => {
          await new Promise((resolve) => setTimeout(resolve, 900));
          els.updated.hidden = true;
          T.toast('Back online', 'The mock balance and activity are ready.');
          return true;
        },
      });
    } else {
      document.querySelector('.tallo-network-banner')?.remove();
    }
  }

  // The shared system-states listener asks pages with bespoke wording first,
  // so Home keeps its "last known sample data" line wherever offline is seen.
  window.TalloPageBanner = {
    offline() {
      showOffline(true);
      return true;
    },
    online() {
      els.updated.hidden = true;
    },
  };

  /* ---------- Add Money and Coming Soon sheets ---------- */

  function textNode(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }

  function fundingOption({ title, status, description, iconName, note, tone = 'unavailable' }) {
    const card = textNode('article', `funding-option${tone === 'supported' ? ' funding-option--supported' : ''}`);
    const mark = textNode('span', 'funding-option__icon', '');
    mark.innerHTML = T.icon(iconName, 20);
    const copy = textNode('span', 'funding-option__copy', '');
    const head = textNode('span', 'funding-option__head', '');
    head.append(
      textNode('strong', 'funding-option__title', title),
      textNode('span', `funding-option__status funding-option__status--${tone}`, status),
    );
    copy.append(head, textNode('span', 'funding-option__description', description), textNode('span', 'funding-option__note', note));
    card.append(mark, copy);
    return card;
  }

  function openAddMoney() {
    const content = document.createElement('div');
    content.className = 'funding-options';

    // What the sample account looks like today. Read-only information, no action.
    const availability = document.createElement('dl');
    availability.className = 'funding-availability';
    [
      ['Sample account', `${T.ACCOUNT.name} · ${T.maskAccount(T.ACCOUNT.number)}`],
      ['Available balance', T.money(T.ACCOUNT.balance)],
      ['Deposits allowed', 'No — prototype only'],
    ].forEach(([label, value]) => {
      const row = textNode('div', 'funding-availability__row', '');
      row.append(textNode('dt', 'funding-availability__label', label), textNode('dd', 'funding-availability__value', value));
      availability.appendChild(row);
    });

    const notice = textNode('p', 'funding-disclosure', 'Prototype only. None of these methods accepts money, connects to a bank, card processor, mobile wallet or cash agent, or changes your balance.');
    const items = [
      {
        title: 'Bank transfer', status: 'Not connected', tone: 'unavailable',
        description: 'Would show a dedicated receiving account and a reference to quote, then credit the account once your bank confirms the deposit.',
        note: 'Needs a verified bank partner and a real deposit account. Neither exists in this demo, so no transfer details are generated.',
        iconName: 'i-landmark',
      },
      {
        title: 'Debit card', status: 'Unavailable', tone: 'unavailable',
        description: 'Would open a secure, hosted card form and add the amount after the issuer approves it.',
        note: 'Needs a PCI-compliant payment provider. Never enter real card details in a prototype.',
        iconName: 'i-credit-card',
      },
      {
        title: 'Mobile wallet or cash deposit', status: 'Unsupported', tone: 'unavailable',
        description: 'Would credit the account from a wallet transfer or an agent cash-in with a printed receipt.',
        note: 'No wallet, agent network, or third-party provider is connected here.',
        iconName: 'i-wallet',
      },
    ];
    content.append(availability, notice, ...items.map(fundingOption));

    const footer = textNode('p', 'funding-disclosure', 'In a live account, deposits can take minutes to appear and limits apply per method. This prototype has no limits to show because it has no funding rails.');
    content.appendChild(footer);

    UI.openSheet({
      title: 'Add money', eyebrow: 'Funding options', iconName: 'i-plus',
      description: 'How funding would work, and what is unavailable in this prototype.',
      content,
    });
  }

  function openComingSoon(feature, opener) {
    // One sheet for Cards, Loans and Savings goals, with the fixed copy.
    if (window.TalloStates) window.TalloStates.comingSoonSheet(feature, opener);
  }

  els.addMoney.addEventListener('click', openAddMoney);
  if (els.emptyAddMoney) els.emptyAddMoney.addEventListener('click', openAddMoney);
  document.querySelectorAll('[data-coming-soon]').forEach((button) => button.addEventListener('click', () => openComingSoon(button.dataset.comingSoon, button)));

  /* ---------- Notifications: local sample events with persistent read state ---------- */

  function renderNotifications(body) {
    body.replaceChildren();
    if (mode === 'notifications-empty') {
      body.appendChild(UI.emptyState({
        title: 'No notifications right now',
        message: 'Transfer updates, payment results and Tali insights will appear here. This preview shows the empty state.',
        iconName: 'i-bell',
      }));
      const home = textNode('a', 'ds-btn ds-btn--secondary ds-btn--block', 'Back to your account');
      home.href = '/screens/home/index.html';
      body.appendChild(home);
      return;
    }
    if (mode === 'notifications-error' && !recovered) {
      body.appendChild(UI.showError({
        title: 'Notifications aren’t available',
        message: 'We couldn’t load the local notification sample. Your read state is unchanged and no alerts were missed.',
        retryLabel: 'Retry',
        onRetry: async () => {
          // One simulated failure: the retry succeeds and shows the list.
          await new Promise((resolve) => setTimeout(resolve, 500));
          recovered = true;
          renderNotifications(body);
          T.toast('Notifications loaded', 'The local sample is available again.');
          return true;
        },
      }));
      return;
    }

    const unread = NOTIFICATIONS.filter((item) => !readIds.includes(item.id)).length;
    const summary = textNode('div', 'notifications-summary', '');
    summary.append(
      textNode('p', 'notifications-summary__count', unread ? `${unread} unread` : 'All caught up'),
      textNode('p', 'notifications-summary__note', 'Local prototype events only. No push, SMS or account alert was sent.'),
    );
    const markAll = textNode('button', 'ds-btn ds-btn--secondary ds-btn--sm notification-mark-all', unread ? 'Mark all as read' : 'All caught up');
    markAll.type = 'button';
    markAll.disabled = unread === 0;
    markAll.addEventListener('click', () => {
      readIds = NOTIFICATIONS.map((item) => item.id);
      saveNotifications(readIds);
      renderNotificationBadge();
      renderNotifications(body);
      T.toast('All notifications marked as read', 'This only changes the local sample. No alerts were sent.');
    });
    summary.appendChild(markAll);
    body.appendChild(summary);

    const list = textNode('div', 'notification-list', '');
    list.setAttribute('role', 'list');

    let currentGroup = '';
    NOTIFICATIONS.forEach((item) => {
      if (item.group && item.group !== currentGroup) {
        currentGroup = item.group;
        const groupLabel = textNode('p', 'notification-group', item.group);
        groupLabel.setAttribute('role', 'presentation');
        list.appendChild(groupLabel);
      }
      const isRead = readIds.includes(item.id);
      const article = textNode('article', `notification-card${isRead ? ' is-read' : ' is-unread'}`, '');
      article.setAttribute('role', 'listitem');
      const mark = textNode('span', `notification-card__icon notification-card__icon--${item.tone}`, '');
      mark.innerHTML = T.icon(item.icon, 20);
      const copy = textNode('span', 'notification-card__copy', '');
      const heading = textNode('strong', 'notification-card__title', item.title);
      const bodyText = textNode('span', 'notification-card__body', item.body);
      const time = textNode('span', 'notification-card__time', item.time);
      const state = textNode('span', `notification-card__state${isRead ? '' : ' notification-card__state--unread'}`, isRead ? 'Read' : 'Unread');
      const row = textNode('span', 'notification-card__meta', '');
      const badge = textNode('span', `notification-tone notification-tone--${item.tone}`, {
        success: 'Completed', pending: 'Pending', failed: 'Failed', insight: 'Tali insight', info: 'Activity',
      }[item.tone] || 'Activity');
      row.append(time, badge, state);
      const actions = textNode('span', 'notification-card__actions', '');
      const view = document.createElement('a');
      view.className = 'notification-card__link';
      view.href = item.href;
      view.textContent = item.action || 'View details';
      actions.appendChild(view);
      if (!isRead) {
        const readButton = textNode('button', 'notification-card__read', 'Mark as read');
        readButton.type = 'button';
        readButton.setAttribute('aria-label', `Mark ${item.title} as read`);
        readButton.addEventListener('click', () => {
          readIds = [...new Set([...readIds, item.id])];
          saveNotifications(readIds);
          renderNotificationBadge();
          renderNotifications(body);
        });
        actions.appendChild(readButton);
      }
      copy.append(heading, bodyText, row, actions);
      article.append(mark, copy);
      list.appendChild(article);
    });
    body.appendChild(list);

    const residual = NOTIFICATIONS.filter((item) => !readIds.includes(item.id)).length;
    const note = textNode('p', 'notification-disclosure', residual
      ? 'Unread state is saved in this browser only. Clear it with “Mark all as read”.'
      : 'Everything in this sample is marked read. Historic notifications stay visible above.');
    body.appendChild(note);
    window.TalloMotion && window.TalloMotion.stagger('.notification-card', 8);
  }

  function openNotifications() {
    const body = document.createElement('div');
    body.className = 'notifications-sheet-body';
    const sheet = UI.openSheet({
      title: 'Notifications', eyebrow: 'Sample activity', iconName: 'i-bell',
      description: 'Recent events from the local Tallo prototype.', content: body,
    });
    notificationSheet = sheet;
    renderNotificationBadge();
    if (mode === 'notifications-loading') {
      body.replaceChildren(UI.skeleton('notifications'));
      window.setTimeout(() => {
        if (sheet.overlay.isConnected) renderNotifications(body);
      }, 850);
    } else renderNotifications(body);
  }
  els.notificationOpen.addEventListener('click', openNotifications);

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
    const showInsights = !P || P.get().taliInsights;
    if (isEmpty) {
      els.txnsWrap.hidden = true;
      els.empty.hidden = false;
      els.insight.hidden = true;
      els.insightEmpty.hidden = !showInsights;
      return;
    }
    els.txns.innerHTML = T.TRANSACTIONS.slice(0, 5).map(row).join('');
    els.insight.hidden = !showInsights;
    els.insightEmpty.hidden = true;
  }

  // Settings and the Tali privacy sheet can change insight preferences while
  // Home is open in another tab. Re-render rather than show a stale card.
  window.addEventListener('tallo:preferences-changed', renderActivity);

  /* ---------- bottom navigation: smooth indicator, then navigate ---------- */

  const active = Math.max(0, els.tabs.findIndex((tab) => tab.getAttribute('aria-current') === 'page'));
  els.indicator.style.setProperty('--i', String(active));
  els.tabs.forEach((tab, index) => {
    tab.addEventListener('click', (event) => {
      event.preventDefault();
      if (tab.getAttribute('aria-current') === 'page') return;
      els.tabs.forEach((item) => item.removeAttribute('aria-current'));
      tab.setAttribute('aria-current', 'page');
      els.indicator.style.setProperty('--i', String(index));
      setTimeout(() => { window.location.href = tab.href; }, 300);
    });
  });

  /* ---------- init and system-state previews ---------- */

  if (mode === 'loading') {
    els.skeleton.hidden = false;
    els.live.hidden = true;
    window.setTimeout(() => {
      els.skeleton.hidden = true;
      els.live.hidden = false;
    }, 900);
  }
  if (mode === 'offline') showOffline(true);
  renderBalance();
  renderActivity();
  renderNotificationBadge();

  if (mode === 'error') {
    els.live.hidden = true;
    els.systemError.hidden = false;
    els.systemError.appendChild(UI.showError({
      title: 'We couldn’t load Home',
      message: 'The local sample data did not load. Nothing was changed. Try again when you’re ready.',
      retryLabel: 'Retry',
      onRetry: async () => {
        await new Promise((resolve) => setTimeout(resolve, 650));
        els.systemError.hidden = true;
        els.systemError.replaceChildren();
        els.live.hidden = false;
        T.toast('Home loaded', 'The local mock data is ready.');
        return true;
      },
    }));
  }

  const sent = params.get('sent');
  if (sent) {
    window.history.replaceState(null, '', window.location.pathname);
    setTimeout(() => T.toast('Demo transfer complete', `${sent} was simulated locally. No real money moved.`), 300);
  }
})();
