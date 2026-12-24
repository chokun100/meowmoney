const CACHE_NAME = 'catmoney-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/assets/logo.jpg',
  '/assets/income-cat.jpg',
  '/assets/expense-cat.jpg',
  '/assets/deco-cat.jpg',
  '/assets/food-cat.jpg',
  '/assets/salary-cat.jpg',
  '/assets/transport-cat.jpg',
  '/assets/shopping-cat.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  );
});
