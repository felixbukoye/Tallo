/* Tallo shared helpers and MOCK data for the home and Send Money screens.
   Nothing here is a real account, bank, or transaction. Replace with API calls later. */
(() => {
  'use strict';

  const ICON = '/icons/sprite.svg';
  const PREFERENCE_STORAGE_KEY = 'tallo.preferences.v1';
  const readSavedPreferences = () => {
    try { return JSON.parse(localStorage.getItem(PREFERENCE_STORAGE_KEY)) || {}; } catch (error) { return {}; }
  };
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  // $24,850.00 — US dollars only
  const money = (n) => usd.format(n);
  // +$458.90 / −$7.99 (true minus sign, not a hyphen)
  const moneySigned = (n) => (n < 0 ? '−' : '+') + usd.format(Math.abs(n));
  const icon = (name, size = 20) =>
    `<svg class="ds-icon ds-icon--${size}" aria-hidden="true"><use href="${ICON}#${name}"/></svg>`;
  const maskAccount = (num) => '••••••' + num.slice(-4);
  const initials = (name) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  /* ---------- configuration ---------- */

  const USER = { firstName: 'Felix', initial: 'F', unread: 2 };

  const ACCOUNT = {
    name: 'Tallo Savings',
    number: '2038471625',           // account number
    balance: 24850,
    lastUpdated: 'today at 9:41 AM',
  };

  // The sample balance follows whatever is recorded in this browser, so demo
  // payments made in the app keep Home, Insights and validation in step.
  try {
    const savedAccount = JSON.parse(localStorage.getItem('tallo.account.v1'));
    if (savedAccount && typeof savedAccount.balance === 'number') {
      ACCOUNT.balance = savedAccount.balance;
      ACCOUNT.lastUpdated = 'just now';
    }
  } catch (error) { /* Storage can be unavailable in a restricted browser. */ }

  // Mock transfer fee. Real pricing comes from the product spec.
  const FEE = 1.5;

  // Mock bank configuration. `length` is the account-number length used for validation.
  const BANKS = [
    { id: 'access', name: 'Access Bank', mono: 'AB', length: 10 },
    { id: 'zenith', name: 'Zenith Bank', mono: 'ZB', length: 10 },
    { id: 'gtb', name: 'GTBank', mono: 'GT', length: 10 },
    { id: 'firstbank', name: 'First Bank', mono: 'FB', length: 10 },
    { id: 'uba', name: 'UBA', mono: 'UB', length: 10 },
    { id: 'kuda', name: 'Kuda', mono: 'KD', length: 10 },
    { id: 'opay', name: 'Opay', mono: 'OP', length: 10 },
    { id: 'moniepoint', name: 'Moniepoint', mono: 'MP', length: 10 },
    { id: 'sterling', name: 'Sterling Bank', mono: 'SB', length: 10 },
    { id: 'wema', name: 'Wema Bank', mono: 'WB', length: 9 },
  ];

  const RECIPIENTS = [
    { id: 'r1', name: 'Tunde Adeyemi', initials: 'TA', bank: 'access', account: '0123456784' },
    { id: 'r2', name: 'Chioma Eze', initials: 'CE', bank: 'zenith', account: '2045561193' },
    { id: 'r3', name: 'Ibrahim Musa', initials: 'IM', bank: 'firstbank', account: '3098765415' },
    { id: 'r4', name: 'Maya Chen', initials: 'MC', bank: 'kuda', account: '8012345672' },
  ];

  // Names returned for account numbers that are not in RECIPIENTS
  const NAMES = [
    'Ngozi Okafor', 'Emeka Nwosu', 'Fatima Bello', 'Samuel Ojo', 'Grace Obi',
    'Kola Balogun', 'Aisha Garba', 'David Eze', 'Chinwe Ali', 'Peter Udo',
  ];

  // Each activity type has one accent colour (see components.css, data-tone).
  const TONE_BY_CATEGORY = {
    Transfer: 'pink', Dining: 'orange', Entertainment: 'violet', Income: 'green',
    Utilities: 'blue', Shopping: 'amber', Airtime: 'teal', Bills: 'blue',
    Groceries: 'amber', Transport: 'blue', Health: 'coral', Travel: 'teal',
  };
  const toneFor = (category) => TONE_BY_CATEGORY[category] || 'neutral';

  // Brand logos where a real company mark exists; everything else keeps its
  // category icon. Files live in icons/logos/.
  const MERCHANT_LOGOS = {
    netflix: '/icons/logos/netflix.png',
    spotify: '/icons/logos/spotify.png',
    'mtn-airtime': '/icons/logos/mtn.png',
    'glo-airtime': '/icons/logos/glo.png',
    'airtel-airtime': '/icons/logos/airtel.png',
    '9mobile-airtime': '/icons/logos/9mobile.png',
    bolt: '/icons/logos/bolt.png',
    jumia: '/icons/logos/jumia.png',
    'chicken-republic': '/icons/logos/chicken-republic.png',
    ikedc: '/icons/logos/ikedc.png',
    dstv: '/icons/logos/dstv.png',
    gotv: '/icons/logos/gotv.png',
    spectranet: '/icons/logos/spectranet.png',
    jamb: '/icons/logos/jamb.png',
  };
  const merchantLogo = (merchantId) => MERCHANT_LOGOS[merchantId] || null;

  /* Row tile: the brand logo where one exists (plain white tile), otherwise     the category icon on its accent tile. */
  const merchantMark = (item, tileClass = 'txn__icon', size = 20, withTone = true) => {
    const logo = merchantLogo(item.merchantId);
    if (logo) return `<span class="${tileClass} ${tileClass}--logo"><img class="txn__logo" src="${logo}" alt=""></span>`;
    return `<span class="${tileClass}"${withTone ? ` data-tone="${item.tone}"` : ''}>${icon(item.icon, size)}</span>`;
  };

  const transaction = (data) => {
    const isIncoming = data.amount > 0;
    const reference = data.reference || `TLO-${data.id.toUpperCase()}`;
    return {
      status: 'posted',
      type: isIncoming ? 'credit' : 'payment',
      paymentMethod: 'Tallo account',
      ...data,
      reference,
      tone: toneFor(data.category),
      direction: isIncoming ? 'incoming' : 'outgoing',
    };
  };

  /* ---------- Recorded activity ----------
     Anything the user does in the demo money flows (paying a bill, buying
     airtime, sending money) is recorded here, so recent activity, Insights
     spending and Tali all reflect it and the sample balance moves with it.
     Records live in this browser only; nothing leaves the device, and no real
     money ever moves. Replaying the same result (same reference) never
     double-counts. */
  const ACTIVITY_KEY = 'tallo.activity.v1';
  const readActivity = () => {
    try { return JSON.parse(localStorage.getItem(ACTIVITY_KEY)) || []; } catch (error) { return []; }
  };
  const writeActivity = (items) => {
    try { localStorage.setItem(ACTIVITY_KEY, JSON.stringify(items.slice(0, 100))); } catch (error) { /* Storage can be unavailable in a restricted browser. */ }
  };

  function recordActivity({ ref, merchant, merchantId, category, icon, amount, type, status }) {
    const items = readActivity();
    const existing = items.find((item) => item.reference === ref);
    if (existing) return existing;
    const created = new Date();
    const time = created.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const date = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
    const txn = transaction({
      id: `u${Date.now()}`,
      merchantId, merchant, category, icon,
      amount: round2(amount),
      date, time,
      when: `Today, ${time}`,
      type: type || 'payment',
      status: status || 'posted',
      reference: ref,
    });
    items.unshift(txn);
    writeActivity(items);
    TRANSACTIONS.unshift(txn);
    ACCOUNT.balance = round2(ACCOUNT.balance + txn.amount);
    ACCOUNT.lastUpdated = 'just now';
    try { localStorage.setItem('tallo.account.v1', JSON.stringify({ balance: ACCOUNT.balance })); } catch (error) { /* Same as above. */ }
    return txn;
  }

  // The prototype ledger: the original five rows plus recorded history back to
  // Aug 2026, so Tali and Insights have real patterns to read. Dates translate
  // relative labels against Tallo's 2 Dec 2026 date. Everything stays mock data;
  // keep amounts, dates and labels consistent everywhere they are reused.
  const TRANSACTIONS = [
    transaction({ id: 't1', merchantId: 'tunde-adeyemi', merchant: 'Tunde Adeyemi', category: 'Transfer', icon: 'i-send', when: 'Today, 9:14 AM', amount: -250.00, date: '2026-12-02', time: '9:14 AM', type: 'transfer' }),
    transaction({ id: 't2', merchantId: 'ledger-coffee', merchant: 'Ledger Coffee', category: 'Dining', icon: 'i-utensils', when: 'Yesterday, 7:42 PM', amount: -7.99, date: '2026-12-01', time: '7:42 PM' }),
    transaction({ id: 't3', merchantId: 'netflix', merchant: 'Netflix', category: 'Entertainment', icon: 'i-tv', when: 'Yesterday, 6:00 AM', amount: -15.49, date: '2026-12-01', time: '6:00 AM', type: 'subscription' }),
    transaction({ id: 't4', merchantId: 'northwind-refund', merchant: 'Northwind Refund', category: 'Income', icon: 'i-banknote', when: 'Nov 28, 11:20 AM', amount: 458.90, date: '2026-11-28', time: '11:20 AM' }),
    // Pending until it posts: not counted in Insights spending until then.
    transaction({ id: 't5', merchantId: 'ikedc', merchant: 'IKEDC', category: 'Utilities', icon: 'i-zap', when: 'Nov 26, 8:05 AM', amount: -62.40, date: '2026-11-26', time: '8:05 AM', status: 'pending', type: 'bill payment' }),
    transaction({ id: 't6', merchantId: 'chicken-republic', merchant: 'Chicken Republic', category: 'Dining', icon: 'i-utensils', when: 'Nov 22, 1:24 PM', amount: -12.75, date: '2026-11-22', time: '1:24 PM' }),
    transaction({ id: 't7', merchantId: 'bolt', merchant: 'Bolt', category: 'Transport', icon: 'i-car', when: 'Nov 20, 8:05 PM', amount: -18.40, date: '2026-11-20', time: '8:05 PM' }),
    transaction({ id: 't8', merchantId: 'spotify', merchant: 'Spotify', category: 'Entertainment', icon: 'i-tv', when: 'Nov 18, 5:30 AM', amount: -9.99, date: '2026-11-18', time: '5:30 AM', type: 'subscription' }),
    transaction({ id: 't9', merchantId: 'jumia', merchant: 'Jumia', category: 'Shopping', icon: 'i-shopping-bag', when: 'Nov 15, 3:12 PM', amount: -89.99, date: '2026-11-15', time: '3:12 PM' }),
    transaction({ id: 't10', merchantId: 'st-marys-clinic', merchant: "St. Mary's Clinic", category: 'Health', icon: 'i-heart-pulse', when: 'Nov 10, 11:00 AM', amount: -45.00, date: '2026-11-10', time: '11:00 AM' }),
    transaction({ id: 't11', merchantId: 'payroll', merchant: 'Monthly Salary', category: 'Income', icon: 'i-banknote', when: 'Nov 5, 9:00 AM', amount: 2850.00, date: '2026-11-05', time: '9:00 AM' }),
    transaction({ id: 't12', merchantId: 'netflix', merchant: 'Netflix', category: 'Entertainment', icon: 'i-tv', when: 'Nov 1, 6:00 AM', amount: -15.49, date: '2026-11-01', time: '6:00 AM', type: 'subscription' }),
    transaction({ id: 't13', merchantId: 'ikedc', merchant: 'IKEDC', category: 'Utilities', icon: 'i-zap', when: 'Oct 26, 8:05 AM', amount: -58.90, date: '2026-10-26', time: '8:05 AM', type: 'bill payment' }),
    transaction({ id: 't14', merchantId: 'quickmart', merchant: 'Quickmart Groceries', category: 'Groceries', icon: 'i-shopping-cart', when: 'Oct 24, 11:30 AM', amount: -61.20, date: '2026-10-24', time: '11:30 AM' }),
    transaction({ id: 't15', merchantId: 'spotify', merchant: 'Spotify', category: 'Entertainment', icon: 'i-tv', when: 'Oct 18, 5:30 AM', amount: -9.99, date: '2026-10-18', time: '5:30 AM', type: 'subscription' }),
    transaction({ id: 't16', merchantId: 'mtn-airtime', merchant: 'MTN Airtime', category: 'Airtime', icon: 'i-smartphone', when: 'Oct 14, 12:40 PM', amount: -10.00, date: '2026-10-14', time: '12:40 PM' }),
    transaction({ id: 't17', merchantId: 'netflix', merchant: 'Netflix', category: 'Entertainment', icon: 'i-tv', when: 'Oct 1, 6:00 AM', amount: -15.49, date: '2026-10-01', time: '6:00 AM', type: 'subscription' }),
    transaction({ id: 't18', merchantId: 'ikedc', merchant: 'IKEDC', category: 'Utilities', icon: 'i-zap', when: 'Sep 26, 8:05 AM', amount: -58.90, date: '2026-09-26', time: '8:05 AM', type: 'bill payment' }),
    transaction({ id: 't19', merchantId: 'spotify', merchant: 'Spotify', category: 'Entertainment', icon: 'i-tv', when: 'Sep 18, 5:30 AM', amount: -9.99, date: '2026-09-18', time: '5:30 AM', type: 'subscription' }),
    transaction({ id: 't20', merchantId: 'ikedc', merchant: 'IKEDC', category: 'Utilities', icon: 'i-zap', when: 'Aug 26, 8:05 AM', amount: -56.20, date: '2026-08-26', time: '8:05 AM', type: 'bill payment' }),
  ];

  // Anything recorded from the demo money flows lands at the top of the ledger.
  TRANSACTIONS.unshift(...readActivity());

  /* ---------- account-name resolution ----------
     Prototype rule: the last digit decides the outcome.
       0 → unresolved (no account found)
       9 → unavailable (name check failed, try again)
       anything else → resolved */
  function resolveAccount(bankId, account) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const last = account.slice(-1);
        if (last === '0') return resolve({ status: 'unresolved' });
        if (last === '9') return resolve({ status: 'unavailable' });
        const known = RECIPIENTS.find((r) => r.account === account && r.bank === bankId);
        const name = known ? known.name : NAMES[Number(last) % NAMES.length];
        resolve({ status: 'resolved', name });
      }, 1600);
    });
  }

  /* ---------- transfer draft (kept for the duration of the tab) ---------- */

  const DRAFT_KEY = 'tallo.transfer';
  function getDraft() {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || {}; } catch (e) { return {}; }
  }
  function setDraft(patch) {
    const next = { ...getDraft(), ...patch };
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    return next;
  }
  function clearDraft() { sessionStorage.removeItem(DRAFT_KEY); }

  /* ---------- clipboard and toast ---------- */

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function toast(title, message, { top = false } = {}) {
    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.className = 'app-toast';
      (document.querySelector('.app') || document.body).appendChild(host);
    }
    host.classList.toggle('app-toast--top', top);
    host.innerHTML =
      `<div class="ds-toast ds-toast--success" role="status">` +
      `<span class="ds-toast__icon">${icon('i-circle-check')}</span>` +
      `<div class="ds-toast__body"><span class="ds-toast__title"></span><span class="ds-toast__message"></span></div>` +
      `</div>`;
    host.querySelector('.ds-toast__title').textContent = title;
    host.querySelector('.ds-toast__message').textContent = message;
    clearTimeout(host._timer);
    clearTimeout(host._leaveTimer);
    const leaving = () => host.querySelector('.ds-toast')?.classList.add('is-leaving');
    host._timer = setTimeout(() => {
      leaving();
      // The toast slides and fades out, then the slot clears. Under reduced
      // motion it simply disappears.
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      host._leaveTimer = setTimeout(() => { host.innerHTML = ''; }, reduced ? 0 : 160);
    }, 3200);
  }

  /* ---------- device, authorization and transfer (mock) ----------
     Secure preview. Nothing here moves real money.
     - PIN 1234 is correct. Three incorrect PINs pause authorization for this session.
     - Biometrics always succeed (device check).
     - Outcome rule on the whole-dollar amount: ends in 7 → pending, ends in 9 → failed, otherwise success.
     - Processing latency is a fixed delay. It is never shown to the user as a countdown. */

  const savedPreferences = readSavedPreferences();
  const DEVICE = {
    biometricsEnabled: typeof savedPreferences.biometricEnabled === 'boolean' ? savedPreferences.biometricEnabled : true,
  };
  const AUTH = { pinLength: 4, mockPin: '1234', maxAttempts: 3, biometricMs: 1200 };
  const LATENCY_MS = 2400;
  const SESSION_ACTIVITY_KEY = 'tallo.session.lastActivity';
  const KEYS = { auth: 'tallo.auth', grant: 'tallo.grant', attempt: 'tallo.attempt', receipt: 'tallo.receipt' };

  const readJSON = (key) => { try { return JSON.parse(sessionStorage.getItem(key)) || null; } catch (e) { return null; } };
  const writeJSON = (key, value) => sessionStorage.setItem(key, JSON.stringify(value));
  const round2 = (n) => Math.round(n * 100) / 100;

  // Local-only failure used by the outcome rule. No bank is contacted.
  const MOCK_ERROR = {
    code: 'TRANSFER_NOT_COMPLETED',
    title: 'We couldn’t complete this transfer',
    message: 'No money was moved.',
    retryable: true,
  };

  // Transaction reference, e.g. TLO-7K2M-Q9WX34
  function makeReference() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const pick = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `TLO-${pick(4)}-${pick(6)}`;
  }

  // PIN attempts
  const pinState = () => readJSON(KEYS.auth) || { failures: 0 };
  const isPinLocked = () => pinState().failures >= AUTH.maxAttempts;
  function checkPin(pin) {
    if (isPinLocked()) return { ok: false, locked: true, attemptsLeft: 0 };
    if (pin === AUTH.mockPin) {
      sessionStorage.removeItem(KEYS.auth);
      return { ok: true, locked: false, attemptsLeft: AUTH.maxAttempts };
    }
    const failures = pinState().failures + 1;
    writeJSON(KEYS.auth, { failures });
    return { ok: false, locked: failures >= AUTH.maxAttempts, attemptsLeft: Math.max(0, AUTH.maxAttempts - failures) };
  }

  // Mock device biometric check
  function verifyBiometric() {
    return new Promise((resolve) => setTimeout(() => resolve({ ok: true }), AUTH.biometricMs));
  }

  // A one-time grant. Authorization hands it to processing, which consumes it.
  function grantAuthorization(draft) {
    sessionStorage.removeItem(KEYS.attempt);
    writeJSON(KEYS.grant, { amount: draft.amount, narration: draft.narration || '', recipient: draft.recipient });
  }
  function takeGrant() {
    const grant = readJSON(KEYS.grant);
    sessionStorage.removeItem(KEYS.grant);
    return grant;
  }

  const getAttempt = () => readJSON(KEYS.attempt);
  const getReceipt = () => readJSON(KEYS.receipt);

  function outcomeFor(amount) {
    const digit = Math.floor(amount) % 10;
    if (digit === 7) return 'pending';
    if (digit === 9) return 'failed';
    return 'success';
  }

  // Creates the single transfer for a grant
  function startTransfer(grant) {
    const amount = round2(grant.amount);
    const outcome = outcomeFor(amount);
    const attempt = {
      reference: makeReference(),
      status: 'processing',
      outcome,
      amount,
      fee: FEE,
      total: round2(amount + FEE),
      narration: grant.narration || '',
      recipient: grant.recipient,
      startedAt: Date.now(),
      error: outcome === 'failed' ? MOCK_ERROR : null,
    };
    writeJSON(KEYS.attempt, attempt);
    return attempt;
  }

  // Resolves the current attempt after the latency. Reloading resumes the same transfer; it never restarts it.
  function settleTransfer() {
    const attempt = getAttempt();
    if (!attempt) return Promise.resolve(null);
    if (attempt.status === 'settled') return Promise.resolve(getReceipt());
    const wait = Math.max(0, attempt.startedAt + LATENCY_MS - Date.now());
    return new Promise((resolve) => setTimeout(() => {
      const receipt = { ...attempt, status: attempt.outcome, settledAt: Date.now() };
      writeJSON(KEYS.receipt, receipt);
      writeJSON(KEYS.attempt, { ...attempt, status: 'settled' });
      if (attempt.outcome !== 'failed') {
        recordActivity({
          ref: attempt.reference,
          merchant: attempt.recipient.name,
          merchantId: String(attempt.recipient.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'transfer',
          category: 'Transfer',
          icon: 'i-send',
          amount: -attempt.total,
          type: 'transfer',
          status: attempt.outcome === 'pending' ? 'pending' : 'posted',
        });
      }
      resolve(receipt);
    }, wait));
  }

  // Mock status check. A pending transfer stays pending. Nothing is sent again.
  function checkStatus() {
    return new Promise((resolve) => setTimeout(() => {
      resolve({ status: (getReceipt() || {}).status, checkedAt: Date.now() });
    }, 900));
  }

  const dateTime = (ts) => new Date(ts).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  function configuredSessionTimeoutMs() {
    const minutes = Number(readSavedPreferences().sessionTimeoutMinutes);
    return ([1, 5, 10, 15].includes(minutes) ? minutes : 5) * 60 * 1000;
  }

  function readSessionActivity() {
    try { return Number(sessionStorage.getItem(SESSION_ACTIVITY_KEY)) || 0; } catch (error) { return 0; }
  }

  function writeSessionActivity(timestamp) {
    try { sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(timestamp)); } catch (error) { /* Continue while this page remains open if storage is unavailable. */ }
  }

  function clearSessionData(why) {
    try {
      [SESSION_ACTIVITY_KEY, DRAFT_KEY, 'tallo.bills.demoDraft', 'tallo.bills.demoResult', 'tallo.airtime.demoDraft', 'tallo.airtime.demoReceipt', 'tallo.signin.pinFailures', KEYS.auth, KEYS.grant, KEYS.attempt, KEYS.receipt].forEach((key) => sessionStorage.removeItem(key));
      if (why === 'signed-out') sessionStorage.removeItem('tallo.signin.identifier');
    } catch (error) { /* Continue to secure entry even if session storage is unavailable. */ }
  }

  function endSession(reason = 'timeout') {
    const why = reason === 'signed-out' ? 'signed-out' : 'timeout';
    clearSessionData(why);
    window.location.replace(`/screens/sign-in/index.html?reason=${why}`);
  }

  function startSessionGuard() {
    const pathname = window.location && window.location.pathname;
    if (!pathname || !pathname.startsWith('/screens/')) return;
    const publicPrefixes = [
      '/screens/welcome/', '/screens/sign-in/', '/screens/phone-registration/',
      '/screens/otp-verification/', '/screens/identity-verification/', '/screens/pin-setup/',
    ];
    if (publicPrefixes.some((prefix) => pathname.startsWith(prefix))) return;

    let redirecting = false;
    // On timeout the current screen is locked in place with an explanation and
    // a secure sign-in action, so the user sees why they were stopped. The
    // redirect to sign-in happens only when they choose to sign in again.
    const expire = () => {
      if (redirecting) return;
      redirecting = true;
      clearSessionData('timeout');
      if (window.TalloStates && typeof window.TalloStates.timeout === 'function') {
        window.TalloStates.timeout();
        return;
      }
      endSession('timeout');
    };
    const check = () => {
      if (redirecting) return;
      const last = readSessionActivity();
      if (!last) { writeSessionActivity(Date.now()); return; }
      if (Date.now() - last >= configuredSessionTimeoutMs()) expire();
    };
    const markActivity = () => {
      if (redirecting) return;
      const last = readSessionActivity();
      if (last && Date.now() - last >= configuredSessionTimeoutMs()) { expire(); return; }
      writeSessionActivity(Date.now());
    };

    check();
    if (redirecting) return;
    ['pointerdown', 'touchstart', 'keydown', 'scroll'].forEach((type) => {
      document.addEventListener(type, markActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    window.addEventListener('focus', check);
    window.setInterval(check, 15000);
  }

  window.Tallo = {
    ICON, money, moneySigned, icon, maskAccount, initials,
    USER, ACCOUNT, FEE, BANKS, RECIPIENTS, NAMES, TRANSACTIONS, toneFor,
    merchantLogo, merchantMark, recordActivity,
    resolveAccount, getDraft, setDraft, clearDraft,
    copyText, toast,
    DEVICE, AUTH, MOCK_ERROR, round2, dateTime, makeReference,
    pinState, isPinLocked, checkPin, verifyBiometric,
    grantAuthorization, takeGrant, getAttempt, getReceipt,
    startTransfer, settleTransfer, checkStatus, endSession,
  };

  startSessionGuard();
})();
