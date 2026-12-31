import type { Role } from "@/types";

export type Action =
  | "project.create" | "project.edit" | "project.delete"
  | "data.write"      // nhập/sửa hố khoan, hạng mục, khối lượng, báo cáo
  | "users.manage"    // duyệt/từ chối/khóa tài khoản, đổi vai trò
  | "settings.company"
  | "guide.manage";     // tạo/sửa/xuất bản/lưu trữ hướng dẫn lấy mẫu & ghi nhật ký (chỉ admin)

/** Ma trận quyền theo vai trò. Chỉ có 2 vai trò: Quản trị viên và Kỹ sư (đã bỏ "Người xem"). */
const MATRIX: Record<Role, Action[]> = {
  admin: ["project.create", "project.edit", "project.delete", "data.write", "users.manage", "settings.company", "guide.manage"],
  engineer: ["project.create", "project.edit", "data.write", "settings.company"],
};

export function can(role: Role | undefined | null, action: Action): boolean {
  return !!role && MATRIX[role]?.includes(action);
}
