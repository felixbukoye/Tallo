/* Motion documentation demos.
   - Replays the stage animations every four seconds, so the page shows the
     real keyframes rather than an illustration of them.
   - Wires the loading button and validation hint to the real components.
   - Replays the bar reveal on demand.
   Everything stops under prefers-reduced-motion. */
(() => {
  'use strict';

  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Stage demos ---------- */

  if (!reduce()) {
    const stages = [...document.querySelectorAll('.motion-stage')];
    const replay = () => {
      stages.forEach((stage) => {
        stage.dataset.replay = 'false';
        // Force a reflow so the animation restarts from its first frame.
        void stage.offsetWidth;
        stage.dataset.replay = 'true';
      });
    };
    replay();
    window.setInterval(replay, 4000);
  }

  /* ---------- Loading button ---------- */

  const loadingButton = document.getElementById('motion-loading-demo');
  if (loadingButton) {
    const label = loadingButton.querySelector('.ds-btn__label');
    loadingButton.addEventListener('click', () => {
      if (loadingButton.getAttribute('aria-busy') === 'true') return;
      label.textContent = 'Saving…';
      loadingButton.setAttribute('aria-busy', 'true');
      loadingButton.classList.add('is-loading');
      window.setTimeout(() => {
        loadingButton.classList.remove('is-loading');
        loadingButton.removeAttribute('aria-busy');
        label.textContent = 'Loading button';
      }, 1600);
    });
  }

  /* ---------- Validation hint ---------- */

  const input = document.getElementById('motion-input');
  const hint = document.getElementById('motion-hint');
  if (input && hint) {
    input.addEventListener('input', () => {
      const invalid = input.value.trim() !== '' && !(Number(input.value) > 0);
      hint.hidden = !invalid;
    });
  }

  /* ---------- Chart replay ---------- */

  const chart = document.getElementById('motion-chart');
  const chartButton = document.getElementById('motion-chart-replay');
  if (chart && chartButton) {
    chartButton.addEventListener('click', () => {
      if (reduce()) return;
      chart.querySelectorAll('.bar-fill').forEach((bar) => {
        bar.style.animation = 'none';
        void bar.offsetWidth;
        bar.style.animation = '';
      });
    });
  }
})();
