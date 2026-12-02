/* Device-local demo preferences shared by Settings, Home and Tali. No backend is connected. */
(() => {
  'use strict';

  const KEY = 'tallo.preferences.v1';
  const DEFAULTS = {
    taliInsights: true,
    aiTransactionConsent: false,
    biometricEnabled: true,
    sessionTimeoutMinutes: 5,
    notifications: { transactions: true, security: true, product: false },
  };
  let memory = null;
  const clone = (value) => JSON.parse(JSON.stringify(value));

  function readStored() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY));
      return value && typeof value === 'object' ? value : null;
    } catch (error) {
      return memory;
    }
  }

  function normalize(value) {
    const source = value || {};
    const notifications = source.notifications || {};
    const timeout = Number(source.sessionTimeoutMinutes);
    return {
      taliInsights: typeof source.taliInsights === 'boolean' ? source.taliInsights : DEFAULTS.taliInsights,
      aiTransactionConsent: typeof source.aiTransactionConsent === 'boolean' ? source.aiTransactionConsent : DEFAULTS.aiTransactionConsent,
      biometricEnabled: typeof source.biometricEnabled === 'boolean'
        ? source.biometricEnabled
        : (window.Tallo && window.Tallo.DEVICE ? window.Tallo.DEVICE.biometricsEnabled : DEFAULTS.biometricEnabled),
      sessionTimeoutMinutes: [1, 5, 10, 15].includes(timeout) ? timeout : DEFAULTS.sessionTimeoutMinutes,
      notifications: {
        transactions: typeof notifications.transactions === 'boolean' ? notifications.transactions : DEFAULTS.notifications.transactions,
        security: typeof notifications.security === 'boolean' ? notifications.security : DEFAULTS.notifications.security,
        product: typeof notifications.product === 'boolean' ? notifications.product : DEFAULTS.notifications.product,
      },
    };
  }

  function get() {
    const value = normalize(readStored() || memory || DEFAULTS);
    memory = value;
    if (window.Tallo && window.Tallo.DEVICE) window.Tallo.DEVICE.biometricsEnabled = value.biometricEnabled;
    return clone(value);
  }

  function update(patch) {
    const current = get();
    const merged = normalize({
      ...current,
      ...patch,
      notifications: { ...current.notifications, ...(patch && patch.notifications || {}) },
    });
    memory = merged;
    try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch (error) { /* Keep the change in memory for this page. */ }
    if (window.Tallo && window.Tallo.DEVICE) window.Tallo.DEVICE.biometricsEnabled = merged.biometricEnabled;
    try { window.dispatchEvent(new CustomEvent('tallo:preferences-changed', { detail: clone(merged) })); } catch (error) { /* Custom events may be unavailable in a restricted preview. */ }
    return clone(merged);
  }

  window.TalloPreferences = { KEY, DEFAULTS: clone(DEFAULTS), get, update };
  get();
})();
