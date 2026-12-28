import type { TranslationKey } from "@/i18n";
import type { ReportConfig } from "@/types";

/** Chú thích mặt bằng chọn nhanh: lưu mã, khi in sẽ dịch theo ngôn ngữ báo cáo. */
export const CAPTION_PRESETS = [
  { id: "borehole", key: "rp.cap.borehole" },
  { id: "project", key: "rp.cap.project" },
  { id: "survey", key: "rp.cap.survey" },
] as const satisfies readonly { id: string; key: TranslationKey }[];
export type CaptionPresetId = (typeof CAPTION_PRESETS)[number]["id"];
export const CAPTION_CUSTOM = "__custom__";

const presetKey = (id?: string) => CAPTION_PRESETS.find((p) => p.id === id)?.key;

/** Giá trị ô chọn: "" (mặc định) / mã mẫu / tự nhập (có chữ tự nhập sẵn hoặc đang ở chế độ tự nhập). */
export function captionSelectValue(cfg: Pick<ReportConfig, "layoutCaption" | "layoutCaptionPreset">, customMode: boolean): string {
  if (customMode) return CAPTION_CUSTOM;
  if (presetKey(cfg.layoutCaptionPreset)) return cfg.layoutCaptionPreset!;
  return (cfg.layoutCaption ?? "").trim() ? CAPTION_CUSTOM : "";
}

/** Chữ in dưới ảnh mặt bằng: mẫu (dịch theo báo cáo) > chữ tự nhập > mặc định. */
export function resolveCaption(cfg: Pick<ReportConfig, "layoutCaption" | "layoutCaptionPreset">, t: (k: TranslationKey) => string): string {
  const k = presetKey(cfg.layoutCaptionPreset);
  if (k) return t(k);
  return (cfg.layoutCaption ?? "").trim() || t("rp.layoutCaptionDefault");
}
