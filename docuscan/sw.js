// Cài như app, mở được khi mất mạng, mở nhanh trên mạng yếu.
// Lấy bản đã lưu trên máy trước (không chờ mạng), bản mới tải ngầm khi sw.js đổi (mỗi lần đăng bản mới).
// Khi build, CACHE (mã phiên bản) và CORE (danh sách mọi file của app) được ghi lại tự động.
const CACHE = 'docuscan-8e9a1b696e';
const SHARED = 'docuscan-shared'; // file app khác vừa chia sẻ tới, chờ app mở lên lấy (src/lib/shared.js)
const CORE = ["./","./apple-touch-icon.png","./assets/BeforeAfter-CGIZybtH.js","./assets/CountSheet-ldUmcVuP.js","./assets/Feedback-Bc0Op4u1.js","./assets/IdPhoto-DBHHMj4-.js","./assets/Library-DgM9F7uX.js","./assets/OfficeEditor-pmk5XWqM.js","./assets/PdfTools-_bVft8mu.js","./assets/PhotoBook-e3nUH1Ft.js","./assets/PhotoReport-2ODJK-NS.js","./assets/ShareApp-CE-zebJW.js","./assets/SignFile-BpsiC6nV.js","./assets/StitchSheet-D8oDNjT0.js","./assets/Transfer-BZBdKW9Y.js","./assets/arrow-down-xQ4vE8YN.js","./assets/arrow-up-DHac1U5c.js","./assets/bien-ban-ioulhPl-.docx","./assets/carlito-Bold-BnVvzYTI.ttf","./assets/carlito-BoldItalic-Drme5HFy.ttf","./assets/carlito-Italic-oYX0XPxR.ttf","./assets/carlito-Regular-CBtZFwkW.ttf","./assets/chi-tieu-g6hMafCO.xlsx","./assets/convert-Dvah2XkV.js","./assets/corner-model.onnx-CeHc_RMF.gz","./assets/empty-DOwCrGXH.js","./assets/finder-model.onnx-BBWmtQk-.gz","./assets/hop-dong-BWXNtgae.pdf","./assets/index-DvBta-FS.css","./assets/index-WMFsQciK.js","./assets/ort.wasm-BreB_moq.gz","./assets/pdftools-1pbZ8zBG.js","./assets/phieu-chi-EX58G2fR.jpg","./assets/photoreport-Bu8js1Tk.js","./assets/print-BzM3fpzp.js","./assets/qr-DLWt0hWJ.js","./assets/qrcode-oaQHozcI.js","./assets/reader-model.onnx-BavZg-3e.gz","./assets/reader-words.bin-sARlK3xa.gz","./assets/samples-41jVGJmy.js","./assets/sans-Bold-B9sY6CTh.ttf","./assets/sans-BoldItalic-ibo757uU.ttf","./assets/sans-Italic-CU8nEL_C.ttf","./assets/sans-Regular-Do4qiXxs.ttf","./assets/serif-Bold-DGTsgH0p.ttf","./assets/serif-BoldItalic-BKfJiiY1.ttf","./assets/serif-Italic-DxTP-25c.ttf","./assets/serif-Regular-vxbayiDc.ttf","./assets/sheetcalc-B9g9jPTY.js","./assets/xlsx-DBBy1E_X.js","./icon-192.png","./icon-512.png","./index.html","./licenses/doc-chu.txt","./licenses/docaligner.txt","./licenses/modnet.txt","./licenses/phong-barlow-condensed.txt","./licenses/phong-carlito.txt","./licenses/phong-liberation.txt","./loi-tat-cccd.png","./loi-tat-ghep.png","./loi-tat-quet.png","./manifest.webmanifest"];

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
