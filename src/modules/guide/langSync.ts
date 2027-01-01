/**
 * Đồng bộ nội dung song ngữ trong trình soạn thảo: khi sửa một ngôn ngữ, đoạn tương ứng ở ngôn ngữ kia được đánh dấu "cần cập nhật"
 * (lớp g-stale, chỉ tồn tại khi đang soạn, không lưu). Nút dịch sẽ dịch các đoạn đó (và đoạn còn trống) bằng dịch vụ miễn phí, rồi đánh dấu "cần xem lại" (g-review).
 */
export type L = "en" | "vi";
const other = (l: L): L => (l === "en" ? "vi" : "en");
const langOf = (e: Element): L | null => (e.classList.contains("en") ? "en" : e.classList.contains("vi") ? "vi" : null);
const EMPTY = /[\u200b\s]/g;
export const textOf = (e: Element) => (e.textContent ?? "").replace(/\u200b/g, "").replace(/\s+/g, " ").trim();
export const isBlank = (e: Element) => (e.textContent ?? "").replace(EMPTY, "") === "";

/** Phần tử en/vi gần nhất chứa nút đang xét (không đi vượt ra ngoài vùng soạn). */
export function langBlock(node: Node | null, root: Element): Element | null {
  let el: Element | null = node instanceof Element ? node : node?.parentElement ?? null;
  while (el && el !== root) { if (langOf(el)) return el; el = el.parentElement; }
  return null;
}
/** Đoạn tương ứng: anh em liền kề mang lớp ngôn ngữ còn lại. */
export function counterpart(el: Element): Element | null {
  const l = langOf(el); if (!l) return null;
  const want = other(l);
  for (const s of [el.nextElementSibling, el.previousElementSibling]) if (s && langOf(s) === want && s.tagName !== "SCRIPT") return s;
  return null;
}

/** Gọi sau mỗi lần sửa: đoạn vừa sửa hết "cần cập nhật", đoạn tương ứng trở thành "cần cập nhật". */
export function markAfterEdit(node: Node | null, root: Element): void {
  const el = langBlock(node, root); if (!el) return;
  el.classList.remove("g-stale", "g-review");
  const c = counterpart(el);
  if (c && !isBlank(el)) c.classList.add("g-stale");
}

export interface Job { target: HTMLElement; source: HTMLElement; from: L; to: L; text: string }
/** Các đoạn cần dịch: đánh dấu g-stale, hoặc chỉ một bên có chữ còn bên kia trống. Bỏ qua khối chứa bảng/sơ đồ/danh sách lồng. */
export function collectJobs(root: Element): Job[] {
  const jobs: Job[] = []; const seen = new Set<Element>();
  root.querySelectorAll<HTMLElement>(".en, .vi").forEach((el) => {
    if (seen.has(el)) return;
    const c = counterpart(el) as HTMLElement | null; if (!c) return;
    seen.add(el); seen.add(c);
    const pair: [HTMLElement, HTMLElement] = [el, c];
    for (const [tgt, src] of [pair, [c, el] as [HTMLElement, HTMLElement]]) {
      const need = tgt.classList.contains("g-stale") || (isBlank(tgt) && !isBlank(src));
      if (!need || isBlank(src) || src.querySelector("svg,table,ul,ol,img,figure")) continue;
      if (jobs.some((j) => j.target === tgt)) continue;
      // Cả hai cùng cần: ưu tiên bên vừa sửa, tức bên KHÔNG có g-stale
      if (src.classList.contains("g-stale") && !isBlank(tgt)) continue;
      jobs.push({ target: tgt, source: src, from: langOf(src)!, to: langOf(tgt)!, text: textOf(src) });
    }
  });
  return jobs;
}
export const applyTranslation = (j: Job, text: string) => { j.target.textContent = text; j.target.classList.remove("g-stale"); j.target.classList.add("g-review"); };

// ---- Dịch ----
const TOKEN = /\{\{\s*project\s*\}\}/gi;
/** Cắt theo câu thành các đoạn <= max ký tự (MyMemory giới hạn ~500 byte mỗi yêu cầu). */
export function chunk(text: string, max = 400): string[] {
  const parts = text.match(/[^.!?;:]+[.!?;:]?\s*/g) ?? [text];
  const out: string[] = []; let cur = "";
  for (const p of parts) {
    if ((cur + p).length <= max) { cur += p; continue; }
    if (cur) out.push(cur.trim());
    if (p.length <= max) cur = p; else { for (let i = 0; i < p.length; i += max) out.push(p.slice(i, i + max).trim()); cur = ""; }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

export class TranslateLimitError extends Error {}
/** Dịch một đoạn bằng MyMemory (miễn phí, không cần khóa). Giữ nguyên token {{project}}. */
export async function translateText(text: string, from: L, to: L, f: typeof fetch = fetch): Promise<string> {
  const safe = text.replace(TOKEN, "XPROJECTX");
  const res: string[] = [];
  for (const c of chunk(safe)) {
    const r = await f(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(c)}&langpair=${from}|${to}`);
    if (r.status === 429) throw new TranslateLimitError("limit");
    if (!r.ok) throw new Error(`http ${r.status}`);
    const j = (await r.json()) as { responseStatus?: number | string; responseData?: { translatedText?: string } };
    const t = j.responseData?.translatedText ?? "";
    if (Number(j.responseStatus) === 429 || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t)) throw new TranslateLimitError("limit");
    if (Number(j.responseStatus) !== 200 || !t) throw new Error("bad response");
    res.push(t);
  }
  return res.join(" ").replace(/XPROJECTX/gi, "{{project}}").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}
