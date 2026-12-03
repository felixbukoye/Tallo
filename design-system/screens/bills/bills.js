/* Bill category and recent-biller chooser. Every destination is a local form. */
(() => {
  'use strict';

  const B = window.TalloBills;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const grid = $('bill-category-grid');
  const recent = $('recent-billers');

  function openForm(category, billerId = '') {
    const query = new URLSearchParams({ category });
    if (billerId) query.set('biller', billerId);
    window.location.href = `/screens/bills/form/index.html?${query.toString()}`;
  }

  function renderRecentBillers() {
    recent.innerHTML = B.recentBillers().map((biller) => {
      const category = B.categoryById(biller.category);
      const icon = category ? category.icon : 'i-receipt';
      const mark = biller.logo
        ? `<span class="recent-biller__icon recent-biller__icon--logo"><img class="txn__logo" src="${biller.logo}" alt=""></span>`
        : `<span class="recent-biller__icon"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#${icon}"/></svg></span>`;
      const meta = biller.lastActivity
        ? `Last activity ${biller.lastActivity.date} · ${T.money(biller.lastActivity.amount)}`
        : 'Saved biller';
      return `
        <button class="recent-biller" type="button" data-biller="${biller.id}" aria-pressed="false" aria-label="Choose biller ${biller.name}, ${biller.service}, reference ending ${B.maskReference(biller.exampleReference).slice(-4)}">
          ${mark}
          <span class="recent-biller__main"><span class="recent-biller__name">${biller.name}</span><span class="recent-biller__meta">${biller.service} · ${B.maskReference(biller.exampleReference)}</span><span class="recent-biller__activity">${meta}</span></span>
          
          <svg class="ds-icon ds-icon--20 recent-biller__arrow" aria-hidden="true"><use href="/icons/sprite.svg#i-chevron-right"/></svg>
        </button>`;
    }).join('');
  }

  grid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button || button.disabled || !B.categoryById(button.dataset.category)) return;
    grid.querySelectorAll('[data-category]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    button.classList.add('is-selected');
    openForm(button.dataset.category);
  });

  recent.addEventListener('click', (event) => {
    const button = event.target.closest('[data-biller]');
    if (!button) return;
    const biller = B.billerById(button.dataset.biller);
    if (!biller) return;
    recent.querySelectorAll('[data-biller]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    button.classList.add('is-selected');
    openForm(biller.category, biller.id);
  });

  renderRecentBillers();
})();
