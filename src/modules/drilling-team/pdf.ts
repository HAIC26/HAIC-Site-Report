/**
 * Xuất PDF A4 từ một phần tử DOM dài (nhiều trang). Chụp 1 lần rồi cắt theo trang, ưu tiên cắt ở ranh giới dòng bảng/khối
 * để không cắt đôi một dòng. Thư viện nặng chỉ tải khi bấm xuất.
 */
export async function exportLongPdf(root: HTMLElement, filename: string): Promise<void> {
  const [{ renderPageCanvas }, { jsPDF }] = await Promise.all([import("@/modules/daily-report/export"), import("jspdf")]);
  const SCALE = 2;
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = await renderPageCanvas(root, SCALE); // html-to-image: chữ không bị lệch như html2canvas
  const rootTop = root.getBoundingClientRect().top;
  const ratio = canvas.height / root.getBoundingClientRect().height; // px canvas / px css
  const pageH = Math.floor((canvas.width * 297) / 210); // chiều cao 1 trang theo px canvas
  const breaks = Array.from(root.querySelectorAll<HTMLElement>("tr, [data-keep]"))
    .map((el) => Math.round((el.getBoundingClientRect().bottom - rootTop) * ratio)).sort((a, b) => a - b);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  let y = 0, page = 0;
  while (y < canvas.height - 1) {
    let end = Math.min(y + pageH, canvas.height);
    if (end < canvas.height) {
      const cand = [...breaks].reverse().find((b) => b <= end && b > y + pageH * 0.4);
      if (cand) end = cand;
    }
    const h = end - y;
    const slice = document.createElement("canvas");
    slice.width = canvas.width; slice.height = h;
    const ctx = slice.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, (h * 210) / canvas.width, undefined, "FAST");
    y = end; page++;
  }
  const { deliverPdf } = await import("@/modules/daily-report/export");
  await deliverPdf(pdf, filename);
}
