/**
 * Hệ thống nền họa tiết theo theme — chỉ dùng cho giao diện app (KHÔNG áp cho PDF).
 * Toàn bộ là CSS gradient / SVG nhỏ nhúng sẵn (data URI), không có ảnh nền lớn, không JS chạy liên tục.
 * Mỗi theme sinh ra 3 bộ biến CSS: auto (theo theme), min (tối giản), deco (trang trí) — chọn bằng thuộc tính data-bgstyle.
 */
export interface BgColors { a: string; b: string; c: string; dark: boolean }
interface Layer { img: string; size: string }
interface Pat { layers: Layer[] }

export type BgStyle = "automatic" | "minimal" | "decorative";
export interface BgPrefs { enabled: boolean; opacity: number; style: BgStyle; animation: boolean }
export const DEFAULT_BG: BgPrefs = { enabled: true, opacity: 20, style: "automatic", animation: false };
export const BG_MIN = 5;
export const BG_MAX = 40;
export function normalizeBg(raw: unknown): BgPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const op = typeof r.opacity === "number" && isFinite(r.opacity) ? Math.round(Math.min(BG_MAX, Math.max(BG_MIN, r.opacity))) : DEFAULT_BG.opacity;
  const style: BgStyle = r.style === "minimal" || r.style === "decorative" ? r.style : "automatic";
  return { enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_BG.enabled, opacity: op, style, animation: typeof r.animation === "boolean" ? r.animation : DEFAULT_BG.animation };
}

const svg = (w: number, h: number, body: string, stroke: string, extra = "") =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' fill='none' stroke='${stroke}' stroke-width='1' ${extra}>${body}</svg>`)}")`;
const L = (img: string, size: string): Pat => ({ layers: [{ img, size }] });
const mix = (c: string, p: number) => `color-mix(in srgb, ${c} ${p}%, transparent)`;

const grid = (c: string, s = 40): Pat => ({ layers: [
  { img: `linear-gradient(${mix(c, 55)} 1px, transparent 1px)`, size: `${s}px ${s}px` },
  { img: `linear-gradient(90deg, ${mix(c, 55)} 1px, transparent 1px)`, size: `${s}px ${s}px` }] });
const dots = (c: string, s = 22): Pat => L(`radial-gradient(${c} 1.2px, transparent 1.7px)`, `${s}px ${s}px`);
const scan = (c: string): Pat => L(`repeating-linear-gradient(0deg, ${mix(c, 80)} 0 1px, transparent 1px 4px)`, "auto");
const ruled = (c: string, m: string): Pat => ({ layers: [
  { img: `repeating-linear-gradient(180deg, transparent 0 27px, ${mix(c, 75)} 27px 28px)`, size: "auto" },
  { img: `linear-gradient(90deg, transparent 71px, ${m} 71px 72px, transparent 72px)`, size: "auto" }] });
const checker = (c: string): Pat => L(`conic-gradient(${mix(c, 70)} 25%, transparent 0 50%, ${mix(c, 70)} 0 75%, transparent 0)`, "44px 44px");
const stripes = (c: string): Pat => L(`repeating-linear-gradient(45deg, ${mix(c, 70)} 0 2px, transparent 2px 14px)`, "auto");
const sunburst = (c: string): Pat => L(`repeating-conic-gradient(from 0deg at 50% 108%, ${mix(c, 80)} 0 1.5deg, transparent 1.5deg 9deg)`, "100% 100%");
const synthGrid = (c: string): Pat => ({ layers: [
  { img: `linear-gradient(${mix(c, 70)} 1px, transparent 1px)`, size: "100% 38px" },
  { img: `linear-gradient(90deg, ${mix(c, 70)} 1px, transparent 1px)`, size: "46px 100%" }] });

const circuit = (c: string, n: string): Pat => L(svg(96, 96,
  `<path d='M0 48H28L40 36H68M48 0V22L60 34M96 70H74L62 82V96M20 96V80L8 68H0M80 0V14L92 26H96'/><circle cx='68' cy='36' r='2.5' fill='${n}'/><circle cx='60' cy='34' r='2' fill='${n}'/><circle cx='8' cy='68' r='2.5' fill='${n}'/><circle cx='92' cy='26' r='2' fill='${n}'/>`, c), "96px 96px");
const fan = (c: string): Pat => L(svg(60, 30, `<path d='M20 30a10 10 0 0 1 20 0M10 30a20 20 0 0 1 40 0M0 30a30 30 0 0 1 60 0'/>`, c), "60px 30px");
const diamonds = (c: string): Pat => L(svg(44, 44, `<path d='M22 2L42 22L22 42L2 22Z'/><path d='M22 12L32 22L22 32L12 22Z'/>`, c), "44px 44px");
const chevron = (c: string): Pat => L(svg(40, 22, `<path d='M0 22L20 2L40 22'/>`, c), "40px 22px");
const botanical = (c: string): Pat => L(svg(90, 90,
  `<path d='M45 88C45 60 28 46 10 42C22 58 34 68 45 88Z'/><path d='M45 88C45 64 60 50 80 46C68 60 58 70 45 88Z'/><path d='M45 88V30M45 52L34 44M45 52L56 44'/><circle cx='45' cy='22' r='4'/>`, c), "90px 90px");
const waves = (c: string): Pat => ({ layers: [
  { img: svg(120, 44, `<path d='M0 22C20 2 40 2 60 22S100 42 120 22'/>`, c), size: "120px 44px" },
  { img: svg(180, 66, `<path d='M0 33C30 3 60 3 90 33S150 63 180 33' stroke-opacity='.6'/>`, c), size: "180px 66px" }] });
const gears = (c: string): Pat => L(svg(110, 110,
  `<circle cx='32' cy='32' r='15'/><circle cx='32' cy='32' r='20' stroke-width='5' stroke-dasharray='3.7 3.7'/><circle cx='32' cy='32' r='5'/>` +
  `<circle cx='82' cy='78' r='11'/><circle cx='82' cy='78' r='15' stroke-width='4' stroke-dasharray='3 3'/><circle cx='82' cy='78' r='3.5'/>`, c), "110px 110px");
const hex = (c: string): Pat => L(svg(56, 100, `<path d='M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100'/><path d='M28 100L0 84V50M28 100L56 84V50'/>`, c), "56px 100px");
const tri = (c: string): Pat => L(svg(48, 42, `<path d='M0 42L24 0L48 42Z'/>`, c), "48px 42px");
const sparkle = (c: string): Pat => L(svg(52, 52, `<path d='M26 18V34M18 26H34'/><circle cx='6' cy='6' r='1.6' fill='${c}'/><circle cx='46' cy='46' r='1.6' fill='${c}'/>`, c), "52px 52px");

const glow = (a: string, b: string, pa: number, pb: number): string =>
  `radial-gradient(60% 55% at 12% -5%, ${mix(a, pa)}, transparent 70%), radial-gradient(55% 55% at 100% 105%, ${mix(b, pb)}, transparent 70%)`;
const glow3 = (a: string, b: string, c: string): string =>
  `radial-gradient(55% 50% at 8% 0%, ${mix(a, 42)}, transparent 70%), radial-gradient(50% 50% at 95% 20%, ${mix(b, 36)}, transparent 70%), radial-gradient(60% 50% at 60% 110%, ${mix(c, 38)}, transparent 70%)`;

type Fam = (c: BgColors) => { auto: Pat; deco: Pat[] };
const FAM: Record<string, Fam> = {
  tva: (c) => ({ auto: c.dark ? scan(c.a) : ruled(c.a, c.b), deco: [c.dark ? scan(c.a) : ruled(c.a, c.b), grid(c.b, 56)] }),
  royal: (c) => ({ auto: diamonds(c.a), deco: [fan(c.a), diamonds(c.c)] }),
  aurora: (c) => ({ auto: waves(c.a), deco: [waves(c.b), dots(c.c, 28)] }),
  sunset: (c) => ({ auto: sunburst(c.a), deco: [sunburst(c.a), waves(c.c)] }),
  prism: (c) => ({ auto: tri(c.a), deco: [tri(c.a), hex(c.b)] }),
  jade: (c) => ({ auto: hex(c.a), deco: [hex(c.a), dots(c.c, 30)] }),
  orchid: (c) => ({ auto: sparkle(c.a), deco: [sparkle(c.a), waves(c.b)] }),
  ocean: (c) => ({ auto: waves(c.a), deco: [waves(c.a), grid(c.b, 64)] }),
  crimson: (c) => ({ auto: botanical(c.a), deco: [botanical(c.a), dots(c.c, 26)] }),
  neon: (c) => ({ auto: circuit(c.a, c.b), deco: [circuit(c.a, c.b), grid(c.c, 48)] }),
  clean: (c) => ({ auto: c.dark ? grid(c.a, 44) : dots(c.a, 20), deco: [dots(c.a, 20), grid(c.b, 60)] }),
  matrix: (c) => ({ auto: c.dark ? scan(c.a) : botanical(c.a), deco: c.dark ? [scan(c.a), grid(c.b, 48)] : [botanical(c.a), waves(c.b)] }),
  purple: (c) => ({ auto: c.dark ? sparkle(c.a) : waves(c.a), deco: [c.dark ? sparkle(c.a) : waves(c.a), c.dark ? waves(c.b) : sparkle(c.b)] }),
  steam: (c) => ({ auto: gears(c.a), deco: [gears(c.a), dots(c.c, 26)] }),
  retro: (c) => ({ auto: c.dark ? synthGrid(c.a) : stripes(c.a), deco: [c.dark ? synthGrid(c.a) : stripes(c.a), sunburst(c.c)] }),
  deco: (c) => ({ auto: fan(c.a), deco: [fan(c.a), chevron(c.b)] }),
  diner: (c) => ({ auto: checker(c.a), deco: [checker(c.a), dots(c.c, 24)] }),
};

const FAMILY_OF: Record<string, string> = {
  "tva-archive": "tva", "tva-terminal": "tva", "royal-gold": "royal", "royal-gold-light": "royal", aurora: "aurora", "aurora-light": "aurora",
  "sunset-blaze": "sunset", "sunrise-light": "sunset", "prism-noir": "prism", "prism-light": "prism", "jade-emperor": "jade", "jade-light": "jade",
  "orchid-noir": "orchid", "orchid-light": "orchid", "ocean-deep": "ocean", "arctic-ice": "ocean", "crimson-night": "crimson", "rose-quartz": "crimson",
  "neon-cyberpunk": "neon", "neon-cyber-light": "neon", "midnight-blue": "clean", "clean-white": "clean", "matrix-green": "matrix", "emerald-light": "matrix",
  "royal-purple": "purple", "lavender-light": "purple", "steampunk-brass": "steam", "steampunk-parchment": "steam", "retro-synthwave": "retro", "retro-pop-light": "retro",
  "art-deco-noir": "deco", "art-deco-ivory": "deco", "retro-diner-night": "diner", "retro-diner-light": "diner",
};

const join = (ps: Pat[]) => { const ls = ps.flatMap((p) => p.layers); return { img: ls.map((l) => l.img).join(", "), size: ls.map((l) => l.size).join(", ") }; };

/** CSS variables nền của một theme. */
export function backgroundVars(id: string, c: BgColors): Record<string, string> {
  const fam = FAM[FAMILY_OF[id] ?? "clean"](c);
  const auto = join([fam.auto]);
  const deco = join(fam.deco);
  const min = join([dots(c.a, 24), grid(c.a, 96)]);
  return {
    "--bg-auto-img": auto.img, "--bg-auto-size": auto.size, "--bg-auto-glow": glow(c.a, c.b, 30, 24),
    "--bg-deco-img": deco.img, "--bg-deco-size": deco.size, "--bg-deco-glow": glow3(c.a, c.b, c.c),
    "--bg-min-img": min.img, "--bg-min-size": min.size, "--bg-min-glow": glow(c.a, c.b, 14, 10),
  };
}
