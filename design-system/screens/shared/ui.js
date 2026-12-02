/* Shared Tallo overlays: accessible bottom sheets and confirmation dialogs. */
(() => {
  'use strict';

  let activeOverlay = null;

  const create = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  function getContainer() {
    return document.querySelector('.app')
      || document.querySelector('.prg')
      || document.querySelector('.signin')
      || document.body;
  }

  function icon(name, size = 20) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('ds-icon', `ds-icon--${size}`);
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `/icons/sprite.svg#${name}`);
    svg.appendChild(use);
    return svg;
  }

  function focusables(panel) {
    return [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element.getClientRects().length > 0);
  }

  /* Drag-to-dismiss for bottom sheets. Uses Pointer Events and only engages
     when the gesture clearly starts downward on the grabber or header, so
     scrolling inside the sheet is never hijacked. Movement is applied with a
     transform (no layout), and releasing early springs back on the token. */
  function enableDragDismiss(panel, overlay, close) {
    const handle = panel.querySelector('.tallo-sheet__grabber, .tallo-sheet__header');
    if (!handle || !window.PointerEvent) return;
    handle.style.touchAction = 'none';
    handle.style.cursor = 'grab';
    const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let startY = 0;
    let startX = 0;
    let dy = 0;
    let dragging = false;
    let decided = false;

    const reset = (animate) => {
      panel.style.transition = animate && !reduce() ? 'transform var(--motion-duration-base) var(--motion-easing-standard)' : 'none';
      panel.style.transform = '';
      if (animate) window.setTimeout(() => { panel.style.transition = ''; }, 220);
      else panel.style.transition = '';
    };

    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      startY = event.clientY;
      startX = event.clientX;
      dy = 0;
      decided = false;
      dragging = true;
      handle.style.cursor = 'grabbing';
    });

    handle.addEventListener('pointermove', (event) => {
      if (!dragging || event.pointerId === undefined) return;
      const moveY = event.clientY - startY;
      const moveX = event.clientX - startX;
      if (!decided) {
        // Ignore sideways and upward intent; only downward past 6 px counts.
        if (Math.abs(moveX) > Math.abs(moveY)) { dragging = false; return; }
        if (moveY < 6) return;
        decided = true;
        panel.style.transition = 'none';
        handle.setPointerCapture?.(event.pointerId);
      }
      // Rubber-band after 120 px so the sheet slows rather than detaching.
      dy = moveY > 120 ? 120 + (moveY - 120) * 0.35 : moveY;
      panel.style.transform = `translateY(${dy}px)`;
      overlay.style.setProperty('--drag-progress', String(Math.min(dy / 240, 1)));
    });

    const finish = () => {
      if (!dragging) return;
      dragging = false;
      handle.style.cursor = 'grab';
      const dismiss = decided && dy > 110;
      if (dismiss) {
        panel.style.transition = 'none';
        panel.style.transform = '';
        overlay.style.setProperty('--drag-progress', '0');
        close(false);
      } else {
        reset(decided);
      }
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('lostpointercapture', finish);
  }

  function mountOverlay(kind, panel, opener, { restore = true, onClose } = {}) {
    if (activeOverlay) activeOverlay.close(false);
    const overlay = create('div', `tallo-overlay tallo-overlay--${kind}`);
    const scrim = create('button', 'tallo-overlay__scrim');
    scrim.type = 'button';
    scrim.setAttribute('aria-label', 'Dismiss dialog');
    overlay.append(scrim, panel);
    let closing = false;
    const close = (result = false) => {
      if (!overlay.isConnected || closing) return;
      closing = true;
      // Exit runs on the same tokens as the entrance: 120 ms, decelerating
      // away. Focus is restored immediately so keyboard users are never stuck.
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) overlay.remove();
      else {
        overlay.classList.add('is-leaving');
        window.setTimeout(() => overlay.remove(), 140);
      }
      if (activeOverlay && activeOverlay.overlay === overlay) activeOverlay = null;
      if (restore && opener && typeof opener.focus === 'function') opener.focus();
      if (onClose) onClose(result);
      return result;
    };
    scrim.addEventListener('click', () => close(false));
    overlay.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables(panel);
      if (!items.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault();
        items[0].focus();
      }
    });
    // Sheets can be dragged down to dismiss. The grabber is the handle; taps
    // still close the sheet, and a drag past a short threshold dismisses it.
    if (kind === 'sheet') enableDragDismiss(panel, overlay, close);
    getContainer().appendChild(overlay);
    activeOverlay = { overlay, panel, close };
    requestAnimationFrame(() => {
      const target = panel.querySelector('[autofocus]') || focusables(panel)[0] || panel;
      target.focus();
    });
    return { overlay, panel, close };
  }

  function setBody(panel, content) {
    if (!content) return;
    if (content instanceof Node) panel.appendChild(content);
    else {
      const template = document.createElement('template');
      template.innerHTML = String(content);
      panel.appendChild(template.content.cloneNode(true));
    }
  }

  function openSheet({ title, eyebrow = '', description = '', iconName = '', content, opener = document.activeElement, closeLabel = 'Close', onClose } = {}) {
    const id = `tallo-sheet-${Math.random().toString(36).slice(2, 8)}`;
    const panel = create('section', 'tallo-sheet');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', `${id}-title`);
    panel.tabIndex = -1;

    const grabber = create('span', 'tallo-sheet__grabber');
    grabber.setAttribute('aria-hidden', 'true');
    const header = create('header', 'tallo-sheet__header');
    const heading = create('div', 'tallo-sheet__heading');
    const label = eyebrow ? create('p', 'tallo-sheet__eyebrow', eyebrow) : null;
    const titleNode = create('h2', 'tallo-sheet__title', title || 'Details');
    titleNode.id = `${id}-title`;
    if (iconName) {
      const mark = create('span', 'tallo-sheet__icon');
      mark.appendChild(icon(iconName, 20));
      heading.append(...[label, mark, titleNode].filter(Boolean));
    } else {
      heading.append(...[label, titleNode].filter(Boolean));
    }
    const closeButton = create('button', 'ds-btn ds-btn--icon ds-btn--ghost');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', closeLabel);
    closeButton.appendChild(icon('i-x', 20));
    header.append(heading, closeButton);
    panel.append(grabber, header);
    if (description) panel.appendChild(create('p', 'tallo-sheet__description', description));
    const body = create('div', 'tallo-sheet__body');
    setBody(body, content);
    panel.appendChild(body);

    const overlayApi = mountOverlay('sheet', panel, opener, { onClose });
    closeButton.addEventListener('click', () => overlayApi.close(false));
    return { ...overlayApi, body };
  }

  function confirm({
    title = 'Are you sure?',
    message = '',
    details = [],
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    iconName = 'i-triangle-alert',
    destructive = true,
    opener = document.activeElement,
  } = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const settle = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const panel = create('section', 'tallo-confirm');
      panel.setAttribute('role', 'alertdialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', `tallo-confirm-${Date.now()}-title`);
      panel.tabIndex = -1;
      const id = panel.getAttribute('aria-labelledby');
      const symbol = create('span', 'tallo-confirm__icon');
      symbol.appendChild(icon(iconName, 24));
      symbol.setAttribute('aria-hidden', 'true');
      const titleNode = create('h2', 'tallo-confirm__title', title);
      titleNode.id = id;
      const copy = create('p', 'tallo-confirm__copy', message);
      const detailsList = create('dl', 'tallo-confirm__details');
      (details || []).forEach(([labelText, valueText]) => {
        const row = create('div', 'tallo-confirm__detail');
        row.append(create('dt', '', labelText), create('dd', '', valueText));
        detailsList.appendChild(row);
      });
      if (!details || !details.length) detailsList.hidden = true;
      const actions = create('div', 'tallo-confirm__actions');
      const cancel = create('button', 'ds-btn ds-btn--secondary ds-btn--block', cancelLabel);
      cancel.type = 'button';
      const approve = create('button', `ds-btn ${destructive ? 'ds-btn--destructive' : 'ds-btn--primary'} ds-btn--block`, confirmLabel);
      approve.type = 'button';
      actions.append(cancel, approve);
      panel.append(symbol, titleNode, copy, detailsList, actions);

      const overlayApi = mountOverlay('confirm', panel, opener, { onClose: settle });
      cancel.addEventListener('click', () => overlayApi.close(false));
      approve.addEventListener('click', () => overlayApi.close(true));
    });
  }

  const SKELETONS = {
    home: { label: 'Loading Home', markup: '<div class="tallo-skeleton__hero"></div><div class="tallo-skeleton__actions"><i></i><i></i><i></i><i></i></div><div class="tallo-skeleton__line"></div><div class="tallo-skeleton__row"></div><div class="tallo-skeleton__row"></div>' },
    transactions: { label: 'Loading transactions', markup: '<div class="tallo-skeleton__row"></div><div class="tallo-skeleton__row"></div><div class="tallo-skeleton__row"></div>' },
    insights: { label: 'Loading Insights', markup: '<div class="tallo-skeleton__summary"></div><div class="tallo-skeleton__chart"></div><div class="tallo-skeleton__row"></div><div class="tallo-skeleton__row"></div>' },
    notifications: { label: 'Loading notifications', markup: '<div class="tallo-skeleton__notification"></div><div class="tallo-skeleton__notification"></div><div class="tallo-skeleton__notification"></div>' },
    tali: { label: 'Loading Tali conversation', markup: '<div class="tallo-skeleton__bubble"></div><div class="tallo-skeleton__bubble tallo-skeleton__bubble--user"></div><div class="tallo-skeleton__bubble"></div>' },
  };

  function skeleton(kind = 'transactions') {
    const config = SKELETONS[kind] || SKELETONS.transactions;
    const wrapper = create('div', `tallo-skeleton tallo-skeleton--${kind}`);
    wrapper.setAttribute('aria-busy', 'true');
    wrapper.setAttribute('role', 'status');
    wrapper.setAttribute('aria-label', config.label);
    wrapper.innerHTML = config.markup;
    return wrapper;
  }

  function showNetworkBanner({ message = 'You’re offline. Some information may be out of date.', retryLabel = 'Retry', onRetry, onDismiss = true } = {}) {
    const container = getContainer();
    const old = container.querySelector('.tallo-network-banner');
    if (old) old.remove();
    const banner = create('div', 'tallo-network-banner');
    banner.setAttribute('role', 'status');
    banner.appendChild(icon('i-triangle-alert', 20));
    banner.lastElementChild.classList.add('tallo-network-banner__icon');
    banner.appendChild(create('p', 'tallo-network-banner__copy', message));
    if (onRetry) {
      const retry = create('button', 'tallo-network-banner__retry', retryLabel);
      retry.type = 'button';
      retry.addEventListener('click', async () => {
        retry.disabled = true;
        retry.classList.add('is-loading');
        retry.textContent = 'Retrying…';
        try {
          const ok = await onRetry();
          if (ok !== false) banner.remove();
          else { retry.disabled = false; retry.classList.remove('is-loading'); retry.textContent = retryLabel; }
        } catch (error) {
          retry.disabled = false;
          retry.classList.remove('is-loading');
          retry.textContent = retryLabel;
        }
      });
      banner.appendChild(retry);
    }
    if (onDismiss) {
      const close = create('button', 'tallo-network-banner__close');
      close.type = 'button';
      close.setAttribute('aria-label', 'Dismiss network notice');
      close.appendChild(icon('i-x', 16));
      close.addEventListener('click', () => banner.remove());
      banner.appendChild(close);
    }
    container.appendChild(banner);
    return banner;
  }

  function emptyState({ title = 'Nothing to show yet', message = '', iconName = 'i-receipt', actionLabel = '', onAction } = {}) {
    const card = create('section', 'tallo-empty-state');
    card.setAttribute('aria-label', title);
    const mark = create('span', 'tallo-empty-state__icon');
    mark.appendChild(icon(iconName, 24));
    const heading = create('h2', 'tallo-empty-state__title', title);
    const copy = create('p', 'tallo-empty-state__copy', message);
    card.append(mark, heading, copy);
    if (actionLabel && onAction) {
      const action = create('button', 'ds-btn ds-btn--secondary ds-btn--sm', actionLabel);
      action.type = 'button';
      action.addEventListener('click', onAction);
      card.appendChild(action);
    }
    return card;
  }

  function showError({ title = 'Something went wrong', message = 'We couldn’t complete that action. Please try again.', retryLabel = 'Try again', onRetry, returnLabel = '', onReturn } = {}) {
    const card = create('section', 'tallo-error-state');
    card.setAttribute('role', 'alert');
    const mark = create('span', 'tallo-error-state__icon');
    mark.appendChild(icon('i-circle-alert', 24));
    const heading = create('h2', 'tallo-error-state__title', title);
    const copy = create('p', 'tallo-error-state__copy', message);
    const actions = create('div', 'tallo-error-state__actions');
    if (onRetry) {
      const retry = create('button', 'ds-btn ds-btn--primary ds-btn--sm');
      retry.type = 'button';
      // Same contract as every other loading button: label hidden, ring in the
      // same slot, so the width and the surrounding layout never shift.
      const label = create('span', 'ds-btn__label', retryLabel);
      const spinner = create('span', 'ds-spinner');
      spinner.setAttribute('aria-hidden', 'true');
      retry.append(label, spinner);
      retry.addEventListener('click', async () => {
        if (retry.getAttribute('aria-busy') === 'true') return;
        retry.setAttribute('aria-busy', 'true');
        retry.classList.add('is-loading');
        label.textContent = 'Retrying…';
        let ok = false;
        try { ok = await onRetry(); } catch (error) { ok = false; }
        if (ok !== true) {
          retry.removeAttribute('aria-busy');
          retry.classList.remove('is-loading');
          label.textContent = retryLabel;
        }
      });
      actions.appendChild(retry);
    }
    if (onReturn && returnLabel) {
      const back = create('button', 'ds-btn ds-btn--secondary ds-btn--sm', returnLabel);
      back.type = 'button';
      back.addEventListener('click', onReturn);
      actions.appendChild(back);
    }
    card.append(mark, heading, copy, actions);
    return card;
  }

  window.TalloUI = { openSheet, confirm, showError, showNetworkBanner, skeleton, emptyState };
})();
