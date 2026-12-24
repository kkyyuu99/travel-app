'use strict';
// v35 — Network-first navigation service worker (no caching of private travel data).
// Also clears any legacy caches from previous deployments on activate.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1F1E1B"><title>유럽여행 · 연결 확인</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#FAF8F4;color:#1C1B18;font:17px/1.75 system-ui,sans-serif}main{max-width:420px;padding:36px;border-top:2px solid #1F3F5B}h1{font-family:Georgia,serif;font-size:26px;font-weight:600;letter-spacing:-.02em}p{color:#6E6A62}button{padding:10px 22px;min-height:44px;border:1px solid #1F3F5B;border-radius:6px;background:#1F3F5B;color:#FAF8F4;font:inherit;font-weight:500;cursor:pointer}</style><main><h1>잠시 연결을 확인해 주세요.</h1><p>인터넷에 연결되면 여행 일정과 지도를 다시 열 수 있어요.</p><button onclick="location.reload()">다시 열기</button></main></html>`, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
