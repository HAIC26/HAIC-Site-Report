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

/** Tài liệu `projects/{id}/drillChecklists/{machineId}_{dKey}`. */
export interface DrillChecklist {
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
export interface ChecklistDraft {
  items: Record<string, boolean>;
  otherEnabled: boolean;
  custom: CustomTask[];
}
