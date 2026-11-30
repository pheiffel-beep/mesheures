// Heurêka : fonctionnement hors ligne.
// L'app est gardée sur le téléphone. Avec du réseau, on prend toujours la dernière version
// (et on la garde pour la prochaine fois) ; sans réseau, on ouvre la copie gardée.
// Les données (heures encodées) ne passent jamais par ici : elles restent dans le téléphone.

const CACHE = 'heureka-v1';
const FICHIERS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(noms => Promise.all(noms.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (au plus 4 secondes), sinon la copie gardée
function reseauPuisCopie(req) {
  const copie = () => caches.match(req, { ignoreSearch: true })
    .then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
  const reseau = fetch(req).then(rep => {
    if (rep && rep.ok) {
      const clone = rep.clone();
      caches.open(CACHE).then(c => c.put(req, clone));
    }
    return rep;
  });
  const delai = new Promise(ok => setTimeout(ok, 4000)).then(copie);
  return Promise.race([reseau.catch(copie), delai.then(r => r || reseau)])
    .then(r => r || copie());
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(reseauPuisCopie(req));
});
