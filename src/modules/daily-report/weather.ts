import type { TranslationKey } from "@/i18n";

/** Thời tiết chọn nhanh — giá trị lưu/in ra PDF là tiếng Anh; "key" chỉ dùng để dịch gợi ý trên giao diện. */
export const WEATHER_PRESETS = [
  { value: "Sunny", key: "rp.wx.sunny" },
  { value: "Rain", key: "rp.wx.rain" },
  { value: "Heavy rain", key: "rp.wx.heavyRain" },
  { value: "Cloudy", key: "rp.wx.cloudy" },
  { value: "Storm", key: "rp.wx.storm" },
] as const satisfies readonly { value: string; key: TranslationKey }[];

export const WEATHER_CUSTOM = "__custom__";

/** Giá trị ô chọn: trống / tên mẫu / "tự nhập" (khi có chữ không thuộc mẫu, hoặc người dùng đang ở chế độ tự nhập). */
export function weatherSelectValue(weather: string | undefined, customMode: boolean): string {
  const w = (weather ?? "").trim();
  if (customMode) return WEATHER_CUSTOM;
  if (!w) return "";
  return WEATHER_PRESETS.some((p) => p.value === w) ? w : WEATHER_CUSTOM;
}
