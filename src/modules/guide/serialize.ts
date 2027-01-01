import { sanitizeGuideHtml } from "./sanitize";

/** Chuyển nội dung đang soạn thành HTML để lưu: bỏ phần chỉ dùng khi soạn (src ảnh nạp từ assets, lớp chọn, mark tìm kiếm) rồi làm sạch. */
export function serializeEditor(root: HTMLElement): string {
  const c = root.cloneNode(true) as HTMLElement;
  c.querySelectorAll("[contenteditable]").forEach((e) => e.removeAttribute("contenteditable"));
  c.querySelectorAll("img[data-asset]").forEach((i) => { ["src", "data-ready", "data-loading", "width", "height"].forEach((a) => i.removeAttribute(a)); i.classList.remove("g-img-missing", "g-sel"); });
  c.querySelectorAll(".g-stale, .g-review").forEach((e) => e.classList.remove("g-stale", "g-review"));
  c.querySelectorAll(".g-sel").forEach((e) => { e.classList.remove("g-sel"); if (!e.getAttribute("class")) e.removeAttribute("class"); });
  c.querySelectorAll("img.g-img-missing").forEach((i) => i.classList.remove("g-img-missing"));
  c.querySelectorAll("[class]").forEach((e) => { if (!e.getAttribute("class")?.trim()) e.removeAttribute("class"); });
  c.querySelectorAll("mark.g-hit").forEach((m) => m.replaceWith(document.createTextNode(m.textContent ?? "")));
  c.querySelectorAll("a[href]").forEach((a) => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); });
  return sanitizeGuideHtml(c.innerHTML).trim();
}

/** Làm sạch HTML dán từ nơi khác (Word, web): giữ cấu trúc, bỏ style/class/id để không kéo theo định dạng lạ. */
export function cleanPasted(html: string): string {
  const doc = new DOMParser().parseFromString(sanitizeGuideHtml(html), "text/html");
  doc.body.querySelectorAll("*").forEach((e) => { ["style", "class", "id", "align", "width", "height", "bgcolor"].forEach((a) => { if (!(a === "width" && e.tagName === "IMG")) e.removeAttribute(a); }); });
  doc.body.querySelectorAll("img").forEach((i) => { if (!i.getAttribute("data-asset")) i.remove(); });
  return doc.body.innerHTML;
}

/** Chỉ cho phép liên kết http(s), mailto, và neo nội bộ. */
export const safeUrl = (u: string): string | null => {
  const v = u.trim();
  return /^(https?:\/\/|mailto:|#)/i.test(v) ? v : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(v) ? `https://${v}` : null;
};
