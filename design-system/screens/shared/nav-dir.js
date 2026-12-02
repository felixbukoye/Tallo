/* Tallo navigation direction — loaded synchronously in <head> so the direction
   attribute exists before the first paint and before the new page is captured
   by a cross-document view transition.

   Values:
     forward — a normal link that goes deeper into a flow (slides in from the right)
     back    — the browser back button, or a link labelled Back (slides in from the left)
     fade    — dashboard tabs and sibling sections (cross-fade only)

   The value is persisted in sessionStorage for the duration of one navigation,
   because the attribute set on the old page is not visible to the new one. */
(() => {
  'use strict';

  const root = document.documentElement;
  const KEY = 'tallo.nav.direction';

  function read() {
    try { return sessionStorage.getItem(KEY); } catch (error) { return null; }
  }
  function write(value) {
    try { sessionStorage.setItem(KEY, value); } catch (error) { /* Direction is cosmetic. */ }
  }

  // 1. Apply the direction chosen on the previous page, then clear it so a
  //    refresh or a direct visit animates as a plain forward entrance.
  const incoming = read();
  if (incoming) {
    root.dataset.nav = incoming;
    try { sessionStorage.removeItem(KEY); } catch (error) { /* Ignore. */ }
  }

  // 2. Record the direction of the navigation the user is starting.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
    let url;
    try { url = new URL(anchor.href, window.location.href); } catch (error) { return; }
    if (url.origin !== window.location.origin) return;

    const label = (anchor.getAttribute('aria-label') || '').toLowerCase();
    const isTab = anchor.hasAttribute('data-nav-fade')
      || Boolean(anchor.closest('.tabbar'))
      || anchor.classList.contains('tabbar__item');
    const isBack = anchor.hasAttribute('data-nav-back')
      || /back|previous|return/.test(label);

    const direction = isTab ? 'fade' : isBack ? 'back' : 'forward';
    root.dataset.nav = direction;
    write(direction);
  }, true);

  // 3. The browser back/forward button. Both the Navigation API and popstate
  //    are covered; whichever fires first wins and the other is a no-op.
  function markBack() {
    root.dataset.nav = 'back';
    write('back');
  }
  if (window.navigation && typeof window.navigation.addEventListener === 'function') {
    window.navigation.addEventListener('navigate', (event) => {
      if (event.navigationType === 'traverse') markBack();
    });
  }
  window.addEventListener('popstate', markBack);
})();
