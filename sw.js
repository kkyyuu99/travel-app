'use strict';
// Network-first navigation service worker (no caching of private travel data).
// Also clears any legacy caches from previous deployments on activate.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#142a3a"><title>유럽여행 · 연결 확인</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#142a3a;color:#faf4e9;font:17px/1.8 system-ui,sans-serif}main{max-width:400px;padding:36px}h1{font-size:28px}p{color:#d3dbe0}button{padding:13px 24px;border:0;border-radius:30px;background:#d5b171;color:#142a3a;font:inherit;font-weight:600;cursor:pointer}</style><main><h1>잠시 연결을 확인해 주세요.</h1><p>인터넷에 연결되면 여행 일정과 지도를 다시 열 수 있어요.</p><button onclick="location.reload()">다시 열기</button></main></html>`, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
