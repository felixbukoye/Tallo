/* Tali financial answer screen — prototype behaviour only, no backend.

   Interactions:
   - Breakdown bars animate into view.
   - "See the data" opens the evidence detail screen.
   - Follow-up chips submit their respective questions.
   - Thumbs-up / thumbs-down feedback.
   - Evidence section expands and collapses.
   - Insufficient data state shown when there is no data.
*/

(() => {
  'use strict';

  const $ = (id) => document.getElementById(document.getElementById(id) ? id : id);

  const els = {
    breakdownList: $('breakdown-list'),
    bars: null, // set after render
    seeData: $('see-data'),
    followups: $('followups'),
    chips: null, // set after render
    evidence: $('evidence'),
    evidenceToggle: $('evidence-toggle'),
    evidenceBody: $('evidence-body'),
    feedbackUp: $('feedback-up'),
    feedbackDown: $('feedback-down'),
    insufficient: $('insufficient'),
  };

  const state = {
    evidenceExpanded: false,
  };

  /* ---------- data (mock) ---------- */

  const BREAKDOWN = [
    { category: 'Food', amount: 980, pct: 40, color: '#DD2580' },
    { category: 'Transport', amount: 612, pct: 25, color: '#D12A4D' },
    { category: 'Bills', amount: 410, pct: 17, color: '#B80B60' },
    { category: 'Subscriptions', amount: 248, pct: 10, color: '#840845' },
    { category: 'Other', amount: 200, pct: 8, color: '#6B7280' },
  ];

  /* ---------- render ---------- */

  function renderBreakdown() {
    BREAKDOWN.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'tali-breakdown__item';
      li.innerHTML = `
        <span class="tali-breakdown__item__name">${escapeHtml(item.category)}</span>
        <div class="tali-breakdown__item__bar">
          <div class="tali-breakdown__item__bar__fill" style="background-color: ${item.color}; width: 0;" data-pct="${item.pct}"></div>
        </div>
        <span class="tali-breakdown__item__pct">${item.pct}% <span class="tali-breakdown__item__amount">${formatMoney(item.amount)}</span></span>
      `;
      els.breakdownList.appendChild(li);
    });

    // Animate bars in after a frame
    requestAnimationFrame(() => {
      els.breakdownList.querySelectorAll('.tali-breakdown__item__bar__fill').forEach((fill) => {
        fill.style.width = fill.getAttribute('data-pct') + '%';
      });
    });
  }

  function formatMoney(n) {
    return '$' + n.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- interactions ---------- */

  function openEvidence() {
    // Navigate to the dedicated evidence screen
    window.location.href = '../tali-evidence/index.html';
  }

  function submitFollowup(q) {
    // In a real app this would post the question and load the answer screen.
    // Prototype: show a toast then stay on this page.
    toast('Question sent', '"' + q + '"');
  }

  function toggleFeedback(kind) {
    const btn = kind === 'up' ? els.feedbackUp : els.feedbackDown;
    const other = kind === 'up' ? els.feedbackDown : els.feedbackUp;
    const active = btn.classList.toggle('tali-feedback--active');
    other.classList.remove('tali-feedback--active');
    toast(active ? 'Thanks for the feedback' : 'Feedback removed', kind === 'up' ? 'Glad this helped.' : 'We’ll use this to improve.');
  }

  function toggleEvidence() {
    state.evidenceExpanded = !state.evidenceExpanded;
    const open = state.evidenceExpanded;
    els.evidenceToggle.setAttribute('aria-expanded', String(open));
    const icon = els.evidenceToggle.querySelector('use');
    icon.setAttribute('href', open ? '../../icons/sprite.svg#i-chevron-up' : '../../icons/sprite.svg#i-chevron-down');
    // Height animates through .ds-collapse; the panel is hidden only after the
    // transition, so collapsed evidence leaves the accessibility tree.
    if (els.evidenceBody.classList.contains('ds-collapse')) {
      els.evidenceBody.dataset.open = String(open);
      window.clearTimeout(els.evidenceBody._hideTimer);
      if (open) els.evidenceBody.hidden = false;
      else els.evidenceBody._hideTimer = window.setTimeout(() => { els.evidenceBody.hidden = true; }, 200);
    } else {
      els.evidenceBody.hidden = !open;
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
    renderBreakdown();

    els.seeData.addEventListener('click', openEvidence);

    els.followups.addEventListener('click', (e) => {
      const chip = e.target.closest('.tali-chip');
      if (chip) submitFollowup(chip.getAttribute('data-q'));
    });

    els.feedbackUp.addEventListener('click', () => toggleFeedback('up'));
    els.feedbackDown.addEventListener('click', () => toggleFeedback('down'));

    els.evidenceToggle.addEventListener('click', toggleEvidence);

    // Design-review state: insufficient data
    const params = new URLSearchParams(window.location.search);
    if (params.get('state') === 'insufficient') {
      document.querySelector('.tali-summary').hidden = true;
      document.getElementById('breakdown').hidden = true;
      document.getElementById('values').hidden = true;
      document.getElementById('followups').hidden = true;
      document.getElementById('evidence').hidden = true;
      document.getElementById('feedback').hidden = true;
      els.insufficient.hidden = false;
    }
  }

  init();

})();
