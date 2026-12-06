# HAIC SITE REPORT — HƯỚNG DẪN TRIỂN KHAI (DEPLOY)

Làm lần lượt từ Bước 1 đến Bước 8. Toàn bộ dùng gói **miễn phí** (Firebase Spark + GitHub Pages). Khoảng 30–40 phút.

> App này dùng **Firebase project MỚI**, tách hoàn toàn khỏi app cũ (`dailyhub-ceb34`). Không bước nào đụng tới dữ liệu app cũ.

---

## Bước 1. Tạo Firebase project mới
1. Vào https://console.firebase.google.com → **Add project** (Thêm dự án).
2. Đặt tên, ví dụ `haic-site-report`. Tắt Google Analytics (không cần) → **Create project**.
3. Nên tạo **2 project**: `haic-site-report-dev` (để thử) và `haic-site-report` (dùng thật). Làm Bước 1–5 cho từng project.

## Bước 2. Thêm ứng dụng Web và lấy cấu hình
1. Trong project: biểu tượng **`</>` (Web)** → đặt tên app → **Register app** (KHÔNG cần bật Firebase Hosting).
2. Màn hình hiện đoạn `firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." }`. **Giữ lại 6 giá trị này** cho Bước 6.

## Bước 3. Bật đăng nhập Email/Password
**Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**

## Bước 4. Tạo Firestore Database
1. **Build → Firestore Database → Create database.**
2. Vị trí: chọn gần Việt Nam (ví dụ `asia-southeast1` Singapore). **Vị trí không đổi được sau này.**
3. Chọn **Production mode** → Create.

## Bước 5. Dán Firestore Rules (BẮT BUỘC — đây là lớp bảo mật chính)
1. **Firestore Database → tab Rules.**
2. Xóa toàn bộ nội dung cũ, dán **toàn bộ** file `firebase/firestore.rules` trong gói này → **Publish**.
3. ⚠️ Rules chưa được kiểm thử tự động bằng Firebase Emulator. Hãy chạy **bảng kiểm ở Bước 8** trên project **dev** trước khi dùng project thật.

## Bước 6. Cấu hình để chạy thử trên máy (tùy chọn)
Cần cài Node.js 20+ (https://nodejs.org).
```bash
cd haic-site-report
cp .env.example .env        # Windows: copy .env.example .env
# mở .env, điền 6 giá trị ở Bước 2 (dùng project DEV)
npm install
npm run dev                  # mở http://localhost:5173
```
Lệnh khác: `npm test` (chạy kiểm thử), `npm run build` (đóng gói vào thư mục `dist`).

## Bước 7. Đưa lên GitHub Pages (tài khoản GitHub mới)
1. Đăng nhập tài khoản GitHub mới → **New repository** (ví dụ `haic-site-report`, Public hoặc Private tùy gói) → **không** tích “Add README”.
2. Upload mã nguồn (giải nén gói zip này, **không** đưa thư mục `node_modules`, `dist` và file `.env` lên):
   ```bash
   cd haic-site-report
   git init && git add . && git commit -m "HAIC SITE REPORT v0.1"
   git branch -M main
   git remote add origin https://github.com/<TÀI-KHOẢN>/haic-site-report.git
   git push -u origin main
   ```
   (hoặc dùng GitHub Desktop / nút **Add file → Upload files**; file `.gitignore` đã loại các thư mục không cần.)
3. Thêm cấu hình Firebase **thật** (project production) vào Secrets: **Settings → Secrets and variables → Actions → New repository secret**, tạo đủ 6 secret, đúng tên:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
4. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
5. Vào tab **Actions** → workflow “Deploy to GitHub Pages” tự chạy (hoặc bấm **Run workflow**). Khi xanh, địa chỉ app là `https://<TÀI-KHOẢN>.github.io/haic-site-report/`.
6. **Cho phép tên miền đăng nhập:** Firebase → Authentication → **Settings → Authorized domains → Add domain** → nhập `<TÀI-KHOẢN>.github.io`. (Thiếu bước này, đăng nhập sẽ lỗi.)
7. *(Khuyến nghị)* Google Cloud Console → APIs & Services → Credentials → API key của app web → **Application restrictions: Websites** → thêm `https://<TÀI-KHOẢN>.github.io/*`.

> Nếu repo Private trên gói GitHub miễn phí không dùng được Pages: đặt repo Public (mã nguồn không chứa mật khẩu; bảo mật nằm ở Firestore Rules), hoặc build local (`npm run build`) rồi đưa thư mục `dist` lên hosting khác.

## Bước 8. Tạo Admin đầu tiên và kiểm tra
**Admin đầu tiên phải tạo thủ công** (app không cho ai tự thành admin):
1. Mở app → **Đăng ký** tài khoản của anh (sẽ thấy màn “Tài khoản đang chờ duyệt”).
2. Firebase Console → **Firestore Database → Data → collection `users`** → mở tài liệu có email của anh.
3. Sửa 2 trường: `role` = `admin`, `status` = `active` → Save.
4. Quay lại app (tự cập nhật hoặc F5): vào được hệ thống. Từ giờ **Cài đặt → Quản lý người dùng** để duyệt người khác.
5. **Tạo ít nhất 2 admin** (admin không tự đổi/khóa được chính mình).

### Bảng kiểm bảo mật trên project DEV (làm trước khi dùng thật)
| # | Thao tác | Kết quả đúng |
|---|---|---|
| 1 | Đăng ký tài khoản B | Thấy màn “chờ duyệt”, không thấy dữ liệu |
| 2 | Tài khoản B (chưa duyệt) mở DevTools gọi đọc `projects` | Bị từ chối (permission-denied) |
| 3 | B thử tự sửa `role` thành `admin` (Console trình duyệt) | Bị từ chối |
| 4 | Admin duyệt B làm Kỹ sư | B vào được app, tạo/sửa dự án được |
| 5 | B (Kỹ sư) thử xóa dự án / mở danh sách người dùng | Không có nút xóa; đọc `users` bị từ chối |
| 6 | Admin khóa B | B đăng nhập lại → màn “đã bị khóa” |
| 7 | Ghi nhật ký với `uid` người khác | Bị từ chối |

## Cập nhật phiên bản sau này
Sửa mã → `git push` lên `main` → GitHub Actions tự build và đăng lại. Rules chỉ đổi khi anh dán lại ở Bước 5.

## Sao lưu
- Dữ liệu từng dự án: app → **Cài đặt → Sao lưu & nhập dự án (JSON)**.
- Toàn bộ database: Google Cloud Console → Firestore → Import/Export (cần bật billing, nên chỉ dùng khi thật sự cần); hoặc xuất JSON từng dự án định kỳ.

## Xử lý lỗi thường gặp
| Hiện tượng | Nguyên nhân / cách xử lý |
|---|---|
| Trang đăng nhập báo “Chưa cấu hình Firebase” | Thiếu `.env` (chạy local) hoặc thiếu Secrets (GitHub). Build lại sau khi thêm |
| `auth/unauthorized-domain` | Chưa thêm `<tài-khoản>.github.io` vào Authorized domains (Bước 7.6) |
| Đăng ký xong báo lỗi quyền | Chưa publish Rules (Bước 5) hoặc tạo Firestore chưa xong |
| Trắng trang sau khi deploy | Source của Pages chưa chọn “GitHub Actions”, hoặc workflow đang lỗi (xem tab Actions) |
| Danh sách dự án trống dù có dữ liệu | Tài khoản chưa `active`, hoặc đang trỏ nhầm project Firebase |
