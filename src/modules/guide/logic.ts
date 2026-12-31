import type { Bi, GuideMode, GuideSection, TocItem } from "./types";
import type { Lang } from "@/i18n";

/** Chế độ mặc định theo ngôn ngữ giao diện. */
export const defaultMode = (ui: Lang): GuideMode => (ui === "en" ? "en" : "vi");

/** Tiêu đề theo chế độ: both -> "EN / VI"; thiếu ngôn ngữ thì lùi về ngôn ngữ còn lại. */
export function titleFor(t: Bi, mode: GuideMode): string {
  if (mode === "both") return t.en && t.vi && t.en !== t.vi ? `${t.en} / ${t.vi}` : t.en || t.vi;
  return t[mode] || "";
}
export const titleMissing = (t: Bi, mode: GuideMode) => (mode === "both" ? !t.en || !t.vi : !t[mode]);

/** Nội dung HTML có khối của ngôn ngữ này không (khối class="en" / class="vi" hoặc inline-en/vi). */
export function hasLang(html: string, lang: "en" | "vi"): boolean {
  return new RegExp(`class="[^"]*\\b(?:${lang}|inline-${lang})\\b`).test(html);
}
/** Các ngôn ngữ còn thiếu so với chế độ đang xem (rỗng = đủ). */
export function missingLangs(html: string, mode: GuideMode): ("en" | "vi")[] {
  const need: ("en" | "vi")[] = mode === "both" ? ["en", "vi"] : [mode];
  return need.filter((l) => !hasLang(html, l));
}

/** Thay token {{project}} bằng tên dự án thật (đã escape). */
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const fillTokens = (html: string, project: { name: string }) => html.replace(/\{\{project\}\}/g, escapeHtml(project.name));

const ENT: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
/** Văn bản thuần (bỏ thẻ, bỏ SVG) để tìm kiếm — không cần DOM nên chạy được ở mọi nơi. */
export function plainText(html: string): string {
  return html.replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<\/(p|div|li|tr|h\d|section)>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m]).replace(/\s+/g, " ").trim();
}

export interface SearchHit { sectionId: string; snippet: string; count: number }
/** Bỏ dấu + hạ chữ thường, GIỮ NGUYÊN độ dài từng ký tự (để vị trí khớp với văn bản gốc khi tô sáng/cắt đoạn trích). */
export function fold(s: string): string {
  let out = "";
  for (const ch of s) {
    if (ch.length !== 1) { out += ch; continue; }
    out += (ch === "đ" || ch === "Đ" ? "d" : ch.normalize("NFD")[0]).toLowerCase();
  }
  return out;
}

/** Tìm không phân biệt hoa/thường và dấu tiếng Việt, trên mục lục + nội dung các mục đã tải (cả hai ngôn ngữ). */
export function searchGuide(query: string, toc: TocItem[], sections: Record<string, GuideSection | undefined>): SearchHit[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const it of toc) {
    if (!it.visible) continue;
    const s = sections[it.id];
    const text = `${it.title.en} ${it.title.vi} ${s ? plainText(s.html) : ""}`;
    const f = fold(text);
    let count = 0, first = -1, from = 0;
    for (;;) { const i = f.indexOf(q, from); if (i < 0) break; if (first < 0) first = i; count++; from = i + q.length; }
    if (!count) continue;
    const a = Math.max(0, first - 40), b = Math.min(text.length, first + q.length + 80);
    hits.push({ sectionId: it.id, count, snippet: `${a > 0 ? "…" : ""}${text.slice(a, b)}${b < text.length ? "…" : ""}` });
  }
  return hits;
}

/** Số phiên bản kế tiếp: "1.0" -> "2.0"; không có -> "1.0". */
export function nextVersionNumber(existing: string[]): string {
  const majors = existing.map((v) => parseInt(v, 10)).filter((n) => Number.isFinite(n));
  return `${majors.length ? Math.max(...majors) + 1 : 1}.0`;
}

/** Mục lục chỉ gồm mục đang hiện (người dùng thường); Admin thấy cả mục ẩn. */
export const visibleToc = (toc: TocItem[], isAdmin: boolean) => (isAdmin ? toc : toc.filter((i) => i.visible));
