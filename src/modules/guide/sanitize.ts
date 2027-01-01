import DOMPurify from "dompurify";

/** Ảnh trong hướng dẫn chỉ được tham chiếu bằng data-asset (id tài liệu assets) hoặc data:image; chặn ảnh ngoài để không bị theo dõi/rò rỉ. */
let hooked = false;
function ensureHook() {
  if (hooked) return; hooked = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.nodeName === "IMG") {
      const src = node.getAttribute("src");
      if (src && !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(src)) node.removeAttribute("src");
    }
  });
}

/**
 * Làm sạch HTML của hướng dẫn trước khi hiển thị (nội dung do Admin soạn và lưu trong Firestore):
 * giữ HTML + SVG nội tuyến (sơ đồ kỹ thuật), bảng, figure, class/style; chặn script, sự kiện on*, iframe, form, liên kết javascript:.
 */
export function sanitizeGuideHtml(html: string): string {
  ensureHook();
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true, svg: true, svgFilters: false },
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input", "button", "style", "link", "meta", "foreignObject"],
    FORBID_ATTR: ["srcdoc", "formaction"],
    ADD_ATTR: ["data-asset", "data-w", "target"],
    ALLOW_DATA_ATTR: false,
  });
}
