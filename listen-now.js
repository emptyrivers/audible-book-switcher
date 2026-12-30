// Audible's "Listen now" buttons open the player in a small pop-up window.
// Open it in the current tab instead. This has to run in the page's own context
// (see "world" in manifest.json) to replace the window.open the page calls.
(function () {
  'use strict';
  const originalOpen = window.open;

  window.open = function (url, ...rest) {
    let target = null;
    try { target = new URL(url, location.href); } catch (e) { /* not a usable address */ }
    if (target && target.origin === location.origin && /^\/webplayer\/?$/.test(target.pathname)) {
      location.assign(target.href);
      return window;
    }
    return originalOpen.call(window, url, ...rest);
  };
})();
