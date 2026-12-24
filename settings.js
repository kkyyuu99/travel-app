(() => {
  'use strict';

  const STORAGE_KEY = 'travel-settings-v1';
  const LEGACY_FONT_KEY = 'travel-font-size-v1';
  const MAIN_STATE_KEY = 'europe-family-40d-2027-v1';
  const REM_KEY = 'europe-2027-remaining-tasks-v1';
  const PREP_KEY = 'europe-2027-prep-tasks-v1';

  const FONT_STEPS = [
    { id: 'xs',  label: '아주 작게', scale: '80%' },
    { id: 'sm',  label: '작게',     scale: '90%' },
    { id: 'md',  label: '보통',     scale: '100%' },
    { id: 'lg',  label: '크게',     scale: '113%' },
    { id: 'xl',  label: '아주 크게', scale: '125%' },
    { id: 'xxl', label: '최대',     scale: '140%' }
  ];
  const FONT_IDS = FONT_STEPS.map(s => s.id);
  const THEMES = [
    { id: 'light',  label: '밝게' },
    { id: 'dark',   label: '어둡게' },
    { id: 'system', label: '시스템' }
  ];
  const LINE_HEIGHTS = [
    { id: 'compact', label: '좁게' },
    { id: 'normal',  label: '보통' },
    { id: 'relaxed', label: '넓게' }
  ];
  const WIDTHS = [
    { id: 'narrow', label: '좁게' },
    { id: 'normal', label: '보통' },
    { id: 'wide',   label: '넓게' }
  ];
  const PHOTOS = [
    { id: 'show', label: '표시' },
    { id: 'hide', label: '숨기기' }
  ];

  const DEFAULTS = {
    v: 1,
    font: 'md',
    theme: 'light',
    lineHeight: 'normal',
    width: 'normal',
    photos: 'show',
    motion: null // null = follow prefers-reduced-motion
  };

  const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const motionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function sanitize(raw) {
    const out = { ...DEFAULTS };
    if (!raw || typeof raw !== 'object') return out;
    if (FONT_IDS.includes(raw.font)) out.font = raw.font;
    if (['light', 'dark', 'system'].includes(raw.theme)) out.theme = raw.theme;
    if (['compact', 'normal', 'relaxed'].includes(raw.lineHeight)) out.lineHeight = raw.lineHeight;
    if (['narrow', 'normal', 'wide'].includes(raw.width)) out.width = raw.width;
    if (['show', 'hide'].includes(raw.photos)) out.photos = raw.photos;
    if (typeof raw.motion === 'boolean') out.motion = raw.motion;
    else out.motion = null;
    return out;
  }

  function loadSettings() {
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (existing) return sanitize(JSON.parse(existing));
    } catch {}

    // Migrate from v32 keys if travel-settings-v1 does not exist yet
    const migrated = { ...DEFAULTS };
    try {
      const legacyFont = localStorage.getItem(LEGACY_FONT_KEY);
      if (FONT_IDS.includes(legacyFont)) migrated.font = legacyFont;
    } catch {}
    try {
      const mainState = JSON.parse(localStorage.getItem(MAIN_STATE_KEY) || 'null');
      if (mainState && mainState.settings && mainState.settings.theme === 'dark') {
        migrated.theme = 'dark';
      }
    } catch {}
    saveSettings(migrated);
    return migrated;
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {}
  }

  let current = loadSettings();
  let backdrop = null;
  let drawer = null;
  let lastFocus = null;
  let statusEl = null;

  function resolveTheme(mode) {
    if (mode === 'dark') return 'dark';
    if (mode === 'light') return 'light';
    return darkMQ && darkMQ.matches ? 'dark' : 'light';
  }

  function resolveMotion(val) {
    if (typeof val === 'boolean') return val;
    return !!(motionMQ && motionMQ.matches);
  }

  function applySettings(s, notify = true) {
    current = sanitize(s);
    const root = document.documentElement;
    const effTheme = resolveTheme(current.theme);
    const effMotion = resolveMotion(current.motion);

    root.setAttribute('data-font', current.font);
    root.setAttribute('data-theme', effTheme);
    root.setAttribute('data-theme-mode', current.theme);
    root.setAttribute('data-lh', current.lineHeight);
    root.setAttribute('data-width', current.width);
    root.setAttribute('data-photos', current.photos);
    root.setAttribute('data-motion', effMotion ? 'reduce' : 'normal');
    root.classList.toggle('dark', effTheme === 'dark');

    if (document.body) {
      document.body.classList.toggle('dark', effTheme === 'dark');
    }

    // Sync index.html's topbar theme button if present
    const themeBtn = document.getElementById('theme-btn');
    if (themeBtn) {
      themeBtn.textContent = effTheme === 'dark' ? '밝게' : '어둡게';
    }

    updateDrawerUI();

    if (notify) {
      window.dispatchEvent(new CustomEvent('travel:settings-change', {
        detail: { settings: { ...current }, effectiveTheme: effTheme, effectiveMotion: effMotion }
      }));
    }
  }

  function setSetting(key, value) {
    const next = sanitize({ ...current, [key]: value });
    saveSettings(next);
    applySettings(next, true);
    setStatus('설정을 저장했습니다.');
  }

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  function buildDrawer() {
    if (backdrop) return;

    backdrop = document.createElement('div');
    backdrop.id = 'travel-settings-backdrop';
    backdrop.className = 'ts-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');

    const fontBtns = FONT_STEPS.map(s =>
      `<button type="button" class="ts-opt" data-ts-key="font" data-ts-val="${s.id}" aria-pressed="false"><span>${s.label}</span><small>${s.scale}</small></button>`
    ).join('');

    const themeBtns = THEMES.map(t =>
      `<button type="button" class="ts-opt" data-ts-key="theme" data-ts-val="${t.id}" aria-pressed="false"><span>${t.label}</span></button>`
    ).join('');

    const lhBtns = LINE_HEIGHTS.map(l =>
      `<button type="button" class="ts-opt" data-ts-key="lineHeight" data-ts-val="${l.id}" aria-pressed="false"><span>${l.label}</span></button>`
    ).join('');

    const widthBtns = WIDTHS.map(w =>
      `<button type="button" class="ts-opt" data-ts-key="width" data-ts-val="${w.id}" aria-pressed="false"><span>${w.label}</span></button>`
    ).join('');

    const photoBtns = PHOTOS.map(p =>
      `<button type="button" class="ts-opt" data-ts-key="photos" data-ts-val="${p.id}" aria-pressed="false"><span>${p.label}</span></button>`
    ).join('');

    backdrop.innerHTML = `
      <div id="travel-settings-drawer" class="ts-drawer" role="dialog" aria-modal="true" aria-labelledby="ts-title" tabindex="-1">
        <div class="ts-head">
          <div class="ts-title-wrap">
            <h2 id="ts-title" class="ts-title">화면 · 읽기 설정</h2>
            <p class="ts-subtitle">모든 페이지에 자동 저장·동기화됩니다.</p>
          </div>
          <button type="button" class="ts-close" id="ts-close-btn" aria-label="설정 창 닫기">✕ 닫기</button>
        </div>

        <div class="ts-body">
          <section class="ts-group" aria-labelledby="ts-lbl-font">
            <div class="ts-group-head">
              <h3 id="ts-lbl-font" class="ts-group-label">글자 크기</h3>
              <span class="ts-group-val" id="ts-val-font">보통 (100%)</span>
            </div>
            <div class="ts-grid ts-grid-font" role="group" aria-labelledby="ts-lbl-font">${fontBtns}</div>
            <div class="ts-preview" aria-hidden="true">예시: 3/30(화) 파리 입국 · 39박 40일 확정 일정</div>
          </section>

          <section class="ts-group" aria-labelledby="ts-lbl-theme">
            <div class="ts-group-head">
              <h3 id="ts-lbl-theme" class="ts-group-label">화면 테마</h3>
              <span class="ts-group-val" id="ts-val-theme">밝게</span>
            </div>
            <div class="ts-grid ts-grid-3" role="group" aria-labelledby="ts-lbl-theme">${themeBtns}</div>
          </section>

          <section class="ts-group" aria-labelledby="ts-lbl-lh">
            <div class="ts-group-head">
              <h3 id="ts-lbl-lh" class="ts-group-label">줄 간격</h3>
              <span class="ts-group-val" id="ts-val-lh">보통</span>
            </div>
            <div class="ts-grid ts-grid-3" role="group" aria-labelledby="ts-lbl-lh">${lhBtns}</div>
          </section>

          <section class="ts-group" aria-labelledby="ts-lbl-width">
            <div class="ts-group-head">
              <h3 id="ts-lbl-width" class="ts-group-label">본문 너비</h3>
              <span class="ts-group-val" id="ts-val-width">보통</span>
            </div>
            <p class="ts-help">넓은 화면·폴드 펼침 화면에서 읽기 폭을 조절합니다.</p>
            <div class="ts-grid ts-grid-3" role="group" aria-labelledby="ts-lbl-width">${widthBtns}</div>
          </section>

          <section class="ts-group" aria-labelledby="ts-lbl-photos">
            <div class="ts-group-head">
              <h3 id="ts-lbl-photos" class="ts-group-label">사진 표시</h3>
              <span class="ts-group-val" id="ts-val-photos">표시</span>
            </div>
            <p class="ts-help">참고 사진을 숨기면 글 중심으로 빠르게 읽을 수 있습니다.</p>
            <div class="ts-grid ts-grid-2" role="group" aria-labelledby="ts-lbl-photos">${photoBtns}</div>
          </section>

          <section class="ts-group" aria-labelledby="ts-lbl-motion">
            <div class="ts-group-head">
              <h3 id="ts-lbl-motion" class="ts-group-label">움직임 설정</h3>
              <span class="ts-group-val" id="ts-val-motion">꺼짐</span>
            </div>
            <button type="button" class="ts-toggle-row" id="ts-motion-btn" aria-pressed="false">
              <span class="ts-toggle-text">애니메이션 줄이기<small>화면 전환·부드러운 스크롤 효과를 끕니다.</small></span>
              <span class="ts-switch-pill" id="ts-motion-pill">꺼짐</span>
            </button>
          </section>

          <section class="ts-group" aria-labelledby="ts-lbl-reset">
            <div class="ts-group-head">
              <h3 id="ts-lbl-reset" class="ts-group-label">초기화</h3>
            </div>
            <div class="ts-actions">
              <button type="button" class="ts-action-btn" id="ts-reset-checklist">
                <span>준비 체크리스트 초기화</span>
                <span aria-hidden="true">↺</span>
              </button>
              <button type="button" class="ts-action-btn ts-action-neutral" id="ts-reset-settings">
                <span>설정 초기화</span>
                <span aria-hidden="true">↺</span>
              </button>
            </div>
          </section>
        </div>

        <div class="ts-foot">
          <span class="ts-status" id="ts-status" role="status" aria-live="polite">이 브라우저에 자동 저장됩니다.</span>
          <button type="button" class="ts-done-btn" id="ts-done-btn">완료</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    drawer = document.getElementById('travel-settings-drawer');
    statusEl = document.getElementById('ts-status');

    // Close on backdrop click
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeDrawer();
    });

    // Option & button clicks inside drawer
    drawer.addEventListener('click', e => {
      const opt = e.target.closest('[data-ts-key]');
      if (opt) {
        setSetting(opt.dataset.tsKey, opt.dataset.tsVal);
        return;
      }
      if (e.target.closest('#ts-close-btn') || e.target.closest('#ts-done-btn')) {
        closeDrawer();
        return;
      }
      if (e.target.closest('#ts-motion-btn')) {
        const nextMotion = !resolveMotion(current.motion);
        setSetting('motion', nextMotion);
        return;
      }
      if (e.target.closest('#ts-reset-checklist')) {
        handleResetChecklist();
        return;
      }
      if (e.target.closest('#ts-reset-settings')) {
        handleResetSettings();
        return;
      }
    });

    // Focus trap & Escape
    document.addEventListener('keydown', e => {
      if (!isOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeDrawer();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getFocusable(drawer);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !drawer.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !drawer.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    }, true);
  }

  function getFocusable(root) {
    return Array.from(root.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
  }

  function isOpen() {
    return !!(backdrop && backdrop.classList.contains('ts-open'));
  }

  function openDrawer(triggerEl) {
    buildDrawer();
    updateDrawerUI();
    lastFocus = triggerEl || document.activeElement;
    backdrop.classList.add('ts-open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('ts-lock');
    document.querySelectorAll('#settings-open-btn, [data-settings-open]').forEach(btn => {
      btn.setAttribute('aria-expanded', 'true');
    });
    setStatus('이 브라우저에 자동 저장됩니다.');
    setTimeout(() => {
      const closeBtn = document.getElementById('ts-close-btn');
      if (closeBtn) closeBtn.focus();
    }, 10);
  }

  function closeDrawer() {
    if (!backdrop || !isOpen()) return;
    backdrop.classList.remove('ts-open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('ts-lock');
    document.querySelectorAll('#settings-open-btn, [data-settings-open]').forEach(btn => {
      btn.setAttribute('aria-expanded', 'false');
    });
    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
  }

  function updateDrawerUI() {
    if (!drawer) return;

    drawer.querySelectorAll('[data-ts-key]').forEach(btn => {
      const k = btn.dataset.tsKey;
      const v = btn.dataset.tsVal;
      btn.setAttribute('aria-pressed', String(current[k] === v));
    });

    const fMeta = FONT_STEPS.find(s => s.id === current.font) || FONT_STEPS[2];
    const tMeta = THEMES.find(t => t.id === current.theme) || THEMES[0];
    const lhMeta = LINE_HEIGHTS.find(l => l.id === current.lineHeight) || LINE_HEIGHTS[1];
    const wMeta = WIDTHS.find(w => w.id === current.width) || WIDTHS[1];
    const pMeta = PHOTOS.find(p => p.id === current.photos) || PHOTOS[0];
    const effMotion = resolveMotion(current.motion);

    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setText('ts-val-font', `${fMeta.label} (${fMeta.scale})`);
    setText('ts-val-theme', current.theme === 'system' ? `시스템 (${resolveTheme('system') === 'dark' ? '어둡게' : '밝게'})` : tMeta.label);
    setText('ts-val-lh', lhMeta.label);
    setText('ts-val-width', wMeta.label);
    setText('ts-val-photos', pMeta.label);
    setText('ts-val-motion', effMotion ? '켜짐' : '꺼짐');
    setText('ts-motion-pill', effMotion ? '켜짐' : '꺼짐');

    const mBtn = document.getElementById('ts-motion-btn');
    if (mBtn) mBtn.setAttribute('aria-pressed', String(effMotion));
  }

  function handleResetChecklist() {
    const ok = window.confirm('준비 체크리스트의 모든 체크 표시를 초기화할까요?\n(남은 할 일과 준비 항목 체크가 모두 해제됩니다.)');
    if (!ok) return;
    try {
      localStorage.removeItem(REM_KEY);
      localStorage.removeItem(PREP_KEY);
      const raw = localStorage.getItem(MAIN_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.checks = {};
          localStorage.setItem(MAIN_STATE_KEY, JSON.stringify(parsed));
        }
      }
    } catch {}
    window.dispatchEvent(new CustomEvent('travel:checklist-reset'));
    setStatus('준비 체크리스트를 초기화했습니다.');
    if (typeof window.toast === 'function') window.toast('준비 체크리스트를 초기화했습니다.');
  }

  function handleResetSettings() {
    const ok = window.confirm('글자 크기, 테마, 줄 간격, 본문 너비, 사진, 애니메이션 설정을 모두 기본값으로 되돌릴까요?');
    if (!ok) return;
    const reset = { ...DEFAULTS };
    saveSettings(reset);
    try { localStorage.removeItem(LEGACY_FONT_KEY); } catch {}
    applySettings(reset, true);
    setStatus('설정을 기본값으로 되돌렸습니다.');
    if (typeof window.toast === 'function') window.toast('설정을 기본값으로 되돌렸습니다.');
  }

  function init() {
    applySettings(current, false);

    // Wire persistent settings buttons
    document.addEventListener('click', e => {
      const btn = e.target.closest('#settings-open-btn, [data-settings-open]');
      if (btn) {
        e.preventDefault();
        if (isOpen()) closeDrawer();
        else openDrawer(btn);
      }
    });

    // Listen for system theme/motion changes
    if (darkMQ && typeof darkMQ.addEventListener === 'function') {
      darkMQ.addEventListener('change', () => {
        if (current.theme === 'system') applySettings(current, true);
      });
    }
    if (motionMQ && typeof motionMQ.addEventListener === 'function') {
      motionMQ.addEventListener('change', () => {
        if (current.motion === null) applySettings(current, true);
      });
    }

    // Cross-tab sync
    window.addEventListener('storage', e => {
      if (e.key === STORAGE_KEY) {
        applySettings(loadSettings(), true);
      }
    });
  }

  window.TravelSettings = {
    KEY: STORAGE_KEY,
    DEFAULTS: { ...DEFAULTS },
    get: () => ({ ...current }),
    set: setSetting,
    open: openDrawer,
    close: closeDrawer,
    isOpen,
    resolveTheme: () => resolveTheme(current.theme),
    resolveMotion: () => resolveMotion(current.motion)
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
