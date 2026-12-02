/* Bill form is a local demo only. It never performs a lookup or provider request. */
(() => {
  'use strict';

  const B = window.TalloBills;
  const T = window.Tallo;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const category = B.categoryById(params.get('category'));
  if (!category) { window.location.replace('/screens/bills/index.html'); return; }

  const choices = B.billersFor(category.id);
  const requestedBiller = B.billerById(params.get('biller'));
  const initialBiller = requestedBiller && requestedBiller.category === category.id
    ? requestedBiller
    : (category.id === 'other' ? null : choices[0] || null);
  const state = {
    biller: initialBiller,
    customerReference: initialBiller ? initialBiller.demoReference : '',
    amount: '',
    error: '',
  };

  const els = {
    title: $('bill-form-title'),
    copy: $('bill-form-copy'),
    selectedCategory: $('selected-category'),
    providers: $('bill-providers'),
    customerLabel: $('customer-label'),
    customerReference: $('customer-reference'),
    customerControl: $('customer-control'),
    customerHint: $('customer-hint'),
    amount: $('bill-amount'),
    amountControl: $('amount-control'),
    amountHint: $('amount-hint'),
    error: $('bill-form-error'),
    submit: $('review-bill'),
    form: $('bill-form'),
  };

  function normalizedAmount() {
    const cleaned = state.amount.trim().replace(/,/g, '');
    if (!/^(?:\d{1,5})(?:\.\d{1,2})?$/.test(cleaned)) return NaN;
    return Number(cleaned);
  }

  function validReference() {
    return /^[A-Za-z0-9-]{4,32}$/.test(state.customerReference.trim());
  }

  function validAmount() {
    const amount = normalizedAmount();
    return Number.isFinite(amount) && amount >= 1 && amount <= 10000;
  }

  function renderProviders() {
    els.providers.innerHTML = choices.map((biller) => `
      <button class="bill-provider" type="button" data-biller="${biller.id}" aria-pressed="${Boolean(state.biller && state.biller.id === biller.id)}">
        <span class="bill-provider__icon"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#${category.icon}"/></svg></span>
        <span class="bill-provider__copy"><span class="bill-provider__name">${biller.name}</span><span class="bill-provider__meta">${biller.service} · fictional demo biller</span></span>
        <span class="bill-provider__mark" aria-hidden="true"><svg class="ds-icon ds-icon--16"><use href="/icons/sprite.svg#i-check"/></svg></span>
      </button>`).join('');
    els.providers.querySelectorAll('[data-biller]').forEach((button) => button.addEventListener('click', () => {
      const selected = B.billerById(button.dataset.biller);
      if (!selected || selected.category !== category.id) return;
      state.biller = selected;
      state.customerReference = selected.demoReference;
      state.error = '';
      render();
    }));
  }

  function render() {
    document.title = `${category.name} bill · Tallo demo`;
    els.title.textContent = `Pay ${category.name.toLowerCase()}.`;
    els.copy.textContent = category.id === 'other'
      ? 'Choose a supported sample service, then enter a demo reference and amount.'
      : 'Choose a sample biller and enter a demo reference and amount.';
    els.selectedCategory.innerHTML = `${T.icon(category.icon, 20)}<span>${category.name}</span><span class="bill-category-selected__tag">Demo</span>`;
    renderProviders();
    els.customerLabel.textContent = state.biller ? state.biller.accountLabel : 'Customer or account reference';
    if (els.customerReference.value !== state.customerReference) els.customerReference.value = state.customerReference;
    els.customerReference.placeholder = state.biller ? `e.g. ${state.biller.demoReference}` : 'Select a biller first';
    els.customerReference.disabled = !state.biller;
    els.customerHint.textContent = state.biller
      ? 'Fictional sample reference. You can edit it for this demo.'
      : 'Choose a sample biller to continue.';
    if (els.amount.value !== state.amount) els.amount.value = state.amount;
    els.amount.disabled = !state.biller;
    els.submit.disabled = !state.biller || !validReference() || !validAmount();
    els.customerControl.classList.toggle('is-error', Boolean(state.error && !validReference()));
    els.amountControl.classList.toggle('is-error', Boolean(state.error && !validAmount()));
    els.error.hidden = !state.error;
    els.error.textContent = state.error;
  }

  els.customerReference.addEventListener('input', () => {
    state.customerReference = els.customerReference.value.trim();
    state.error = '';
    render();
    els.customerReference.focus();
    els.customerReference.setSelectionRange(els.customerReference.value.length, els.customerReference.value.length);
  });
  els.amount.addEventListener('input', () => {
    state.amount = els.amount.value;
    state.error = '';
    render();
    els.amount.focus();
    els.amount.setSelectionRange(els.amount.value.length, els.amount.value.length);
  });

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!state.biller) { state.error = 'Choose a sample biller first.'; render(); return; }
    if (!validReference()) { state.error = 'Enter a demo reference with 4 to 32 letters or numbers.'; render(); els.customerReference.focus(); return; }
    if (!validAmount()) { state.error = 'Enter a demo amount from $1.00 to $10,000.00.'; render(); els.amount.focus(); return; }
    const formUrl = `/screens/bills/form/index.html?${new URLSearchParams({ category: category.id, biller: state.biller.id }).toString()}`;
    const saved = B.saveDraft({
      category: category.id,
      billerId: state.biller.id,
      customerReference: state.customerReference.trim(),
      amount: Math.round(normalizedAmount() * 100) / 100,
      formUrl,
    });
    if (!saved) { state.error = 'This browser could not save the demo form. Please try again.'; render(); return; }
    window.location.href = '/screens/bills/review/index.html';
  });

  render();
})();
