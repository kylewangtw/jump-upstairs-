/* PWA：註冊 Service Worker、安裝按鈕（Android/桌面）、iOS 加入主畫面提示 */
(function () {
  'use strict';
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  var btn = document.getElementById('btnInstall');
  var hint = document.getElementById('iosHint');
  var offline = document.getElementById('offlineState');
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    if (btn && !standalone) btn.classList.remove('hidden');
  });
  if (btn) btn.addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; btn.classList.add('hidden'); });
  });
  window.addEventListener('appinstalled', function () { if (btn) btn.classList.add('hidden'); });
  if (hint && !standalone && /iphone|ipad|ipod/i.test(navigator.userAgent)) hint.classList.remove('hidden');
  if (offline && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(function () {
      offline.textContent = '✓ 已存到這個裝置，沒有網路也能玩';
      offline.classList.remove('hidden');
    }).catch(function () {});
  }
})();
