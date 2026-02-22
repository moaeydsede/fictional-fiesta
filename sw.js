const CACHE="joodkids-v5";
const ASSETS=[
  "./","./index.html","./admin.html","./import.html",
  "./styles.css","./app.js","./admin.js","./import.js","./install.js",
  "./firebase-config.js","./cloudinary-config.js","./manifest.json","./sw.js",
  "./favicon.svg","./favicon.png","./icon-192.png","./icon-512.png",
  "./pay-instapay.svg","./pay-vodafonecash.svg","./pay-etisalatcash.svg","./pay-orangecash.svg"
];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.map(k=>k!==CACHE?caches.delete(k):null))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request))));