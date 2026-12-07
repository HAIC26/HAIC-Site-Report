/** Kiểu dữ liệu module Xuất/Nhập thiết bị + Vật tư tiêu hao. Tên trường GIỮ NGUYÊN như app cũ. */
export interface TsLike { toDate?: () => Date; seconds?: number }

/** Một dòng trong phiếu xuất kho (`projects/{id}/equipmentLogs/{logId}.items[]`). */
export interface LogItem {
  materialId?: string | null;
  name?: string;
  /** Phiếu rất cũ: tên tự nhập / id danh mục cũ. */
  customName?: string;
  itemId?: string;
  spec?: string | null;
  imageUrl?: string | null;
  qty: number;
  /** Tồn còn lại sau khi khấu trừ vật tư tiêu hao (ghi khi xuất báo cáo tiêu hao). */
  remainingQty?: number;
}

export interface CheckinItem {
  name: string;
  spec: string | null;
  issuedQty: number;
  returnedQty: number;
  damagedQty: number;
  lostQty: number;
  note: string;
}

export interface CheckinRecord {
  items: CheckinItem[];
  checkedInAt?: TsLike | null;
  checkedInBy?: string;
}

export interface EquipmentLog {
  id: string;
  items: LogItem[];
  createdAt?: TsLike | null;
  createdBy?: string;
  checkin?: CheckinRecord | null;
}

/** `projects/{id}/consumables/{id}` */
export interface Consumable {
  id: string;
  name: string;
  unit?: string;
  dailyLog?: Record<string, number>;
  sourceLogId?: string;
  sourceItemIndex?: number;
  issuedQty?: number | null;
}

/** Phần dùng của `materials/{id}` (Bảng giá vật tư). */
export interface MaterialLite {
  id: string;
  name?: string;
  spec?: string;
  category?: string;
  imageUrl?: string;
}

/** Dòng nháp trong phiếu đang lập/sửa. */
export interface DraftItem extends LogItem { name: string; qty: number }

/** Giá trị nhập ở bước nhập kho (giữ chuỗi để gõ được ô trống). */
export interface CheckinRow { returned: string; damaged: string; lost: string; note: string }
