/* Airtime prototype: real Nigerian networks (MTN, Glo, Airtel, 9mobile) shown
   with their brand logos; explicit review, local outcomes only. No carrier
   lookup or airtime delivery occurs. */
(() => {
  'use strict';

  const T = window.Tallo;
  // Brand logos keyed by the network radio value; the receipt shows the mark.
  const NETWORK_LOGOS = {
    mtn: '/icons/logos/mtn.png',
    glo: '/icons/logos/glo.png',
    airtel: '/icons/logos/airtel.png',
    '9mobile': '/icons/logos/9mobile.png',
  };
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  const phone = $('airtime-phone');
  const phoneControl = $('airtime-phone-control');
  const phoneError = $('airtime-phone-error');
  const amount = $('airtime-amount');
  const amountControl = $('airtime-amount-control');
  const balanceError = $('airtime-balance-error');
  const radios = [...document.querySelectorAll('input[name="airtime-network"]')];
  const chips = [...document.querySelectorAll('.airtime-chip')];
  const dialog = $('airtime-confirm-dialog');
  const continueButton = $('airtime-continue');
  const confirmButton = $('airtime-confirm');
  const entry = $('airtime-entry');
  const entryFooter = $('airtime-entry-footer');
  const receiptSection = $('airtime-receipt');
  const receiptFooter = $('airtime-receipt-footer');
  const STORAGE_KEY = 'tallo.airtime.demoReceipt';
  const DRAFT_KEY = 'tallo.airtime.demoDraft';
  let phoneTouched = false;
  let busy = false;
  let currentReceipt = readStored(STORAGE_KEY);

  $('airtime-balance').textContent = T.money(T.ACCOUNT.balance);

  function readStored(key) {
    try { return JSON.parse(sessionStorage.getItem(key)) || null; } catch (error) { return null; }
  }
  function writeStored(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); return true; } catch (error) { return false; }
  }
  function removeStored(key) {
    try { sessionStorage.removeItem(key); } catch (error) { /* Continue in memory if the browser blocks storage. */ }
  }

  const selectedProvider = () => radios.find((radio) => radio.checked) || null;
  const amountValue = () => {
    const parsed = Number(amount.value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const phoneIsValid = () => /^\d{10,15}$/.test(phone.value);
  const phoneMask = (value) => `•••• ${String(value || '').slice(-4)}`;
  const totalFor = (value) => T.round2(Number(value) + T.FEE);

  function cleanAmount(value) {
    let text = String(value || '').replace(/,/g, '').replace(/[^\d.]/g, '');
    const dot = text.indexOf('.');
    if (dot !== -1) text = `${text.slice(0, dot)}.${text.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
    let [whole, fraction] = text.split('.');
    whole = (whole || '').replace(/^0+(?=\d)/, '').slice(0, 9);
    if (dot !== -1) {
      if (!whole) whole = '0';
      return `${whole}.${fraction || ''}`;
    }
    return whole;
  }

  function showAmountError(insufficient) {
    balanceError.hidden = !insufficient;
    balanceError.textContent = insufficient
      ? `Amount plus the $1.50 fee is above your balance of ${T.money(T.ACCOUNT.balance)}.`
      : '';
    amount.setAttribute('aria-invalid', String(insufficient));
    amountControl.classList.toggle('is-error', insufficient);
  }

  function renderForm() {
    const digitsValid = phoneIsValid();
    const phoneMessage = !phoneTouched ? '' : !phone.value
      ? 'Enter a phone number to continue.'
      : !digitsValid ? 'Use 10–15 digits for the phone number.' : '';
    phoneError.hidden = !phoneMessage;
    phoneError.textContent = phoneMessage;
    phone.setAttribute('aria-invalid', String(Boolean(phoneMessage)));
    phoneControl.classList.toggle('is-error', Boolean(phoneMessage));

    const provider = selectedProvider();
    const value = amountValue();
    const hasAmount = amount.value !== '' && value > 0;
    const insufficient = hasAmount && totalFor(value) > T.ACCOUNT.balance;
    showAmountError(insufficient);
    chips.forEach((chip) => chip.setAttribute('aria-pressed', String(hasAmount && Number(chip.dataset.amount) === value)));

    const hasDetails = digitsValid && Boolean(provider) && hasAmount;
    const summary = $('airtime-order-summary');
    summary.hidden = !hasDetails;
    if (hasDetails) {
      $('airtime-summary-phone').textContent = phoneMask(phone.value);
      $('airtime-summary-network').textContent = `${provider.dataset.code} · ${provider.dataset.name}`;
      $('airtime-summary-amount').textContent = T.money(value);
      $('airtime-summary-fee').textContent = T.money(T.FEE);
      $('airtime-summary-total').textContent = T.money(totalFor(value));
    }
    continueButton.disabled = !hasDetails || insufficient || busy;
  }

  phone.addEventListener('input', () => {
    const digits = phone.value.replace(/\D/g, '').slice(0, 15);
    if (phone.value !== digits) phone.value = digits;
    renderForm();
  });
  phone.addEventListener('blur', () => { phoneTouched = true; renderForm(); });
  radios.forEach((radio) => radio.addEventListener('change', renderForm));
  amount.addEventListener('input', () => {
    const clean = cleanAmount(amount.value);
    if (amount.value !== clean) amount.value = clean;
    renderForm();
  });
  amount.addEventListener('blur', () => {
    if (amount.value.endsWith('.')) amount.value = amount.value.slice(0, -1);
    renderForm();
  });
  chips.forEach((chip) => chip.addEventListener('click', () => { amount.value = chip.dataset.amount; renderForm(); }));

  function currentDetails() {
    const provider = selectedProvider();
    return {
      phone: phone.value,
      recipient: phoneMask(phone.value),
      network: provider ? provider.dataset.name : '',
      networkCode: provider ? provider.dataset.code : '',
      networkId: provider ? provider.value : '',
      amount: T.round2(amountValue()),
      fee: T.FEE,
      total: totalFor(amountValue()),
    };
  }

  function openConfirmation() {
    const total = totalFor(amountValue());
    if (continueButton.disabled || !phoneIsValid() || !selectedProvider() || amountValue() <= 0 || total > T.ACCOUNT.balance) {
      phoneTouched = true;
      renderForm();
      if (!phoneIsValid()) phone.focus();
      else if (!selectedProvider()) radios[0].focus();
      else amount.focus();
      return;
    }
    const details = currentDetails();
    $('airtime-review-phone').textContent = phone.value;
    $('airtime-review-network').textContent = `${details.network} · ${details.networkCode}`;
    $('airtime-review-amount').textContent = T.money(details.amount);
    $('airtime-review-fee').textContent = T.money(details.fee);
    $('airtime-review-total').textContent = T.money(details.total);
    dialog.showModal();
    confirmButton.focus();
  }

  continueButton.addEventListener('click', openConfirmation);
  $('airtime-dialog-close').addEventListener('click', () => dialog.close('edit'));
  $('airtime-edit').addEventListener('click', () => dialog.close('edit'));
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close('edit'); });
  dialog.addEventListener('close', () => { if (!entry.hidden && dialog.returnValue !== 'complete') continueButton.focus(); });

  const NETWORK_SHORT = { mtn: 'MTN', glo: 'Glo', airtel: 'Airtel', '9mobile': '9mobile' };

  function createReceipt(details, retryCount = 0) {
    const lastDigit = Math.floor(details.amount) % 10;
    const status = lastDigit === 7 ? 'pending' : lastDigit === 9 ? 'failed' : 'success';
    const reference = `AIR-${T.makeReference().replace(/^TLO-/, '')}`;
    // Record the demo top-up in the shared ledger so it shows in recent
    // activity and moves spending and the sample balance. Failed attempts
    // record nothing; the reference keeps replays idempotent.
    if (status !== 'failed') {
      T.recordActivity({
        ref: reference,
        merchant: `${NETWORK_SHORT[details.networkId] || details.networkCode} Airtime`,
        merchantId: `${details.networkId}-airtime`,
        category: 'Airtime',
        icon: 'i-smartphone',
        amount: -details.total,
        type: 'payment',
        status: status === 'pending' ? 'pending' : 'posted',
      });
    }
    return {
      ...details,
      status,
      retryable: status === 'failed',
      attempt: retryCount + 1,
      reference,
      createdAt: Date.now(),
      outcomeRule: 'whole-dollar digit: 7 pending, 9 failed, otherwise success',
    };
  }

  function formatCreated(timestamp) {
    return new Date(timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function renderReceipt(receipt, { focus = true } = {}) {
    currentReceipt = receipt;
    entry.hidden = true;
    entryFooter.hidden = true;
    receiptSection.hidden = false;
    receiptFooter.hidden = false;
    $('airtime-top-title').textContent = 'Result';

    const outcome = {
      success: { badge: 'Successful', icon: 'i-circle-check', title: 'Airtime top-up successful.', copy: 'This is a demo result — no real airtime was delivered and no real money moved. It is recorded in your recent activity and the sample balance.' },
      pending: { badge: 'Pending', icon: 'i-clock', title: 'Your airtime top-up is still pending.', copy: 'Your top-up is still being processed. It is recorded in your recent activity as pending.' },
      failed: { badge: 'Failed', icon: 'i-circle-x', title: 'This top-up failed.', copy: 'We couldn’t complete this top-up. Your balance wasn’t debited and nothing was recorded.' },
    }[receipt.status];
    const status = $('airtime-receipt-status');
    status.textContent = outcome.badge;
    status.parentElement.classList.remove('airtime-receipt__status--success', 'airtime-receipt__status--pending', 'airtime-receipt__status--failed');
    status.parentElement.classList.add(`airtime-receipt__status--${receipt.status}`);
    $('airtime-receipt-status-icon').innerHTML = T.icon(outcome.icon, 20);
    $('airtime-receipt-title').textContent = outcome.title;
    $('airtime-receipt-copy').textContent = outcome.copy;
    const receiptLogo = NETWORK_LOGOS[receipt.networkId] || null;
    const receiptMark = $('airtime-receipt-code');
    receiptMark.classList.toggle('airtime-receipt-card__identifier--logo', Boolean(receiptLogo));
    receiptMark.innerHTML = receiptLogo ? `<img class="txn__logo" src="${receiptLogo}" alt="">` : '';
    if (!receiptLogo) receiptMark.textContent = receipt.networkCode;
    $('airtime-receipt-network').textContent = receipt.network;
    $('airtime-receipt-phone').textContent = receipt.recipient;
    $('airtime-receipt-amount').textContent = T.money(receipt.amount);
    $('airtime-receipt-fee').textContent = T.money(receipt.fee);
    $('airtime-receipt-total').textContent = T.money(receipt.total);
    $('airtime-receipt-reference').textContent = receipt.reference;
    $('airtime-receipt-created').textContent = formatCreated(receipt.createdAt);

    const retry = $('airtime-retry');
    const check = $('airtime-check-status');
    const again = $('airtime-again');
    retry.hidden = receipt.status !== 'failed' || !receipt.retryable;
    check.hidden = receipt.status !== 'pending';
    again.hidden = receipt.status !== 'success';
    document.title = `${outcome.badge} · Tallo`;
    $('airtime-main').scrollTop = 0;
    if (focus) $('airtime-receipt-title').focus();
  }

  confirmButton.addEventListener('click', () => {
    if (busy || continueButton.disabled) return;
    const details = currentDetails();
    const savedDraft = { ...details, phone: details.phone };
    if (!writeStored(DRAFT_KEY, savedDraft)) {
      T.toast('Couldn’t save', 'This browser could not store the details. No airtime was sent.');
      return;
    }
    busy = true;
    confirmButton.disabled = true;
    confirmButton.setAttribute('aria-busy', 'true');
    confirmButton.classList.add('is-loading');
    confirmButton.querySelector('.ds-btn__label').textContent = 'Processing…';
    window.setTimeout(() => {
      const receipt = createReceipt(details);
      if (!writeStored(STORAGE_KEY, receipt)) {
        busy = false;
        confirmButton.disabled = false;
        confirmButton.removeAttribute('aria-busy');
        confirmButton.classList.remove('is-loading');
        confirmButton.querySelector('.ds-btn__label').textContent = 'Confirm top-up';
        T.toast('Result not saved', 'This browser could not store the result. No airtime was sent.');
        return;
      }
      dialog.close('complete');
      busy = false;
      renderReceipt(receipt);
    }, 650);
  });

  $('airtime-check-status').addEventListener('click', (event) => {
    const button = event.currentTarget;
    if (button.getAttribute('aria-busy') === 'true') return;
    const label = button.querySelector('.ds-btn__label') || button;
    const text = label.textContent;
    button.setAttribute('aria-busy', 'true');
    button.classList.add('is-loading');
    button.disabled = true;
    label.textContent = 'Checking status…';
    window.setTimeout(() => {
      button.classList.remove('is-loading');
      button.removeAttribute('aria-busy');
      button.disabled = false;
      label.textContent = text;
      T.toast('Still pending', 'No mobile network or live status service is connected.');
    }, 650);
  });

  $('airtime-retry').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const confirmed = await UI.confirm({
      title: 'Retry this top-up?',
      message: 'This creates a new attempt with the same details.',
      details: [['Phone', currentReceipt.recipient], ['Network', currentReceipt.network], ['Amount', T.money(currentReceipt.amount)], ['Previous reference', currentReceipt.reference]],
      confirmLabel: 'Create retry',
      cancelLabel: 'Not now',
      iconName: 'i-repeat',
      destructive: false,
      opener: button,
    });
    if (!confirmed) return;
    const draft = readStored(DRAFT_KEY);
    if (!draft) { T.toast('Retry unavailable', 'The local details are no longer available.'); return; }
    const next = createReceipt(draft, currentReceipt.attempt || 1);
    if (!writeStored(STORAGE_KEY, next)) { T.toast('Retry not saved', 'No airtime was sent. Try again in this browser.'); return; }
    renderReceipt(next);
  });

  $('airtime-again').addEventListener('click', () => {
    removeStored(STORAGE_KEY);
    removeStored(DRAFT_KEY);
    currentReceipt = null;
    busy = false;
    phoneTouched = false;
    phone.value = '';
    amount.value = '';
    radios.forEach((radio) => { radio.checked = false; });
    receiptSection.hidden = true;
    receiptFooter.hidden = true;
    entry.hidden = false;
    entryFooter.hidden = false;
    $('airtime-top-title').textContent = 'Airtime';
    document.title = 'Buy airtime · Tallo';
    renderForm();
    $('airtime-main').scrollTop = 0;
    phone.focus();
  });

  if (currentReceipt && ['success', 'pending', 'failed'].includes(currentReceipt.status)) {
    renderReceipt(currentReceipt, { focus: false });
  } else {
    const savedDraft = readStored(DRAFT_KEY);
    if (savedDraft && typeof savedDraft.phone === 'string') {
      phone.value = savedDraft.phone;
      amount.value = String(savedDraft.amount || '');
      const matching = radios.find((radio) => radio.value === savedDraft.networkId);
      if (matching) matching.checked = true;
    }
    renderForm();
  }
})();
