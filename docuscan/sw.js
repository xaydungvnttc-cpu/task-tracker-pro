// Cài như app, mở được khi mất mạng, mở nhanh trên mạng yếu.
// Lấy bản đã lưu trên máy trước (không chờ mạng), bản mới tải ngầm khi sw.js đổi (mỗi lần đăng bản mới).
// Khi build, CACHE (mã phiên bản) và CORE (danh sách mọi file của app) được ghi lại tự động.
const CACHE = 'docuscan-7ef13b2f09';
const CORE = ["./","./apple-touch-icon.png","./assets/Feedback-DQ7bpYZx.js","./assets/Library-DGNukMb2.js","./assets/PdfTools-DAZt_8be.js","./assets/ShareApp-2MJZpec5.js","./assets/combine-CSVxtWAs.js","./assets/empty-DOwCrGXH.js","./assets/index-DGbohZD5.js","./assets/index-cSxflw6r.css","./assets/pdftools-C4NQJ1ZR.js","./assets/src-Cz4gann7.js","./assets/tesseract-core-simd-lstm.wasm-BVr2JWEl.js","./assets/vie.traineddata-BfTXM-35.js","./assets/worker.min-4v52NqnI.js","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest"];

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
