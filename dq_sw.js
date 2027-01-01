/* ひかりのゆうしゃ: オフラインでも あそべるようにする。
 * つながるときは いつも 新しいファイルを 使い、つながらないときだけ 保存したものを 使う。 */
const CACHE = "dq-game-v1";
const FILES = ["dq_game.html", "dq_data.js", "dq_game.js", "dq_manifest.webmanifest", "dq_icon_192.png", "dq_icon_512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // 同じドメインの ほかのアプリの キャッシュには さわらない
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("dq-game-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (!FILES.includes(url.pathname.split("/").pop())) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(url.pathname, copy))); }
    return r;
  }).catch(() => caches.open(CACHE).then(c => c.match(url.pathname)).then(r => r || Response.error())));
});
