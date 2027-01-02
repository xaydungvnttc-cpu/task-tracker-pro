// Cài như app, mở được khi mất mạng, mở nhanh trên mạng yếu.
// Lấy bản đã lưu trên máy trước (không chờ mạng), bản mới tải ngầm khi sw.js đổi (mỗi lần đăng bản mới).
// Khi build, CACHE (mã phiên bản) và CORE (danh sách mọi file của app) được ghi lại tự động.
const CACHE = 'docuscan-eab9fcf7b0';
const SHARED = 'docuscan-shared'; // file app khác vừa chia sẻ tới, chờ app mở lên lấy (src/lib/shared.js)
const CORE = ["./","./apple-touch-icon.png","./assets/BeforeAfter-BlC_34U0.js","./assets/CountSheet-0oXq3ojz.js","./assets/Feedback-CbblTAvB.js","./assets/IdPhoto-DutzIqWp.js","./assets/Library-CCL1xtRN.js","./assets/OfficeEditor-B-XugZEN.js","./assets/PdfTools-bq5Cv1yf.js","./assets/PhotoBook-DbZIZVWX.js","./assets/PhotoReport-Dyk89Tuv.js","./assets/ShareApp-CdNJEtxa.js","./assets/SignFile-DguTERcr.js","./assets/StitchSheet-BVSZ2vWf.js","./assets/Transfer-BTW9sY5O.js","./assets/arrow-down-DUSWySah.js","./assets/arrow-up-D45h8hyD.js","./assets/bien-ban-ioulhPl-.docx","./assets/carlito-Bold-BnVvzYTI.ttf","./assets/carlito-BoldItalic-Drme5HFy.ttf","./assets/carlito-Italic-oYX0XPxR.ttf","./assets/carlito-Regular-CBtZFwkW.ttf","./assets/chi-tieu-g6hMafCO.xlsx","./assets/convert-B1vPgQ4P.js","./assets/corner-model.onnx-CeHc_RMF.gz","./assets/empty-DOwCrGXH.js","./assets/finder-model.onnx-BBWmtQk-.gz","./assets/hop-dong-BWXNtgae.pdf","./assets/index-BhQ13EzS.css","./assets/index-CwkMXK3l.js","./assets/ort.wasm-BreB_moq.gz","./assets/pdftools-59XIejqt.js","./assets/phieu-chi-EX58G2fR.jpg","./assets/photoreport-B5Y2EcVM.js","./assets/print-oCNMwP2-.js","./assets/qr-CKaMl5EP.js","./assets/qrcode-oaQHozcI.js","./assets/reader-model.onnx-BavZg-3e.gz","./assets/reader-words.bin-sARlK3xa.gz","./assets/samples-41jVGJmy.js","./assets/sans-Bold-B9sY6CTh.ttf","./assets/sans-BoldItalic-ibo757uU.ttf","./assets/sans-Italic-CU8nEL_C.ttf","./assets/sans-Regular-Do4qiXxs.ttf","./assets/serif-Bold-DGTsgH0p.ttf","./assets/serif-BoldItalic-BKfJiiY1.ttf","./assets/serif-Italic-DxTP-25c.ttf","./assets/serif-Regular-vxbayiDc.ttf","./assets/sheetcalc-BfBrz4d0.js","./assets/xlsx-DBBy1E_X.js","./icon-192.png","./icon-512.png","./index.html","./licenses/doc-chu.txt","./licenses/docaligner.txt","./licenses/modnet.txt","./licenses/phong-barlow-condensed.txt","./licenses/phong-carlito.txt","./licenses/phong-liberation.txt","./loi-tat-cccd.png","./loi-tat-ghep.png","./loi-tat-quet.png","./manifest.webmanifest"];

self.addEventListener('install', (e) => {
  // cache: 'reload' để lấy đúng bản mới trên mạng, không lấy bản cũ trong bộ đệm trình duyệt.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== SHARED).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/**
 * Chia sẻ từ app khác: ví dụ bấm Chia sẻ một ảnh trong Zalo, chọn DocuScan. Android gửi file tới ./nhan-file (khai trong manifest);
 * cất tạm rồi mở app, app thêm thành trang mới.
 */
async function receive(req) {
  try {
    const files = (await req.formData()).getAll('files').filter((f) => f.size);
    const c = await caches.open(SHARED);
    const at = Date.now();
    await Promise.all(files.map((f, i) => c.put(`./shared/${at}-${String(i).padStart(3, '0')}`, new Response(f, {
      headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) },
    }))));
    return Response.redirect(files.length ? './' : './?share=loi', 303);
  } catch {
    return Response.redirect('./?share=loi', 303); // máy hết chỗ, file hỏng: app báo cho người dùng
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/nhan-file')) { e.respondWith(receive(req)); return; }
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && req.mode !== 'navigate') c.put(req, res.clone());
      return res;
    }).catch(() => c.match('./')))),
  );
});
