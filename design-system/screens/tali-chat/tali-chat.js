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
    content: $('content'),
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
    { q: 'How much have I spent this month?', icon: 'i-chart-column', tone: 'pink' },
    { q: 'What are my subscriptions?', icon: 'i-repeat', tone: 'violet' },
    { q: 'Where does most of my money go?', icon: 'i-trending-up', tone: 'blue' },
    { q: 'How much did I earn in November?', icon: 'i-banknote', tone: 'green' },
    { q: 'What bills are coming up?', icon: 'i-bell', tone: 'amber' },
    { q: 'Help me build a budget', icon: 'i-wallet', tone: 'teal' },
  ];

  // Tali greets Felix as soon as the assistant opens, and the quick questions
  // hang off that greeting message.
  const GREETING = 'Hi Felix, I am Tali, your AI assistant \u2014 and I am here to explain everything about how your money has been going. I can break down what you have been spending on, watch your bills and subscriptions, and help you plan what comes next. Ask me anything, or start with one of these quick questions:';

  // Reply states that carry a chip and a tinted card.
  const REPLY_VARIANTS = ['action', 'support', 'insufficient', 'unavailable'];
  const REPLY_CHIPS = {
    action: 'Draft ready',
    support: 'Support',
    insufficient: 'Limited data',
    unavailable: 'Needs attention',
  };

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
        variant: REPLY_VARIANTS.includes(message.variant) ? message.variant : '',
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

  function scrollToBottom() { els.content.scrollTop = els.content.scrollHeight; }

  /* Reply card: who answered, the answer with its figures accented, an optional
     downloadable artifact (only when the reply carries one), copy tool, and
     follow-up chips that ask what to do next. */
  function buildReplyCard(text, time, options) {
    const card = document.createElement('div');
    card.className = 'tali-reply';

    const head = document.createElement('div');
    head.className = 'tali-reply__head';
    const avatar = document.createElement('span');
    avatar.className = 'tali-reply__avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.innerHTML = T.icon('i-sparkles', 16);
    const name = document.createElement('span');
    name.className = 'tali-reply__name';
    name.textContent = 'Tali';
    head.append(avatar, name);
    if (options.variant && REPLY_CHIPS[options.variant]) {
      const chip = document.createElement('span');
      chip.className = 'tali-reply__chip';
      chip.textContent = REPLY_CHIPS[options.variant];
      head.appendChild(chip);
    }
    card.appendChild(head);

    const body = document.createElement('div');
    body.className = 'tali-reply__body';
    renderReplyBody(body, String(text));
    card.appendChild(body);

    if (options.artifact && Array.isArray(options.artifact.rows)) {
      card.appendChild(buildArtifactBlock(options.artifact, text, options.question));
    }

    const meta = document.createElement('div');
    meta.className = 'tali-msg__meta';
    meta.textContent = time;

    const tools = document.createElement('div');
    tools.className = 'tali-reply__tools';
    tools.append(
      makeReplyTool('i-copy', 'Copy reply', async () => {
        const ok = await T.copyText(text);
        if (window.TalloStates) window.TalloStates.copyFeedback(ok, 'Reply');
        else if (ok) toast('Reply copied', 'It\u2019s on your clipboard.');
      }),
    );

    const foot = document.createElement('div');
    foot.className = 'tali-reply__foot';
    foot.append(meta, tools);
    card.appendChild(foot);

    const followUps = (options.followUps || []).filter(Boolean).slice(0, 3);
    if (followUps.length) {
      const row = document.createElement('div');
      row.className = 'tali-reply__followups';
      row.setAttribute('aria-label', 'What to do next');
      followUps.forEach((question) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'tali-reply__followup';
        chip.textContent = question;
        chip.addEventListener('click', () => {
          els.input.value = question;
          resizeTextarea();
          updateSendState();
          submitQuestion(question);
        });
        row.appendChild(chip);
      });
      card.appendChild(row);
    }
    return card;
  }

  /* The downloadable artifact a reply can carry: a summary, receipt or list.
     Only this block gets the export tool, so plain answers stay copy-only. */
  function buildArtifactBlock(artifact, text, question) {
    const block = document.createElement('div');
    block.className = 'tali-reply__artifact';
    const head = document.createElement('div');
    head.className = 'tali-reply__artifact-head';
    const icon = document.createElement('span');
    icon.className = 'tali-reply__artifact-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = T.icon(artifact.icon || 'i-file-text', 16);
    const title = document.createElement('span');
    title.className = 'tali-reply__artifact-title';
    title.textContent = artifact.title || 'Summary';
    head.append(icon, title);
    block.appendChild(head);

    const rows = document.createElement('dl');
    rows.className = 'tali-reply__artifact-rows';
    (artifact.rows || []).forEach(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'tali-reply__artifact-row';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      row.append(dt, dd);
      rows.appendChild(row);
    });
    block.appendChild(rows);

    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'ds-btn ds-btn--secondary ds-btn--sm tali-reply__artifact-download';
    download.innerHTML = T.icon('i-download', 16) + '<span class="ds-btn__label">Download</span>';
    download.addEventListener('click', () => exportReply(text, question, artifact));
    block.appendChild(download);
    return block;
  }

  function makeReplyTool(iconName, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tali-reply__tool';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = T.icon(iconName, 16);
    button.addEventListener('click', onClick);
    return button;
  }

  // Money and percentages become accent figures; a reply that opens with an
  // amount gets that amount as its headline figure, then short paragraphs.
  const FIGURE_RE = /((?:\+\$|\u2212\$|\$)\d[\d,]*(?:\.\d{2})?|\d+(?:\.\d+)?%)/g;
  function decorateText(value) {
    return escapeHtml(value).replace(FIGURE_RE, '<span class="tali-reply__figure-inline">$1</span>');
  }

  function renderReplyBody(host, text) {
    let rest = text;
    const opening = rest.match(/^((?:\+\$|\u2212\$|\$)\d[\d,]*(?:\.\d{2})?)\s+([\s\S]*)$/);
    if (opening) {
      const figure = document.createElement('p');
      figure.className = 'tali-reply__figure';
      figure.textContent = opening[1];
      host.appendChild(figure);
      rest = opening[2];
    }
    const sentences = rest.split(/(?<=[.!?])\s+(?=[A-Z\u201c"(])/).filter(Boolean);
    for (let i = 0; i < sentences.length; i += 2) {
      const paragraph = document.createElement('p');
      paragraph.className = 'tali-reply__text';
      paragraph.innerHTML = decorateText(sentences.slice(i, i + 2).join(' '));
      host.appendChild(paragraph);
    }
  }

  /* Export a reply, or its downloadable artifact, as a text file. Only replies
     that carry an artifact offer download; the rest are copy-only. */
  function exportReply(text, question, artifact) {
    const lines = ['Tallo \u00b7 Tali reply', `Exported ${dateLabel(Date.now())}`, ''];
    if (question) lines.push(`You asked: ${question}`, '');
    lines.push(text, '');
    if (artifact && Array.isArray(artifact.rows)) {
      lines.push(artifact.title || 'Summary', '----------------------------------------');
      artifact.rows.forEach(([label, value]) => lines.push(`${label}: ${value}`));
      lines.push('');
    }
    lines.push('This reply comes from a local prototype and is not financial advice.');
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tallo-tali-reply-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Reply exported', 'The reply was saved as a text file.');
  }

  function addMessage(text, kind, options = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = `tali-msg tali-msg--${kind}`;
    const variant = REPLY_VARIANTS.includes(options.variant) ? options.variant : '';
    if (variant) wrapper.classList.add(`tali-msg--${variant}`);
    const time = options.time || now();
    const actions = (options.actions || []).map(safeAction).filter(Boolean);

    if (kind === 'assistant') {
      const card = buildReplyCard(text, time, {
        variant,
        question: options.question,
        followUps: options.followUps,
        artifact: options.artifact,
      });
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
        card.insertBefore(actionRow, card.querySelector('.tali-reply__foot'));
      }
      wrapper.appendChild(card);
    } else {
      const bubble = document.createElement('div');
      bubble.className = 'tali-msg__bubble';
      bubble.textContent = text;
      wrapper.appendChild(bubble);
      const meta = document.createElement('div');
      meta.className = 'tali-msg__meta';
      meta.textContent = time;
      wrapper.appendChild(meta);
    }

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
      currentConversation.messages.push({
        text: String(text).slice(0, 3000),
        kind,
        time,
        actions,
        variant,
        followUps: (options.followUps || []).slice(0, 3),
        artifact: options.artifact || null,
      });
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
    const text = 'Tali isn\u2019t available right now. Your question wasn\u2019t sent.';
    const wrapper = addTaliMessage(text, [], 'unavailable', { question });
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
        addTaliMessage(reply.text, reply.actions, reply.variant, {
          question,
          followUps: reply.followUps,
          artifact: reply.artifact,
        });
        els.input.value = '';
        resizeTextarea();
        updateSendState();
      }, 900);
    });
    retryRow.appendChild(retry);
    wrapper.querySelector('.tali-reply').insertBefore(retryRow, wrapper.querySelector('.tali-reply__foot'));
    return wrapper;
  }

  function restoreConversation() {
    els.scroller.replaceChildren();
    currentConversation.messages.forEach((message) => {
      const wrapper = addMessage(message.text, message.kind, {
        time: message.time,
        actions: message.actions,
        variant: message.variant,
        followUps: message.followUps,
        artifact: message.artifact,
        animate: false,
        persist: false,
      });
      if (message.kind === 'assistant' && message.text === GREETING) greetingWrapper = wrapper;
    });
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

  /* Tali greets Felix the moment the assistant opens, and the quick questions
     live on that greeting message. They hide once a question is sent, so the
     suggestions never disturb the reply flow, and there is no toggle. */
  let greetingWrapper = null;
  let questionsHost = null;

  function renderQuickQuestions(host) {
    host.replaceChildren();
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
      host.appendChild(button);
    });
  }

  function showGreetingQuestions() {
    if (!greetingWrapper) return;
    if (!questionsHost || !questionsHost.isConnected) {
      questionsHost = document.createElement('div');
      questionsHost.className = 'tali-reply__questions';
      renderQuickQuestions(questionsHost);
      (greetingWrapper.querySelector('.tali-reply') || greetingWrapper).appendChild(questionsHost);
    }
    questionsHost.hidden = false;
    scrollToBottom();
  }

  function hideGreetingQuestions() {
    if (questionsHost) questionsHost.hidden = true;
  }

  function greetUser() {
    greetingWrapper = addMessage(GREETING, 'assistant');
    showGreetingQuestions();
  }

  function ensureGreeting() {
    const hasAsked = currentConversation.messages.some((message) => message.kind === 'user');
    if (hasAsked) return;
    if (!greetingWrapper) greetUser();
    else showGreetingQuestions();
  }

  function submitQuestion(text) {
    if (!text || !els.thinking.hidden) return;
    addUserMessage(text);
    els.input.value = '';
    resizeTextarea();
    updateSendState();
    state.historyEnabled = true;
    hideGreetingQuestions();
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
      addTaliMessage(response.text, response.actions, response.variant, {
        question: text,
        followUps: response.followUps,
        artifact: response.artifact,
      });
    }, 1400);
  }

  /* ---------- Finance question engine ----------
     Tali answers as many personal-finance questions as the recorded history
     supports: spending, income, categories, merchants, subscriptions, bills,
     trends, budgets, saving and more. Replies stay read-only, keep the honest
     limits from the README, and always end by asking what to do next. */
  function responseFor(text) {
    const lower = text.toLowerCase();

    // Safety and service boundaries always come first.
    if (/\b(send|transfer|pay)\b/.test(lower) && /(\$|amount|\bdollars?\b|\bto\b)/.test(lower)
      && !/\b(pending|status|went through|went thru|failed|missing|fraud|scam|dispute)\b/.test(lower)) {
      return {
        variant: 'action',
        text: 'I can prepare this transfer as a draft, but I can’t send it. You approve it with your PIN.',
        actions: [{ label: 'Review the prepared draft', href: '/screens/tali-action/index.html' }],
        followUps: ['What is my balance?', 'Where did my money go this month?'],
      };
    }
    if (/\b(fraud|fraudulent|scam|dispute|unauthori[sz]ed|not mine|stolen|compromised)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'Don’t share your PIN, password or one-time code. Contact Tallo support or your bank using a verified number. I can’t freeze accounts or open disputes.',
        actions: [{ label: 'View fraud and dispute guidance', href: '/screens/support/index.html#fraud' }],
        followUps: ['How do I review a charge?', 'Open my activity'],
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
        followUps: ['What is still pending?', 'Where did my money go this month?'],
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
        followUps: ['Search my activity', 'What are my recent transactions?'],
      };
    }
    if (/\b(provider|bank service|live status|live balance|connected to my bank|real time|real-time|connection unavailable|service unavailable)\b/.test(lower)) {
      return {
        variant: 'support',
        text: 'Bank, bill and airtime services aren’t connected here. Use verified support in your official account.',
        actions: [{ label: 'View support information', href: '/screens/support/index.html' }],
        followUps: ['What can you help with?'],
      };
    }

    // Screen-context answers (opened from a record, category or insight).
    const contextual = contextReply();
    if (contextual) return contextual;

    return financeReply(text, lower);
  }

  /* Read-only context answers for deep links. Same framing the screens use. */
  function contextReply() {
    if (context === 'transaction' && contextTransaction && A && T) {
      const recordStatus = contextTransaction.status === 'posted' ? 'posted' : contextTransaction.status;
      return {
        text: `The available record lists ${contextTransaction.merchant} as ${recordStatus} for ${T.moneySigned(contextTransaction.amount)} on ${A.formatDate(contextTransaction.date, { year: true })}. It is labelled ${contextTransaction.category}. The reference shown is ${contextTransaction.reference}. What would you like to check next?`,
        actions: [{ label: 'Open this record', href: `/screens/activity/transaction/index.html?id=${encodeURIComponent(contextTransaction.id)}` }],
        followUps: ['Show my spending by category', 'Is this a recurring charge?', 'What is my balance?'],
      };
    }
    if (!hasDataAccess() && (context || contextTransaction)) return dataOff();
    if (context === 'category' && A && T) {
      const month = contextMonth || A.REPORT_MONTHS[0];
      const label = A.monthLabel(month);
      const current = A.categoryTotal(month, contextCategory.name);
      if (!current.count) {
        return {
          variant: 'insufficient',
          text: `No ${contextCategory.name.toLowerCase()} purchases recorded for ${label}. That doesn’t mean there was no spending. Where should we look instead?`,
          followUps: ['Where did my money go this month?', 'Compare my months', 'What are my subscriptions?'],
        };
      }
      return {
        text: `${T.money(current.amount)} in ${contextCategory.name.toLowerCase()} across ${current.count} recorded ${current.count === 1 ? 'purchase' : 'purchases'} for ${label}, ${current.share.toFixed(1)}% of recorded spending. What would you like to do with this?`,
        artifact: { title: `${contextCategory.name} \u00b7 ${label}`, icon: 'i-file-text', rows: [[`${contextCategory.name} spend`, T.money(current.amount)], ['Purchases', String(current.count)], ['Share of spending', `${current.share.toFixed(1)}%`]] },
        followUps: ['Compare with last month', 'Show all categories', 'Open my activity'],
      };
    }
    return null;
  }

  const hasDataAccess = () => Boolean(P && P.get().aiTransactionConsent && A && T);

  function dataOff() {
    return {
      variant: 'insufficient',
      text: 'Transaction access is off, so I can’t read your activity. I can still help with general money questions. Turn access on whenever you’re ready.',
      actions: [{ label: 'Privacy and AI data settings', href: '/screens/settings/index.html#settings-preferences-title' }],
      followUps: ['Help me build a budget', 'Give me saving tips', 'What can you help with?'],
    };
  }

  /* Resolve which recorded month a question is about. */
  function periodFrom(lower) {
    if (!A) return null;
    const entry = A.REPORT_MONTHS.map((month) => ({ month, name: A.monthLabel(month).split(' ')[0] }))
      .find(({ name }) => lower.includes(name.toLowerCase()));
    if (entry) return { month: entry.month, label: A.monthLabel(entry.month), current: entry.month === A.REPORT_MONTHS[0] };
    if (/\blast month\b/.test(lower)) {
      const month = A.previousMonth(A.REPORT_MONTHS[0]);
      return { month, label: A.monthLabel(month), current: false };
    }
    return { month: A.REPORT_MONTHS[0], label: A.monthLabel(A.REPORT_MONTHS[0]), current: true };
  }

  function topCategories(month, count) {
    return A.categoryTotals(month).slice(0, count).map((item) => `${item.name} (${T.money(item.amount)})`).join(', ');
  }

  function spendingArtifact(period) {
    const records = A.monthTransactions(period.month).filter(A.isSpending);
    const rows = [
      ['Recorded spend', T.money(A.spendTotal(period.month))],
      ['Purchases', String(records.length)],
      ['Income', T.money(A.incomeTotal(period.month))],
    ];
    A.categoryTotals(period.month).slice(0, 5).forEach((item) => rows.push([item.name, T.money(item.amount)]));
    return { title: `Spending summary \u00b7 ${period.label}`, icon: 'i-file-text', rows };
  }

  /* The main answer builder: match the question, then answer from the ledger. */
  function financeReply(text, lower) {
    const wantsHelp = /\b(what can you|help me|how do you work|what do you do|capabilit|instructions|guide me)\b/.test(lower);
    const wantsBudget = /\bbudget\b/.test(lower);
    const wantsSaving = /\bsav(?:e|ing|ings)|rainy day|set aside|emergency fund\b/.test(lower);
    const wantsDebt = /\bdebt|loans?|owe|borrow|credit card|installment|hire purchase\b/.test(lower);
    const wantsFees = /\bfees?|service charge|charge me|costs? me\b/.test(lower);
    const wantsSubs = /\bsubscription|recurring|repeat charge|memberships?\b/.test(lower);
    const wantsBills = /\bbills?|utilities|utility|electric|power|light bill\b/.test(lower);
    const wantsUpcoming = /\bupcoming|next (?:bill|payment|charge)|due next|what is due|whats due|due soon\b/.test(lower);
    const wantsBalance = /\bbalance\b|how much (?:do i|have i)(?!.*\b(?:spent|earn|income))|left to spend|can i afford\b/.test(lower);
    const wantsIncome = /\bincome|earn(?:ed|ings)?|salary|wages|received|money came in|revenue\b/.test(lower);
    const wantsTrend = /\bcompare|versus|vs\.?|trend|increased?|decreased?|up or down|last month\b/.test(lower);
    const wantsCategory = /\b(grocer|food|dining|restaurant|entertainment|transport|travel|shopping|airtime|data|health|utilities|category|categories)\b/.test(lower);
    const wantsMerchant = /\b(netflix|spotify|quickmart|jumia|bolt|chicken republic|metro power|ledger coffee|northwind|merchant|spent at|shops? at)\b/.test(lower);
    const wantsSpending = /\bspent|spending|expenses?|money go|where did|outgoings|purchases|bills? i paid\b/.test(lower);

    if (wantsBudget) {
      if (!hasDataAccess()) {
        return {
          text: 'A simple budget starts with three buckets: 50% for needs, 30% for wants and 20% for savings and debt. Track every naira or dollar for one month first to see where you truly stand. Want to see how your recorded spending fits that split?',
          followUps: ['Give me saving tips', 'How do I cut my spending?', 'What can you help with?'],
        };
      }
      const months = A.REPORT_MONTHS.slice(0, 3);
      const avgSpend = months.reduce((sum, month) => sum + A.spendTotal(month), 0) / months.length;
      const avgIncome = months.reduce((sum, month) => sum + A.incomeTotal(month), 0) / months.length;
      return {
        text: `Let’s build one from your own numbers! Across the last ${months.length} recorded months you averaged ${T.money(avgSpend)} of spending. A healthy starting split is 50% needs, 30% wants and 20% savings \u2014 so try capping wants near ${T.money(avgSpend * 0.3)} a month and moving ${T.money(Math.max(avgIncome - avgSpend, 0))} of your monthly surplus straight to savings. Where should we take this next?`,
        artifact: {
          title: 'Suggested monthly budget',
          icon: 'i-file-text',
          rows: [
            ['Average monthly spend', T.money(avgSpend)],
            ['Average monthly income', T.money(avgIncome)],
            ['Suggested needs cap (50%)', T.money(avgSpend * 0.5)],
            ['Suggested wants cap (30%)', T.money(avgSpend * 0.3)],
            ['Suggested savings goal (20%)', T.money(Math.max(avgIncome - avgSpend, 0))],
          ],
        },
        followUps: ['Where does most of my money go?', 'Give me saving tips', 'What are my subscriptions?'],
      };
    }
    if (wantsSaving) {
      return {
        text: 'Pay yourself first: the moment income lands, move a fixed slice into savings before spending starts. Automate it, keep the savings out of easy reach, and grow the slice each time income rises. Even 10% compounds into real breathing room. Want to plan the slice around your numbers?',
        followUps: ['Help me build a budget', 'How much did I earn recently?', 'Where does most of my money go?'],
      };
    }
    if (wantsDebt) {
      return {
        variant: 'support',
        text: 'For debts, list every balance, rate and minimum, then clear the highest-rate debt first while paying minimums on the rest. I can’t see credit accounts here or give personal credit advice, but Tallo support can point you to verified help. How would you like to proceed?',
        actions: [{ label: 'View support information', href: '/screens/support/index.html' }],
        followUps: ['Help me build a budget', 'What is my balance?', 'Give me saving tips'],
      };
    }
    if (wantsFees && !wantsSpending) {
      return {
        text: hasDataAccess()
          ? 'Good news: no fee charges appear in your recorded history. If a fee ever shows up in Activity, I can help you read the record and point you to support to dispute it. What would you like to do next?'
          : 'Fees depend on your bank or provider \u2014 I can’t confirm live charges here. Check a specific fee in your official account or with verified support. What else can I help with?',
        followUps: ['Show my recent transactions', 'What can you help with?'],
      };
    }

    // Generic capability help, once the specific advice intents are ruled out.
    if (wantsHelp) {
      return {
        text: 'Happy to dig in! I can map your spending, check categories and merchants, track income, review subscriptions and bills, compare months, and help you sketch a budget. Everything I read is read-only. Where should we start?',
        followUps: ['Where did my money go this month?', 'What are my subscriptions?', 'Help me build a budget'],
      };
    }

    if (wantsSubs) {
      if (!hasDataAccess()) return dataOff();
      const items = A.recurringPayments();
      if (!items.length) {
        return {
          variant: 'insufficient',
          text: 'No repeated payments are confirmed in this history yet, so I can’t estimate a monthly total or next payment date. Where should we look instead?',
          followUps: ['Where did my money go this month?', 'Show my recent transactions'],
        };
      }
      const total = items.reduce((sum, item) => sum + item.typicalAmount, 0);
      const names = items.map((item) => `${item.name} (${T.money(item.typicalAmount)})`).join(', ');
      const rows = items.map((item) => [item.name, `${T.money(item.typicalAmount)} \u00b7 ${item.frequency}`]);
      rows.push(['Typical monthly total', T.money(total)]);
      return {
        text: `${items.length} recurring charges are on repeat! ${names}. Together that’s about ${T.money(total)} a month. Manage or cancel each one with its merchant. What would you like to do about them?`,
        artifact: { title: 'Recurring payments', icon: 'i-repeat', rows },
        actions: [{ label: 'Review recurring payments', href: '/screens/insights/recurring/index.html' }],
        followUps: ['What is due next?', 'How do I cancel one?', 'Where did my money go this month?'],
      };
    }
    if (wantsUpcoming || (wantsBills && !wantsSpending)) {
      if (!hasDataAccess()) return dataOff();
      const pending = T.TRANSACTIONS.filter((item) => item.status === 'pending');
      const upcoming = A.recurringPayments().filter((item) => item.nextExpectedDate && item.nextExpectedDate > A.AS_OF_DATE);
      const parts = [];
      pending.forEach((item) => parts.push(`${item.merchant} is pending at ${T.money(Math.abs(item.amount))}`));
      upcoming.forEach((item) => parts.push(`${item.name} is next expected ${A.formatDate(item.nextExpectedDate)}`));
      if (!parts.length) {
        return {
          text: 'Nothing is flagged pending and no upcoming repeat is confirmed from this history. Bills and utilities land here as they record. What would you like to check instead?',
          followUps: ['What are my subscriptions?', 'Where did my money go this month?'],
        };
      }
      return {
        text: `Here’s what’s ahead! ${parts.join(', and ')}. Dates are estimates from recorded patterns, not live billing. What should we line up next?`,
        artifact: { title: 'Pending and expected payments', icon: 'i-bell', rows: parts.map((part) => [part.split(' is ')[0], part.split(' is ').slice(1).join(' is ')]) },
        followUps: ['What are my subscriptions?', 'What is my balance?', 'Show my recent transactions'],
      };
    }
    if (wantsIncome) {
      if (!hasDataAccess()) return dataOff();
      const period = periodFrom(lower);
      const income = A.incomeTotal(period.month);
      const sources = T.TRANSACTIONS.filter((item) => A.isInflow(item) && item.date.startsWith(period.month))
        .map((item) => `${item.merchant} ${T.money(item.amount)}`).join(', ');
      if (!income) {
        return {
          variant: 'insufficient',
          text: `No income is recorded for ${period.label}. That doesn’t mean nothing came in \u2014 this history is short. Where should we look instead?`,
          followUps: ['Compare my months', 'What is my balance?'],
        };
      }
      return {
        text: `${T.money(income)} came into ${period.label}${sources ? ` \u2014 ${sources}` : ''}. Solid! Want to see how it stacks up against spending?`,
        artifact: { title: `Income \u00b7 ${period.label}`, icon: 'i-banknote', rows: [['Income', T.money(income)], ['Sources', sources || '\u2014']] },
        followUps: [`How much did I spend in ${period.label.split(' ')[0]}?`, 'Compare my months', 'Help me build a budget'],
      };
    }
    if (wantsTrend && !wantsCategory && !wantsMerchant) {
      if (!hasDataAccess()) return dataOff();
      const period = periodFrom(lower);
      const prior = A.previousMonth(period.month);
      const current = A.spendTotal(period.month);
      const previous = A.spendTotal(prior);
      const delta = current - previous;
      const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
      return {
        text: `Spending was ${direction} between the two months: ${T.money(current)} in ${period.label} versus ${T.money(previous)} in ${A.monthLabel(prior)} (${T.moneySigned(delta)}). ${delta > 0 ? 'Worth a closer look at what drove it!' : 'Nice \u2014 keep the trend going.'} What should we dig into?`,
        artifact: {
          title: 'Month comparison',
          icon: 'i-chart-column',
          rows: [[period.label, T.money(current)], [A.monthLabel(prior), T.money(previous)], ['Change', T.moneySigned(delta)]],
        },
        followUps: [`Break down ${period.label.split(' ')[0]}`, 'What are my subscriptions?', 'Help me build a budget'],
      };
    }
    if (wantsMerchant) {
      if (!hasDataAccess()) return dataOff();
      const keyword = ['netflix', 'spotify', 'quickmart', 'jumia', 'bolt', 'chicken republic', 'metro power', 'ledger coffee', 'northwind']
        .find((word) => lower.includes(word));
      const matches = T.TRANSACTIONS.filter((item) => keyword && item.merchant.toLowerCase().includes(keyword));
      if (matches.length) {
        const total = matches.reduce((sum, item) => sum + Math.abs(item.amount), 0);
        const list = matches.map((item) => `${T.money(Math.abs(item.amount))} on ${A.formatDate(item.date)}`).join(', ');
        return {
          text: `Found it! ${matches[0].merchant} shows ${matches.length} ${matches.length === 1 ? 'charge' : 'charges'} in your history: ${list}. That’s ${T.money(total)} in total. Want to keep tracking it?`,
          artifact: { title: `${matches[0].merchant} history`, icon: 'i-receipt', rows: matches.map((item) => [A.formatDate(item.date), T.moneySigned(item.amount)]).concat([['Total', T.money(total)]]) },
          followUps: ['What are my subscriptions?', 'Where did my money go this month?', 'Show my recent transactions'],
        };
      }
    }
    if (wantsCategory && (wantsSpending || /\bon\b|how much/.test(lower))) {
      if (!hasDataAccess()) return dataOff();
      const period = periodFrom(lower);
      const categoryName = ['Groceries', 'Dining', 'Entertainment', 'Transport', 'Shopping', 'Airtime', 'Health', 'Utilities', 'Travel']
        .find((name) => lower.includes(name.toLowerCase()))
        || (/food|restaurant/.test(lower) ? 'Dining' : /data|airtime/.test(lower) ? 'Airtime' : /electric|power|utilit/.test(lower) ? 'Utilities' : null);
      if (categoryName) {
        const current = A.categoryTotal(period.month, categoryName);
        if (!current.count) {
          return {
            variant: 'insufficient',
            text: `No ${categoryName.toLowerCase()} purchases are recorded for ${period.label}. That doesn’t mean there were none. Where should we look instead?`,
            followUps: ['Where did my money go this month?', 'Show my recent transactions'],
          };
        }
        return {
          text: `Here’s the breakdown! ${T.money(current.amount)} went to ${categoryName.toLowerCase()} in ${period.label} \u2014 ${current.count} recorded ${current.count === 1 ? 'purchase' : 'purchases'}, ${current.share.toFixed(1)}% of the month’s spending. That’s the honest read of the records. What’s next?`,
          artifact: { title: `${categoryName} \u00b7 ${period.label}`, icon: 'i-file-text', rows: [[`${categoryName} spend`, T.money(current.amount)], ['Purchases', String(current.count)], ['Share of spending', `${current.share.toFixed(1)}%`]] },
          followUps: [`Where did my money go in ${period.label.split(' ')[0]}?`, 'Compare my months', 'Open my activity'],
        };
      }
    }
    if (wantsBalance) {
      if (!hasDataAccess()) return dataOff();
      const income = A.REPORT_MONTHS.reduce((sum, month) => sum + A.incomeTotal(month), 0);
      const spend = A.REPORT_MONTHS.reduce((sum, month) => sum + A.spendTotal(month), 0);
      return {
        text: `${T.money(T.ACCOUNT.balance)} on record! Across the recorded months you took in ${T.money(income)} and spent ${T.money(spend)} \u2014 that’s the shape of things right now. Where should we go from here?`,
        artifact: {
          title: 'Balance snapshot',
          icon: 'i-wallet',
          rows: [['Recorded balance', T.money(T.ACCOUNT.balance)], ['Total income on record', T.money(income)], ['Total spending on record', T.money(spend)]],
        },
        followUps: ['Where did my money go this month?', 'Help me build a budget', 'What are my subscriptions?'],
      };
    }
    if (wantsSpending || wantsCategory || wantsMerchant) {
      if (!hasDataAccess()) return dataOff();
      const period = periodFrom(lower);
      const records = A.monthTransactions(period.month).filter(A.isSpending);
      if (!records.length) {
        return {
          variant: 'insufficient',
          text: `No purchases or bills are recorded for ${period.label}. That doesn’t mean spending was zero. Where should we look instead?`,
          followUps: ['Compare my months', 'What are my subscriptions?'],
        };
      }
      const categories = topCategories(period.month, 2);
      return {
        text: `${T.money(A.spendTotal(period.month))} went out across ${records.length} recorded purchases in ${period.label}! The big movers were ${categories}. ${period.current ? 'The month is still in progress \u2014 ' : ''}Want the full breakdown?`,
        artifact: spendingArtifact(period),
        actions: [{ label: 'Review the spending breakdown', href: '/screens/insights/index.html' }],
        followUps: ['Break it down by category', 'What are my subscriptions?', `Compare ${period.label.split(' ')[0]} with the month before`],
      };
    }
    if (/\b(transaction|charge|payment|receipt|merchant|recent)\b/.test(lower)) {
      return {
        text: 'Which transaction do you mean? Open Activity and pick a record and I’ll walk you through it \u2014 or name the merchant here.',
        actions: [{ label: 'Open activity', href: '/screens/activity/index.html' }],
        followUps: ['Show my recent transactions', 'Where did my money go this month?'],
      };
    }
    return {
      text: 'Great question \u2014 I can answer most things about your money here: spending, income, categories, merchants, subscriptions, bills, trends and budgets. Tell me where to dig in and I’ll bring the receipts!',
      followUps: ['Where did my money go this month?', 'What are my subscriptions?', 'Help me build a budget'],
    };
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
    greetingWrapper = null;
    questionsHost = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch (error) { /* Clear the visible chat even if storage is unavailable. */ }
    greetUser();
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
    document.querySelector('.prg').appendChild(host);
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
    ensureGreeting();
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
      els.conversation.hidden = true;
      els.footer.hidden = true;
      window.setTimeout(revealConversation, 900);
    } else revealConversation();
  }

  init();
})();
