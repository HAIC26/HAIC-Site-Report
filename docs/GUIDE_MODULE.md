# Module: Hướng dẫn lấy mẫu & ghi nhật ký hố khoan (Borehole Sampling & Logging Guide)

Đường dẫn trong app: **/guide** (menu "Hướng dẫn lấy mẫu"). Module thêm vào app hiện tại, dùng chung đăng nhập, danh sách dự án, vai trò, ngôn ngữ và theme sẵn có.

## Phạm vi theo đợt
| Đợt | Nội dung | Trạng thái |
|---|---|---|
| 1 | Cấu trúc dữ liệu, Firestore Rules, chọn dự án, xem hướng dẫn, mục lục, 3 chế độ EN / VI / EN+VI, tìm kiếm, tạo từ mẫu, xuất bản, lưu trữ | **Xong (tài liệu này)** |
| 2 | Trình soạn thảo cho Admin (mục, kéo thả, bảng, ảnh nén, phụ lục), tạo phiên bản mới, lịch sử chỉnh sửa | Chưa làm |
| 3 | In / PDF (cả hướng dẫn, từng mục), kiểm thử cuối | Chưa làm |

## Quyền (dùng đúng 2 vai trò hiện có)
- **admin**: tạo từ mẫu, xuất bản, lưu trữ, xem bản nháp và mục ẩn, xem điểm cần xem xét (quyền `guide.manage` trong `core/permissions.ts`).
- **engineer**: chỉ xem hướng dẫn đã xuất bản (và các phiên bản cũ) của dự án; không ghi được.
- Bảo mật nằm ở **Firestore Rules** (`firebase/firestore.rules`, khối `match /guides/{guideId}`), không chỉ ẩn nút:
  - Chỉ admin tạo/sửa/xóa guides, versions, sections; có kiểm tra trường được phép, trạng thái hợp lệ, `updatedBy.uid` = người đang đăng nhập, `html` tối đa 800 000 ký tự.
  - Người dùng thường chỉ đọc khi `hasPublished == true`; chỉ đọc phiên bản `published/archived` và mục có `published == true`. Bản nháp chỉ admin thấy.
  - Khi hướng dẫn bị lưu trữ (`hasPublished = false`), người dùng thường không đọc được gì, kể cả đọc thẳng đường dẫn.
- Quyền đọc theo dự án: app hiện cho mọi tài khoản `active` đọc mọi dự án, nên module theo đúng quy tắc đó.

## Cấu trúc Firestore (nằm dưới dự án có sẵn, không tạo bộ sưu tập dự án mới)
```
projects/{pid}/guides/borehole-guide                        id cố định: mỗi dự án đúng 1 hướng dẫn, không tạo trùng
   title{en,vi}, hasPublished, archived, publishedVersionId, latestVersionId, createdBy/At, updatedBy/At
projects/{pid}/guides/borehole-guide/versions/{vid}         v1, v2...
   versionNumber, status(draft|published|archived), changeSummary, toc[], intro, footer,
   reviewFlags[], reviewNote, createdBy/At, updatedBy/At, publishedBy/At
projects/{pid}/guides/borehole-guide/versions/{vid}/sections/{sid}   s0..s9, apA..apF
   html (khối song ngữ class="en" / class="vi"), published, updatedBy/At
```
- Tên dự án, địa điểm không được lưu lại trong hướng dẫn. Nội dung dùng token `{{project}}` và được thay bằng tên dự án thật khi hiển thị.
- Mục lục nằm trong tài liệu phiên bản; nội dung từng mục chỉ tải khi mở mục đó (16 mục, mỗi lần mở 1 đọc, có bộ nhớ đệm trong phiên). Tìm kiếm tải cả phiên bản một lần rồi dùng lại.
- Không dùng listener realtime: đọc một lần khi mở trang hoặc sau khi thao tác.
- Chưa cần chỉ mục (index) mới: truy vấn chỉ có một điều kiện lọc, sắp xếp ở phía client.

## Lưu ảnh / sơ đồ
Không dùng Firebase Storage. Các sơ đồ trong mẫu là **SVG nội tuyến** nằm trong HTML. Ảnh Admin tải lên ở đợt 2 sẽ được nén và lưu thành tài liệu riêng trong Firestore (giống cách app đang lưu ảnh), chỉ tải khi mở mục chứa ảnh.

## Nội dung mẫu và điểm cần Admin xem xét
- Nội dung ban đầu chuyển nguyên văn từ file Techo (16 mục: 0–9 và phụ lục A–F, bảng, công thức, ký hiệu, sơ đồ SVG, cảnh báo). Chỉ thay tên dự án bằng token `{{project}}`. Không sửa số liệu kỹ thuật.
- Các điểm nghi vấn được **ghi lại để Admin xem xét, không tự sửa** (hiện ở đầu mục liên quan, chỉ Admin thấy):
  1. Mục 1: hiệp 1 và 2 dài 1 m nhưng bảng ghi 0–20 m dùng hiệp 2 m.
  2. Phụ lục A: đoạn 3 ghi "mảnh <100 mm" nhưng dài 130 mm (kết quả RQD không đổi).
  3. Phụ lục B: các khoảng phân loại N trùng ở giá trị biên.
  4. Phụ lục C: sơ đồ ghi N1/N2 nhưng bước 3 ghi N = N₂ + N₃; cần đối chiếu câu chữ tiêu chí dừng với ASTM D1586.
- Rà soát tự động chỉ gồm Mục 1 và Phụ lục A–C; các mục còn lại chưa được rà soát.

## Bảo mật nội dung hiển thị
HTML luôn được làm sạch bằng DOMPurify trước khi hiển thị (giữ HTML + SVG, chặn script, sự kiện on*, iframe, form, liên kết `javascript:`).

## Triển khai
1. `npm install` (thêm thư viện `dompurify`).
2. Dán lại **toàn bộ** `firebase/firestore.rules` vào Firebase Console, Firestore, Rules, Publish.
3. `npm run build` rồi triển khai GitHub Pages như hiện tại. Không cần cấu hình Firebase khác.
4. Dùng thử: đăng nhập admin, vào menu "Hướng dẫn lấy mẫu", chọn dự án, bấm "Tạo hướng dẫn từ mẫu", rồi "Xuất bản".

## Kiểm tra bắt buộc sau khi dán Rules (chưa chạy được bằng Firebase Emulator)
| # | Tình huống | Kết quả mong đợi |
|---|---|---|
| 1 | Admin tạo hướng dẫn từ mẫu | Thành công, trạng thái Bản nháp v1.0 |
| 2 | Admin xuất bản | Thành công, người dùng thường thấy hướng dẫn |
| 3 | Engineer mở khi chưa xuất bản | Trang báo "chưa có hướng dẫn được xuất bản" |
| 4 | Engineer ghi thẳng vào guides/versions/sections (Console hoặc SDK) | Bị từ chối |
| 5 | Engineer đọc bản nháp / mục có `published == false` | Bị từ chối |
| 6 | Admin lưu trữ hướng dẫn, engineer mở lại | Không thấy |
| 7 | Tạo lần 2 cho cùng dự án | Báo đã tồn tại (id cố định) |
| 8 | Xóa dự án | Xóa luôn guides/versions/sections của dự án đó |
| 9 | Đổi EN / VI / EN+VI | Nội dung và tiêu đề mục đổi ngay; thiếu ngôn ngữ thì có thông báo |
| 10 | Theme sáng / tối / theme cá nhân | Hướng dẫn đổi màu theo theme; sơ đồ dạng "tấm giấy" giữ nền kem |
