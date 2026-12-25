// Injected into bundled app pages by scripts/sync-www.mjs (app copy only,
// the website itself is unchanged).
// 1) Staff Login opens the live web admin in the system browser: Super Admin /
//    Admin publish changes there, never inside the app.
// 2) When the app returns to the foreground, re-fetch published CMS content
//    and news posts from the live backend so web-published changes appear
//    without an app update. (cms.js already fetches live on every page load;
//    this covers the app being resumed on an already-open page.)
(function () {
  var ADMIN_URL = "https://aesempowers-website.amplify.app/admin.html";
  document.querySelectorAll("a.staff-login-footer").forEach(function (a) {
    a.href = ADMIN_URL;
    a.addEventListener("click", function (e) {
      var browser = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
      if (browser) { e.preventDefault(); browser.open({ url: ADMIN_URL }); }
      // otherwise target="_blank" (set by sync) opens the system browser
    });
  });

  var last = Date.now();
  function refresh() {
    if (Date.now() - last < 30000) return; // throttle resume bursts
    last = Date.now();
    if (window.AES_CMS && typeof window.AES_CMS.refresh === "function") window.AES_CMS.refresh();
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") refresh();
  });
  window.addEventListener("pageshow", function (e) { if (e.persisted) refresh(); });
  document.addEventListener("resume", refresh, false); // Capacitor/Cordova event
})();
