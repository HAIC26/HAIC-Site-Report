/**
 * Nén ảnh ngay trên trình duyệt và trả về dataURL. Ảnh được lưu trong Firestore (không dùng Storage),
 * mỗi document tối đa 1 MiB nên hàm tự giảm chất lượng/kích thước cho tới khi nhỏ hơn maxBytes.
 */
export interface CompressOptions {
  maxWidth: number;
  maxHeight: number;
  type: "image/jpeg" | "image/png";
  quality?: number;
  maxBytes: number;
}

export class ImageTooBigError extends Error {}

export function dataUrlBytes(dataUrl: string): number {
  const i = dataUrl.indexOf(",");
  return Math.ceil(((dataUrl.length - i - 1) * 3) / 4);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("invalid image"));
    img.src = src;
  });
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("cannot read file"));
    r.readAsDataURL(file);
  });
}

type Drawable = { src: CanvasImageSource; width: number; height: number; close: () => void };

/** Mở ảnh lớn (ảnh điện thoại 12–50 MP) mà không nạp cả dataURL vào bộ nhớ; ưu tiên createImageBitmap (tự xoay theo EXIF). */
async function openDrawable(file: Blob, maxSide: number): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { src: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close?.() };
    } catch { /* thử cách khác */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return { src: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    const img = await loadImage(await readAsDataUrl(file));
    void maxSide;
    return { src: img, width: img.width, height: img.height, close: () => {} };
  }
}

export async function compressImage(file: Blob, opt: CompressOptions): Promise<string> {
  const img = await openDrawable(file, Math.max(opt.maxWidth, opt.maxHeight));
  try {
    let scale = Math.min(1, opt.maxWidth / img.width, opt.maxHeight / img.height);
    let quality = opt.quality ?? 0.8;
    // Giảm dần kích thước + chất lượng cho tới khi đủ nhẹ; ảnh lớn đến đâu cũng tự co lại.
    for (let attempt = 0; attempt < 14; attempt++) {
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas unavailable");
      ctx.imageSmoothingQuality = "high";
      if (opt.type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img.src, 0, 0, w, h);
      const url = canvas.toDataURL(opt.type, quality);
      canvas.width = canvas.height = 0;
      if (dataUrlBytes(url) <= opt.maxBytes) return url;
      scale *= 0.85;
      quality = Math.max(0.4, quality - 0.06);
    }
    throw new ImageTooBigError("image too big");
  } finally { img.close(); }
}
