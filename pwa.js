(() => {
  'use strict';
  let installPrompt = null;
  let installed = false;
  const isApp = () => installed || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    updateButton();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
    updateButton();
    document.getElementById('install-help')?.close();
    if (typeof window.toast === 'function') window.toast('홈 화면에 유럽여행 앱을 추가했어요.');
  });
  function updateButton() {
    const button = document.getElementById('install-app');
    if (button) button.hidden = isApp();
  }
  function showHelp() {
    let dialog = document.getElementById('install-help');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'install-help';
      dialog.className = 'pwa-dialog';
      dialog.setAttribute('aria-labelledby', 'install-help-title');
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      dialog.innerHTML = `<button class="pwa-close" type="button" aria-label="설치 안내 닫기">×</button><img class="pwa-logo" src="/assets/icons/icon-192.png" alt=""><h2 id="install-help-title">우리 여행, 홈 화면에.</h2><p>아이콘을 눌러 일정과 지도를 바로 열어요.</p>${isIOS ? '<ol><li>Safari에서 이 사이트를 열어요.</li><li><b>공유</b> → <b>홈 화면에 추가</b>를 눌러요.</li><li>이름을 확인하고 <b>추가</b>를 눌러요.</li></ol>' : '<ol><li><b>Chrome</b>에서 이 사이트를 열고 로그인해요.</li><li>오른쪽 위 <b>⋮</b> → <b>홈 화면에 추가</b>를 눌러요.</li><li><b>설치</b> 또는 <b>앱 설치</b>를 선택해요.</li></ol>'}<p class="pwa-hint">설치가 바로 나타나지 않으면 일정 메뉴를 한 번 누르고 잠시 후 다시 확인해 주세요. 카카오톡·ChatGPT 안에서 열었다면 Chrome으로 열어 주세요.</p><button class="pwa-done" type="button">알겠어요</button>`;
      document.body.append(dialog);
      dialog.querySelector('.pwa-close').onclick = () => dialog.close();
      dialog.querySelector('.pwa-done').onclick = () => dialog.close();
      dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
    }
    if (!dialog.open) dialog.showModal();
  }
  async function install() {
    if (isApp()) return;
    if (!installPrompt) { showHelp(); return; }
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch { showHelp(); }
    updateButton();
  }
  function init() {
    document.getElementById('install-app')?.addEventListener('click', install);
    updateButton();
    window.matchMedia('(display-mode: standalone)').addEventListener('change', updateButton);
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    }
    const view = new URLSearchParams(window.location.search).get('view');
    if (['days', 'map', 'prepare'].includes(view) && typeof window.go === 'function') window.go(view);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
