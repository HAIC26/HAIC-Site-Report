import type { Timestamp } from "firebase/firestore";

/** Ba chế độ hiển thị ngôn ngữ của hướng dẫn. */
export type GuideMode = "en" | "vi" | "both";
export type VersionStatus = "draft" | "published" | "archived";
export interface Bi { en: string; vi: string }
export interface Who { uid: string; name: string }

/** projects/{pid}/guides/{gid} — mỗi dự án một hướng dẫn (id cố định => không tạo trùng). */
export interface Guide {
  id: string;
  title: Bi;
  archived?: boolean;
  hasPublished: boolean;          // có bản đã xuất bản: người dùng thường chỉ thấy khi true
  publishedVersionId?: string;
  latestVersionId?: string;
  createdBy?: Who; createdAt?: Timestamp | null;
  updatedBy?: Who; updatedAt?: Timestamp | null;
}

export interface TocItem {
  id: string;                      // trùng id tài liệu trong .../sections
  kind: "procedure" | "appendix";
  num: string;                     // 0..9 / A..F
  title: Bi;
  visible: boolean;
  parent?: string;                 // id mục cha (mục con hiển thị thụt vào dưới mục cha)
}
export interface ReviewFlag { sectionId: string; note: Bi }

/** projects/{pid}/guides/{gid}/versions/{vid} — mục lục + phần đầu/chân nằm ở đây, nội dung từng mục nằm ở sections. */
export interface GuideVersion {
  id: string;
  versionNumber: string;           // "1.0", "2.0"...
  status: VersionStatus;
  changeSummary: string;
  toc: TocItem[];
  intro: string;                   // HTML (đã có token {{project}})
  footer: string;
  reviewFlags?: ReviewFlag[];      // điểm nghi vấn kỹ thuật cho Admin xem xét — KHÔNG tự sửa
  reviewNote?: Bi;
  createdBy?: Who; createdAt?: Timestamp | null;
  updatedBy?: Who; updatedAt?: Timestamp | null;
  publishedBy?: Who; publishedAt?: Timestamp | null;
}

/** .../versions/{vid}/sections/{sectionId} — HTML song ngữ: khối class="en" và class="vi". */
export interface GuideSection { id: string; html: string; published: boolean }

/** .../guides/borehole-guide/assets/{id} — ảnh/sơ đồ Admin tải lên (đã nén, lưu dạng dataURL trong Firestore). Nội dung chỉ giữ data-asset="id". */
export interface GuideAsset { id: string; dataUrl: string; fileName: string; fileType: string; width: number; height: number; bytes: number; uploadedBy?: Who; uploadedAt?: Timestamp | null }

/** .../guides/borehole-guide/history/{auto} — nhật ký chỉnh sửa (chỉ thêm, chỉ Admin đọc). */
export interface HistoryEntry { id: string; versionId: string; versionNumber: string; action: string; label: string; by: Who; at?: Timestamp | null }
