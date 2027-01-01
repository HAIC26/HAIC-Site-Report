/**
 * Đổi mọi id trong một vùng (kèm các tham chiếu url(#id), href="#id") để không trùng với bản hiển thị trên màn hình.
 * Bản in nằm cùng tài liệu với trang đang xem (bị ẩn khi in); nếu trùng id thì mẫu tô (pattern) của ký hiệu đất đá trỏ vào bản bị ẩn và hiện ô trống.
 */
export function uniquifyIds(root: Element, suffix: string): number {
  const ids = new Set(Array.from(root.querySelectorAll("[id]"), (e) => e.id));
  if (!ids.size) return 0;
  const fix = (v: string) => v.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (m, q: string, id: string) => (ids.has(id) ? `url(${q}#${id}${suffix}${q})` : m));
  root.querySelectorAll("*").forEach((el) => {
    for (const a of Array.from(el.attributes)) {
      if ((a.name === "href" || a.name === "xlink:href") && a.value.startsWith("#") && ids.has(a.value.slice(1))) el.setAttribute(a.name, `${a.value}${suffix}`);
      else if (a.value.includes("url(")) el.setAttribute(a.name, fix(a.value));
    }
  });
  root.querySelectorAll("[id]").forEach((e) => { if (ids.has(e.id)) e.id = `${e.id}${suffix}`; });
  return ids.size;
}

/** Tối hay sáng theo màu nền hiện tại của app (biến --c-bg). Trả về màu đã chuẩn hóa thành rgb. */
export function readThemeColors(): { dark: boolean; vars: Record<string, string> } {
  const probe = document.createElement("span"); document.body.appendChild(probe);
  const get = (v: string, fb: string) => { probe.style.color = fb; probe.style.color = `var(${v}, ${fb})`; return getComputedStyle(probe).color; };
  const out = { bg: get("--c-bg", "#ffffff"), card: get("--c-card", "#ffffff"), bg2: get("--c-bg-2", "#f4f3ee"), border: get("--c-border", "#cfcbbd"), text: get("--c-text", "#111111"), text2: get("--c-text-2", "#555555"), accent: get("--c-accent", "#1d4d7a") };
  probe.remove();
  const m = out.bg.match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255];
  const lum = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
  return { dark: lum < 0.45, vars: { "--gp-bg": out.bg, "--gp-card": out.card, "--gp-bg2": out.bg2, "--gp-border": out.border, "--gp-text": out.text, "--gp-text2": out.text2, "--gp-accent": out.accent } };
}
