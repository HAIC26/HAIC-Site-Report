# Module: Hướng dẫn lấy mẫu & ghi nhật ký hố khoan (Borehole Sampling & Logging Guide)

Đường dẫn trong app: **/guide** (menu "Hướng dẫn lấy mẫu"). Module thêm vào app hiện tại, dùng chung đăng nhập, danh sách dự án, vai trò, ngôn ngữ và theme sẵn có.

## Phạm vi theo đợt
| Đợt | Nội dung | Trạng thái |
|---|---|---|
| 1 | Cấu trúc dữ liệu, Firestore Rules, chọn dự án, xem hướng dẫn, mục lục, 3 chế độ EN / VI / EN+VI, tìm kiếm, tạo từ mẫu, xuất bản, lưu trữ | **Xong** |
| 2 | Trình soạn thảo cho Admin (mục, kéo thả, bảng, ảnh nén, phụ lục), tạo phiên bản mới, lịch sử chỉnh sửa | **Xong** |
| 3 | In / PDF (cả hướng dẫn, từng mục), kiểm thử cuối | **Xong** |

## Quyền (dùng đúng 2 vai trò hiện có)
- **admin**: tạo từ mẫu, xuất bản, lưu trữ, xem bản nháp và mục ẩn, xem điểm cần xem xét (quyền `guide.manage` trong `core/permissions.ts`).
- **engineer**: chỉ xem hướng dẫn đã xuất bản (và các phiên bản cũ) của dự án; không ghi được.
- Bảo mật nằm ở **Firestore Rules** (`firebase/firestore.rules`, khối `match /guides/{guideId}`), không chỉ ẩn nút:
  - Chỉ admin tạo/sửa/xóa guides, versions, sections; có kiểm tra trường được phép, trạng thái hợp lệ, `updatedBy.uid` = người đang đăng nhập, `html` tối đa 800 000 ký tự (giao diện giới hạn 300 000 ký tự để luôn dưới 1 MiB/tài liệu của Firestore).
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
projects/{pid}/guides/borehole-guide/assets/{aid}           ảnh đã nén (đợt 2)
   dataUrl (JPEG base64, <= 950 000 ký tự), fileName, fileType, width, height, bytes, uploadedBy/At
projects/{pid}/guides/borehole-guide/history/{hid}          nhật ký chỉnh sửa (chỉ thêm)
   versionId, versionNumber, action, label, by, at
```
- Mục lục (`toc[]`) có thêm trường `parent` cho mục con (ví dụ 3.1).
- Rules thêm: `assets` (admin ghi; người dùng thường đọc khi hướng dẫn còn xuất bản) và `history` (admin đọc; chỉ tạo mới, không sửa).
- Ảnh không nằm trong HTML mà được tham chiếu bằng `<img data-asset="id">`; ảnh chỉ tải khi cuộn tới (IntersectionObserver). Ảnh bị xóa khỏi nội dung vẫn còn trong `assets` (ảnh mồ côi, chỉ tốn dung lượng; chưa có chức năng dọn tự động). Mã id ảnh là ngẫu nhiên nên ảnh của bản nháp không lộ ra qua giao diện, nhưng về kỹ thuật người dùng đăng nhập biết đúng id có thể đọc được.
- Tên dự án, địa điểm không được lưu lại trong hướng dẫn. Nội dung dùng token `{{project}}` và được thay bằng tên dự án thật khi hiển thị.
- Mục lục nằm trong tài liệu phiên bản; nội dung từng mục chỉ tải khi mở mục đó (16 mục, mỗi lần mở 1 đọc, có bộ nhớ đệm trong phiên). Tìm kiếm tải cả phiên bản một lần rồi dùng lại.
- Không dùng listener realtime: đọc một lần khi mở trang hoặc sau khi thao tác.
- Chưa cần chỉ mục (index) mới: truy vấn chỉ có một điều kiện lọc, sắp xếp ở phía client.

## Lưu ảnh / sơ đồ
Không dùng Firebase Storage. Các sơ đồ trong mẫu là **SVG nội tuyến** nằm trong HTML. Ảnh Admin tải lên được nén ở trình duyệt (tối đa 1800 px, <= 650 KB, JPEG) và lưu thành tài liệu riêng trong Firestore (`assets`), chỉ tải khi mở mục chứa ảnh. GIF động sẽ thành ảnh tĩnh.

## Nội dung mẫu và điểm cần Admin xem xét
- Nội dung ban đầu chuyển nguyên văn từ file Techo (16 mục: 0–9 và phụ lục A–F, bảng, công thức, ký hiệu, sơ đồ SVG, cảnh báo). Chỉ thay tên dự án bằng token `{{project}}`. Không sửa số liệu kỹ thuật.
- Các điểm nghi vấn được **ghi lại để Admin xem xét, không tự sửa** (hiện ở đầu mục liên quan, chỉ Admin thấy):
  1. Mục 1: hiệp 1 và 2 dài 1 m nhưng bảng ghi 0–20 m dùng hiệp 2 m.
  2. Phụ lục A: đoạn 3 ghi "mảnh <100 mm" nhưng dài 130 mm (kết quả RQD không đổi).
  3. Phụ lục B: các khoảng phân loại N trùng ở giá trị biên.
  4. Phụ lục C: sơ đồ ghi N1/N2 nhưng bước 3 ghi N = N₂ + N₃; cần đối chiếu câu chữ tiêu chí dừng với ASTM D1586.
- Rà soát tự động chỉ gồm Mục 1 và Phụ lục A–C; các mục còn lại chưa được rà soát.

## Chỉnh sửa (đợt 2, chỉ Admin)
- **Vào chế độ sửa**: bản nháp sửa trực tiếp. Bản đã xuất bản: hộp thoại chọn "Tạo phiên bản mới (khuyến nghị)" (sao chép toàn bộ sang bản nháp mới, người dùng chỉ thấy khi xuất bản) hoặc "Sửa trực tiếp" (người dùng thấy ngay, có nhãn cảnh báo). Phiên bản lưu trữ chỉ xem.
- **Soạn thảo**: đậm/nghiêng/gạch chân/chỉ số trên-dưới, tiêu đề, danh sách, liên kết (http/https/mailto), khung cảnh báo, khung ghi chú, khung công thức, cặp đoạn EN/VI, bảng (thêm/xóa hàng cột, gộp/tách ô, canh lề, hàng tiêu đề), ảnh (chọn tệp, dán, kéo thả; chỉnh rộng 25–100%, canh lề, ghép lưới, thay ảnh, mô tả alt, chú thích EN/VI), chế độ mã HTML. Admin sửa được mọi nội dung kể cả số liệu kỹ thuật; các "điểm cần xem xét" chỉ là ghi chú, không khóa gì.
- **Mục lục**: kéo-thả hoặc nút ▲▼, đổi tên EN/VI và số mục, ẩn/hiện, thêm mục/phụ lục/mục con, xóa (có xác nhận, xóa cả mục con); sửa phần mở đầu và chân trang.
- **Lưu**: nút Lưu hoặc Ctrl+S; trạng thái Chưa lưu / Đang lưu / Đã lưu / Lỗi; cảnh báo khi đóng tab, đổi mục, đổi dự án hoặc bấm liên kết sang trang khác lúc còn thay đổi chưa lưu. Nút Quay lại của trình duyệt chưa được chặn. Không có tự động lưu.
- **Lịch sử**: mỗi lần lưu mục/mục lục/khung, thêm/xóa mục, tạo phiên bản, xuất bản, lưu trữ đều ghi một dòng (ai, khi nào, phiên bản); xem bằng nút "Lịch sử chỉnh sửa" (100 dòng mới nhất, chỉ đọc khi mở). Nhật ký ghi thêm là "cố gắng tối đa": lỗi ghi nhật ký không làm hỏng thao tác chính.
- Trình soạn thảo là `contentEditable` tự viết, không dùng bộ soạn theo schema (TipTap...) vì sẽ làm mất sơ đồ SVG và các khối tùy biến của mẫu. Hoàn tác (Ctrl+Z) của trình duyệt dùng được cho gõ chữ/định dạng, nhưng không hoàn tác được thao tác bảng và chèn ảnh theo nút.

## In / lưu PDF (đợt 3, mọi vai trò)
- Nút "In toàn bộ hướng dẫn" và "In mục đang xem" trên thẻ thông tin. Bản in gồm: trang bìa (dự án, tên hướng dẫn, phiên bản, ngày xuất bản, ngày in), mục lục, phần mở đầu, từng mục bắt đầu ở trang mới, chân trang "trang / tổng", tiêu đề chạy (dự án · hướng dẫn · phiên bản). Bố cục song ngữ theo chế độ EN / VI / EN+VI đang chọn; luôn in trên nền trắng (không phụ thuộc theme tối).
- Dùng hộp thoại in của trình duyệt (vector, chữ chọn được): chọn "Lưu dưới dạng PDF". Tên tệp gợi ý: `Dự án - Hướng dẫn - v1.0`.
- Tải tất cả mục và ảnh, đợi giải mã xong mới mở hộp thoại in. Mục ẩn không được in.
- **Giới hạn**: số trang/tiêu đề chạy dùng khung lề `@page` (cần Chrome/Edge 131 trở lên; Firefox/Safari in được nhưng không có số trang). Mục lục **không có số trang** (trình duyệt chưa hỗ trợ). Không có nút "tải PDF một chạm": trình duyệt không cho tạo PDF im lặng mà không dùng thư viện ngoài.
- `@page` có tên (`guide`) và mọi luật in chỉ áp dụng khi có `body.guide-printing`, nên không ảnh hưởng in báo cáo ngày.

## Bảo mật nội dung hiển thị
HTML luôn được làm sạch bằng DOMPurify trước khi hiển thị **và** trước khi lưu (giữ HTML + SVG, chặn script, sự kiện on*, iframe, form, liên kết `javascript:`, ảnh từ địa chỉ ngoài). Nội dung dán vào được làm sạch thêm (bỏ style/class).

## Triển khai
1. `npm install` (thêm `dompurify`; `jsdom` chỉ là thư viện kiểm thử).
2. Dán lại **toàn bộ** `firebase/firestore.rules` (đợt 2 có thêm `assets` và `history`) vào Firebase Console, Firestore, Rules, Publish.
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
| 11 | Engineer thử ghi vào `assets`, `history` hoặc sửa mục | Bị từ chối |
| 12 | Admin sửa bản nháp, Engineer mở hướng dẫn | Engineer vẫn thấy bản đã xuất bản, chưa thấy bản nháp |
| 13 | Admin tải ảnh vào mục, Engineer mở mục | Ảnh hiện (tải chậm khi cuộn tới) |
| 14 | Admin sửa trực tiếp bản đã xuất bản | Engineer thấy ngay sau khi tải lại |
| 15 | Bấm In toàn bộ hướng dẫn, Lưu PDF | Bìa, mục lục, từng mục ở trang mới, có số trang (Chrome/Edge) |

## Kiểm thử đã chạy
- Vitest: logic/tìm kiếm/dữ liệu mẫu, thao tác mục lục, thao tác bảng (gộp/tách/thêm/xóa qua ô gộp), làm sạch HTML (jsdom), tuần tự hóa/dán/liên kết, tên tệp PDF và chuỗi CSS.
- Trình duyệt thật (Playwright/Chromium): thanh công cụ soạn thảo, bảng, chế độ mã HTML; xuất PDF thật bằng `page.pdf()` rồi kiểm tra bằng `pdftotext`/`pdftoppm` (bìa, mục lục, số trang, tiêu đề chạy, in một mục).
- **Chưa kiểm thử được**: Firestore Rules bằng Emulator, và toàn bộ trang với đăng nhập Firebase thật (bảng trên cần Admin chạy tay một lần).
