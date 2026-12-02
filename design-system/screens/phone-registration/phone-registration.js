/* Phone registration — country picker, phone validation and hand-off to OTP.
   Plain ES module-free script; no dependencies. */
(() => {
  'use strict';

  /* ------------------------------------------------------------------
     Country data (starter set).
     dial: country calling code without "+".
     min / max: national significant number length (without trunk prefix).
     trunk: national trunk prefix that people often type ("0").
     prefix: optional regex the national number must match (mobile ranges).
     Verify lengths and ranges against a phone-number library before launch.
     ------------------------------------------------------------------ */
  const COUNTRIES = [
    { iso: 'AE', name: 'United Arab Emirates', dial: '971', min: 9,  max: 9,  trunk: '0', example: '50 123 4567' },
    { iso: 'AU', name: 'Australia',            dial: '61',  min: 9,  max: 9,  trunk: '0', example: '412 345 678' },
    { iso: 'BE', name: 'Belgium',              dial: '32',  min: 9,  max: 9,  trunk: '0', example: '470 12 34 56' },
    { iso: 'BR', name: 'Brazil',               dial: '55',  min: 10, max: 11, trunk: '0', example: '11 91234 5678' },
    { iso: 'CA', name: 'Canada',               dial: '1',   min: 10, max: 10, trunk: '',  example: '204 555 0123' },
    { iso: 'CM', name: 'Cameroon',             dial: '237', min: 9,  max: 9,  trunk: '',  example: '671 234 567' },
    { iso: 'CN', name: 'China',                dial: '86',  min: 11, max: 11, trunk: '0', example: '131 2345 6789' },
    { iso: 'DE', name: 'Germany',              dial: '49',  min: 10, max: 11, trunk: '0', example: '151 23456789' },
    { iso: 'EG', name: 'Egypt',                dial: '20',  min: 10, max: 10, trunk: '0', example: '10 1234 5678' },
    { iso: 'ES', name: 'Spain',                dial: '34',  min: 9,  max: 9,  trunk: '',  example: '612 345 678' },
    { iso: 'ET', name: 'Ethiopia',             dial: '251', min: 9,  max: 9,  trunk: '0', example: '91 123 4567' },
    { iso: 'FR', name: 'France',               dial: '33',  min: 9,  max: 9,  trunk: '0', example: '6 12 34 56 78' },
    { iso: 'GB', name: 'United Kingdom',       dial: '44',  min: 10, max: 10, trunk: '0', example: '7400 123456' },
    { iso: 'GH', name: 'Ghana',                dial: '233', min: 9,  max: 9,  trunk: '0', example: '24 123 4567' },
    { iso: 'ID', name: 'Indonesia',            dial: '62',  min: 9,  max: 12, trunk: '0', example: '812 3456 7890' },
    { iso: 'IE', name: 'Ireland',              dial: '353', min: 9,  max: 9,  trunk: '0', example: '85 123 4567' },
    { iso: 'IN', name: 'India',                dial: '91',  min: 10, max: 10, trunk: '0', example: '91234 56789' },
    { iso: 'IT', name: 'Italy',                dial: '39',  min: 9,  max: 10, trunk: '',  example: '312 345 6789' },
    { iso: 'JP', name: 'Japan',                dial: '81',  min: 10, max: 10, trunk: '0', example: '90 1234 5678' },
    { iso: 'KE', name: 'Kenya',                dial: '254', min: 9,  max: 9,  trunk: '0', example: '712 345 678' },
    { iso: 'MX', name: 'Mexico',               dial: '52',  min: 10, max: 10, trunk: '',  example: '55 1234 5678' },
    { iso: 'NG', name: 'Nigeria',              dial: '234', min: 10, max: 10, trunk: '0', example: '801 234 5678',
      prefix: /^[789]/, prefixMsg: 'Enter a Nigerian mobile number, such as 801 234 5678.' },
    { iso: 'NL', name: 'Netherlands',          dial: '31',  min: 9,  max: 9,  trunk: '0', example: '6 12345678' },
    { iso: 'PH', name: 'Philippines',          dial: '63',  min: 10, max: 10, trunk: '0', example: '917 123 4567' },
    { iso: 'PK', name: 'Pakistan',             dial: '92',  min: 10, max: 10, trunk: '0', example: '312 3456789' },
    { iso: 'RW', name: 'Rwanda',               dial: '250', min: 9,  max: 9,  trunk: '0', example: '788 123 456' },
    { iso: 'SA', name: 'Saudi Arabia',         dial: '966', min: 9,  max: 9,  trunk: '0', example: '50 123 4567' },
    { iso: 'SN', name: 'Senegal',              dial: '221', min: 9,  max: 9,  trunk: '',  example: '70 123 45 67' },
    { iso: 'TR', name: 'Türkiye',              dial: '90',  min: 10, max: 10, trunk: '0', example: '501 234 56 78' },
    { iso: 'TZ', name: 'Tanzania',             dial: '255', min: 9,  max: 9,  trunk: '0', example: '712 345 678' },
    { iso: 'UG', name: 'Uganda',               dial: '256', min: 9,  max: 9,  trunk: '0', example: '712 345 678' },
    { iso: 'US', name: 'United States',        dial: '1',   min: 10, max: 10, trunk: '',  example: '201 555 0123' },
    { iso: 'ZA', name: 'South Africa',         dial: '27',  min: 9,  max: 9,  trunk: '0', example: '71 234 5678' },
  ].sort((a, b) => a.name.localeCompare(b.name));

  const DEFAULT_ISO = 'NG';
  const DEFAULT_HINT = 'We’ll send a verification code to this number.';

  /* ------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const els = {
    form: $('phone-form'),
    trigger: $('cc-trigger'),
    flag: $('cc-flag'),
    value: $('cc-value'),
    phone: $('phone'),
    control: $('phone-control'),
    ok: $('phone-ok'),
    hint: $('phone-hint'),
    hintIcon: $('hint-icon'),
    hintText: $('hint-text'),
    cta: $('continue'),
    content: $('content'),
    scrim: $('cc-scrim'),
    sheet: $('cc-sheet'),
    close: $('cc-close'),
    search: $('cc-search'),
    list: $('cc-list'),
    empty: $('cc-empty'),
  };

  const state = {
    country: COUNTRIES.find((c) => c.iso === DEFAULT_ISO),
    touched: false,   // user has left the field
    submitted: false, // user has tried to continue
    focused: false,
    open: false,
    results: [],     // filtered countries currently listed
    active: 0,       // index into results
  };

  /* ---------- Phone helpers ---------- */

  // Strip everything but digits, then remove a pasted/typed country code or trunk "0".
  function normalise(raw, c) {
    let d = raw.replace(/\D/g, '');
    if (c.dial && d.length > c.max && d.startsWith(c.dial)) d = d.slice(c.dial.length);
    if (c.trunk && d.length === c.max + 1 && d.startsWith(c.trunk)) d = d.slice(c.trunk.length);
    return d;
  }

  // Returns { valid, tooLong, error } — error is a message when the number is invalid.
  function evaluate(c, d) {
    if (d.length > c.max) {
      return { valid: false, tooLong: true, error: `That’s too many digits. Enter ${c.max} digits.` };
    }
    if (!d) return { valid: false, error: 'Enter your phone number.' };
    if (d.length < c.min) {
      const msg = c.min === c.max ? `Enter all ${c.max} digits of your number.` : `Enter at least ${c.min} digits.`;
      return { valid: false, error: msg };
    }
    if (c.prefix && !c.prefix.test(d)) return { valid: false, error: c.prefixMsg };
    return { valid: true, error: null };
  }

  /* ---------- Render ---------- */

  function render() {
    const c = state.country;
    const d = normalise(els.phone.value, c);
    const r = evaluate(c, d);

    // Show errors on blur / continue, and immediately when there are too many digits.
    // While the user is still typing in the field, only "too long" is shown.
    const showError = !r.valid && (r.tooLong || state.submitted || (state.touched && !state.focused));

    els.control.classList.toggle('is-error', showError);
    els.phone.setAttribute('aria-invalid', showError ? 'true' : 'false');
    els.ok.hidden = !r.valid;
    els.hint.classList.toggle('ds-field__hint--error', showError);
    els.hintIcon.hidden = !showError;
    els.hintText.textContent = showError ? r.error : DEFAULT_HINT;
    els.cta.disabled = !r.valid;
    return r;
  }

  function applyCountry(c) {
    state.country = c;
    els.flag.textContent = flagFor(c.iso);
    els.value.textContent = `+${c.dial}`;
    els.trigger.setAttribute('aria-label', `Country code, ${c.name} +${c.dial}. Change`);
    els.phone.placeholder = c.example;
    els.phone.value = normalise(els.phone.value, c);
    render();
  }

  // Regional-indicator flag emoji from an ISO 3166 code
  function flagFor(iso) {
    return String.fromCodePoint(...[...iso].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
  }

  /* ---------- Phone input ---------- */

  els.phone.addEventListener('input', () => {
    const raw = els.phone.value;
    const d = normalise(raw, state.country);
    // Only rewrite the field when normalisation changed it (paste of +234…, stray characters)
    if (d !== raw) els.phone.value = d;
    render();
  });

  els.phone.addEventListener('focus', () => { state.focused = true; render(); });
  els.phone.addEventListener('blur', () => { state.focused = false; state.touched = true; render(); });

  // One submit path for the form submit event and for Enter in the field.
  // Enter is handled here because implicit submission does nothing while the default button is disabled.
  function attemptSubmit() {
    state.submitted = true;
    const r = render();
    if (!r.valid) {
      els.phone.focus();
      return;
    }
    const digits = normalise(els.phone.value, state.country);
    const e164 = `+${state.country.dial}${digits}`;
    window.location.href = `../otp-verification/index.html?phone=${encodeURIComponent(e164)}&iso=${state.country.iso}&dial=${state.country.dial}`;
  }

  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    attemptSubmit();
  });

  els.phone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); attemptSubmit(); }
  });

  /* ---------- Country sheet ---------- */

  function matches(c, query) {
    if (!query) return true;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    return c.name.toLowerCase().includes(q)
      || c.iso.toLowerCase() === q
      || (digits && c.dial.startsWith(digits));
  }

  function renderList(query) {
    state.results = COUNTRIES.filter((c) => matches(c, query));
    const selectedIndex = state.results.indexOf(state.country);
    state.active = query ? 0 : Math.max(0, selectedIndex);

    els.list.innerHTML = '';
    state.results.forEach((c, i) => {
      const li = document.createElement('li');
      li.className = 'prg-opt';
      li.id = `cc-opt-${c.iso}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(c === state.country));
      li.dataset.index = String(i);
      li.innerHTML = `
        <span class="prg-opt__flag" aria-hidden="true"></span>
        <span class="prg-opt__name"></span>
        <span class="prg-opt__dial"></span>
        <svg class="ds-icon ds-icon--20 prg-opt__check" aria-hidden="true"><use href="../../icons/sprite.svg#i-check"/></svg>`;
      li.querySelector('.prg-opt__flag').textContent = flagFor(c.iso);
      li.querySelector('.prg-opt__name').textContent = c.name;
      li.querySelector('.prg-opt__dial').textContent = `+${c.dial}`;
      li.addEventListener('click', () => choose(i));
      els.list.appendChild(li);
    });

    els.empty.hidden = state.results.length > 0;
    if (!state.results.length) {
      els.empty.textContent = '';
      const card = document.createElement('div');
      card.className = 'prg-empty';
      card.innerHTML = `
        <span class="prg-empty__icon" aria-hidden="true"><svg class="ds-icon ds-icon--24"><use href="../../icons/sprite.svg#i-globe"/></svg></span>
        <h3 class="prg-empty__title">No countries found</h3>
        <p class="prg-empty__copy"></p>
        <button class="ds-btn ds-btn--secondary ds-btn--sm" type="button">Clear search</button>`;
      card.querySelector('.prg-empty__copy').textContent = `Nothing in this sample list matches “${query.trim()}”. Try a country name or a dialling code like +44.`;
      card.querySelector('button').addEventListener('click', () => {
        els.search.value = '';
        renderList('');
        els.search.focus();
      });
      els.empty.appendChild(card);
    }
    setActive(state.active, false);
  }

  function setActive(index, scroll = true) {
    if (!state.results.length) {
      els.search.setAttribute('aria-activedescendant', '');
      return;
    }
    state.active = (index + state.results.length) % state.results.length;
    const items = els.list.children;
    for (let i = 0; i < items.length; i++) items[i].classList.toggle('is-active', i === state.active);
    const activeEl = items[state.active];
    els.search.setAttribute('aria-activedescendant', activeEl.id);
    if (scroll) activeEl.scrollIntoView({ block: 'nearest' });
  }

  function choose(index) {
    const c = state.results[index];
    if (!c) return;
    applyCountry(c);
    closeSheet();
  }

  function openSheet() {
    state.open = true;
    els.search.value = '';
    renderList('');
    els.scrim.hidden = false;
    els.sheet.hidden = false;
    els.content.inert = true;
    els.trigger.setAttribute('aria-expanded', 'true');
    // Bring the current selection into view
    const selected = els.list.querySelector('[aria-selected="true"]');
    if (selected) selected.scrollIntoView({ block: 'center' });
    els.search.focus();
  }

  function closeSheet() {
    state.open = false;
    els.sheet.hidden = true;
    els.scrim.hidden = true;
    els.content.inert = false;
    els.trigger.setAttribute('aria-expanded', 'false');
    els.trigger.focus();
  }

  els.trigger.addEventListener('click', openSheet);
  els.close.addEventListener('click', closeSheet);
  els.scrim.addEventListener('click', closeSheet);

  els.search.addEventListener('input', () => {
    renderList(els.search.value);
  });

  els.search.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(state.active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(state.active - 1); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(state.results.length - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(state.active); }
  });

  // Keep Tab inside the sheet, and let Escape close it
  els.sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const focusables = [els.search, els.close];
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- Init ---------- */
  // Prefill when returning from verification ("Edit phone number")
  (function prefill() {
    const params = new URLSearchParams(window.location.search);
    const e164Digits = (params.get('phone') || '').replace(/\D/g, '');
    const isoMatch = COUNTRIES.find((c) => c.iso === params.get('iso'));
    const dialMatch = COUNTRIES
      .filter((c) => e164Digits.startsWith(c.dial))
      .sort((a, b) => b.dial.length - a.dial.length)[0];
    const match = isoMatch && e164Digits.startsWith(isoMatch.dial) ? isoMatch : dialMatch;
    if (!match) { applyCountry(state.country); return; }
    state.country = match;
    els.phone.value = e164Digits.slice(match.dial.length);
    applyCountry(match);
  })();
})();
