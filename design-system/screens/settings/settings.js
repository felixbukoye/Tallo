/* Account settings prototype: device-local preferences, detail sheets and secure session hand-off. */
(() => {
  'use strict';

  const T = window.Tallo;
  const P = window.TalloPreferences;
  const UI = window.TalloUI;
  const $ = (id) => document.getElementById(id);
  if (!T || !P) return;

  const els = {
    profileAvatar: $('profile-avatar'),
    profileName: $('profile-name'),
    profilePhone: $('profile-phone'),
    insightsToggle: $('tali-insights-toggle'),
    biometricStatus: $('biometric-status'),
    notificationsStatus: $('notifications-status'),
    consentStatus: $('ai-consent-status'),
    timeoutSummary: $('session-timeout-summary'),
    sheetOverlay: $('sheet-overlay'),
    sheetPanel: $('settings-sheet'),
    sheetKicker: $('sheet-kicker'),
    sheetTitle: $('sheet-title'),
    sheetContent: $('sheet-content'),
  };

  let activePanel = null;
  let previousFocus = null;

  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  function storedPhone() {
    try {
      const saved = JSON.parse(sessionStorage.getItem('tallo.signin.identifier'));
      return saved && saved.kind === 'phone' && typeof saved.value === 'string' ? saved.value : '';
    } catch (error) {
      return '';
    }
  }

  function maskedPhone(value) {
    if (!value) return '+234 801 ••• 5678';
    const digits = String(value).replace(/\D/g, '');
    if (!digits) return '+234 801 ••• 5678';
    if (digits.startsWith('234') && digits.length >= 10) {
      const national = digits.slice(3);
      return `+234 ${national.slice(0, 3)} ••• ${national.slice(-4)}`;
    }
    if (digits.startsWith('0') && digits.length >= 10) {
      return `+234 ${digits.slice(1, 4)} ••• ${digits.slice(-4)}`;
    }
    if (digits.length >= 10) return `${digits.slice(0, 3)} ••• ${digits.slice(-4)}`;
    return `•••• ${digits.slice(-2)}`;
  }

  function profileName() {
    return (T.USER && T.USER.firstName) || 'Tallo user';
  }

  function renderSummary() {
    const prefs = P.get();
    const name = profileName();
    els.profileAvatar.textContent = T.initials(name);
    els.profileName.textContent = name;
    els.profilePhone.textContent = maskedPhone(storedPhone());
    els.insightsToggle.checked = prefs.taliInsights;
    els.insightsToggle.setAttribute('aria-checked', String(prefs.taliInsights));
    els.biometricStatus.textContent = prefs.biometricEnabled ? 'On' : 'Off';
    els.consentStatus.textContent = prefs.aiTransactionConsent ? 'On' : 'Off';
    const notificationOn = Object.values(prefs.notifications).some(Boolean);
    els.notificationsStatus.textContent = notificationOn ? 'On' : 'Off';
    els.timeoutSummary.textContent = `Auto-lock after ${prefs.sessionTimeoutMinutes} ${prefs.sessionTimeoutMinutes === 1 ? 'minute' : 'minutes'}`;
  }

  function detailRows(rows) {
    return `<dl class="settings-detail-list">${rows.map(([label, value]) => `
      <div class="settings-detail-row"><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}
    </dl>`;
  }

  function note(text, kind = '') {
    const icon = kind === 'info' ? 'i-info' : kind === 'warning' ? 'i-triangle-alert' : 'i-circle-help';
    return `<div class="settings-note${kind ? ` settings-note--${kind}` : ''}" role="note"><svg class="ds-icon ds-icon--16" aria-hidden="true"><use href="/icons/sprite.svg#${icon}"/></svg><p>${text}</p></div>`;
  }

  function switchControl({ id, label, description, checked, dataAttribute = '' }) {
    const data = dataAttribute ? ` ${dataAttribute}` : '';
    return `<label class="ds-switch">
      <input id="${escapeHTML(id)}" type="checkbox" role="switch" aria-checked="${String(Boolean(checked))}" ${checked ? 'checked' : ''}${data}>
      <span class="ds-switch__track"><span class="ds-switch__knob"></span></span>
      <span class="ds-switch__text">${escapeHTML(label)}${description ? `<small>${escapeHTML(description)}</small>` : ''}</span>
    </label>`;
  }

  function sheetFor(key) {
    const prefs = P.get();
    const account = T.ACCOUNT;
    const phone = maskedPhone(storedPhone());
    const sections = {
      personal: {
        group: 'Account', title: 'Personal information', html: `
          ${detailRows([['Name', profileName()], ['Phone number', phone], ['Email', 'Not added']])}
          ${note('This is a sample profile. Personal details are not editable or sent anywhere in this prototype.')}`,
      },
      account: {
        group: 'Account', title: 'Account information', html: `
          ${detailRows([['Account name', account.name], ['Account number', T.maskAccount(account.number)], ['Account type', 'Savings'], ['Currency', 'USD']])}
          ${note('Account details shown here are mock data for this prototype.')}`,
      },
      verification: {
        group: 'Account', title: 'Verification status', html: `
          <span class="settings-state-pill"><svg class="ds-icon ds-icon--16" aria-hidden="true"><use href="/icons/sprite.svg#i-circle-check"/></svg> Demo verified</span>
          ${detailRows([['Identity check', 'Complete · sample state'], ['Verification provider', 'Not connected']])}
          ${note('This status belongs to the sample profile only. Settings does not contact an identity provider.', 'info')}`,
      },
      pin: {
        group: 'Security', title: 'Change transaction PIN', html: `
          <p>Enter a current PIN and choose a new four-digit PIN. PIN values are never saved by this demo.</p>
          <form class="settings-form" id="pin-change-form" novalidate>
            <div class="settings-form__fields">
              <div class="ds-field"><label class="ds-field__label" for="pin-current">Current PIN</label><div class="ds-control"><input class="ds-input" id="pin-current" name="current" type="password" inputmode="numeric" autocomplete="current-password" maxlength="4" pattern="[0-9]{4}" aria-describedby="pin-current-hint" required></div><p class="ds-field__hint" id="pin-current-hint">Four digits · not shown on screen</p></div>
              <div class="ds-field"><label class="ds-field__label" for="pin-new">New PIN</label><div class="ds-control"><input class="ds-input" id="pin-new" name="new" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" pattern="[0-9]{4}" required></div></div>
              <div class="ds-field"><label class="ds-field__label" for="pin-confirm">Confirm new PIN</label><div class="ds-control"><input class="ds-input" id="pin-confirm" name="confirm" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" pattern="[0-9]{4}" required></div></div>
            </div>
            <p class="settings-form__error" id="pin-change-error" role="alert" hidden></p>
            <p class="settings-form__success" id="pin-change-success" role="status" hidden></p>
            <button class="ds-btn ds-btn--primary ds-btn--block" type="submit">Preview PIN change</button>
          </form>
          ${note('A real PIN change requires secure verification. This prototype checks the form only and does not change or store a PIN.')}`,
      },
      biometrics: {
        group: 'Security', title: 'Biometric authentication', html: `
          <p>Choose whether this device may offer fingerprint or face authentication for approvals.</p>
          ${switchControl({ id: 'biometric-toggle', label: 'Use biometrics on this device', description: 'Current state: ' + (prefs.biometricEnabled ? 'On' : 'Off'), checked: prefs.biometricEnabled })}
          ${note('This is a device preference in the prototype. It does not invoke a fingerprint or face sensor.', 'info')}`,
      },
      session: {
        group: 'Security', title: 'Device and session security', html: `
          ${detailRows([['Device', 'This device'], ['Session', 'Current demo session']])}
          <div class="ds-field"><label class="ds-field__label" for="session-timeout-select">Lock after inactivity</label><div class="ds-control settings-select-control"><select class="ds-input" id="session-timeout-select" aria-describedby="session-timeout-hint">
            ${[1, 5, 10, 15].map((minutes) => `<option value="${minutes}"${minutes === prefs.sessionTimeoutMinutes ? ' selected' : ''}>${minutes} ${minutes === 1 ? 'minute' : 'minutes'}</option>`).join('')}
          </select><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-chevron-down"/></svg></div><p class="ds-field__hint" id="session-timeout-hint">When idle, this prototype locks the current screen and asks you to sign in again.</p></div>
          <button class="ds-btn ds-btn--secondary ds-btn--sm ds-btn--block settings-preview-timeout" id="preview-timeout" type="button">Preview the expired-session screen</button>
          ${note('The timeout is simulated in this browser tab. No live account session is connected.', 'info')}
          <button class="ds-btn ds-btn--secondary ds-btn--block" id="lock-session-now" type="button"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-lock"/></svg>Lock this session now</button>`,
      },
      notifications: {
        group: 'Preferences', title: 'Notifications', html: `
          <p>Choose which updates you would like this sample app to show.</p>
          <div class="settings-switch-list">
            ${switchControl({ id: 'notification-transactions', label: 'Transactions', description: 'Payments and transfers', checked: prefs.notifications.transactions, dataAttribute: 'data-notification="transactions"' })}
            ${switchControl({ id: 'notification-security', label: 'Security alerts', description: 'Sign-in and account changes', checked: prefs.notifications.security, dataAttribute: 'data-notification="security"' })}
            ${switchControl({ id: 'notification-product', label: 'Tallo updates', description: 'Tips and product news', checked: prefs.notifications.product, dataAttribute: 'data-notification="product"' })}
          </div>
          ${note('Notification choices are saved locally for this prototype. No push or SMS messages are sent.')}`,
      },
      privacy: {
        group: 'Preferences', title: 'Privacy and AI data consent', html: `
          <p>Review what Tali may use to answer questions about your account activity.</p>
          ${switchControl({ id: 'ai-consent-toggle', label: 'Allow Tali to use transaction data', description: prefs.aiTransactionConsent ? 'Consent is on' : 'Consent is off', checked: prefs.aiTransactionConsent })}
          ${switchControl({ id: 'tali-insights-toggle', label: 'Financial insights', description: prefs.taliInsights ? 'Spending notes are on' : 'Spending notes are paused', checked: prefs.taliInsights })}
          <dl class="settings-privacy-facts">
            <div><dt>When Tali reads activity</dt><dd>Only while you are chatting and only from the short sample history shown in Activity. Nothing is sent to an AI service.</dd></div>
            <div><dt>What it reads</dt><dd>Merchant name, category, amount, date and status of recorded sample transactions.</dd></div>
            <div><dt>What it never does</dt><dd>Move money, start or approve a payment, change a balance, or contact a bank, biller or carrier.</dd></div>
            <div><dt>Turning insights off</dt><dd>Stops spending notes on Home and data summaries in chat. Saved conversations stay until you clear them.</dd></div>
          </dl>
          ${note('Tali can only refer to the short sample transaction history already shown in this prototype. When off, Tali won’t use transaction details. When on, replies still use local mock records only; nothing is sent to an AI service.', 'info')}
          <a class="settings-inline-link" href="/screens/tali-chat/index.html"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-sparkles"/></svg><span>Open Tali history and privacy controls</span><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-chevron-right"/></svg></a>
          <p>Saved conversation history stays in this browser. Use Clear history in Tali to remove all saved chats from this device.</p>`,
      },
      support: {
        group: 'App', title: 'Help and support', html: `
          <p>For help with sign-in, transfers, account settings, or a transaction you don’t recognize, review the support guidance for this prototype.</p>
          ${note('Live support, phone numbers, and email addresses are not connected. This screen does not start a support chat.')}
          <a class="settings-inline-link" href="/screens/support/index.html"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-shield-check"/></svg><span>View fraud and dispute guidance</span><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="/icons/sprite.svg#i-chevron-right"/></svg></a>`,
      },
      legal: {
        group: 'App', title: 'Terms and privacy', html: `
          <h3>Prototype terms</h3>
          <p>This is a design prototype, not a banking service. Do not enter real account credentials, identity numbers, or transaction PINs.</p>
          <h3>Privacy in this demo</h3>
          <p>Account activity is sample data. Preference choices are stored in this browser only. No live bank, identity, notification, or AI service is connected.</p>
          ${note('These notes are for the prototype only and are not legal terms or a production privacy policy.', 'warning')}`,
      },
    };
    return sections[key] || null;
  }

  const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* Same drag-to-dismiss gesture as the shared sheet in ui.js: pull the
     grabber or header down past 110 px to close, otherwise it springs back. */
  function enableDragDismiss(overlay, panel, close) {
    const handle = panel.querySelector('.settings-sheet__grabber, .settings-sheet__header, .tallo-sheet__grabber');
    if (!handle || !window.PointerEvent) return;
    handle.style.touchAction = 'none';
    let startY = 0;
    let startX = 0;
    let dy = 0;
    let dragging = false;
    let decided = false;
    const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const springBack = () => {
      panel.style.transition = reduce() ? 'none' : 'transform var(--motion-duration-base) var(--motion-easing-standard)';
      panel.style.transform = '';
      overlay.style.setProperty('--drag-progress', '0');
      window.setTimeout(() => { panel.style.transition = ''; }, 220);
    };

    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      startY = event.clientY;
      startX = event.clientX;
      dy = 0;
      decided = false;
      dragging = true;
    });
    handle.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const moveY = event.clientY - startY;
      const moveX = event.clientX - startX;
      if (!decided) {
        if (Math.abs(moveX) > Math.abs(moveY)) { dragging = false; return; }
        if (moveY < 6) return;
        decided = true;
        panel.style.transition = 'none';
        handle.setPointerCapture?.(event.pointerId);
      }
      dy = moveY > 120 ? 120 + (moveY - 120) * 0.35 : moveY;
      panel.style.transform = `translateY(${dy}px)`;
      overlay.style.setProperty('--drag-progress', String(Math.min(dy / 240, 1)));
    });
    const finish = () => {
      if (!dragging) return;
      dragging = false;
      if (decided && dy > 110) {
        panel.style.transition = 'none';
        panel.style.transform = '';
        overlay.style.setProperty('--drag-progress', '0');
        close();
      } else springBack();
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('lostpointercapture', finish);
  }

  function showOverlay(overlay, panel, opener, focusTarget) {
    previousFocus = opener || document.activeElement;
    activePanel = panel;
    overlay.hidden = false;
    if (!panel.dataset.dragReady) {
      panel.dataset.dragReady = 'true';
      enableDragDismiss(overlay, panel, () => closeOverlay(overlay));
    }
    requestAnimationFrame(() => {
      const target = focusTarget || panel.querySelector('[autofocus]') || panel.querySelector(focusableSelector) || panel;
      target.focus();
    });
  }

  function closeOverlay(overlay) {
    if (overlay.hidden || overlay.classList.contains('is-leaving')) return;
    if (overlay === els.sheetOverlay) {
      ['pin-current', 'pin-new', 'pin-confirm'].forEach((id) => {
        const input = $(id);
        if (input) input.value = '';
      });
    }
    // Focus returns immediately; the panel then animates away for 140 ms.
    activePanel = null;
    const focus = previousFocus;
    previousFocus = null;
    if (focus && typeof focus.focus === 'function') focus.focus();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { overlay.hidden = true; return; }
    overlay.classList.add('is-leaving');
    window.setTimeout(() => {
      overlay.classList.remove('is-leaving');
      overlay.hidden = true;
    }, 140);
  }

  function openSheet(key, opener) {
    const sheet = sheetFor(key);
    if (!sheet) return;
    els.sheetKicker.textContent = sheet.group;
    els.sheetTitle.textContent = sheet.title;
    els.sheetContent.innerHTML = sheet.html;
    showOverlay(els.sheetOverlay, els.sheetPanel, opener, $('sheet-close'));
  }

  async function openSignout(opener) {
    if (!UI) return;
    const confirmed = await UI.confirm({
      title: 'Sign out of Tallo?',
      message: 'You’ll return to secure sign-in. This prototype won’t affect a live account.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay signed in',
      iconName: 'i-lock',
      destructive: true,
      opener,
    });
    if (confirmed) T.endSession('signed-out');
  }

  function refreshSummary() {
    renderSummary();
  }

  function saveBiometric(enabled, toast = true) {
    const prefs = P.update({ biometricEnabled: Boolean(enabled) });
    const input = $('biometric-toggle');
    if (input) {
      input.setAttribute('aria-checked', String(prefs.biometricEnabled));
      const small = input.parentElement.querySelector('small');
      if (small) small.textContent = `Current state: ${prefs.biometricEnabled ? 'On' : 'Off'}`;
    }
    T.DEVICE.biometricsEnabled = prefs.biometricEnabled;
    refreshSummary();
    if (toast) T.toast('Biometric setting updated', prefs.biometricEnabled ? 'Biometrics are on for this device.' : 'Biometrics are off for this device.');
  }

  function saveConsent(enabled, toast = true) {
    const prefs = P.update({ aiTransactionConsent: Boolean(enabled) });
    const input = $('ai-consent-toggle');
    if (input) {
      input.setAttribute('aria-checked', String(prefs.aiTransactionConsent));
      const small = input.parentElement.querySelector('small');
      if (small) small.textContent = prefs.aiTransactionConsent ? 'Consent is on' : 'Consent is off';
    }
    refreshSummary();
    if (toast) T.toast('Privacy choice saved', prefs.aiTransactionConsent ? 'Tali can use the local mock transaction sample.' : 'Tali will not refer to transaction history.');
  }

  function updateNotification(input) {
    const key = input.dataset.notification;
    if (!key) return;
    input.setAttribute('aria-checked', String(input.checked));
    const notifications = P.get().notifications;
    notifications[key] = input.checked;
    P.update({ notifications });
    refreshSummary();
    T.toast('Notification preference saved', 'This prototype does not send notifications.');
  }

  function showPinMessage(message, kind) {
    const error = $('pin-change-error');
    const success = $('pin-change-success');
    error.hidden = kind !== 'error';
    success.hidden = kind !== 'success';
    error.textContent = kind === 'error' ? message : '';
    success.textContent = kind === 'success' ? message : '';
  }

  function submitPinPreview(form) {
    const current = $('pin-current');
    const next = $('pin-new');
    const confirm = $('pin-confirm');
    [current, next, confirm].forEach((input) => { input.value = input.value.replace(/\D/g, '').slice(0, 4); });
    showPinMessage('', '');
    if (current.value.length !== 4) {
      showPinMessage('Enter the current four-digit PIN.', 'error');
      current.focus();
      return;
    }
    if (next.value.length !== 4) {
      showPinMessage('Choose a new four-digit PIN.', 'error');
      next.focus();
      return;
    }
    if (next.value === current.value) {
      showPinMessage('Choose a PIN different from the current one.', 'error');
      next.focus();
      return;
    }
    if (confirm.value.length !== 4 || confirm.value !== next.value) {
      showPinMessage('The new PINs do not match.', 'error');
      confirm.focus();
      return;
    }
    [current, next, confirm].forEach((input) => { input.value = ''; });
    showPinMessage('Preview complete. No PIN was changed or saved in this prototype.', 'success');
    form.querySelector('button[type="submit"]').focus();
  }

  document.querySelectorAll('[data-sheet]').forEach((button) => {
    button.addEventListener('click', () => openSheet(button.dataset.sheet, button));
  });

  function saveInsights(enabled) {
    els.insightsToggle.checked = enabled;
    els.insightsToggle.setAttribute('aria-checked', String(enabled));
    P.update({ taliInsights: enabled });
    T.toast(enabled ? 'Financial insights on' : 'Financial insights off', enabled
      ? 'Tali can summarise the sample activity again.'
      : 'Tali will stop creating spending insights. Saved chats stay until you clear them.');
  }

  els.insightsToggle.addEventListener('change', () => saveInsights(els.insightsToggle.checked));

  $('signout-open').addEventListener('click', (event) => openSignout(event.currentTarget));
  $('sheet-close').addEventListener('click', () => closeOverlay(els.sheetOverlay));
  $('sheet-scrim').addEventListener('click', () => closeOverlay(els.sheetOverlay));

  els.sheetContent.addEventListener('submit', (event) => {
    if (event.target.id !== 'pin-change-form') return;
    event.preventDefault();
    submitPinPreview(event.target);
  });
  els.sheetContent.addEventListener('input', (event) => {
    if (event.target.matches('#pin-current, #pin-new, #pin-confirm')) {
      event.target.value = event.target.value.replace(/\D/g, '').slice(0, 4);
      showPinMessage('', '');
    }
  });
  els.sheetContent.addEventListener('change', (event) => {
    const target = event.target;
    if (target.id === 'biometric-toggle') saveBiometric(target.checked);
    if (target.id === 'ai-consent-toggle') saveConsent(target.checked);
    if (target.id === 'tali-insights-toggle') saveInsights(target.checked);
    if (target.dataset.notification) updateNotification(target);
    if (target.id === 'session-timeout-select') {
      const minutes = Number(target.value);
      P.update({ sessionTimeoutMinutes: minutes });
      renderSummary();
      T.toast('Session timeout updated', `This demo will lock after ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} of inactivity.`);
    }
  });
  els.sheetContent.addEventListener('click', (event) => {
    if (event.target.closest('#lock-session-now')) T.endSession('timeout');
    if (event.target.closest('#preview-timeout')) {
      closeOverlay(els.sheetOverlay);
      if (window.TalloStates) window.TalloStates.timeout();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!activePanel) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeOverlay(els.sheetOverlay);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...activePanel.querySelectorAll(focusableSelector)].filter((element) => element.getClientRects().length > 0);
    if (!focusable.length) {
      event.preventDefault();
      activePanel.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  renderSummary();
})();
