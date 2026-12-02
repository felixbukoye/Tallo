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

  const $ = (id) => document.getElementById(id);

  const els = {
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
    if (t.includes('money go') || t.includes('spending') || t.includes('spent')) {
      return "You spent $2,450 this month. Food and transport made up most of your spending.";
    }
    if (t.includes('receive') || t.includes('income')) {
      return "You received $3,120 this week, mostly from your salary deposit.";
    }
    if (t.includes('subscription')) {
      return "You're paying for 4 subscriptions this month, totalling $67. Streaming and a gym membership are the largest.";
    }
    if (t.includes('food')) {
      return "You spent $340 on food this month — about 14% of your total spending, down slightly from last month.";
    }
    return "I can help with that. Could you tell me a bit more so I can give you an accurate answer?";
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

    // Auto-focus input
    els.input.focus();
  }

  init();

})();
