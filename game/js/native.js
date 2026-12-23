'use strict';
/* The bridge to the phone. In a plain browser every line here does nothing. Inside Capacitor it uses the plugins named in package.json.
   Nothing in the game knows about Capacitor except through this file. */
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const P = C.Plugins || {};
  window.NativeApp = {
    /* ms is a number, or a pattern like [12, 60, 18] = on, off, on */
    buzz(ms) {
      if (!P.Haptics) return false;
      const list = Array.isArray(ms) ? ms : [ms];
      let at = 0;
      list.forEach((n, i) => {
        if (i % 2 === 0) setTimeout(() => P.Haptics.vibrate({ duration: Math.max(1, n) }).catch(() => {}), at);
        at += n;
      });
      return true;
    },
  };
  if (P.App)
    P.App.addListener('backButton', () => {
      if (!(window.appBack && window.appBack())) P.App.minimizeApp();
    });
})();
