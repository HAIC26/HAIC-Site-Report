/**
 * Xuất PDF: thư viện nặng chỉ được tải khi người dùng bấm xuất.
 *
 * Mỗi trang A4 được chụp bằng html-to-image (dùng chính bộ dựng chữ của trình duyệt) rồi ghép vào PDF.
 * Trước đây dùng html2canvas: nó tự vẽ lại chữ nên chữ trong ô bảng bị lệch xuống, "díu" vào đường kẻ.
 */
/**
 * Vẽ lại mọi <img> của trang lên canvas bằng drawImage.
 * Lý do: trên iPhone/Safari, html-to-image (SVG foreignObject) thường làm MẤT ảnh nhúng dạng data URL
 * (ảnh mặt bằng, logo, chữ ký) — ô ảnh hiện trống. drawImage thì không phụ thuộc cơ chế đó nên luôn có ảnh.
 */
function paintImages(page: HTMLElement, canvas: HTMLCanvasElement, imgs: HTMLImageElement[]): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pageRect = page.getBoundingClientRect();
  const sx = pageRect.width / (page.offsetWidth || 1);   // phòng trường hợp trang đang bị thu nhỏ bằng CSS transform
  const k = canvas.width / (page.offsetWidth || 1);      // CSS px -> điểm ảnh canvas
  for (const img of imgs) {
    if (!img.naturalWidth || !img.naturalHeight) continue;
    const r = img.getBoundingClientRect();
    const x = ((r.left - pageRect.left) / sx) * k, y = ((r.top - pageRect.top) / sx) * k;
    const w = (r.width / sx) * k, h = (r.height / sx) * k;
    if (w < 1 || h < 1) continue;
    const fit = getComputedStyle(img).objectFit;
    let dw = w, dh = h;
    const ratio = img.naturalWidth / img.naturalHeight;
    if (fit === "contain" || fit === "scale-down") { if (w / h > ratio) dw = h * ratio; else dh = w / ratio; }
    else if (fit === "cover") { if (w / h > ratio) dh = w / ratio; else dw = h * ratio; }
    const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
    try {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();   // không tràn ra ngoài khung ảnh
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    } catch (e) { console.warn("paintImages", e); }
  }
}

export async function renderPageCanvas(page: HTMLElement, pixelRatio = 2): Promise<HTMLCanvasElement> {
  const { toCanvas } = await import("html-to-image");
  const width = page.offsetWidth;
  const height = page.offsetHeight;
  const imgs = Array.from(page.querySelectorAll<HTMLImageElement>("img"));
  // Đảm bảo ảnh đã giải mã xong trước khi chụp/vẽ.
  await Promise.all(imgs.map((i) => (i.decode ? i.decode().catch(() => undefined) : undefined)));
  // Ẩn ảnh (vẫn giữ chỗ) khi chụp, rồi vẽ lại bằng canvas để chắc chắn có ảnh trên mọi trình duyệt.
  const prev = imgs.map((i) => i.style.visibility);
  imgs.forEach((i) => { i.style.visibility = "hidden"; });
  try {
    const canvas = await toCanvas(page, {
      pixelRatio, backgroundColor: "#ffffff", width, height,
      skipFonts: true, // PDF luôn dùng font hệ thống cố định; không nhúng font web của theme
      // Bỏ bóng đổ của trang (chỉ dùng để xem trên màn hình) để không lẫn vào bản PDF.
      style: { boxShadow: "none", margin: "0" },
    });
    imgs.forEach((i, n) => { i.style.visibility = prev[n]; });
    paintImages(page, canvas, imgs);
    return canvas;
  } finally {
    imgs.forEach((i, n) => { i.style.visibility = prev[n]; });
  }
}

/**
 * Giao file PDF cho người dùng.
 * - Điện thoại/máy tính bảng: mở bảng chia sẻ của hệ điều hành CHỈ với file PDF (không kèm liên kết/văn bản)
 *   để gửi thẳng qua Zalo, Telegram, Mail... Nếu trình duyệt không cho chia sẻ thì tải file về.
 * - Máy tính: tải file về.
 * Không dùng pdf.save() vì trên iPhone nó mở PDF trong tab mới (địa chỉ blob:) nên bảng chia sẻ kèm cả liên kết.
 */
export async function deliverPdf(pdf: import("jspdf").jsPDF, filename: string): Promise<void> {
  const blob = pdf.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const isTouch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  if (isTouch && typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file] }); return; }
    catch (e) { if ((e as DOMException)?.name === "AbortError") return; /* người dùng đóng bảng chia sẻ */ }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function exportPdf(root: HTMLElement, filename: string): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const pages = Array.from(root.querySelectorAll<HTMLElement>(".a4-page"));
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  // Đợi font web nạp xong trước khi chụp để chữ không bị đổi font giữa chừng.
  if (document.fonts?.ready) await document.fonts.ready;
  for (let i = 0; i < pages.length; i++) {
    const canvas = await renderPageCanvas(pages[i]);
    if (i > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297, undefined, "FAST");
  }
  await deliverPdf(pdf, filename);
}

export function safeFileName(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "report";
}
