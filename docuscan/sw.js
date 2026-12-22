// Cài như app, mở được khi mất mạng, mở nhanh trên mạng yếu.
// Lấy bản đã lưu trên máy trước (không chờ mạng), bản mới tải ngầm khi sw.js đổi (mỗi lần đăng bản mới).
// Khi build, CACHE (mã phiên bản) và CORE (danh sách mọi file của app) được ghi lại tự động.
const CACHE = 'docuscan-4028ce0a23';
const CORE = ["./","./apple-touch-icon.png","./assets/Feedback-BOgJ9Zyj.js","./assets/Library-tgjaKCBk.js","./assets/PdfTools-CSFQtXIL.js","./assets/ShareApp-Dbd3ez52.js","./assets/Transfer-QnidrQzP.js","./assets/corner-model.onnx-CeHc_RMF.gz","./assets/empty-DOwCrGXH.js","./assets/index-C5WWwqxZ.css","./assets/index-Dm7V4Xcd.js","./assets/ort.wasm-BreB_moq.gz","./assets/pdftools-959z25z1.js","./assets/qrcode-oaQHozcI.js","./assets/src-zGSmB5xK.js","./assets/tesseract-core-simd-lstm.wasm-BVr2JWEl.js","./assets/vie.traineddata-BfTXM-35.js","./assets/worker.min-4v52NqnI.js","./icon-192.png","./icon-512.png","./index.html","./licenses/docaligner.txt","./manifest.webmanifest"];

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
