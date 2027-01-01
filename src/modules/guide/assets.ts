import { loadAsset } from "./data";

/**
 * Gán src cho các ảnh <img data-asset="id"> trong một vùng nội dung.
 * Mặc định chỉ tải ảnh khi sắp cuộn tới (IntersectionObserver) để không đọc mọi ảnh cùng lúc; eager = tải hết (khi in/xuất PDF).
 * Trả về hàm hủy và (với eager) một Promise hoàn tất khi mọi ảnh đã giải mã xong.
 */
export function hydrateAssets(root: HTMLElement, pid: string, eager = false): { stop: () => void; done: Promise<void> } {
  const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img[data-asset]:not([data-ready])"));
  const fill = async (img: HTMLImageElement) => {
    if (img.dataset.ready || img.dataset.loading) return;
    img.dataset.loading = "1";
    try {
      const a = await loadAsset(pid, img.dataset.asset ?? "");
      if (a) { img.src = a.dataUrl; if (!img.getAttribute("width")) img.setAttribute("width", String(a.width)); if (!img.getAttribute("height")) img.setAttribute("height", String(a.height)); img.dataset.ready = "1"; }
      else { img.classList.add("g-img-missing"); img.dataset.ready = "missing"; }
    } catch { img.classList.add("g-img-missing"); }
    finally { delete img.dataset.loading; }
  };
  if (eager || typeof IntersectionObserver === "undefined") {
    const done = Promise.all(imgs.map(async (i) => { await fill(i); try { await i.decode(); } catch { /* ảnh lỗi: bỏ qua */ } })).then(() => undefined);
    return { stop: () => undefined, done };
  }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); void fill(e.target as HTMLImageElement); } }), { rootMargin: "300px" });
  imgs.forEach((i) => io.observe(i));
  return { stop: () => io.disconnect(), done: Promise.resolve() };
}
