import type { Timestamp } from "firebase/firestore";

/** Một khoảng hỏng máy / sửa chữa trong ngày (giờ dạng "HH:mm", có thể rỗng). */
export interface BreakdownPeriod { start: string; end: string }

/** Nhật ký 1 ngày của 1 máy khoan — lưu tại `dailyLogs.{yyyy-mm-dd}` (giữ nguyên tên trường như app cũ). */
export interface DayLog {
  operator?: string;
  engineer?: string;
  morningStart?: string;
  lunchBreak?: string;
  afternoonStart?: string;
  endOfDay?: string;
  breakdownPeriods?: BreakdownPeriod[];
  /** Chuỗi các hạng mục ngăn cách bằng "; " (hạng mục có sẵn + phần tự nhập). */
  repairItem?: string;
  suspensionTime?: string;
  suspensionReason?: string;
}
export type DayLogField = keyof DayLog;

export interface DrillMachine {
  id: string;
  name: string;
  dailyLogs?: Record<string, DayLog>;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomTask { text: string; done: boolean }

/** Một việc trong check list. `preset` = mã gợi ý có sẵn (hiển thị theo ngôn ngữ app); `text` chỉ có khi người dùng gõ/sửa. */
export interface ChecklistTask { id: string; preset?: string; text: string; done: boolean }

/** Tài liệu `projects/{id}/drillChecklists/{machineId}_{dKey}`. */
export interface DrillChecklist {
  tasks?: ChecklistTask[];
  /** Dữ liệu cũ (trước khi đổi sang danh sách tự chọn) — vẫn đọc được. */
  items?: Record<string, boolean>;
  otherEnabled?: boolean;
  customTasks?: CustomTask[];
  machineId?: string;
  teamName?: string;
  dKey?: string;
  createdBy?: string;
  updatedBy?: string;
  updatedByUid?: string;
}

/** Trạng thái đang soạn của checklist trên màn hình. */
export interface ChecklistDraft { tasks: ChecklistTask[] }
