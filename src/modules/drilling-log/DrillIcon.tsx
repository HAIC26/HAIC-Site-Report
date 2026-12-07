import { useId } from "react";

/** Biểu tượng mũi khoan (port từ drillIconSvg của app cũ; màu theo token để đúng Dark mode). */
export function DrillIcon({ size = 20 }: { size?: number }) {
  const gid = `drill-${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${gid})`} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={gid} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--c-danger)" />
          <stop offset="55%" stopColor="var(--c-accent)" />
          <stop offset="100%" stopColor="var(--c-accent)" />
        </linearGradient>
      </defs>
      <rect x="10" y="2" width="4" height="2.6" rx="0.5" />
      <path d="M10.2 4.6 L9.4 14.5" /><path d="M13.8 4.6 L14.6 14.5" /><path d="M9.4 14.5 L12 21 L14.6 14.5" />
      <path d="M9.9 8 L14.1 8" /><path d="M9.65 11.2 L14.35 11.2" />
    </svg>
  );
}
