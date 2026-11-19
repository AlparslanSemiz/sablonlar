// Service worker (docs/adr/0009). Önbellek sürümü ve dosya listesi derlemede yazılır
// (vite.config.ts: sw-onbellek eklentisi); işaretleri (/*...*/) değiştirme.
const SURUM = /*SURUM*/ "gelistirme" /*SON*/;
const DOSYALAR = /*DOSYALAR*/ ["./"] /*SON*/;
const ONEK = "onbellek-";
const ADI = `${ONEK}${SURUM}`;

self.addEventListener("install", (olay) => {
  // skipWaiting burada yok: yeni sürüm kullanıcı onayıyla ("ATLA" iletisi) devralır.
  olay.waitUntil(caches.open(ADI).then((onbellek) => onbellek.addAll(DOSYALAR)));
});

self.addEventListener("activate", (olay) => {
  olay.waitUntil(
    caches
      .keys()
      .then((adlar) =>
        Promise.all(
          adlar.filter((a) => a.startsWith(ONEK) && a !== ADI).map((a) => caches.delete(a)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (olay) => {
  if (olay.data?.tur === "ATLA") self.skipWaiting();
});

self.addEventListener("fetch", (olay) => {
  const istek = olay.request;
  const adres = new URL(istek.url);
  if (istek.method !== "GET" || adres.origin !== self.location.origin) return;
  // surum.json (min_version kontrolü) ve service worker dosyası her zaman ağdan.
  if (/\/(surum\.json|sw\.js)$/.test(adres.pathname)) return;
  olay.respondWith(
    caches
      // ignoreVary: sunucu `Vary: Origin` ekleyebilir; derleme çıktısı ayrışmaz, önbellek yine eşleşmeli.
      .match(istek, { ignoreSearch: true, ignoreVary: true })
      .then(
        (bulunan) =>
          bulunan ??
          fetch(istek).catch(() =>
            istek.mode === "navigate" ? caches.match("./") : Response.error(),
          ),
      ),
  );
});
