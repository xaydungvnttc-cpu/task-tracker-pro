# TTC Điều Hành

Web app giao việc và kiểm soát tiến độ cho đội nhóm. Chạy trên điện thoại, iPad, laptop và cài được lên màn hình chính như ứng dụng (PWA).

- **6 phân hệ:** Dashboard KPI, Việc hôm nay, Danh sách việc + việc định kỳ, Ma trận Eisenhower (kéo thả), Kanban (kéo thả), Lịch tháng/tuần dạng thanh Gantt + xuất `.ics` + link đồng bộ Google Calendar.
- **Phân quyền:** Owner (Chủ tịch, TGĐ), Manager (Phó TGĐ, trưởng phòng), Editor (Điều phối), Member. GĐDA và Chỉ huy trưởng của một dự án được giao, sửa mọi việc và sửa mốc, thành viên của dự án mình (không đổi GĐDA, CHT, không xóa dự án). Tài khoản mới tự đăng nhập phải chờ Quản trị bấm Duyệt ở mục Thành viên. Chi tiết ở `src/lib/rbac.ts`, `firestore.rules` áp lại đúng như vậy phía máy chủ (kiểm thử 22 tình huống bằng Firestore emulator). Bộ lọc phạm vi Tất cả / Việc của tôi / Đội nhóm / Chưa gán áp dụng cho mọi màn hình.
- **Trang dự án:** 4 cách xem việc (Danh sách, Bảng, Lịch, Gantt ngày/tuần/tháng), giai đoạn theo mốc hợp đồng, tệp, giờ làm, chi phí, thành viên. Tạo dự án từ mẫu có sẵn hoặc lưu dự án đang chạy thành mẫu.
- **Cần bạn quyết (Tổng quan):** gom mốc chậm, chi nhanh hơn tiến độ, việc chờ duyệt và việc quan trọng bị trễ, xử lý ngay bằng một nút.
- **Duyệt việc:** người làm nộp kết quả thì việc sang Chờ duyệt, người giao bấm Duyệt hoặc Trả lại kèm góp ý. Đúng hạn tính theo ngày nộp.
- **Chỉ số và Hồ sơ từng dự án:** tự tính từ ngày khởi công tới hôm nay (SPI, CPI, dự báo ngày xong, lãi gộp, dòng tiền), bấm số nào mở số liệu gốc của số đó (`src/lib/metrics.ts`). Hồ sơ đối chiếu với 49 biểu mẫu TTC-BM-2026, nhận tệp theo mã hoặc từ khóa trong tên (`src/lib/dossier.ts`).
- **Tệp & link, Giờ làm, Chi phí, Nghiệm thu thanh toán, 8 báo cáo** in A4 hoặc xuất Excel. Tệp tải lên nằm trong Firestore (ảnh tự thu nhỏ, tệp khác tối đa 650 KB), không cần Firebase Storage trả phí.
- **Thông báo đa kênh:** Zalo, Telegram, Email (Resend/SMTP), Lark/Slack/Discord/Custom webhook, chuông trong app. Ba kịch bản: sự kiện tức thì, nhắc việc 8:00 sáng, báo cáo 20:00 Chủ nhật.
- **Hai chế độ:** không có key thì chạy **Demo** (dữ liệu mẫu, lưu trong trình duyệt); điền key Firebase thì chạy **Production** (đăng nhập thật, Firestore real-time).

Công nghệ: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Lucide, dnd-kit, Firebase.

---

## Bản xem thử trực tuyến (1 file HTML)

`node static-demo/build.mjs` đóng gói chế độ Demo thành một file `static-demo/dist/task-tracker-pro.html` tự chạy, không cần máy chủ (định tuyến bằng `#dashboard`, `#kanban`...). Dùng để đăng lên một link chia sẻ. Bản này không gửi được Zalo/Telegram/Email và không có đăng nhập thật; các nút đó được khóa kèm ghi chú.

**Đang chạy tại:** https://xaydungvnttc-cpu.github.io/task-tracker-pro/ (GitHub Pages, nhánh `gh-pages`). Cập nhật: `node static-demo/build.mjs && node static-demo/pages.mjs`, rồi chép đè nội dung `static-demo/pages` lên nhánh `gh-pages` và commit nối tiếp. **Không force-push:** nhánh này còn chứa app khác ở thư mục `docuscan/`.

Bản này đã dùng **đăng nhập thật và dữ liệu thật** (Firebase dự án `task-tracker-pro-809d9`, gói miễn phí Spark). Cấu hình web nằm ở `static-demo/firebase.json` (khóa web của Firebase là công khai, an toàn nhờ `firestore.rules`). Xóa file này rồi build lại thì quay về bản Demo. Người đăng ký đầu tiên là Owner. Sửa `firestore.rules` thì dán lại vào Firebase console, mục Firestore, tab Rules, bấm Publish.

## (a) Chạy trên máy

Cần Node.js 20.9 trở lên.

```bash
npm install
npm run dev        # mở http://localhost:3000
```

Bấm **"Đăng nhập nhanh bản Demo (1-Click)"** để vào bằng vai trò Owner, hoặc chọn một người mẫu khác để thử quyền Manager/Editor/Member. Tài khoản mẫu: `an@demo.vn` / `demo123`.

Kiểm tra trước khi deploy:

```bash
npm run typecheck  # kiểm tra kiểu TypeScript
npm run build      # build production
npm start          # chạy bản build (có Service Worker, cài PWA được)
```

Muốn mở thử trên điện thoại cùng mạng Wi-Fi: `npm run dev -- -H 0.0.0.0` rồi vào `http://<IP-máy-tính>:3000`. Lưu ý trình duyệt chỉ cho cài PWA khi chạy HTTPS (hoặc localhost), nên cài thật thì dùng bản deploy Vercel.

## (b) Bật đăng nhập thật bằng Firebase

1. Vào <https://console.firebase.google.com> → **Add project**.
2. **Build → Authentication → Get started**, bật **Email/Password** và **Google**.
3. **Build → Firestore Database → Create database** (chọn vùng `asia-southeast1`).
4. **Firestore → Rules**: dán nội dung file `firestore.rules` rồi **Publish**.
5. **Project settings → General → Your apps → Web (</>)**: tạo web app, chép 6 giá trị `firebaseConfig`.
6. **Project settings → Service accounts → Generate new private key**: tải file JSON (dùng cho cron và API phía server).
7. Sao chép `.env.example` thành `.env.local` và điền:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=ten-du-an.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=ten-du-an
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=ten-du-an.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Lấy từ file JSON service account
FIREBASE_ADMIN_PROJECT_ID=ten-du-an
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxx@ten-du-an.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

8. Khởi động lại `npm run dev`. Nút Demo tự ẩn. **Người đăng ký đầu tiên tự thành Owner**, người sau là Member; Owner nâng quyền ở trang **Thành viên**.
9. Khi deploy, thêm tên miền Vercel vào **Authentication → Settings → Authorized domains** để đăng nhập Google chạy được.

## (c) Bật Zalo, Telegram, Email

Có 2 cách, dùng cách nào cũng được:

- **Trên giao diện:** Owner vào **Cài đặt tích hợp**, bật kênh, điền token, bấm **Gửi thử**, rồi **Lưu cấu hình** (Production lưu trong Firestore, chỉ Owner đọc được).
- **Bằng biến môi trường** trong `.env.local` / Vercel (kênh nào có token thì tự bật).

| Kênh | Cần điền | Cách lấy |
|---|---|---|
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Chat với **@BotFather** → `/newbot` lấy token. Thêm bot vào nhóm, nhắn 1 tin, mở `https://api.telegram.org/bot<TOKEN>/getUpdates` để xem `chat.id` (nhóm là số âm). |
| Zalo – Webhook | `ZALO_WEBHOOK_URL` | URL nhận JSON `{title, text, url}`. Zalo chưa có webhook gửi thẳng vào nhóm chat, nên thường dùng Zalo Bot hoặc công cụ trung gian (n8n, Make) để đẩy tiếp vào nhóm. |
| Zalo – OA | `ZALO_OA_ACCESS_TOKEN`, `ZALO_OA_USER_IDS` | Tạo Official Account + ứng dụng tại <https://developers.zalo.me>, lấy Access Token. Người nhận phải đã quan tâm OA; `user_id` lấy từ webhook sự kiện "follow". Access Token OA hết hạn sau ~25 giờ, cần làm mới định kỳ. |
| Email – Resend | `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_TO` | Đăng ký <https://resend.com>, xác minh tên miền, tạo API key. |
| Email – SMTP | `EMAIL_PROVIDER=smtp`, `SMTP_HOST/PORT/USER/PASS`, `EMAIL_FROM`, `EMAIL_TO` | Gmail: `smtp.gmail.com`, port 587, mật khẩu là **App password** (bật xác minh 2 bước trước). |
| Lark / Slack / Discord / Custom | `LARK_WEBHOOK_URL`, ... | Tạo Incoming Webhook trong nhóm chat tương ứng. Custom nhận JSON `{title, text, url, sections}`. |

**Ba kịch bản tự động** (bật/tắt từng cái trong Cài đặt tích hợp):

| Kịch bản | Khi nào | Endpoint |
|---|---|---|
| Sự kiện tức thì | Giao việc mới, @nhắc tên trong trao đổi, việc chuyển Hoàn thành/Tạm dừng | `POST /api/notifications/dispatch` |
| Nhắc việc sáng | 8:00 hằng ngày: quá hạn (đỏ), đến hạn hôm nay (vàng), 3 ngày tới | `/api/cron/daily-digest` |
| Báo cáo tuần | 20:00 Chủ nhật: số việc xong, tỷ lệ đúng hạn, tồn đọng, kế hoạch tuần mới | `/api/cron/weekly-report` |

Nút **Chạy thử nhắc việc sáng / báo cáo tuần** trong Cài đặt hiển thị đúng nội dung sẽ gửi. Cron cũng tự sinh kỳ mới cho việc định kỳ khi không ai mở app.

Ví dụ nội dung nhắc việc sáng gửi vào nhóm Telegram:

```
☀️ Nhắc việc ngày 21/11/2026

🔴 Quá hạn (2)
• Sửa máy bơm bê tông số 2 · Đỗ Quang Huy · hạn 19/11 · trễ 2 ngày
• Lập hồ sơ thanh toán đợt 3 gửi Chủ đầu tư · Võ Thị Hà · hạn 20/11 · trễ 1 ngày

🟡 Đến hạn hôm nay (2)
• Nghiệm thu cốt thép sàn tầng 5 khối A · Phạm Minh Dũng · hạn 21/11
```

## (d) Deploy lên Vercel

1. Đưa mã lên GitHub.
2. Vào <https://vercel.com/new>, chọn repo → **Deploy** (Vercel tự nhận Next.js).
3. **Settings → Environment Variables**: dán các biến trong `.env.local`, thêm:
   - `NEXT_PUBLIC_APP_URL=https://ten-app.vercel.app` (link trong tin nhắn)
   - `CRON_SECRET=<chuỗi ngẫu nhiên dài>` (Vercel Cron tự gửi kèm, người ngoài không gọi được)
   - `CALENDAR_FEED_TOKEN=<chuỗi ngẫu nhiên>` (bảo vệ link lịch)
4. **Redeploy**. File `vercel.json` đã khai báo 2 cron theo giờ UTC:
   - `0 1 * * *` = 8:00 sáng giờ Việt Nam
   - `0 13 * * 0` = 20:00 Chủ nhật giờ Việt Nam
5. Thêm tên miền Vercel vào Firebase Authorized domains (mục b.9).

Gói Hobby của Vercel cho chạy cron tối đa 1 lần/ngày mỗi job, đủ cho 2 job trên; giờ chạy có thể lệch trong vòng 1 tiếng.

**Đồng bộ Google Calendar:** Google Calendar → Cài đặt → Thêm lịch → **Từ URL**, dán
`https://ten-app.vercel.app/api/calendar/feed?token=<CALENDAR_FEED_TOKEN>&user=<id-của-bạn>` (link có sẵn trong Cài đặt tích hợp). Đây là đồng bộ một chiều từ app sang Google, Google tự làm mới vài giờ một lần.

**Cài lên điện thoại/iPad:** mở link bằng Safari (iOS) → Chia sẻ → **Thêm vào MH chính**; Chrome (Android) → menu → **Cài đặt ứng dụng**.

---

## Nhắc việc, phân quyền dự án, cảnh báo sớm

- **Lịch nhắc tự động** (GitHub Actions, `.github/workflows/nhac-viec.yml`): 8:00 sáng bản tổng hợp, 16:00 (thứ 2 đến thứ 7) việc hạn hôm nay chưa xong, 20:00 Chủ nhật báo cáo tuần, 15 phút một lần đọc tin nhắn gửi bot.
- **Quy tắc nhắc** (`src/lib/reminders.ts`): nhắc người làm khi còn 3 ngày, 1 ngày, đúng hạn, nhắc lại mỗi ngày khi quá hạn; trễ từ 2 ngày báo quản lý phòng, trễ từ 5 ngày báo Ban TGĐ; việc chưa có người nhận, việc đang làm 7 ngày chưa cập nhật hiện ở mục "Cần chú ý" trang Hôm nay.
- **Hoàn thành phải có link kết quả** (biên bản, ảnh, file).
- **Phân quyền xem theo dự án** (`src/lib/projects.ts`): mỗi người chỉ thấy dự án có tên mình (GĐDA, CHT, thành viên dự án ở trang Dự án); Owner và Ban Tổng Giám đốc thấy tất cả. Lưu ý: đây là lọc hiển thị trong app.
- **Cảnh báo sớm** (`src/lib/early-warning.ts`): dự án có mốc chậm, mốc sắp tới mà tồn việc trễ, khối lượng 2 tuần tới vượt năng lực 2 tuần qua → đề xuất phương án theo nhóm vấn đề (vật tư, hồ sơ thanh toán, chất lượng, an toàn, nhân lực), bấm "Giao việc" để giao ngay.
- **Zalo Bot**: người đầu tiên nhắn bot nhận bản tổng hợp công ty. Người khác vào Cài đặt > Hồ sơ của tôi lấy mã, nhắn "LK <mã>" cho bot để nhận nhắc việc riêng. Tin bắt đầu "Việc:" hoặc "Gấp:" (hoặc có từ khóa công việc) tự thành việc trong app.
- **Ảnh hiện trường qua Zalo**: mỗi việc có mã 5 ký tự (hiện trong chi tiết việc, ví dụ `#K7Q2M`). Gửi ảnh cho bot kèm chú thích là mã đó thì ảnh thành link kết quả của việc. Người gửi phải đã liên kết bằng "LK <mã>". Không ghi mã mà người gửi chỉ có 1 việc đang mở thì ảnh gắn vào việc đó. Lưu ý: link ảnh do Zalo lưu, có thể hết hạn sau một thời gian, hồ sơ chính thức vẫn nên lưu Drive.
- **Quy trình mẫu TTC, giờ hẹn, Google Calendar**: trong chi tiết việc chọn "Chèn quy trình mẫu TTC…" để thêm checklist và danh sách hồ sơ cần nộp; đặt "Giờ hẹn" thì Zalo nhắc trước khoảng 1 giờ; bấm "Thêm vào Google Calendar" để đưa việc vào lịch.
- **Bot Zalo trả lời ngay, hỏi đáp AI** (`cloudflare/zalo-webhook.js`): Zalo đẩy tin tới máy chủ Cloudflare (miễn phí), máy chủ báo "Đã nhận" rồi nhờ GitHub xử lý tin đó trong khoảng 1 phút: tạo việc, gắn ảnh, liên kết tài khoản, hoặc trả lời câu hỏi bằng Gemini (ví dụ "Phố Nối đang trễ gì?"), chỉ trên dữ liệu người hỏi được xem, không gửi tên nhân viên. Cài: tạo Worker từ file trên, đặt 2 biến bí mật `ZALO_BOT_TOKEN`, `GITHUB_TOKEN` (mã GitHub chỉ quyền Actions đọc/ghi repo này), rồi chạy workflow "Nhắc việc tự động" với kind = webhook, url = địa chỉ Worker. Để trống url = tắt, quay lại đọc tin theo lịch.
- **Trợ lý AI** (`src/lib/server/ai-assistant.ts`, không bắt buộc): lấy khóa Gemini miễn phí ở aistudio.google.com, dán vào ô "Mã Gemini" ở Cài đặt tích hợp (hoặc secret `GEMINI_API_KEY` trên GitHub) thì mỗi sáng có nhận định "việc nên chỉ đạo hôm nay" gửi Zalo và hiện ở trang Điều hành công ty. Không gửi tên nhân viên cho Google, chỉ gửi chức danh.

- **Báo người được giao việc** (`scripts/cron-runner.ts`, hàm `notifyNewAssignments`): lúc giao, app ghi chuông "Bạn được giao việc mới"; lượt 15 phút kế tiếp nhắn Zalo riêng người đó (đã liên kết "LK") và gửi email tới địa chỉ đăng nhập của họ nếu đã bật Email (Gmail: smtp.gmail.com, port 465, mật khẩu ứng dụng). Chỉ xét chuông trong 6 giờ gần nhất.
- **Lọc nhanh ở Danh sách việc** (`src/lib/quick-filter.ts`): Quá hạn, Hạn ≤ 3 ngày, Hạn ≤ 7 ngày, Việc định kỳ (theo hằng ngày, tuần, tháng, quý). Bấm ô số trên Tổng quan mở thẳng danh sách tương ứng. Ô Đã hoàn thành so số việc xong với cùng kỳ tháng (tuần, quý, năm) trước.
- **Lưu đồ quy trình** (trang `/flows`): 6 lưu đồ bằng hình cho người mới đọc: giao việc, nhắc việc, trễ hạn, bot Zalo, người mới vào app, chỉ đạo Ban TGĐ. Số ngày nhắc, leo thang lấy từ `RULES` nên luôn khớp cách app chạy.
- **Tải lịch cho Google Calendar** (trang Lịch biểu): tải file .ics các việc chưa xong đang lọc, nhập vào Google Calendar để hiện trên điện thoại.

## Cấu trúc mã

```
src/
  app/
    login/                 Đăng nhập, đăng ký, 1-Click Demo
    (app)/                 Khung app (thanh bên, header, bộ lọc phạm vi, chuông)
      dashboard/ today/ tasks/ matrix/ kanban/ calendar/ members/ settings/
    api/
      notifications/dispatch, notifications/test
      cron/daily-digest, cron/weekly-report
      calendar/feed
    manifest.ts            PWA manifest
  components/
    app-provider.tsx       Trạng thái chung + mọi quy tắc nghiệp vụ khi lưu task
    ui.tsx                 Hệ thống thiết kế dùng chung (Button, Card, Badge, Drawer...)
    drag-board.tsx         Bảng kéo thả dùng chung cho Kanban và Eisenhower
    task-card.tsx, task-drawer.tsx
  lib/
    tasks.ts               Tính quá hạn, tiến độ, việc định kỳ, thống kê
    rbac.ts                Phân quyền (firestore.rules áp lại phía server)
    backend/local.ts       Lưu trữ chế độ Demo (localStorage)
    backend/firestore.ts   Lưu trữ chế độ Production (Firestore + Firebase Auth)
    server/                NotificationService, nội dung tin, cron, xác thực API
public/sw.js               Service Worker
firestore.rules            Quy tắc bảo mật Firestore
vercel.json                Lịch cron
```

**Quy tắc việc định kỳ:** mỗi việc định kỳ sinh đúng một kỳ kế tiếp, khi nó được Hoàn thành hoặc khi kỳ kế tiếp đã tới. Nghỉ nhiều ngày không bị sinh dồn: app nhảy thẳng tới kỳ chứa hôm nay. Mã kỳ mới cố định theo hạn chót nên 2 máy cùng sinh cũng không bị trùng.

**Bàn giao bắt buộc:** bật "Bắt buộc có link kết quả khi Hoàn thành" thì không chuyển được sang Hoàn thành (ở mọi màn hình, kể cả kéo thả) khi chưa dán link Output.

## Ảnh và phông chữ

Ảnh nền trong `public/img` lấy từ Unsplash (giấy phép miễn phí, dùng thương mại được), mã ảnh: `1586023492125-27b2c045efd7` (thanh bên), `1497366216548-37526070297c` (đầu trang), `1504307651254-35680f356dfd` (bìa dự án), `1541888946425-d81bb19240f5` (đăng nhập). Phông Be Vietnam Pro theo giấy phép OFL, xem `public/fonts/LICENSE.txt`.
