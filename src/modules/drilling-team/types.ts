import type { Timestamp } from "firebase/firestore";

export type Currency = "USD" | "VND";
export type PayMethod = "contract" | "daily";
export type SheetStatus = "open" | "completed";

/** Khoản phụ cấp / tạm ứng. date = yyyy-mm-dd (phụ cấp của phiếu cũ có thể để trống). */
export interface MoneyItem { date: string; amount: number; currency: Currency | string; note: string }

/** Một khoảng ngày làm việc (yyyy-mm-dd). Đội nghỉ giữa chừng thì thêm nhiều khoảng. */
export interface DateRange { startDate: string; endDate: string }

export interface DailyOverride { workerCount?: number; laborCount?: number; workerRate?: number; laborRate?: number }
export type DailyOverrides = Record<string, DailyOverride>;

/** Phần dữ liệu người dùng nhập của 1 phiếu (đúng tên trường của app cũ, để nhập được dữ liệu cũ). */
export interface SheetData {
  method: PayMethod;
  team: string;
  drillTeamRep: string;
  boreholeIds: string[];
  soilRate: number; soilCurrency: Currency | string; rockRate: number; rockCurrency: Currency | string;
  startDate: string; endDate: string;
  /** Các khoảng ngày bổ sung (ngoài khoảng đầu startDate–endDate). Phiếu cũ không có -> []. */
  extraRanges?: DateRange[];
  workerRate: number; workerCurrency: Currency | string; laborRate: number; laborCurrency: Currency | string;
  workerCount: number; laborCount: number;
  dailyOverrides: DailyOverrides;
  allowances: MoneyItem[];
  advances: MoneyItem[];
}

/** Phiếu lưu trong projects/{id}/drillTeamPayments. Các trường đều tùy chọn vì phiếu cũ không đầy đủ. */
export interface DrillTeamPayment extends Partial<SheetData> {
  id: string;
  status?: SheetStatus;
  // Phiếu rất cũ: một ô phụ cấp duy nhất
  allowanceAmount?: number; allowanceCurrency?: string; allowanceNote?: string;
  createdAt?: Timestamp | null; updatedAt?: Timestamp | null; createdBy?: string; updatedBy?: string;
}

export interface DayRow { dKey: string; workerCount: number; laborCount: number; workerRate: number; laborRate: number }
export type Totals = Record<string, number>;
