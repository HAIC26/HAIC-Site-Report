import DOMPurify from "dompurify";

/**
 * Làm sạch HTML của hướng dẫn trước khi hiển thị (nội dung do Admin soạn và lưu trong Firestore):
 * giữ HTML + SVG nội tuyến (sơ đồ kỹ thuật), class/style; chặn script, sự kiện on*, iframe, form, liên kết javascript:.
 */
export function sanitizeGuideHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true, svg: true, svgFilters: false },
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input", "button", "style", "link", "meta", "foreignObject"],
    FORBID_ATTR: ["srcdoc", "formaction"],
    ALLOW_DATA_ATTR: false,
  });
}
