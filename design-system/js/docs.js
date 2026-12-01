/* Documentation behaviour: renders token-driven specimens and wires up the interactive demos.
   Every value shown is read from the live CSS custom properties, so the docs cannot drift from tokens.css. */
(() => {
  'use strict';

  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const token = (name) => cs.getPropertyValue(name).trim();

  /* ---------- Colour maths (WCAG 2.x relative luminance) ---------- */
  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const luminance = (rgb) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  const contrast = (a, b) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  /* ---------- Swatches ---------- */
  document.querySelectorAll('[data-swatches]').forEach((grid) => {
    const items = JSON.parse(grid.dataset.swatches);
    grid.innerHTML = items.map(([label, name]) => {
      const value = token(name);
      const shown = value.startsWith('#') ? value.toUpperCase() : value;
      return `<div class="swatch">
        <div class="swatch__chip" style="--sw: var(${name})"></div>
        <div class="swatch__meta">
          <div class="swatch__name">${label}</div>
          <div class="swatch__hex">${shown}</div>
          <div class="swatch__var">${name}</div>
        </div></div>`;
    }).join('');
  });

  /* ---------- Contrast audit ---------- */
  const PAIRS = [
    ['Primary text on canvas', '--color-text-primary', '--color-surface-canvas', 'text'],
    ['Primary text on white', '--color-text-primary', '--color-surface-default', 'text'],
    ['Secondary text on white', '--color-text-secondary', '--color-surface-default', 'text'],
    ['Secondary text on canvas', '--color-text-secondary-on-canvas', '--color-surface-canvas', 'text'],
    ['Tertiary text on white', '--color-text-tertiary', '--color-surface-default', 'text'],
    ['Decorative grey (#9CA3AF) as text', '--color-text-tertiary-decorative', '--color-surface-default', 'deco'],
    ['Inverse text on primary pink', '--color-text-inverse', '--color-pink-600', 'text'],
    ['Inverse text on pressed pink', '--color-text-inverse', '--color-pink-800', 'text'],
    ['Pink text on white (links, focus)', '--color-pink-600', '--color-surface-default', 'text'],
    ['Link text on canvas', '--color-text-link', '--color-surface-canvas', 'text'],
    ['Inverse text on destructive', '--color-text-inverse', '--color-error-500', 'text'],
    ['Gradient CTA label, coral end (≥ 20 px bold)', '--color-text-inverse', '--color-brand-coral', 'large'],
    ['Brand orange as a text background', '--color-text-inverse', '--color-brand-orange', 'deco'],
    ['Success text on white (incoming amounts)', '--color-financial-positive', '--color-surface-default', 'text'],
    ['Success text on success tint', '--color-success-600', '--color-success-50', 'text'],
    ['Success icon on white', '--color-success-500', '--color-surface-default', 'non'],
    ['Error text on error tint', '--color-error-600', '--color-error-50', 'text'],
    ['Error border on white', '--color-error-500', '--color-surface-default', 'non'],
    ['Warning text on warning tint', '--color-warning-600', '--color-warning-50', 'text'],
    ['Warning badge text on warning tint', '--color-warning-700', '--color-warning-50', 'text'],
    ['Primary text on warning fill', '--color-text-primary', '--color-warning-500', 'text'],
    ['Info text on info tint', '--color-info-600', '--color-info-50', 'text'],
    ['Control border on white (inputs)', '--color-border-control', '--color-surface-default', 'non'],
    ['Control border on canvas', '--color-border-control', '--color-surface-canvas', 'non'],
    ['Focus ring on white', '--color-border-focus', '--color-surface-default', 'non'],
    ['Default divider on white (decorative)', '--color-border-default', '--color-surface-default', 'deco'],
    ['Disabled label on disabled fill', '--color-interactive-disabled-text', '--color-interactive-disabled-fill', 'exempt']
  ];

  const table = document.querySelector('#contrast-table tbody');
  if (table) {
    const pill = (cls, text) => `<span class="doc-pill-result doc-pill-result--${cls}">${text}</span>`;
    table.innerHTML = PAIRS.map(([label, fgName, bgName, type]) => {
      const fg = token(fgName);
      const bg = token(bgName);
      const ratio = contrast(hexToRgb(fg), hexToRgb(bg));
      let req = '';
      let result = '';
      if (type === 'text') {
        req = '4.5 : 1';
        result = ratio >= 4.5 ? pill('pass', 'Pass AA') : ratio >= 3 ? pill('large', 'Large text only') : pill('fail', 'Fail');
      } else if (type === 'large') {
        req = '3 : 1 (large)';
        result = ratio >= 3 ? pill('large', 'Large text only') : pill('fail', 'Fail');
      } else if (type === 'non') {
        req = '3 : 1 (non-text)';
        result = ratio >= 3 ? pill('pass', 'Pass') : pill('fail', 'Fail');
      } else if (type === 'deco') {
        req = 'Decorative only';
        result = pill('info', 'Not for text / decoration');
      } else {
        req = 'Exempt';
        result = pill('info', 'Exempt (disabled)');
      }
      return `<tr>
        <td>${label}</td>
        <td><span class="doc-table__swatch" style="background:${fg}"></span><span class="doc-table__mono">${fg.toUpperCase()}</span></td>
        <td><span class="doc-table__swatch" style="background:${bg}"></span><span class="doc-table__mono">${bg.toUpperCase()}</span></td>
        <td class="mono"><strong>${ratio.toFixed(2)}:1</strong></td>
        <td>${req}</td>
        <td>${result}</td></tr>`;
    }).join('');
  }

  /* ---------- Type scale: fill computed specs ---------- */
  document.querySelectorAll('#type-scale .type-row[data-type]').forEach((row) => {
    const name = row.dataset.type;
    const size = token(`--type-${name}-size`);
    const line = token(`--type-${name}-line`);
    const weight = token(`--type-${name}-weight`);
    const tracking = token(`--type-${name}-tracking`);
    row.querySelector('.type-row__spec').textContent = `${size} / ${line} · ${weight} · ${tracking}`;
  });

  /* ---------- Spacing scale ---------- */
  const SPACING = [
    [4, 'Icon micro gaps, badge inner spacing'],
    [8, 'Icon ↔ label, stack-tight, chip gaps'],
    [12, 'Items in a group, list row gap, toast gap'],
    [16, 'Input padding, compact card padding, mobile gutter'],
    [20, 'Screen margin, card padding, button padding'],
    [24, 'Sheet padding, financial card padding, sticky action clearance'],
    [32, 'Between sections, top of hero blocks'],
    [40, 'Empty-state spacing, large section breaks'],
    [48, 'Page top and bottom padding'],
    [64, 'Tab bar height · scroll clearance above it']
  ];
  const spaceEl = document.getElementById('space-scale');
  if (spaceEl) {
    spaceEl.innerHTML = SPACING.map(([px, use]) => `
      <div class="space-row">
        <span class="space-row__token">--space-${px}</span>
        <span class="space-row__value">${px}px</span>
        <span class="space-row__bar" style="width:${px * 2.2}px"></span>
        <span class="space-row__use">${use}</span>
      </div>`).join('');
  }

  /* ---------- Radius scale ---------- */
  const RADII = [
    ['sm', '8', 'Tooltip, checkbox, chips inside cards'],
    ['md', '12', 'Text fields, PIN cells, segment thumb'],
    ['lg', '16', 'Buttons, cards, menus, toasts, alerts'],
    ['xl', '20', 'Summary tiles, embedded panels'],
    ['2xl', '24', 'Financial cards, bank cards, sheets, modals'],
    ['full', '999', 'Badges, switches, search, avatars, icon buttons']
  ];
  const radiusEl = document.getElementById('radius-scale');
  if (radiusEl) {
    radiusEl.innerHTML = RADII.map(([key, px, use]) => `
      <div class="radius-tile">
        <div class="radius-tile__box" style="border-radius: var(--radius-${key})"></div>
        <div><div style="font-weight:600;font-size:14px">radius-${key} · ${px}px</div>
        <div style="font-size:12.5px;color:var(--color-text-secondary);line-height:18px;margin-top:2px">${use}</div></div>
      </div>`).join('');
  }

  /* ---------- Icon library ---------- */
  const ICON_LIST = ['house', 'wallet', 'arrow-left-right', 'receipt', 'user-round', 'send', 'arrow-up-right', 'arrow-down-left', 'plus', 'search', 'bell', 'settings', 'eye', 'eye-off', 'chevron-left', 'chevron-right', 'chevron-down', 'x', 'check', 'circle-check', 'circle-x', 'circle-alert', 'triangle-alert', 'info', 'loader-circle', 'lock', 'shield-check', 'fingerprint', 'copy', 'landmark', 'credit-card', 'banknote', 'clock', 'shopping-bag', 'utensils', 'tv', 'car', 'zap', 'ellipsis', 'pencil', 'trash-2', 'snowflake', 'circle-help', 'sparkles', 'smartphone', 'calendar', 'chart-column', 'qr-code', 'scan-line', 'piggy-bank', 'repeat', 'share', 'filter'];
  const iconGrid = document.getElementById('icon-grid');
  if (iconGrid) {
    iconGrid.innerHTML = ICON_LIST.map((name) => `
      <div class="icon-cell">
        <svg class="ds-icon ds-icon--24" aria-hidden="true"><use href="icons/sprite.svg#i-${name}"/></svg>
        <span>${name}</span>
      </div>`).join('');
  }

  /* ---------- Interactive demos ---------- */

  // Segmented controls and underline tabs: single selection
  const singleSelect = (container, itemSelector, activeClass) => {
    container.addEventListener('click', (event) => {
      const item = event.target.closest(itemSelector);
      if (!item || item.disabled) return;
      container.querySelectorAll(itemSelector).forEach((el) => {
        const on = el === item;
        el.classList.toggle(activeClass, on);
        if (el.hasAttribute('aria-checked')) el.setAttribute('aria-checked', String(on));
        if (el.hasAttribute('aria-selected')) el.setAttribute('aria-selected', String(on));
      });
    });
  };
  document.querySelectorAll('[data-segmented]').forEach((el) => singleSelect(el, '.ds-segment', 'is-active'));
  document.querySelectorAll('[data-tabs]').forEach((el) => singleSelect(el, '.ds-tabs__tab', 'is-active'));

  // Tab bars: move aria-current with the active item
  document.querySelectorAll('[data-tabbar]').forEach((bar) => {
    bar.addEventListener('click', (event) => {
      const item = event.target.closest('.ds-tabbar__item');
      if (!item) return;
      bar.querySelectorAll('.ds-tabbar__item').forEach((el) => {
        const on = el === item;
        el.classList.toggle('is-active', on);
        if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
      });
    });
  });

  // Select / dropdown
  const trigger = document.querySelector('[data-select]');
  const menu = document.querySelector('[data-select-menu]');
  if (trigger && menu) {
    const setOpen = (open) => {
      menu.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      trigger.classList.toggle('is-open', open);
    };
    trigger.addEventListener('click', () => setOpen(menu.hidden));
    menu.querySelectorAll('[data-option]').forEach((option) => {
      option.addEventListener('click', () => {
        menu.querySelectorAll('[data-option]').forEach((el) => {
          const on = el === option;
          el.classList.toggle('is-selected', on);
          el.setAttribute('aria-selected', String(on));
          const check = el.querySelector('.ds-menu__check');
          if (on && !check) {
            el.insertAdjacentHTML('beforeend', '<svg class="ds-icon ds-icon--20 ds-menu__check" aria-hidden="true"><use href="icons/sprite.svg#i-check"/></svg>');
          } else if (!on && check) {
            check.remove();
          }
        });
        trigger.querySelector('.ds-select__value').textContent = option.textContent.trim();
        setOpen(false);
        trigger.focus();
      });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) setOpen(false);
    });
  }

  // Password show / hide
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      btn.querySelector('use').setAttribute('href', reveal ? 'icons/sprite.svg#i-eye-off' : 'icons/sprite.svg#i-eye');
    });
  });

  // Amount input: digits and one decimal point, two decimals max, formatted on blur
  const amount = document.getElementById('amt');
  if (amount) {
    const sanitize = (value) => value.replace(/[^0-9.]/g, '').replace(/^(\d*\.?\d{0,2}).*$/, '$1');
    const format = () => {
      const n = Number(amount.value || 0);
      amount.value = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    amount.addEventListener('input', () => { amount.value = sanitize(amount.value); });
    amount.addEventListener('blur', format);
    const max = document.querySelector('[data-max]');
    if (max) max.addEventListener('click', () => { amount.value = '5000'; format(); amount.focus(); });
  }

  // PIN: hidden input drives six cells
  const pinInput = document.getElementById('pin-input');
  const pinWrap = document.getElementById('pin-demo');
  if (pinInput && pinWrap) {
    const cells = Array.from(pinWrap.querySelectorAll('.ds-pin__cell'));
    const render = () => {
      const v = pinInput.value;
      const focused = document.activeElement === pinInput;
      cells.forEach((cell, i) => {
        cell.classList.toggle('is-filled', i < v.length);
        cell.classList.toggle('is-active', focused && i === v.length && v.length < 6);
        cell.classList.remove('is-error', 'is-success');
      });
    };
    pinWrap.addEventListener('click', () => pinInput.focus());
    pinInput.addEventListener('focus', render);
    pinInput.addEventListener('blur', () => cells.forEach((c) => c.classList.remove('is-active')));
    pinInput.addEventListener('input', () => {
      pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 6);
      render();
      if (pinInput.value.length === 6) {
        cells.forEach((c) => c.classList.add('is-success'));
        setTimeout(() => { pinInput.value = ''; render(); }, 1400);
      }
    });
  }

  // Payment method picker: single selection
  const paymentGroup = document.querySelector('[data-payment-group]');
  if (paymentGroup) {
    paymentGroup.addEventListener('click', (event) => {
      const item = event.target.closest('.ds-payment');
      if (!item || item.disabled) return;
      paymentGroup.querySelectorAll('.ds-payment').forEach((el) => {
        const on = el === item;
        el.classList.toggle('is-selected', on);
        el.setAttribute('aria-pressed', String(on));
        const radio = el.querySelector('.ds-radio');
        if (radio) radio.classList.toggle('is-selected', on);
      });
    });
  }

  // Sidebar: highlight the section in view
  const links = Array.from(document.querySelectorAll('.doc-nav a[href^="#s-"]'));
  if ('IntersectionObserver' in window && links.length) {
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.remove('is-current'));
        const link = byId.get(entry.target.id);
        if (link) link.classList.add('is-current');
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    document.querySelectorAll('section.doc-section').forEach((section) => observer.observe(section));
  }
})();
