# HAIC SITE REPORT — HƯỚNG DẪN SỬ DỤNG

## 1. Đăng ký, đăng nhập, duyệt tài khoản
1. Người dùng mới bấm **Đăng ký** (họ tên, email, mật khẩu ≥ 6 ký tự). Sau đó thấy màn **“Tài khoản đang chờ duyệt”** — chưa xem được dữ liệu.
2. **Admin** vào **Cài đặt → Quản lý người dùng → Chờ duyệt** (menu Cài đặt có chấm đỏ báo số người chờ), chọn vai trò rồi bấm **Duyệt** hoặc **Từ chối**.
3. Người dùng đăng nhập lại (hoặc đợi vài giây, màn hình tự cập nhật) là vào được app.
4. Admin có thể **Khóa/Mở khóa** hoặc đổi vai trò người khác. Không tự đổi/khóa chính mình.

| Vai trò | Quyền |
|---|---|
| **Quản trị viên** | Mọi thao tác, gồm xóa dự án, duyệt/khóa/đổi vai trò người dùng |
| **Kỹ sư** | Tạo/sửa dự án, nhập khối lượng, lập báo cáo; không xóa dự án, không quản lý người dùng |

## 2. Thanh trên cùng
Logo + tên app · **chọn dự án đang làm việc** (áp dụng cho Báo cáo ngày, Nhật ký…) · **VI | EN** · nút **Sáng/Tối** · menu người dùng (Hồ sơ, Đăng xuất). Ngôn ngữ và giao diện được nhớ cho lần sau. Menu trái thu gọn bằng nút ở đáy; trên điện thoại bấm biểu tượng ☰.

## 3. Dự án
- **Dự án mới**: tên, vị trí, kỹ sư hiện trường, người phụ trách, ngày bắt đầu/kết thúc, loại việc, ảnh vị trí.
- Thẻ dự án: sửa ✎, **nhân bản** (chép hố khoan, hạng mục, ảnh; **không** chép khối lượng), xóa 🗑 (chỉ admin).
- Bấm vào thẻ để mở **trang chi tiết**:
  - Chọn **ngày** ở góc phải. Ô **“Hoàn thành hôm nay”** nhập số mét/khối lượng của ngày đó, nhấn Enter hoặc bấm ra ngoài để lưu. Lũy kế, còn lại, % tự tính. Xóa trống ô để xóa số của ngày.
  - Tab **Khảo sát địa chất**: thêm/sửa/xóa hố khoan; **Dán từ Excel** (cột: Tên | KL hợp đồng | X | Y | Z | Đội khoan, cách nhau bằng Tab).
  - Tab **Khảo sát địa hình**: 7 hạng mục chuẩn (đổ mốc, chôn mốc, kiểm tra mốc, dẫn thủy chuẩn, RTK, công trình ngầm, drone) hoặc hạng mục tự nhập.
  - Biểu tượng cục tẩy: xóa số liệu của ngày đang chọn cho hạng mục đó.
  - **Kế hoạch ngày tiếp theo** ở cuối trang (lưu khi bấm ra ngoài ô).

## 4. Tổng quan
Chỉ đọc số liệu tổng hợp đã lưu nên mở nhanh: số dự án, tiến độ trung bình, đã hoàn thành / đang làm / chưa bắt đầu, dự án cần chú ý, số dự án theo người phụ trách. **Lưu ý:** số tổng hợp của một dự án được cập nhật khi có người mở trang Dự án đó hoặc Báo cáo ngày; dự án mới nhập khối lượng nhưng chưa ai mở lại có thể hiện số cũ.
Tiến độ trung bình tính **mỗi hạng mục tối đa 100%** (như GEO-REPORT PRO); % của từng hạng mục vẫn có thể vượt 100% để phản ánh thực tế.

## 5. Báo cáo ngày
Chọn dự án (thanh trên) và **ngày**. Bên trái nhập liệu, bên phải xem trước các trang A4 (điện thoại: nút **Nhập liệu / Xem trước**).
- **Dự án & báo cáo**: tiêu đề, số báo cáo (tự gợi ý `BCN-01…` theo ngày bắt đầu), thời tiết, kỹ sư, thiết bị, **công việc tiếp theo** (có mẫu câu nhanh), **logo + tên công ty (VI/EN)** — logo/tên áp dụng cho mọi báo cáo.
- **Mặt bằng**: tải ảnh mặt bằng, kéo thanh **chiều cao khung (60–220 mm)**, chọn *Vừa khung* hoặc *Lấp đầy khung*, sửa chú thích. Mặt bằng áp dụng cho cả dự án.
- **Chữ ký**: nhập họ tên + chức danh, **vẽ chữ ký** bằng chuột/ngón tay rồi **Dùng chữ ký này** (hoặc **tải ảnh chữ ký**), chọn ngày ký.
- Mọi thay đổi **tự động lưu** (thông báo “Đã lưu lúc …”); **Hoàn tác** quay lại tối đa 30 bước chỉnh sửa trong phiên.
- Nút trên cùng: **Sao chép tóm tắt** (dán Zalo/email), **In (Vector)** (chữ sắc nét; chọn “Lưu thành PDF” trong hộp thoại in), **Xuất PDF** (ảnh chất lượng cao, tải về `HAIC_Report_<dự án>_<ngày>.pdf`).
- **Ngôn ngữ báo cáo** (ô trên cùng tab Dự án & báo cáo): *Theo giao diện*, *Tiếng Việt*, *English* hoặc **Song ngữ Việt / Anh** (tiêu đề cột hai dòng, nhãn “VI / EN”, tên công ty cả hai ngôn ngữ). Báo cáo luôn có **thanh Tiến độ chung** ngay dưới phần thông tin dự án. Bảng dài tự sang trang kế tiếp và lặp tiêu đề cột.

## 6. Nhật ký
Xem ai làm gì, lúc nào: theo dự án đang chọn hoặc **Tất cả** (mỗi dự án lấy 40 bản ghi mới nhất + nhật ký chung). Lọc theo người dùng, tìm kiếm. Nhật ký không sửa/xóa được.

## 7. Nhật ký máy khoan
Theo dự án đang chọn. **Thêm/sửa/xóa máy khoan**, lọc theo máy. Mỗi máy có **nhật ký theo ngày** (người vận hành, kỹ sư, giờ ca, giờ tạm ngưng + lý do, các khoảng hỏng máy, hạng mục sửa chữa — chọn nhiều hoặc tự nhập); mỗi ô **lưu riêng ngay khi nhập** (hiện “đang lưu / đã lưu”). Ngày chưa có nhật ký sẽ lấy từ ngày gần nhất trước đó. Tab **Check list công việc**: mỗi máy + ngày có đúng một phiếu. **Xuất PDF**: nhật ký một ngày, lịch sử sửa chữa, check list.

## 8. Xuất/Nhập thiết bị
Theo dự án đang chọn. **Lập phiếu xuất kho** (chọn từ Bảng giá vật tư hoặc tự nhập, dòng trùng tên + quy cách được cộng dồn, chỉ lưu dòng có số lượng > 0), **sửa phiếu** (chưa nhập kho), **nhập kho** từng mục (đã trả / hư hỏng / mất / ghi chú), **Lặp lại dự án trước** (lấy phiếu gần nhất của dự án khác làm nháp). Tab **Vật tư tiêu hao**: số lượng theo ngày, còn lại = đã xuất − tiêu hao; sửa phiếu xuất thì “Đã xuất” tự cập nhật. Xuất PDF phiếu xuất, phiếu nhập, báo cáo tiêu hao. Chỉ admin được xóa phiếu.

## 9. Khối lượng đội khoan
Chọn đội khoan → hiện các hố khoan đã hoàn thành (≥ 100%) để tính tiền. Hai cách tính: **khoán** (đơn giá đất/đá) và **công nhật** (khoảng ngày, số công, đơn giá, sửa từng ngày), cộng **phụ cấp** và **tạm ứng**; tiền tệ cộng riêng, không quy đổi. Phiếu “đang mở” của đội được nạp lại để cập nhật tiếp. **Lưu tiến độ**, **Đóng phiếu**, **Hoàn thành + Xuất PDF**, phiếu **tổng hợp nhiều đội**, lịch sử phiếu. Chỉ admin được xóa.

## 10. Bảng giá vật tư
Danh mục **dùng chung toàn hệ thống** (không theo dự án): tìm kiếm, lọc nhóm, thêm/sửa/sao chép (admin + kỹ sư), xóa (admin), giá VND/USD kèm thời điểm và người xác nhận gần nhất, nơi mua (tên + link), phân trang 25 dòng. **Xuất Excel** và **Xuất PDF**.

## 11. Cài đặt
Hồ sơ (đổi tên) · **Đổi mật khẩu** (cần mật khẩu hiện tại) · Giao diện & ngôn ngữ · **Sao lưu/nhập dự án JSON** (xuất một dự án gồm hố khoan, hạng mục, báo cáo ngày, ảnh; nhập luôn **tạo dự án mới**, không ghi đè) · **Quản lý người dùng** (chỉ admin).

### Nhập file sao lưu của app cũ
Cài đặt → Sao lưu → **Nhập**, chọn file `*_backup.json` xuất từ app cũ (nút Xuất JSON của dự án trong app cũ). App tự nhận ra định dạng cũ, chuyển đổi rồi tạo **một dự án mới**: thông tin dự án, kế hoạch ngày tiếp theo, ảnh vị trí, hố khoan, hạng mục và khối lượng theo ngày. Thứ tự hố khoan/hạng mục giữ như cũ. Hạng mục lạ thành “tự nhập”; ngày/giá trị hỏng bị bỏ và báo số cảnh báo (chi tiết ở Console). File cũ **không chứa** nhật ký máy khoan, phiếu thiết bị, khối lượng đội khoan, bảng giá vật tư — các phần này không chuyển được qua file đó.

> Lưu ý: file JSON sao lưu của **app mới** hiện chưa gồm dữ liệu của 4 module mới (máy khoan, thiết bị, đội khoan; Bảng giá vật tư vốn dùng chung nên không nằm trong dự án).
