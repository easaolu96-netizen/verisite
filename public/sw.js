// Verisite service worker. It exists so phones and browsers offer "Install app".
// It caches NOTHING on purpose: reports, logins and payments must always come fresh from the
// server, and a stale copy of a logged-in page must never be shown to someone else.
// When there's no connection, page loads get a short offline message instead of the browser's error.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const OFFLINE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline | Verisite</title>
<style>body{font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;color:#111;background:#fff;padding:24px}main{max-width:360px}h1{font-size:22px;margin:0 0 8px}p{color:#555;margin:0 0 16px}button{font:inherit;padding:10px 16px;border-radius:8px;border:1px solid #ddd;background:#fff;cursor:pointer}</style></head>
<body><main><h1>You're offline</h1><p>Verisite needs an internet connection to scan sites and show reports.</p><button onclick="location.reload()">Try again</button></main></body></html>`;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  event.respondWith(
    fetch(req).catch(() => new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })),
  );
});
