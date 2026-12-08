// Service worker: zapamiętuje pliki aplikacji, żeby otwierała się także bez internetu.
// Przy każdej zmianie plików aplikacji podbij numer wersji, wtedy telefon pobierze nowe.
const WERSJA = 'borahae-v5';
const PLIKI = [
  './',
  'index.html',
  'css/styl.css',
  'js/app.js',
  'js/api.js',
  'js/dane.js',
  'js/format.js',
  'js/parser.js',
  'js/przepisy.js',
  'js/wspolne.js',
  'js/karta.js',
  'js/przelicz.js',
  'js/gotowanie.js',
  'js/minutniki.js',
  'js/lista.js',
  'manifest.webmanifest',
  'ikony/ikona-192.png',
  'ikony/ikona-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(WERSJA).then((c) => c.addAll(PLIKI)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((klucze) => Promise.all(klucze.filter((k) => k !== WERSJA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pliki aplikacji: najpierw sieć (świeża wersja), a bez internetu zapamiętana kopia.
// Zapytania do skryptu Google i czcionki z innych stron idą zwykłą drogą.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((odp) => {
        const kopia = odp.clone();
        caches.open(WERSJA).then((c) => c.put(e.request, kopia));
        return odp;
      })
      .catch(() => caches.match(e.request).then((z) => z || caches.match('index.html')))
  );
});
