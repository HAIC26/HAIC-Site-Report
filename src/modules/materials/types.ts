/** Tài liệu `materials/{id}` — giữ nguyên tên trường như app cũ để nhập được dữ liệu cũ. */
export type Currency = "VND" | "USD";

export interface MaterialTs { toDate?: () => Date; seconds?: number }

export interface Material {
  id: string;
  name?: string;
  category?: string;
  spec?: string;
  price?: number;
  currency?: Currency | string;
  /** Dữ liệu cũ: "Tên - link" gộp một ô. Dữ liệu mới dùng buyLocationName + buyLocationUrl. */
  buyLocation?: string;
  buyLocationName?: string;
  buyLocationUrl?: string;
  imageUrl?: string;
  createdAt?: MaterialTs | null;
  updatedAt?: MaterialTs | null;
  createdBy?: string;
  updatedBy?: string;
}

/** Dữ liệu người dùng nhập (ghi xuống Firestore). */
export interface MaterialInput {
  name: string;
  category: string;
  spec: string;
  price: number;
  currency: Currency;
  buyLocationName: string;
  buyLocationUrl: string;
  imageUrl: string;
}
