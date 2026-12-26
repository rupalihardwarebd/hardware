/* রূপালী হার্ডওয়্যার — নেট ছাড়াও অ্যাপ খোলার জন্য (sw.js)
   index.html-এর পাশে রাখুন। নতুন index.html আপলোড করলে এটা বদলাতে হয় না। */
const CACHE = "rh-app-v1", FONTS = "rh-fonts-v1";
const PAGE = "./";
const CORE = [PAGE, "manifest.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map(async u => {
      try { const r = await fetch(new Request(u, { cache: "no-cache" })); if (r.ok) await c.put(u, r); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== FONTS) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* পাতা: আগে নেট থেকে নতুনটা; নেট না থাকলে বা ৫ সেকেন্ডে না এলে জমা রাখাটা */
async function page(e) {
  const c = await caches.open(CACHE);
  const net = fetch(new Request(e.request.url, { cache: "no-cache", credentials: "same-origin" })).then(async r => {
    if (r.ok) await c.put(PAGE, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const old = await c.match(PAGE);
  if (!old) return net;
  const slow = new Promise(res => setTimeout(() => res(null), 5000));
  try { const r = await Promise.race([net, slow]); return r && r.ok ? r : old; } catch (err) { return old; }
}

async function cacheFirst(e, name) {
  const c = await caches.open(name), hit = await c.match(e.request);
  const net = fetch(e.request).then(async r => { if (r.ok || r.type === "opaque") await c.put(e.request, r.clone()); return r; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (r.mode === "navigate" && u.origin === location.origin) return e.respondWith(page(e));
  if (u.origin === location.origin && /\.(png|json)$/.test(u.pathname)) return e.respondWith(cacheFirst(e, CACHE));
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") return e.respondWith(cacheFirst(e, FONTS));
  /* Firebase-সহ বাকি সব সরাসরি নেটে যায় */
});
