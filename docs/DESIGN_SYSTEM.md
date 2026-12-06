# HAIC SITE REPORT — DESIGN SYSTEM

Mọi module **phải** dùng lại các thành phần dưới đây. Không tự đặt màu/cỡ chữ/bo góc riêng trong module.

## 1. Cấu trúc
```
src/design-system/tokens.css   Biến không phụ thuộc theme: font, cỡ chữ, bo góc, chiều cao, z-index, thời gian chuyển động
src/design-system/themes.css   Màu Light / Dark (:root[data-theme="light|dark"])
src/design-system/index.css    Tailwind + lớp dùng chung (.ctl .btn .card .tbl .badge) + kiểu báo cáo A4
tailwind.config.js             Ánh xạ token → tên lớp Tailwind (bg-card, text-muted, border-line, ...)
src/components/ui              Form, Display, Modal      · src/components/layout  Header, Sidebar, Switchers
```

## 2. Màu (token → Tailwind)
| Token | Light | Dark | Lớp Tailwind |
|---|---|---|---|
| `--c-primary` | #17365D | #172B45 | `bg-primary` |
| `--c-accent` | #2563EB | #60A5FA | `bg-accent` `text-accent` |
| `--c-teal` | #0F9D9A | #2DD4BF | `text-teal` |
| `--c-bg` | #F3F6FA | #111827 | `bg-bg` |
| `--c-bg-2` | #E9EEF5 | #1F2937 | `bg-bg-2` |
| `--c-card` | #FFFFFF | #243244 | `bg-card` |
| `--c-text` | #263445 | #F1F5F9 | `text-fg` |
| `--c-text-2` | #64748B | #A8B4C4 | `text-muted` |
| `--c-success / warning / danger` | #16A36A / #E9A23B / #DC4C4C | #34D399 / #FBBF24 / #F87171 | `text-success` … |
| `--c-border` | #DCE3EC | #37465A | `border-line` |

Quy tắc: **cấm hex/rgb trong file module**. Chỉ dùng lớp Tailwind theo token hoặc `var(--c-…)`. Ngoại lệ duy nhất: **báo cáo A4** (xem mục 6) luôn nền trắng chữ đen dù đang ở theme nào.
Tailwind không hỗ trợ độ trong suốt kiểu `text-muted/70` với biến CSS; dùng `opacity-70`.

## 3. Chữ, khoảng cách, hình khối
Font `Inter / Segoe UI` (đủ dấu tiếng Việt) · cỡ chữ `--fs-xs … --fs-2xl` · bo góc `--r-sm/md/lg` (6/8/12px) · chiều cao điều khiển `--h-ctl` 38px, `--h-ctl-sm` 32px · chuyển động `--dur` 120ms, **không** hiệu ứng glow/gradient/neon. Số liệu trong bảng dùng `tabular-nums`.

## 4. Thành phần dùng chung
| Nhóm | Thành phần | Vị trí |
|---|---|---|
| Nút | `.btn` + `.btn-primary / -secondary / -danger / -ghost / -sm`, `.icon-btn` | index.css |
| Form | `TextInput, NumberInput, DateInput, TextArea, Select, Checkbox` (nhãn, lỗi, gợi ý, `aria-invalid`) | components/ui/Form.tsx |
| Hiển thị | `StatCard, ProgressBar, PctBadge, PageHeader, Tabs, EmptyState, LoadingState, ErrorState`, bảng `.tbl`, huy hiệu `.badge-*` | components/ui/Display.tsx |
| Phản hồi | `Modal`, `useFeedback().toast()`, `useFeedback().confirm()` | Modal.tsx, FeedbackProvider |
| Điều hướng | `AppHeader, Sidebar (mở rộng / thu gọn / ngăn kéo mobile), ProjectSelector, LanguageSwitcher, ThemeSwitcher, UserMenu` | components/layout |
| Báo cáo | `ReportDocument` (các trang A4), `SignaturePad`, `exportPdf` | modules/daily-report |

Mọi thành phần: hỗ trợ Light/Dark, VI/EN (nhận chuỗi đã dịch), có trạng thái hover/focus/disabled/lỗi, nhãn truy cập (`aria-*`), vùng chạm ≥ 32px.

## 5. Theme & ngôn ngữ
- **Theme**: `ThemeProvider` quản lý toàn cục. Script trong `index.html` áp theme **trước khi vẽ** nên không nhấp nháy. Ưu tiên: lựa chọn đã lưu (`localStorage: sh_theme`) → theo hệ điều hành → Light. Đổi theme không tải lại trang.
- **Ngôn ngữ**: `LanguageProvider` + `useT()`. Khóa lưu `sh_lang`, mặc định `vi`. Đổi không tải lại trang.
- **Quy ước dịch**: mọi chữ hiển thị đi qua `t("namespace.key")`, khai báo trong `src/i18n/vi.ts` (nguồn chuẩn) và `en.ts`. Test `i18n.test.ts` **bắt buộc** VI và EN cùng bộ khóa, không rỗng, cùng tham số `{…}`. Không dịch dữ liệu người dùng nhập (tên dự án, nhân sự…). Khóa theo nhóm: `common.* nav.* auth.* project.* bh.* sv.* qty.* dash.* rp.* act.* set.*`.

## 6. Báo cáo A4 / PDF
- Luôn **nền trắng, chữ đen** (lớp `.a4-page`, `.rpt-*`) — chỉ khung xem trước theo theme.
- Cố định 210×297mm; dòng bảng cao cố định 5.2mm và **một dòng** (cắt bằng “…”) để chia trang chính xác.
- Chia trang bằng `paginate.ts` (đơn vị dòng, có test): bảng dài tự sang trang và lặp lại hàng tiêu đề; khối tổng hợp / kế hoạch / ký tên không bị cắt đôi.
- Xuất PDF: `html2canvas` + `jsPDF` (**chỉ tải khi bấm xuất**). In vector: `window.print()` với CSS `@media print` (chữ rõ, file nhẹ).

## 7. Breakpoint
| Khoảng | Bố cục |
|---|---|
| < 640px (điện thoại) | Một cột, menu dạng ngăn kéo, bảng cuộn ngang, báo cáo chuyển qua lại Nhập liệu / Xem trước |
| 640–1023px (tablet) | Lưới 2 cột cho thẻ, menu ngăn kéo |
| ≥ 1024px (laptop/desktop) | Sidebar cố định (thu gọn được), báo cáo chia trái nhập liệu / phải xem trước |

## 8. Thêm module mới
1. Tạo `src/modules/<ten>/` (pages, components, data, validation).
2. Thêm khóa dịch vào `vi.ts` + `en.ts` (nhóm riêng).
3. Thêm 1 dòng vào `NAV_ITEMS` (Sidebar.tsx) và 1 route lazy trong `src/app/routes.tsx`.
4. Dùng `can(role, action)` (core/permissions.ts) để ẩn nút; thêm quy tắc tương ứng trong `firebase/firestore.rules`.
5. Ghi nhật ký qua `logActivity(...)`. Chạy `npm test` và `npm run build`.
