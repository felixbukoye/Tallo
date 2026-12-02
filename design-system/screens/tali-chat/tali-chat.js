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

  const SUGGESTIONS = [
    'Where did my money go this month?',
    'How much did I receive this week?',
    'Which subscriptions am I paying for?',
    'Am I spending more on food?',
    'Send $150 to Tunde.',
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
    const text = 'Tali isn’t available right now. Nothing was sent, no data left this device, and your question is still in the box below.';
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
    const help = document.createElement('p');
    help.className = 'tali-retry__note';
    help.textContent = 'If retrying does not work, try again in a moment or use the support information. This prototype has no live assistant service.';
    retryRow.appendChild(help);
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
    SUGGESTIONS.forEach((question) => {
      const button = document.createElement('button');
      button.className = 'tali-suggestion';
      button.type = 'button';
      button.setAttribute('data-q', question);
      const label = document.createElement('span');
      label.className = 'tali-suggestion__q';
      label.textContent = question;
      button.appendChild(label);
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
        text: 'I can prepare that transfer as a draft, but I can’t send it. Review the details, then finish it yourself in the normal flow with your PIN. Nothing moves until you approve it.',
        actions: [{ label: 'Review the prepared draft', href: '/screens/tali-action/index.html' }],
      };
    }
    if (/\b(fraud|fraudulent|scam|dispute|unauthori[sz]ed|not mine|stolen|compromised)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'If you suspect fraud or an unauthorized transaction, use the official support contact inside your real Tallo account or contact your bank using a verified number. Don’t share a PIN, password, or one-time code. I can’t freeze an account, open a dispute, or verify a real transaction from this prototype.',
        actions: [{ label: 'View fraud and dispute guidance', href: '/screens/support/index.html#fraud' }],
      };
    }
    if (/\b(pending|not sure|uncertain|don.t recognize|don’t recognize|unknown charge|did .* go through|status of .*transfer|where is .*transfer|is .* real)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'I can’t confirm whether a real transaction is authorized or check its live status from the short mock history. I won’t guess. Review the recorded sample activity; for a real account concern, use the official support information in your account. Tali cannot retry or start a payment.',
        actions: [
          { label: 'Review sample activity', href: '/screens/activity/index.html' },
          { label: 'Fraud and dispute guidance', href: '/screens/support/index.html#fraud' },
        ],
      };
    }
    if (/\b(not in (?:the )?sample(?: history)?|not recorded|can.t find|cannot find|missing from (?:the )?history)\b/.test(lower)) {
      return {
        variant: 'insufficient',
        text: 'There isn’t enough information to identify a transaction that is missing from this short sample. The mock history is incomplete, so a missing entry does not prove that no activity occurred. I won’t invent a merchant, amount, or status.',
        actions: [
          { label: 'Open sample activity', href: '/screens/activity/index.html' },
          { label: 'Privacy and data settings', href: '/screens/settings/index.html#settings-preferences-title' },
        ],
      };
    }
    if (/\b(provider|bank service|live status|live balance|connected to my bank|real time|real-time|connection unavailable|service unavailable)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'Live bank, biller, card, and mobile-network services are not connected in this prototype. I can only explain the local sample data shown here. For a real service, use verified support details in your official account.',
        actions: [{ label: 'View support information', href: '/screens/support/index.html' }],
      };
    }

    const reply = taliReply(text);
    const asksAboutTransaction = /\b(transaction|charge|payment|transfer|receipt|merchant)\b/.test(lower);
    if (contextTransaction && context === 'transaction') {
      return { text: reply, actions: [{ label: 'Open this sample record', href: `/screens/activity/transaction/index.html?id=${encodeURIComponent(contextTransaction.id)}` }] };
    }
    if (asksAboutTransaction) {
      return { text: reply, actions: [
        { label: 'Open sample activity', href: '/screens/activity/index.html' },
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
      return 'Tali’s access to transaction data is off. Review Privacy and AI data consent in Settings to change this choice. This prototype uses local mock data only.';
    }

    if (/\b(transaction|charge|payment|transfer|receipt|merchant)\b/.test(lower) && context !== 'transaction' && !contextTransaction) {
      return 'I can’t identify which transaction you mean from that question alone. Open Activity and choose a sample record so I can refer to the right entry. This short dataset is incomplete, so I won’t invent a merchant, amount, or status.';
    }

    const month = contextMonth || (A && A.REPORT_MONTHS[0]);
    const monthName = A && month ? A.monthLabel(month) : 'the selected period';
    if (context === 'transaction' && contextTransaction && A && T) {
      const recordStatus = contextTransaction.status === 'posted' ? 'posted' : contextTransaction.status;
      return `The available mock record lists ${contextTransaction.merchant} as ${recordStatus} for ${T.moneySigned(contextTransaction.amount)} on ${A.formatDate(contextTransaction.date, { year: true })}. It is labelled ${contextTransaction.category}. The sample reference shown is ${contextTransaction.reference}.`;
    }
    if (context === 'category' && A && T) {
      const current = A.categoryTotal(month, contextCategory.name);
      if (!current.count) return `There are no ${contextCategory.name.toLowerCase()} purchases in the available mock history for ${monthName}. This short sample is incomplete, so that does not mean there was no spending.`;
      return `The available mock history shows ${T.money(current.amount)} in ${contextCategory.name.toLowerCase()} across ${current.count} recorded ${current.count === 1 ? 'purchase' : 'purchases'} for ${monthName}. That is ${current.share.toFixed(1)}% of spending recorded in this sample. The month is incomplete, so I can’t give a full-month total or a reliable month-to-month comparison.`;
    }
    if (context === 'spending' && A && T) {
      const records = A.monthTransactions(month).filter(A.isSpending);
      const categories = A.categoryTotals(month).slice(0, 2);
      const leaders = categories.map((item) => `${item.name} (${T.money(item.amount)})`).join(' and ');
      if (!records.length) return `No purchases or bills for ${monthName} appear in the available mock history. This sample is incomplete, so it can’t confirm that spending was zero.`;
      return `The available mock history shows ${T.money(A.spendTotal(month))} across ${records.length} recorded purchases for ${monthName}. The largest categories in this sample are ${leaders || 'not available'}. This is not a full-month total, and there isn’t enough complete history to compare months.`;
    }
    if (context === 'recurring' && A && T) {
      const items = A.recurringPayments();
      if (!items.length) return 'I can’t confirm a recurring-payment pattern from the available mock history. It doesn’t contain repeated, dated subscription or bill payments across enough months, so I won’t estimate a monthly total or next payment date. That also doesn’t prove there are no recurring payments.';
      const total = items.reduce((sum, item) => sum + item.typicalAmount, 0);
      const names = items.slice(0, 3).map((item) => item.name).join(', ');
      return `I found ${items.length} merchants with repeated monthly charges in the mock history. Together they average ${T.money(total)} a month: ${names}. These are pattern-based estimates; manage or cancel payments directly with the merchant.`;
    }
    if (context === 'trends' && A) {
      const priorMonth = A.previousMonth(month);
      return `There isn’t enough complete history to compare ${monthName} with ${A.monthLabel(priorMonth)}. The available mock sample spans only a few dates, so I won’t infer a change in spending or cash flow.`;
    }
    if (A && T) {
      const defaultMonth = A.REPORT_MONTHS[0];
      if (lower.includes('money go') || lower.includes('spending') || lower.includes('spent')) {
        const records = A.monthTransactions(defaultMonth).filter(A.isSpending);
        const categories = A.categoryTotals(defaultMonth).slice(0, 2).map((item) => `${item.name} (${T.money(item.amount)})`).join(' and ');
        if (!records.length) return `No purchases or bills for ${A.monthLabel(defaultMonth)} appear in the available mock history. That is not enough to say spending was zero.`;
        return `The available mock history shows ${T.money(A.spendTotal(defaultMonth))} across ${records.length} recorded purchases for ${A.monthLabel(defaultMonth)}. The largest recorded categories are ${categories || 'not available'}. This is not a full-month total.`;
      }
      if (lower.includes('receive') || lower.includes('income')) {
        const incoming = T.TRANSACTIONS.filter(A.isInflow);
        if (!incoming.length) return 'No incoming transactions appear in the available mock history, so I can’t calculate an income total.';
        const total = incoming.reduce((sum, transaction) => sum + transaction.amount, 0);
        const dates = incoming.map((transaction) => `${T.money(transaction.amount)} on ${A.formatDate(transaction.date, { year: true })}`).join(', ');
        return `The available mock history records ${T.money(total)} coming in (${dates}). It is too short to calculate a reliable weekly or monthly income total.`;
      }
      if (lower.includes('subscription') || lower.includes('recurring')) {
        const items = A.recurringPayments();
        return items.length
          ? `I found ${items.length} confirmed repeated charge patterns, averaging ${T.money(items.reduce((sum, item) => sum + item.typicalAmount, 0))} a month. These are detected from the available records, not cancellation controls.`
          : 'I can’t confirm recurring payments from this short sample. I need repeated, dated subscription or bill payments before estimating a pattern or next date.';
      }
      if (lower.includes('food') || lower.includes('dining')) {
        const dining = A.categoryTotal(defaultMonth, 'Dining');
        if (!dining.count) return `No Dining purchases for ${A.monthLabel(defaultMonth)} appear in the available mock history. It is incomplete, so that doesn’t prove there was no spending.`;
        return `The available sample shows ${T.money(dining.amount)} across ${dining.count} recorded Dining ${dining.count === 1 ? 'purchase' : 'purchases'} in ${A.monthLabel(defaultMonth)} (${dining.share.toFixed(1)}% of recorded spending). There isn’t enough history to compare months.`;
      }
    }
    if (!P || !P.get().aiTransactionConsent) return 'I can help with general money questions. To ask about account activity, review Privacy and AI data consent in Settings.';
    return 'I can explain only the transaction sample shown in this demo. It is short and incomplete, so I’ll say when there isn’t enough information instead of estimating or inventing details.';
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
      ['Where data comes from', 'Only the short sample activity stored in this browser. No bank, card or provider is connected.'],
      ['What Tali reads', 'Merchant, category, amount and date for the sample transactions, and only when transaction access is on.'],
      ['What Tali never does', 'Move money, start a payment, change a balance, or share data with another service.'],
      ['Storage', 'Saved chats and preferences stay in this browser. Clearing history deletes them.'],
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
      description: 'Let Tali summarise spending, categories and recurring payments in chat and on Home.',
      checked: prefs.taliInsights,
      onChange: (enabled) => {
        if (P) P.update({ taliInsights: enabled });
        T.toast(enabled ? 'Insights on' : 'Insights off', enabled
          ? 'Tali can summarise the sample activity again.'
          : 'Tali will stop producing spending insights. Chats already saved stay in this browser.');
      },
    });
    const consentToggle = makeToggle({
      id: 'tali-consent-toggle',
      title: 'Allow transaction data in answers',
      description: 'Required before Tali can mention a specific sample transaction, amount or category.',
      checked: prefs.aiTransactionConsent,
      onChange: (enabled) => {
        if (P) P.update({ aiTransactionConsent: enabled });
        T.toast(enabled ? 'Transaction access on' : 'Transaction access off', enabled
          ? 'Tali can refer to the sample records shown in Activity.'
          : 'Tali will answer generally rather than about your activity.');
      },
    });

    const support = document.createElement('p');
    support.className = 'tali-privacy__note';
    support.textContent = 'Tali is read-only. It never starts or confirms a payment, and it never has enough access to move money.';

    const link = document.createElement('a');
    link.className = 'ds-btn ds-btn--secondary ds-btn--sm ds-btn--block';
    link.href = '/screens/settings/index.html#settings-preferences-title';
    link.textContent = 'All privacy settings';

    body.append(explain, insightToggle, consentToggle, support, link);
    UI.openSheet({
      title: 'Privacy and insights',
      eyebrow: 'Tali data controls',
      iconName: 'i-shield-check',
      description: 'How Tali uses sample data, and how to turn it off.',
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
        title: 'No saved conversations yet',
        message: 'Your past Tali chats will appear here after you ask a question. History stays in this browser only.',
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
      title: 'Conversation history', eyebrow: 'Saved on this device', iconName: 'i-clock',
      description: 'Reopen a previous mock conversation or start a new one.', content: body,
    });
  }

  async function clearConversation() {
    const count = conversations.length;
    const confirmed = await UI.confirm({
      title: 'Clear all Tali history?',
      message: 'This deletes saved mock conversations from this browser, including the chat open now. The choice cannot be undone.',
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
    toast('Tali history cleared', 'All saved chats were removed from this browser.');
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
        transaction: `I have this sample record ready to review${suffix}.`,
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
      unavailable: 'Are bank providers connected to this prototype?',
      insufficient: 'What can you tell me about a transaction that is not in the sample history?',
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
