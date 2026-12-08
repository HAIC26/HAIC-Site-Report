type MsgKey = "common.permissionDenied" | "common.saveFailed";

/** Chọn thông báo lỗi đúng với nguyên nhân: chỉ báo "không có quyền" khi Firestore thật sự từ chối quyền. */
export function errorMessage(e: unknown, t: (key: MsgKey) => string): string {
  const code = (e as { code?: string } | null)?.code ?? "";
  return code === "permission-denied" || code === "unauthenticated" ? t("common.permissionDenied") : t("common.saveFailed");
}
