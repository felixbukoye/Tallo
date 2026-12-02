/* Tali AI assistant — main chat screen.
   Plain script; no dependencies. Prototype behaviour only — no backend.

   Interactions:
   - Suggested prompts populate and submit the selected question.
   - Text input supports free-form questions; send button activates with content.
   - Tali thinking indicator appears after submission.
   - Message history scrolls naturally; new responses animate in.
   - History and clearing controls in the top nav.
   - Safety note persisted at the bottom.
*/

(() => {
  'use strict';

  const T = window.Tallo;
  const A = window.TalloAnalytics;
  const params = new URLSearchParams(window.location.search);
  const context = params.get('context') || '';
  const contextAsk = params.get('ask') || '';
  const contextMonth = A && A.REPORT_MONTHS.includes(params.get('month')) ? params.get('month') : (A ? A.REPORT_MONTHS[0] : '');
  const contextCategory = A ? A.getCategory(params.get('category') || 'Dining') : { name: params.get('category') || 'Dining' };
  const contextTransaction = T && T.TRANSACTIONS.find((item) => item.id === params.get('transaction'));
  const $ = (id) => document.getElementById(id);

  const els = {
    back: $('tali-back'),
    greeting: $('tali-greeting'),
    navBack: null, // set below
    history: $('history'),
    clear: $('clear'),
    suggestions: $('suggestions'),
    suggestionsList: $('suggestions-list'),
    conversation: $('conversation'),
    scroller: $('scroller'),
    thinking: $('thinking'),
    input: $('input'),
    send: $('send'),
    footer: null, // set below
    safety: null, // set below
  };

  const state = {
    historyEnabled: false,
    cleared: false,
  };

  const SUGGESTIONS = [
    'Where did my money go this month?',
    'How much did I receive this week?',
    'Which subscriptions am I paying for?',
    'Am I spending more on food?',
  ];

  /* ---------- helpers ---------- */

  const now = () => {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  const escapeHtml = (s) => s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  function scrollToBottom() {
    els.scroller.scrollTop = els.scroller.scrollHeight;
  }

  /* ---------- messages ---------- */

  function addMessage(text, kind, opts = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = `tali-msg tali-msg--${kind}`;

    const bubble = document.createElement('div');
    bubble.className = 'tali-msg__bubble';
    bubble.textContent = text;

    const meta = document.createElement('div');
    meta.className = 'tali-msg__meta';
    meta.textContent = opts.time || now();

    wrapper.appendChild(bubble);
    wrapper.appendChild(meta);

    if (opts.animate !== false) {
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
    return wrapper;
  }

  function addUserMessage(text) {
    return addMessage(text, 'user');
  }

  function addTaliMessage(text) {
    return addMessage(text, 'assistant');
  }

  function showThinking(show) {
    els.thinking.hidden = !show;
    if (show) scrollToBottom();
    els.input.disabled = show;
    els.send.disabled = show || els.input.value.trim() === '';
  }

  /* ---------- input ---------- */

  function resizeTextarea() {
    const ta = els.input;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
  }

  function updateSendState() {
    const hasContent = els.input.value.trim().length > 0;
    els.send.disabled = !hasContent || state.historyEnabled === false && els.thinking.hidden === false && false;
    // Send enabled when there is content and Tali is not thinking
    els.send.disabled = !hasContent || !els.thinking.hidden;
  }

  els.input.addEventListener('input', () => {
    resizeTextarea();
    updateSendState();
  });

  els.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!els.send.disabled) submitQuestion(els.input.value.trim());
    }
  });

  /* ---------- suggested prompts ---------- */

  function renderSuggestions() {
    els.suggestionsList.innerHTML = '';
    SUGGESTIONS.forEach((q) => {
      const btn = document.createElement('button');
      btn.className = 'tali-suggestion';
      btn.type = 'button';
      btn.setAttribute('data-q', q);
      btn.innerHTML = `<span class="tali-suggestion__q">${escapeHtml(q)}</span>`;
      btn.addEventListener('click', () => {
        els.input.value = q;
        resizeTextarea();
        updateSendState();
        submitQuestion(q);
      });
      els.suggestionsList.appendChild(btn);
    });
  }

  /* ---------- submit flow ---------- */

  function submitQuestion(text) {
    if (!text || !els.thinking.hidden) return;

    // User message
    addUserMessage(text);
    els.input.value = '';
    resizeTextarea();
    updateSendState();

    // Hide suggestions after first question
    if (!state.historyEnabled) {
      els.suggestions.hidden = true;
      state.historyEnabled = true;
    }

    // Thinking indicator
    showThinking(true);

    // Simulate Tali response after a short delay
    setTimeout(() => {
      showThinking(false);
      const reply = taliReply(text);
      addTaliMessage(reply);
    }, 1400);
  }

  /* ---------- Tali prototype replies ---------- */

  function taliReply(text) {
    const t = text.toLowerCase();
    const month = contextMonth || (A && A.REPORT_MONTHS[0]);
    const monthName = A && month ? A.monthLabel(month) : 'the selected period';

    if (context === 'transaction' && contextTransaction && A && T) {
      const status = contextTransaction.status === 'posted' ? 'posted' : contextTransaction.status;
      return `The available mock record lists ${contextTransaction.merchant} as ${status} for ${T.moneySigned(contextTransaction.amount)} on ${A.formatDate(contextTransaction.date, { year: true })}. It is labelled ${contextTransaction.category}. The receipt reference shown is ${contextTransaction.reference}.`;
    }
    if (context === 'category' && A && T) {
      const current = A.categoryTotal(month, contextCategory.name);
      if (!current.count) {
        return `There are no ${contextCategory.name.toLowerCase()} purchases in the available mock history for ${monthName}. This short sample is incomplete, so that does not mean there was no spending.`;
      }
      return `The available mock history shows ${T.money(current.amount)} in ${contextCategory.name.toLowerCase()} across ${current.count} recorded ${current.count === 1 ? 'purchase' : 'purchases'} for ${monthName}. That is ${current.share.toFixed(1)}% of spending recorded in this sample. The month is incomplete, so I can’t give a full-month total or a reliable month-to-month comparison.`;
    }
    if (context === 'spending' && A && T) {
      const records = A.monthTransactions(month).filter(A.isSpending);
      const categories = A.categoryTotals(month).slice(0, 2);
      const leaders = categories.map((item) => `${item.name} (${T.money(item.amount)})`).join(' and ');
      if (!records.length) {
        return `No purchases or bills for ${monthName} appear in the available mock history. This sample is incomplete, so it can’t confirm that spending was zero.`;
      }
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
      if (t.includes('money go') || t.includes('spending') || t.includes('spent')) {
        const records = A.monthTransactions(defaultMonth).filter(A.isSpending);
        const categories = A.categoryTotals(defaultMonth).slice(0, 2).map((item) => `${item.name} (${T.money(item.amount)})`).join(' and ');
        if (!records.length) return `No purchases or bills for ${A.monthLabel(defaultMonth)} appear in the available mock history. That is not enough to say spending was zero.`;
        return `The available mock history shows ${T.money(A.spendTotal(defaultMonth))} across ${records.length} recorded purchases for ${A.monthLabel(defaultMonth)}. The largest recorded categories are ${categories || 'not available'}. This is not a full-month total.`;
      }
      if (t.includes('receive') || t.includes('income')) {
        const incoming = T.TRANSACTIONS.filter(A.isInflow);
        if (!incoming.length) return 'No incoming transactions appear in the available mock history, so I can’t calculate an income total.';
        const total = incoming.reduce((sum, transaction) => sum + transaction.amount, 0);
        const dates = incoming.map((transaction) => `${T.money(transaction.amount)} on ${A.formatDate(transaction.date, { year: true })}`).join(', ');
        return `The available mock history records ${T.money(total)} coming in (${dates}). It is too short to calculate a reliable weekly or monthly income total.`;
      }
      if (t.includes('subscription') || t.includes('recurring')) {
        const items = A.recurringPayments();
        return items.length
          ? `I found ${items.length} confirmed repeated charge patterns, averaging ${T.money(items.reduce((sum, item) => sum + item.typicalAmount, 0))} a month. These are detected from the available records, not cancellation controls.`
          : 'I can’t confirm recurring payments from this short sample. I need repeated, dated subscription or bill payments before estimating a pattern or next date.';
      }
      if (t.includes('food') || t.includes('dining')) {
        const dining = A.categoryTotal(defaultMonth, 'Dining');
        if (!dining.count) return `No Dining purchases for ${A.monthLabel(defaultMonth)} appear in the available mock history. It is incomplete, so that doesn’t prove there was no spending.`;
        return `The available sample shows ${T.money(dining.amount)} across ${dining.count} recorded Dining ${dining.count === 1 ? 'purchase' : 'purchases'} in ${A.monthLabel(defaultMonth)} (${dining.share.toFixed(1)}% of recorded spending). There isn’t enough history to compare months.`;
      }
    }
    return "I can explain the transaction history shown in this demo. The sample is limited, so I’ll call out when it isn’t enough to support a total, comparison or recurring-payment estimate.";
  }

  /* ---------- history / clear ---------- */

  function clearConversation() {
    if (confirm('Clear the whole conversation? This cannot be undone.')) {
      // Keep only the greeting brand area; remove all messages
      while (els.scroller.children.length > 0) {
        els.scroller.removeChild(els.scroller.children[0]);
      }
      els.suggestions.hidden = false;
      state.historyEnabled = false;
      renderSuggestions();
      toast('Conversation cleared', 'Start a new chat with Tali.');
    }
  }

  /* ---------- toast ---------- */

  function toast(title, message) {
    const host = document.createElement('div');
    host.className = 'tali-toast';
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
    renderSuggestions();
    updateSendState();

    els.send.addEventListener('click', () => {
      submitQuestion(els.input.value.trim());
    });

    els.clear.addEventListener('click', clearConversation);

    // History placeholder (opens a stub)
    els.history.addEventListener('click', () => {
      toast('History', 'Past conversations with Tali appear here.');
    });

    const back = params.get('back');
    if (back && els.back) {
      try {
        const target = new URL(back, location.origin);
        if (target.origin === location.origin && target.pathname.startsWith('/screens/')) {
          els.back.href = `${target.pathname}${target.search}${target.hash}`;
          els.back.setAttribute('aria-label', 'Back to your account');
        }
      } catch (error) { /* Keep the default back route for an invalid return path. */ }
    }

    if (context) {
      const name = T && T.USER ? T.USER.firstName : '';
      const suffix = name ? `, ${name}` : '';
      const greetings = {
        spending: `Let’s look at your spending${suffix}.`,
        category: `Let’s take a closer look at ${contextCategory.name}${suffix}.`,
        recurring: `Let’s review the payments that look regular${suffix}.`,
        trends: `Let’s compare the changes in your spending${suffix}.`,
        transaction: `I have this transaction ready to review${suffix}.`,
      };
      if (greetings[context]) els.greeting.textContent = greetings[context];
    }

    if (contextAsk) {
      els.input.value = contextAsk;
      resizeTextarea();
      updateSendState();
      setTimeout(() => submitQuestion(contextAsk), 220);
    } else {
      els.input.focus();
    }
  }

  init();

})();
