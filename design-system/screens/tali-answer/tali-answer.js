/* Tali financial answer screen — prototype behaviour only, no backend.

   Every figure is computed from the shared ledger (window.Tallo.TRANSACTIONS)
   through window.TalloAnalytics, so the answer always matches Activity and Insights.

   Interactions:
   - Breakdown bars animate into view.
   - "See the data" opens the evidence detail screen.
   - Follow-up chips open Tali chat with the question prefilled.
   - Thumbs-up / thumbs-down feedback.
   - Evidence section expands and collapses.
   - Insufficient data state shown when there is no data.
*/

(() => {
  'use strict';

  const T = window.Tallo;
  const A = window.TalloAnalytics;
  const $ = (id) => document.getElementById(id);

  const els = {
    breakdownList: $('breakdown-list'),
    seeData: $('see-data'),
    followups: $('followups'),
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

  /* ---------- data (computed from the transaction history) ---------- */

  // Token-driven bar tones. Index-mapped so bars stay on the brand palette.
  const BAR_TONES = ['var(--color-brand-primary)', 'var(--color-brand-coral)', 'var(--color-brand-primary-dark)', 'var(--color-pink-800)', 'var(--color-text-secondary)'];

  const month = A.REPORT_MONTHS[0];
  const monthName = A.monthLabel(month);
  const records = A.monthTransactions(month).filter(A.isSpending);
  const categories = A.categoryTotals(month);
  const total = records.reduce((sum, item) => sum + Math.abs(item.amount), 0);

  function renderSummary() {
    if (!records.length) return;
    $('answer-total').textContent = T.money(total);
    $('answer-period').textContent = `in ${monthName}`;
    const names = categories.slice(0, 2).map((item) => item.name.toLowerCase());
    const top = $('answer-top');
    if (names.length === 2) top.textContent = `${cap(names[0])} and ${names[1]} made up most of your recorded spending.`;
    else if (names.length === 1) top.textContent = `${cap(names[0])} made up all of your recorded spending.`;
    else top.textContent = 'Here is what your recorded spending looks like.';

    $('val-total').textContent = T.money(total);
    $('val-count').textContent = String(records.length);
    if (categories.length) {
      $('val-largest').textContent = `${categories[0].name} · ${T.money(categories[0].amount)}`;
      $('val-average').textContent = T.money(T.round2(total / records.length));
    }
    $('ev-period').textContent = `${monthName}, recorded purchases`;
    $('ev-categories').textContent = categories.map((item) => item.name).join(', ') || 'None recorded';
    $('ev-count').textContent = `${records.length} recorded ${records.length === 1 ? 'purchase' : 'purchases'}`;
  }

  const cap = (value) => value.charAt(0).toUpperCase() + value.slice(1);

  function renderBreakdown() {
    categories.slice(0, 5).forEach((item, index) => {
      const li = document.createElement('li');
      li.className = 'tali-breakdown__item';
      const pct = records.length ? Math.round((item.amount / total) * 100) : 0;
      li.innerHTML = `
        <span class="tali-breakdown__item__name">${escapeHtml(item.name)}</span>
        <div class="tali-breakdown__item__bar">
          <div class="tali-breakdown__item__bar__fill" style="background-color: ${BAR_TONES[index % BAR_TONES.length]}; width: 0;" data-pct="${pct}" role="presentation"></div>
        </div>
        <span class="tali-breakdown__item__pct">${pct}% <span class="tali-breakdown__item__amount">${T.money(item.amount)}</span></span>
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

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- interactions ---------- */

  function openEvidence() {
    // Navigate to the dedicated evidence screen
    window.location.href = '../tali-evidence/index.html';
  }

  function submitFollowup(q) {
    // Continue the conversation in Tali chat with the question prefilled.
    const back = encodeURIComponent('/screens/tali-answer/index.html');
    window.location.href = `/screens/tali-chat/index.html?ask=${encodeURIComponent(q)}&back=${back}`;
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
    // Design-review state: ?state=insufficient previews the answer without data.
    const forcedEmpty = new URLSearchParams(window.location.search).get('state') === 'insufficient';
    if (!records.length || forcedEmpty) {
      // Nothing recorded in the transaction history for the reporting month.
      document.querySelector('.tali-summary').hidden = true;
      document.getElementById('breakdown').hidden = true;
      document.getElementById('values').hidden = true;
      document.getElementById('followups').hidden = true;
      document.getElementById('evidence').hidden = true;
      document.getElementById('feedback').hidden = true;
      els.insufficient.hidden = false;
      return;
    }

    renderSummary();
    renderBreakdown();

    els.seeData.addEventListener('click', openEvidence);

    els.followups.addEventListener('click', (e) => {
      const chip = e.target.closest('.tali-chip');
      if (chip) submitFollowup(chip.getAttribute('data-q'));
    });

    els.feedbackUp.addEventListener('click', () => toggleFeedback('up'));
    els.feedbackDown.addEventListener('click', () => toggleFeedback('down'));

    els.evidenceToggle.addEventListener('click', toggleEvidence);
  }

  init();

})();
