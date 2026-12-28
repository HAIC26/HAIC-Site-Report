import type { Timestamp } from "firebase/firestore";

export type Role = "admin" | "engineer";
export type UserStatus = "pending" | "active" | "rejected" | "disabled";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  createdAt?: Timestamp | null;
}

export type DailyLog = Record<string, number>;

export interface ProjectSummary { itemsTotal: number; itemsDone: number; pctAvg: number }

export interface Project {
  id: string;
  name: string;
  location?: string;
  siteEngineer?: string;
  manager?: string;
  startDateSite?: string;
  endDateSite?: string;
  workTypes?: { soil?: boolean; survey?: boolean };
  nextDayPlan?: Record<string, string>;
  summary?: ProjectSummary;
  createdBy?: string;
  createdByName?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Borehole {
  id: string;
  name: string;
  team?: string;
  contractVolume?: number;
  coordN?: string;
  coordE?: string;
  /** Tọa độ thực tế (coordN/coordE = tọa độ thiết kế). */
  actualN?: string;
  actualE?: string;
  startDate?: string; // yyyy-mm-dd
  endDate?: string;
  elevation?: string;
  waterLevel?: string;
  soilM?: number;
  rockM?: number;
  note?: string;
  dailyLog?: DailyLog;
}

export const SURVEY_TYPES = ["benchmark_place", "benchmark_bury", "benchmark_check", "leveling", "rtk", "underground", "drone"] as const;
export type SurveyType = (typeof SURVEY_TYPES)[number] | "custom";
// Đơn vị lưu trong DB giữ nguyên như app cũ: "mốc" | "Ha" | "" (hiển thị qua bảng dịch).
export const SURVEY_DEFAULT_UNITS: Record<string, string> = {
  benchmark_place: "mốc", benchmark_bury: "mốc", benchmark_check: "mốc", leveling: "mốc", rtk: "Ha", underground: "", drone: "Ha",
};

export interface SurveyItem {
  id: string;
  type: SurveyType;
  customLabel?: string;
  unit?: string;
  contractQty?: number;
  assignee?: string;
  dailyLog?: DailyLog;
}

export interface ActivityEntry {
  id: string;
  uid?: string;
  userName: string;
  actionCode?: string;
  entityType?: string;
  itemLabel?: string;
  ts?: Timestamp | null;
  projectId?: string | null;
}

/** Thông tin báo cáo của MỘT ngày: projects/{id}/reports/{yyyy-mm-dd} */
/** Một dòng nhật trình công việc trong ngày (bảng "Work Activity Timeline"). */
export interface WorkRow { id: string; loc: string; from: string; to: string; content: string; note: string }
/** Ảnh hoạt động trong ngày: projects/{id}/reportPhotos/{auto}, lọc theo dKey. */
export interface ActivityPhoto { id: string; dKey: string; image: string; caption: string; order: number }

export interface ReportMeta {
  workToday?: WorkRow[]; // bảng công việc hôm nay
  workNext?: WorkRow[]; // bảng công việc dự kiến ngày mai
  reportNo?: string;
  title?: string;
  weather?: string;
  equipment?: string;
  engineer?: string;
  signDate?: string;
}

/** Cấu hình báo cáo CẤP DỰ ÁN (mặt bằng + chữ ký): projects/{id}/assets/reportConfig */
export interface ReportConfig {
  layoutImage?: string; // dataUrl
  layoutHeightMm?: number;
  layoutCaption?: string; // chú thích tự nhập
  layoutCaptionPreset?: "borehole" | "project" | "survey" | ""; /* "" = không dùng mẫu (merge-save không xóa được undefined) */ // chú thích chọn nhanh (ưu tiên hơn chữ tự nhập)
  layoutFit?: "contain" | "cover";
  signName?: string;
  signRole?: string;
  signature?: string; // dataUrl PNG nền trong suốt
  equipment?: string; // thiết bị mặc định của dự án (lưu đến khi người dùng sửa)
  weather?: string; // thời tiết lần chọn gần nhất: tự điền cho ngày mới, chọn lại được
  showPhotos?: boolean; // bảng ảnh hoạt động
  showTodayWork?: boolean; // bảng công việc hôm nay
  showNextWork?: boolean; // bảng công việc ngày mai
  showPlan?: boolean; // bảng kế hoạch ngày tiếp theo & ghi chú (mặc định bật)
  sectionOrder?: ReportSectionId[]; // thứ tự các mục trong báo cáo
  autoFill?: boolean; // tự kéo mục nhỏ lên lấp chỗ trống
  showBoreholeSummary?: boolean; // bảng 2: tổng hợp theo hố khoan
  showActualCoord?: boolean; // bảng địa chất: cột tọa độ thực tế N/E (mặc định bật)
  reportLang?: "auto" | "vi" | "en" | "both"; // ngôn ngữ báo cáo (mặc định: theo giao diện)
  // Tiêu đề riêng của dự án (để trống = dùng thông tin công ty chung / mặc định của app)
  brandNameVi?: string; brandNameEn?: string; brandTagVi?: string; brandTagEn?: string; brandLogo?: string;
  // Chân trang PDF báo cáo ngày: mặc định = tên app; "company" = tên công ty; "custom" = chữ tự nhập
  footerMode?: "default" | "company" | "custom";
  footerText?: string;
  footerShowDate?: boolean; // mặc định bật
  footerShowPage?: boolean; // mặc định bật
}

export type ReportSectionId = "progress" | "plan" | "layout" | "work" | "next" | "photos";

/** Logo + tên công ty dùng chung mọi báo cáo: settings/company */
export interface CompanySettings { nameVi?: string; nameEn?: string; logo?: string }
