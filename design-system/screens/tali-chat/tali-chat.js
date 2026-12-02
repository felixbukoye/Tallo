/* Tali is a local, read-only prototype. Chats are stored on this device only. */
(() => {
  'use strict';

  const T = window.Tallo;
  const A = window.TalloAnalytics;
  const P = window.TalloPreferences;
  const UI = window.TalloUI;
  const params = new URLSearchParams(window.location.search);
  const context = params.get('context') || '';
  const contextAsk = params.get('ask') || '';
  const contextMonth = A && A.REPORT_MONTHS.includes(params.get('month')) ? params.get('month') : (A ? A.REPORT_MONTHS[0] : '');
  const contextCategory = A ? A.getCategory(params.get('category') || 'Dining') : { name: params.get('category') || 'Dining' };
  const contextTransaction = T && T.TRANSACTIONS.find((item) => item.id === params.get('transaction'));
  const STORAGE_KEY = 'tallo.tali.conversations.v1';
  const MAX_CONVERSATIONS = 40;
  const MAX_MESSAGES = 80;
  const $ = (id) => document.getElementById(id);

  const els = {
    back: $('tali-back'),
    greeting: $('tali-greeting'),
    history: $('history'),
    privacy: $('privacy'),
    clear: $('clear'),
    suggestions: $('suggestions'),
    suggestionsList: $('suggestions-list'),
    conversation: $('conversation'),
    scroller: $('scroller'),
    thinking: $('thinking'),
    input: $('input'),
    send: $('send'),
    footer: document.querySelector('.tali-input-footer'),
    skeleton: $('tali-skeleton'),
  };

  // FAQ cards: the question, its icon, and the activity accent it belongs to.
  const SUGGESTIONS = [
    { q: 'Where did my money go this month?', icon: 'i-trending-up', tone: 'pink' },
    { q: 'How much did I receive this week?', icon: 'i-banknote', tone: 'green' },
    { q: 'Which subscriptions am I paying for?', icon: 'i-repeat', tone: 'blue' },
    { q: 'Am I spending more on food?', icon: 'i-utensils', tone: 'orange' },
  ];

  // ?state=tali-unavailable simulates a failed local reply so the retry path
  // can be reviewed. It never represents a real outage.
  const simulateUnavailable = params.get('state') === 'tali-unavailable';
  const state = { historyEnabled: false, cleared: false, unavailableOnce: simulateUnavailable };
  let responseTimer = null;
  let conversations = loadConversations();
  const requestedConversation = params.get('conversation');
  let currentConversation = conversations.find((item) => item.id === requestedConversation) || newConversation();
  const reopened = currentConversation.id === requestedConversation;
  state.historyEnabled = currentConversation.messages.length > 0;

  function loadConversations() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!Array.isArray(saved)) return [];
      return saved.map(normalizeConversation).filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
    } catch (error) { return []; }
  }

  function safeAction(action) {
    if (!action || typeof action.label !== 'string' || typeof action.href !== 'string') return null;
    try {
      const link = new URL(action.href, location.origin);
      if (link.origin !== location.origin || !link.pathname.startsWith('/screens/')) return null;
      return { label: action.label.slice(0, 60), href: `${link.pathname}${link.search}${link.hash}` };
    } catch (error) { return null; }
  }

  function normalizeConversation(value) {
    if (!value || typeof value.id !== 'string' || !Array.isArray(value.messages)) return null;
    const messages = value.messages.slice(-MAX_MESSAGES).map((message) => {
      if (!message || typeof message.text !== 'string' || !['user', 'assistant'].includes(message.kind)) return null;
      return {
        text: message.text.slice(0, 3000),
        kind: message.kind,
        time: typeof message.time === 'string' ? message.time.slice(0, 24) : '',
        actions: Array.isArray(message.actions) ? message.actions.map(safeAction).filter(Boolean).slice(0, 3) : [],
      };
    }).filter(Boolean);
    if (!messages.length) return null;
    const createdAt = Number(value.createdAt) || Date.now();
    const updatedAt = Number(value.updatedAt) || createdAt;
    const firstUser = messages.find((message) => message.kind === 'user');
    return {
      id: value.id.slice(0, 80),
      title: (typeof value.title === 'string' && value.title ? value.title : (firstUser ? firstUser.text : 'Tali conversation')).slice(0, 72),
      createdAt,
      updatedAt,
      messages,
    };
  }

  function newConversation() {
    return {
      id: `tali-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      title: 'New conversation',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
  }

  function saveConversation() {
    if (!currentConversation.messages.length) return;
    currentConversation.updatedAt = Date.now();
    const firstUser = currentConversation.messages.find((message) => message.kind === 'user');
    if (firstUser) currentConversation.title = firstUser.text.slice(0, 72);
    conversations = [currentConversation, ...conversations.filter((item) => item.id !== currentConversation.id)]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_CONVERSATIONS);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); } catch (error) { /* Keep the current page functional when storage is unavailable. */ }
  }

  const now = () => {
    const date = new Date();
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };
  const dateLabel = (timestamp) => new Date(timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function scrollToBottom() { els.scroller.scrollTop = els.scroller.scrollHeight; }

  function addMessage(text, kind, options = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = `tali-msg tali-msg--${kind}`;
    if (options.variant) wrapper.classList.add(`tali-msg--${options.variant}`);
    const bubble = document.createElement('div');
    bubble.className = 'tali-msg__bubble';
    bubble.textContent = text;
    wrapper.appendChild(bubble);

    const actions = (options.actions || []).map(safeAction).filter(Boolean);
    if (actions.length) {
      const actionRow = document.createElement('div');
      actionRow.className = 'tali-msg__actions';
      actions.forEach((action) => {
        const link = document.createElement('a');
        link.className = 'tali-msg__action';
        link.href = action.href;
        link.textContent = action.label;
        actionRow.appendChild(link);
      });
      wrapper.appendChild(actionRow);
    }

    const meta = document.createElement('div');
    meta.className = 'tali-msg__meta';
    meta.textContent = options.time || now();
    wrapper.appendChild(meta);

    if (options.animate !== false) {
      wrapper.style.opacity = '0';
      wrapper.style.transform = 'translateY(8px)';
      requestAnimationFrame(() => {
        wrapper.style.transition = 'opacity 240ms var(--motion-easing-decelerate), transform 240ms var(--motion-easing-decelerate)';
        wrapper.style.opacity = '1';
        wrapper.style.transform = 'none';
      });
    }
    els.scroller.appendChild(wrapper);
    scrollToBottom();

    if (options.persist !== false && currentConversation) {
      currentConversation.messages.push({ text: String(text).slice(0, 3000), kind, time: meta.textContent, actions });
      currentConversation.messages = currentConversation.messages.slice(-MAX_MESSAGES);
      saveConversation();
    }
    return wrapper;
  }

  function addUserMessage(text) { return addMessage(text, 'user'); }
  function addTaliMessage(text, actions = [], variant = '', extra = {}) { return addMessage(text, 'assistant', { actions, variant, ...extra }); }

  /* Temporary-unavailable card. Same message frame as any Tali reply, with a
     Retry control. Retrying re-runs the same question; without the simulated
     flag the second attempt succeeds. */
  function addUnavailableMessage(question) {
    const text = 'Tali isn’t available right now. Your question wasn’t sent.';
    const wrapper = addTaliMessage(text, [], 'unavailable');
    const retryRow = document.createElement('div');
    retryRow.className = 'tali-retry';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'ds-btn ds-btn--secondary ds-btn--sm';
    retry.innerHTML = '<span class="ds-btn__label">Retry</span><span class="ds-spinner" aria-hidden="true"></span>';
    retry.addEventListener('click', () => {
      if (retry.getAttribute('aria-busy') === 'true') return;
      retry.setAttribute('aria-busy', 'true');
      retry.classList.add('is-loading');
      showThinking(true);
      window.setTimeout(() => {
        showThinking(false);
        retryRow.remove();
        const reply = responseFor(question);
        addTaliMessage(reply.text, reply.actions, reply.variant);
        els.input.value = '';
        resizeTextarea();
        updateSendState();
      }, 900);
    });
    retryRow.appendChild(retry);
    wrapper.insertBefore(retryRow, wrapper.querySelector('.tali-msg__meta'));
    return wrapper;
  }

  function restoreConversation() {
    els.scroller.replaceChildren();
    currentConversation.messages.forEach((message) => addMessage(message.text, message.kind, {
      time: message.time,
      actions: message.actions,
      animate: false,
      persist: false,
    }));
    state.historyEnabled = currentConversation.messages.length > 0;
  }

  function showThinking(show) {
    els.thinking.hidden = !show;
    // The identity mark pauses its idle drift while the dots carry the state.
    document.body.classList.toggle('is-thinking', show);
    if (show) scrollToBottom();
    els.input.disabled = show;
    els.send.disabled = show || els.input.value.trim() === '';
  }

  function resizeTextarea() {
    const textarea = els.input;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  }

  function updateSendState() {
    els.send.disabled = !els.input.value.trim() || !els.thinking.hidden;
  }

  els.input.addEventListener('input', () => { resizeTextarea(); updateSendState(); });
  els.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!els.send.disabled) submitQuestion(els.input.value.trim());
    }
  });

  function renderSuggestions() {
    els.suggestionsList.replaceChildren();
    SUGGESTIONS.forEach(({ q: question, icon, tone }) => {
      const button = document.createElement('button');
      button.className = 'tali-suggestion';
      button.type = 'button';
      button.dataset.tone = tone;
      button.setAttribute('data-q', question);
      const tile = document.createElement('span');
      tile.className = 'tali-suggestion__icon';
      tile.innerHTML = `<svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#${icon}"/></svg>`;
      const label = document.createElement('span');
      label.className = 'tali-suggestion__q';
      label.textContent = question;
      button.append(tile, label);
      button.addEventListener('click', () => {
        els.input.value = question;
        resizeTextarea();
        updateSendState();
        submitQuestion(question);
      });
      els.suggestionsList.appendChild(button);
    });
  }

  function submitQuestion(text) {
    if (!text || !els.thinking.hidden) return;
    addUserMessage(text);
    els.input.value = '';
    resizeTextarea();
    updateSendState();
    if (!state.historyEnabled) {
      els.suggestions.hidden = true;
      state.historyEnabled = true;
    }
    showThinking(true);
    responseTimer = window.setTimeout(() => {
      responseTimer = null;
      showThinking(false);
      if (state.unavailableOnce) {
        state.unavailableOnce = false;
        addUnavailableMessage(text);
        return;
      }
      const response = responseFor(text);
      addTaliMessage(response.text, response.actions, response.variant);
    }, 1400);
  }

  function responseFor(text) {
    const lower = text.toLowerCase();
    // Transfer requests: Tali prepares a draft, but only the user can send it.
    if (/\b(send|transfer|pay)\b/.test(lower) && /(\$|amount|\bdollars?\b|\bto\b)/.test(lower)
      && !/\b(pending|status|went through|went thru|failed|missing|fraud|scam|dispute)\b/.test(lower)) {
      return {
        variant: 'action',
        text: 'I can prepare this transfer as a draft, but I can’t send it. You approve it with your PIN.',
        actions: [{ label: 'Review the prepared draft', href: '/screens/tali-action/index.html' }],
      };
    }
    if (/\b(fraud|fraudulent|scam|dispute|unauthori[sz]ed|not mine|stolen|compromised)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'Don’t share your PIN, password or one-time code. Contact Tallo support or your bank using a verified number. I can’t freeze accounts or open disputes.',
        actions: [{ label: 'View fraud and dispute guidance', href: '/screens/support/index.html#fraud' }],
      };
    }
    if (/\b(pending|not sure|uncertain|don.t recognize|don’t recognize|unknown charge|did .* go through|status of .*transfer|where is .*transfer|is .* real)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'I can’t confirm live status or authorization from this history. Check your activity, or use verified support for a real account concern.',
        actions: [
          { label: 'Review activity', href: '/screens/activity/index.html' },
          { label: 'Fraud and dispute guidance', href: '/screens/support/index.html#fraud' },
        ],
      };
    }
    if (/\b(not in (?:the )?history|not recorded|can.t find|cannot find|missing from (?:the )?history)\b/.test(lower)) {
      return {
        variant: 'insufficient',
        text: 'I can’t identify that transaction. This history is short, so a missing entry doesn’t mean there was no activity.',
        actions: [
          { label: 'Open activity', href: '/screens/activity/index.html' },
          { label: 'Privacy and data settings', href: '/screens/settings/index.html#settings-preferences-title' },
        ],
      };
    }
    if (/\b(provider|bank service|live status|live balance|connected to my bank|real time|real-time|connection unavailable|service unavailable)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'Bank, bill and airtime services aren’t connected here. Use verified support in your official account.',
        actions: [{ label: 'View support information', href: '/screens/support/index.html' }],
      };
    }

    const reply = taliReply(text);
    const asksAboutTransaction = /\b(transaction|charge|payment|transfer|receipt|merchant)\b/.test(lower);
    if (contextTransaction && context === 'transaction') {
      return { text: reply, actions: [{ label: 'Open this record', href: `/screens/activity/transaction/index.html?id=${encodeURIComponent(contextTransaction.id)}` }] };
    }
    if (asksAboutTransaction) {
      return { text: reply, actions: [
        { label: 'Open activity', href: '/screens/activity/index.html' },
        { label: 'Privacy and AI data settings', href: '/screens/settings/index.html#settings-preferences-title' },
      ] };
    }
    return { text: reply, actions: [] };
  }

  function taliReply(text) {
    const lower = text.toLowerCase();
    const asksAboutActivity = Boolean(contextTransaction)
      || ['category', 'spending', 'recurring', 'trends'].includes(context)
      || /\b(money|where did|transaction|spend(?:ing)?|spent|income|received|purchase|subscription|recurring|merchant|food|dining|balance)\b/.test(lower);
    if (asksAboutActivity && (!P || !P.get().aiTransactionConsent)) {
      return 'Transaction access is off. Change it in Settings under Privacy and AI data consent.';
    }

    if (/\b(transaction|charge|payment|transfer|receipt|merchant)\b/.test(lower) && context !== 'transaction' && !contextTransaction) {
      return 'Which transaction? Open Activity and choose a record so I can refer to it.';
    }

    const month = contextMonth || (A && A.REPORT_MONTHS[0]);
    const monthName = A && month ? A.monthLabel(month) : 'the selected period';
    if (context === 'transaction' && contextTransaction && A && T) {
      const recordStatus = contextTransaction.status === 'posted' ? 'posted' : contextTransaction.status;
      return `The available record lists ${contextTransaction.merchant} as ${recordStatus} for ${T.moneySigned(contextTransaction.amount)} on ${A.formatDate(contextTransaction.date, { year: true })}. It is labelled ${contextTransaction.category}. The reference shown is ${contextTransaction.reference}.`;
    }
    if (context === 'category' && A && T) {
      const current = A.categoryTotal(month, contextCategory.name);
      if (!current.count) return `No ${contextCategory.name.toLowerCase()} purchases recorded for ${monthName}. That doesn’t mean there was no spending.`;
      return `${T.money(current.amount)} in ${contextCategory.name.toLowerCase()} across ${current.count} recorded ${current.count === 1 ? 'purchase' : 'purchases'} for ${monthName}, ${current.share.toFixed(1)}% of recorded spending. The month is incomplete, so I can’t give a full-month total.`;
    }
    if (context === 'spending' && A && T) {
      const records = A.monthTransactions(month).filter(A.isSpending);
      const categories = A.categoryTotals(month).slice(0, 2);
      const leaders = categories.map((item) => `${item.name} (${T.money(item.amount)})`).join(' and ');
      if (!records.length) return `No purchases or bills recorded for ${monthName}. That doesn’t mean spending was zero.`;
      return `${T.money(A.spendTotal(month))} across ${records.length} recorded purchases for ${monthName}. Largest so far: ${leaders || 'not available'}. This isn’t a full-month total.`;
    }
    if (context === 'recurring' && A && T) {
      const items = A.recurringPayments();
      if (!items.length) return 'No repeated payments found in this history, so I can’t estimate a monthly total or next payment date.';
      const total = items.reduce((sum, item) => sum + item.typicalAmount, 0);
      const names = items.slice(0, 3).map((item) => item.name).join(', ');
      return `${items.length} merchants show repeated monthly charges, averaging ${T.money(total)} a month: ${names}. Manage or cancel these with the merchant.`;
    }
    if (context === 'trends' && A) {
      const priorMonth = A.previousMonth(month);
      return `There isn’t enough history to compare ${monthName} with ${A.monthLabel(priorMonth)}.`;
    }
    if (A && T) {
      const defaultMonth = A.REPORT_MONTHS[0];
      if (lower.includes('money go') || lower.includes('spending') || lower.includes('spent')) {
        const records = A.monthTransactions(defaultMonth).filter(A.isSpending);
        const categories = A.categoryTotals(defaultMonth).slice(0, 2).map((item) => `${item.name} (${T.money(item.amount)})`).join(' and ');
        if (!records.length) return `No purchases or bills recorded for ${A.monthLabel(defaultMonth)}.`;
        return `${T.money(A.spendTotal(defaultMonth))} across ${records.length} recorded purchases for ${A.monthLabel(defaultMonth)}. Largest so far: ${categories || 'not available'}. This isn’t a full-month total.`;
      }
      if (lower.includes('receive') || lower.includes('income')) {
        const incoming = T.TRANSACTIONS.filter(A.isInflow);
        if (!incoming.length) return 'No incoming transactions appear in your history, so I can’t calculate an income total.';
        const total = incoming.reduce((sum, transaction) => sum + transaction.amount, 0);
        const dates = incoming.map((transaction) => `${T.money(transaction.amount)} on ${A.formatDate(transaction.date, { year: true })}`).join(', ');
        return `${T.money(total)} came in (${dates}). Too short for a reliable weekly or monthly income figure.`;
      }
      if (lower.includes('subscription') || lower.includes('recurring')) {
        const items = A.recurringPayments();
        return items.length
          ? `${items.length} repeated charge patterns, averaging ${T.money(items.reduce((sum, item) => sum + item.typicalAmount, 0))} a month. Manage them with each merchant.`
          : 'No recurring payments found in this history.';
      }
      if (lower.includes('food') || lower.includes('dining')) {
        const dining = A.categoryTotal(defaultMonth, 'Dining');
        if (!dining.count) return `No Dining purchases recorded for ${A.monthLabel(defaultMonth)}.`;
        return `${T.money(dining.amount)} across ${dining.count} recorded Dining ${dining.count === 1 ? 'purchase' : 'purchases'} in ${A.monthLabel(defaultMonth)} (${dining.share.toFixed(1)}% of recorded spending).`;
      }
    }
    if (!P || !P.get().aiTransactionConsent) return 'I can help with general money questions. To ask about account activity, review Privacy and AI data consent in Settings.';
    return 'I can only explain the transaction history shown here.';
  }

  /* Privacy sheet: how Tali uses transaction data, with both switches in one
     place. Mirrors the Settings preference of the same name. */
  function openPrivacy() {
    const prefs = P ? P.get() : { taliInsights: true, aiTransactionConsent: false };
    const body = document.createElement('div');
    body.className = 'tali-privacy';

    const explain = document.createElement('dl');
    explain.className = 'tali-privacy__facts';
    [
      ['Data source', 'Activity saved in this browser. No bank or card is connected.'],
      ['What Tali reads', 'Merchant, category, amount and date, when transaction access is on.'],
      ['What Tali never does', 'Move money, start payments or change balances.'],
    ].forEach(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'tali-privacy__fact';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      row.append(dt, dd);
      explain.appendChild(row);
    });

    const makeToggle = ({ id, title, description, checked, onChange }) => {
      const row = document.createElement('div');
      row.className = 'tali-privacy__toggle';
      const copy = document.createElement('div');
      copy.className = 'tali-privacy__toggle-copy';
      const heading = document.createElement('p');
      heading.className = 'tali-privacy__toggle-title';
      heading.id = `${id}-label`;
      heading.textContent = title;
      const desc = document.createElement('p');
      desc.className = 'tali-privacy__toggle-desc';
      desc.id = `${id}-desc`;
      desc.textContent = description;
      copy.append(heading, desc);
      const labelEl = document.createElement('label');
      labelEl.className = 'ds-switch tali-privacy__switch';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.id = id;
      input.checked = Boolean(checked);
      input.setAttribute('aria-checked', String(Boolean(checked)));
      input.setAttribute('aria-labelledby', `${id}-label`);
      input.setAttribute('aria-describedby', `${id}-desc`);
      const track = document.createElement('span');
      track.className = 'ds-switch__track';
      track.setAttribute('aria-hidden', 'true');
      const knob = document.createElement('span');
      knob.className = 'ds-switch__knob';
      track.appendChild(knob);
      // The visible copy already supplies the label; the switch sits at the end
      // of the row, so keep an empty text node out of the flow.
      labelEl.append(input, track);
      input.addEventListener('change', () => {
        input.setAttribute('aria-checked', String(input.checked));
        onChange(input.checked);
      });
      row.append(copy, labelEl);
      return row;
    };

    const insightToggle = makeToggle({
      id: 'tali-insights-toggle',
      title: 'Financial insights',
      description: 'Spending summaries in chat and on Home.',
      checked: prefs.taliInsights,
      onChange: (enabled) => {
        if (P) P.update({ taliInsights: enabled });
        T.toast(enabled ? 'Insights on' : 'Insights off', enabled
          ? 'Tali can summarise the activity again.'
          : 'Tali won’t produce spending insights.');
      },
    });
    const consentToggle = makeToggle({
      id: 'tali-consent-toggle',
      title: 'Allow transaction data in answers',
      description: 'Lets Tali mention specific transactions and amounts.',
      checked: prefs.aiTransactionConsent,
      onChange: (enabled) => {
        if (P) P.update({ aiTransactionConsent: enabled });
        T.toast(enabled ? 'Transaction access on' : 'Transaction access off', enabled
          ? 'Tali can refer to the records shown in Activity.'
          : 'Tali answers in general terms only.');
      },
    });

    const support = document.createElement('p');
    support.className = 'tali-privacy__note';
    support.textContent = 'Tali is read-only. It can’t start or confirm a payment.';

    const link = document.createElement('a');
    link.className = 'ds-btn ds-btn--secondary ds-btn--sm ds-btn--block';
    link.href = '/screens/settings/index.html#settings-preferences-title';
    link.textContent = 'All privacy settings';

    body.append(explain, insightToggle, consentToggle, support, link);
    UI.openSheet({
      title: 'Privacy and insights',
      iconName: 'i-shield-check',
      content: body,
      opener: els.history,
    });
  }

  function openHistory() {
    const body = document.createElement('div');
    body.className = 'tali-history-list';
    const saved = conversations.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    if (!saved.length) {
      body.appendChild(UI.emptyState({
        title: 'No saved chats',
        message: 'Chats you start are kept in this browser.',
        iconName: 'i-clock',
      }));
    } else {
      saved.forEach((conversation) => {
        const item = document.createElement('article');
        item.className = 'tali-history-item';
        const copy = document.createElement('div');
        copy.className = 'tali-history-item__copy';
        const title = document.createElement('strong');
        title.className = 'tali-history-item__title';
        title.textContent = conversation.title || 'Tali conversation';
        const meta = document.createElement('span');
        meta.className = 'tali-history-item__meta';
        meta.textContent = `${conversation.messages.length} messages · ${dateLabel(conversation.updatedAt)}`;
        copy.append(title, meta);
        const open = document.createElement('a');
        open.className = 'ds-btn ds-btn--secondary ds-btn--sm';
        open.href = `/screens/tali-chat/index.html?conversation=${encodeURIComponent(conversation.id)}`;
        open.textContent = 'Reopen';
        item.append(copy, open);
        body.appendChild(item);
      });
    }
    const newChat = document.createElement('a');
    newChat.className = 'ds-btn ds-btn--primary ds-btn--block';
    newChat.href = '/screens/tali-chat/index.html';
    newChat.textContent = 'Start a new chat';
    body.appendChild(newChat);
    UI.openSheet({
      title: 'Conversation history', iconName: 'i-clock', content: body,
    });
  }

  async function clearConversation() {
    const count = conversations.length;
    const confirmed = await UI.confirm({
      title: 'Clear all Tali history?',
      message: 'Deletes all saved chats on this device. This can’t be undone.',
      details: [['Saved conversations', String(count)]],
      confirmLabel: 'Clear history',
      cancelLabel: 'Keep history',
      iconName: 'i-trash-2',
      destructive: true,
      opener: els.clear,
    });
    if (!confirmed) return;
    if (responseTimer) { clearTimeout(responseTimer); responseTimer = null; }
    showThinking(false);
    els.scroller.replaceChildren();
    els.input.value = '';
    resizeTextarea();
    updateSendState();
    conversations = [];
    currentConversation = newConversation();
    state.historyEnabled = false;
    state.cleared = true;
    try { localStorage.removeItem(STORAGE_KEY); } catch (error) { /* Clear the visible chat even if storage is unavailable. */ }
    els.suggestions.hidden = false;
    renderSuggestions();
    toast('Tali history cleared', 'Saved chats were removed.');
  }

  function toast(title, message) {
    const host = document.createElement('div');
    host.className = 'tali-toast';
    host.style.position = 'absolute';
    host.style.left = 'var(--space-16)';
    host.style.right = 'var(--space-16)';
    host.style.bottom = 'max(var(--space-24), env(safe-area-inset-bottom))';
    host.style.zIndex = 'var(--z-toast)';
    host.innerHTML = '<div class="ds-toast ds-toast--success" role="status"><span class="ds-toast__icon"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-circle-check"/></svg></span><div class="ds-toast__body"><span class="ds-toast__title"></span><span class="ds-toast__message"></span></div><button class="ds-btn ds-btn--icon ds-btn--ghost ds-toast__close" type="button" aria-label="Dismiss"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-x"/></svg></button></div>';
    host.querySelector('.ds-toast__title').textContent = title;
    host.querySelector('.ds-toast__message').textContent = message;
    let gone = false;
    const remove = () => {
      if (gone) return;
      gone = true;
      const toast = host.firstElementChild;
      if (toast) toast.classList.add('is-leaving');
      window.setTimeout(() => host.remove(), window.TalloMotion && window.TalloMotion.reduceMotion() ? 0 : 140);
    };
    host.querySelector('.ds-toast__close').addEventListener('click', remove);
    $('content').appendChild(host);
    window.setTimeout(remove, 4000);
  }

  function setGreeting() {
    const name = T && T.USER ? T.USER.firstName : 'there';
    if (context) {
      const suffix = name ? `, ${name}` : '';
      const greetings = {
        spending: `Let’s look at your spending${suffix}.`,
        category: `Let’s take a closer look at ${contextCategory.name}${suffix}.`,
        recurring: `Let’s review the payments that look regular${suffix}.`,
        trends: `Let’s compare the changes in your spending${suffix}.`,
        transaction: `I have this record ready to review${suffix}.`,
      };
      if (greetings[context]) { els.greeting.textContent = greetings[context]; return; }
    }
    if (reopened) els.greeting.textContent = `Welcome back, ${name}.`;
  }

  function restoreBackLink() {
    const back = params.get('back');
    if (!back || !els.back) return;
    try {
      const target = new URL(back, location.origin);
      if (target.origin === location.origin && target.pathname.startsWith('/screens/')) {
        els.back.href = `${target.pathname}${target.search}${target.hash}`;
        els.back.setAttribute('aria-label', 'Back to your account');
      }
    } catch (error) { /* Keep the Home link if a return path is invalid. */ }
  }

  function restorePreviewState() {
    const preview = params.get('state');
    if (!['fraud', 'uncertain', 'unavailable', 'insufficient'].includes(preview)) return '';
    return {
      fraud: 'I think there may be a fraudulent or unauthorized transaction.',
      uncertain: 'I’m not sure whether this transfer went through. Can you check its status?',
      unavailable: 'Can Tali connect to my bank?',
      insufficient: 'What can you tell me about a transaction that isn’t in my history?',
    }[preview];
  }

  function revealConversation() {
    els.skeleton.hidden = true;
    els.suggestions.hidden = state.historyEnabled;
    els.conversation.hidden = false;
    els.footer.hidden = false;
    showThinking(false);
    const initialAsk = !reopened ? (contextAsk || restorePreviewState()) : '';
    if (initialAsk) {
      els.input.value = initialAsk;
      resizeTextarea();
      updateSendState();
      window.setTimeout(() => submitQuestion(initialAsk), 220);
    } else if (!reopened) els.input.focus();
  }

  function init() {
    renderSuggestions();
    restoreConversation();
    updateSendState();
    setGreeting();
    restoreBackLink();

    els.send.addEventListener('click', () => submitQuestion(els.input.value.trim()));
    els.clear.addEventListener('click', clearConversation);
    els.history.addEventListener('click', openHistory);
    if (els.privacy) els.privacy.addEventListener('click', openPrivacy);

    const previewLoading = params.get('state') === 'loading';
    if (previewLoading) {
      els.skeleton.replaceChildren(UI.skeleton('tali'));
      els.skeleton.hidden = false;
      els.suggestions.hidden = true;
      els.conversation.hidden = true;
      els.footer.hidden = true;
      window.setTimeout(revealConversation, 900);
    } else revealConversation();
  }

  init();
})();
