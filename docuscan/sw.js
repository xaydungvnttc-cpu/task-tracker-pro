// Cài như app, mở được khi mất mạng, mở nhanh trên mạng yếu.
// Lấy bản đã lưu trên máy trước (không chờ mạng), bản mới tải ngầm khi sw.js đổi (mỗi lần đăng bản mới).
// Khi build, CACHE (mã phiên bản) và CORE (danh sách mọi file của app) được ghi lại tự động.
const CACHE = 'docuscan-8f0fb10027';
const CORE = ["./","./apple-touch-icon.png","./assets/Feedback-BpIK2slM.js","./assets/Library-CzZFG8rC.js","./assets/PdfTools-DDLA-zug.js","./assets/ShareApp-D4AVAX5E.js","./assets/combine-DAcSqnFH.js","./assets/empty-DOwCrGXH.js","./assets/index-DHXecFDD.js","./assets/index-nuFFtdB_.css","./assets/pdftools-DEVuDGo1.js","./assets/src-CwzD68J7.js","./assets/tesseract-core-simd-lstm.wasm-BVr2JWEl.js","./assets/vie.traineddata-BfTXM-35.js","./assets/worker.min-4v52NqnI.js","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest"];

self.addEventListener('install', (e) => {
  // cache: 'reload' để lấy đúng bản mới trên mạng, không lấy bản cũ trong bộ đệm trình duyệt.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && req.mode !== 'navigate') c.put(req, res.clone());
      return res;
    }).catch(() => c.match('./')))),
  );
});
