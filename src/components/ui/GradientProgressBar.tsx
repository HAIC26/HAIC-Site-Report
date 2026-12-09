import { useEffect, useState } from "react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { gradientStops, themeById, type SkinId } from "@/theme/themes";

interface Props {
  /** 0–100 (ngoài khoảng sẽ được cắt). */
  value: number;
  /** Chiều cao (px). */
  height?: number;
  /** Bật/tắt hiệu ứng chạy khi đổi giá trị (mặc định theo cài đặt "Hiệu ứng" của người dùng). */
  animate?: boolean;
  /** Hiển thị % ngay trên thanh (thanh đủ cao) hoặc bên phải. */
  label?: boolean;
  /** Ép dùng gradient của một theme cụ thể (mặc định: theme đang dùng). */
  theme?: SkinId;
  className?: string;
}

const reduced = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

/** Thanh tiến độ gradient dạng viên thuốc, dùng chung toàn app. Glow chỉ có ở theme neon. */
export function GradientProgressBar({ value, height = 8, animate, label = false, theme, className = "" }: Props) {
  const { effective } = useTheme();
  const skin = theme ?? effective.themeId;
  const def = skin === "default" ? undefined : themeById(skin);
  const stops = gradientStops(skin, def?.mode ?? effective.mode);
  const v = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const anim = (animate ?? effective.animations) && !reduced();

  // Chỉ chạy hiệu ứng khi giá trị đổi (không có animation lặp vô hạn).
  const [shown, setShown] = useState(anim ? 0 : v);
  useEffect(() => { const id = requestAnimationFrame(() => setShown(v)); return () => cancelAnimationFrame(id); }, [v]);
  const w = anim ? shown : v;

  const glow = def?.neon ? `0 0 ${Math.max(6, height)}px var(--c-glow, transparent)` : "none";
  // Gradient trải trên phần đã đầy -> luôn thấy đủ các màu của theme ở mọi mức tiến độ.
  const fill: React.CSSProperties = {
    width: `${w}%`, height: "100%", borderRadius: 9999,
    backgroundImage: `linear-gradient(90deg, ${stops.join(", ")})`,
    boxShadow: w > 0 ? glow : "none",
    transition: anim ? "width 600ms cubic-bezier(.22,.8,.3,1)" : "none",
  };
  const inside = label && height >= 16;
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative w-full overflow-hidden rounded-full" style={{ height, background: "var(--c-track, var(--c-bg-2))" }}
        role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
        <div style={fill} />
        {inside && <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums" style={{ color: "#fff", textShadow: "0 0 3px rgba(0,0,0,.65), 0 0 1px rgba(0,0,0,.8)" }}>{v.toFixed(1)}%</span>}
      </div>
      {label && !inside && <span className="shrink-0 text-xs font-semibold tabular-nums text-fg">{v.toFixed(0)}%</span>}
    </div>
  );
}
