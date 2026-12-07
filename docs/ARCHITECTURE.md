# HAIC SITE REPORT — KIẾN TRÚC & MÔ HÌNH DỮ LIỆU (v0.2)

## Cấu trúc mã
```
src/app            App.tsx (cổng: đăng nhập → chờ duyệt → app), routes.tsx (lazy), providers/ (Theme, Language, Auth, Feedback, Project)
src/core           permissions.ts (ma trận quyền), activity.ts (nhật ký), dates.ts, images.ts (nén ảnh)
src/design-system  tokens.css, themes.css, index.css
src/components     ui/ (Form, Display, Modal)  layout/ (Header, Sidebar, Switchers, AppLayout)
src/i18n           vi.ts (nguồn chuẩn khóa), en.ts, index.ts
src/lib            firebase.ts, useFirestore.ts (hook nghe realtime), paste.ts
src/modules        dashboard, projects, daily-report, activity-log, settings, auth, coming-soon
firebase/          firestore.rules, firestore.indexes.json
```

## Quyết định chính
- **Router**: HashRouter (`/#/projects/...`) để GitHub Pages chạy được khi F5 mà không cần máy chủ.
- **Cổng truy cập**: `Gate` chỉ gắn `ProjectProvider` (truy vấn dữ liệu) khi `profile.status == "active"`; rules phía server chặn thêm một lớp nữa.
- **Một nguồn dự án**: `ProjectProvider` nghe collection `projects` một lần; ảnh nằm tài liệu riêng nên danh sách nhẹ.
- **Dashboard không đọc subcollection**: dùng `projects/{id}.summary` (số hạng mục, hoàn thành, % TB) do `useSummarySync` tự cập nhật khi mở Dự án/Báo cáo ngày.
- **Cache offline**: Firestore bật IndexedDB persistent cache (xem được dữ liệu đã tải khi mạng yếu).
- **Lazy loading**: mỗi module là một chunk; `html2canvas`/`jsPDF` chỉ tải khi xuất PDF.
- **Ảnh**: nén ngay trên trình duyệt, lưu base64 trong Firestore (không dùng Storage để giữ gói miễn phí). Mỗi tài liệu ≤ 1 MiB nên ảnh bị giới hạn ~600KB.

## Mô hình dữ liệu Firestore
```
users/{uid}                          name, email, role(admin|engineer), status(pending|active|rejected|disabled), createdAt, statusChangedBy, statusChangedAt
settings/company                     nameVi, nameEn, logo(dataUrl)
projects/{id}                        name, location, siteEngineer, manager, startDateSite, endDateSite, workTypes{soil,survey},
                                     nextDayPlan{yyyy-mm-dd:text}, summary{itemsTotal,itemsDone,pctAvg}, createdBy, createdByName, createdAt, updatedAt
  ├─ boreholes/{id}                  name, team, contractVolume, coordN, coordE, elevation, waterLevel, soilM, rockM, note, dailyLog{yyyy-mm-dd:number}
  ├─ surveyItems/{id}                type, customLabel, unit, contractQty, assignee, dailyLog{…}
  ├─ reports/{yyyy-mm-dd}            reportNo, title, weather, equipment, engineer, signDate
  ├─ assets/siteImage                dataUrl
  ├─ assets/reportConfig             layoutImage, layoutHeightMm, layoutCaption, layoutFit, signName, signRole, signature
  └─ activity/{id}                   uid, userName, actionCode, entityType, itemLabel, ts(server)
globalActivity/{id}                  như activity (thao tác không gắn dự án)
```
Tên collection/trường nghiệp vụ giữ **cùng tên** với app cũ để sau này các module còn lại và công cụ chuyển dữ liệu tương thích. `dailyLog` ghi theo đường dẫn trường (`dailyLog.2026-12-05`) nên nhiều người nhập song song không ghi đè nhau.

## Quy tắc tính (port từ app cũ, có test: `progress.test.ts`)
Lũy kế = tổng `dailyLog`, làm tròn 1e-6 · % hạng mục = lũy kế / hợp đồng, không chặn trần · thứ tự bảng: đang làm → hoàn thành → chưa làm, tên tự nhiên.
**Khác app cũ (cần duyệt):** tiến độ *trung bình* mỗi hạng mục tối đa 100% (đổi `CAP_AVERAGE_AT_100` trong `progress.ts` để về như cũ).

## Module (v0.2)
- `modules/drilling-log` (máy khoan + check list), `modules/equipment` (phiếu xuất/nhập + vật tư tiêu hao + `catalog.ts`), `modules/drilling-team` (`calc.ts` tính tiền thuần, có test), `modules/materials` (Excel tự sinh `xlsx.ts`, không thêm thư viện). Mỗi module có `logic.ts`/`calc.ts` thuần + vitest, `data.ts` ghi Firestore, PDF dựng bằng React rồi html2canvas/jsPDF (import động).
- i18n: lõi ở `i18n/vi.ts`/`en.ts`, mỗi module có file riêng `i18n/modules/*.ts` (gộp trong `i18n/index.ts`; test đảm bảo VI/EN đủ khóa).
- Báo cáo ngày: `reportLang.ts` (hàm dịch riêng của báo cáo: auto/vi/en/both), `paginate.ts` nhận chiều cao đầu trang (song ngữ +1 đơn vị).
- Nhập file cũ: `modules/settings/legacy.ts` (hàm thuần, có test) → `backup.ts`.

## Việc còn lại / giới hạn đã biết
- Chưa chạy với Firebase thật (đăng nhập, ghi dữ liệu) và Firestore Rules chưa kiểm thử bằng Emulator (xem bảng kiểm trong DEPLOY_GUIDE). 4 module mới chưa được xem bằng trình duyệt có đăng nhập; PDF của chúng mới kiểm bằng test dựng HTML.
- Sao lưu JSON của app mới chưa gồm dữ liệu module máy khoan/thiết bị/đội khoan.
- Xóa dự án xóa cả dữ liệu 4 module của dự án đó, nhưng không xóa nhật ký hoạt động (rules cấm xóa nhật ký).
- Rules cho phép kỹ sư xóa phiếu thiết bị/đội khoan/vật tư; giao diện chỉ cho admin. Nếu muốn chặt hơn ở phía server thì sửa rules thành chỉ admin được `delete`.
- Bảng giá vật tư nghe cả collection (phân trang ở giao diện); nếu danh mục lên hàng nghìn dòng cần phân trang phía server.
- Nút bật/tắt từng loại bảng trong báo cáo: chưa làm (chờ yêu cầu).
