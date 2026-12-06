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

export async function compressImage(file: Blob, opt: CompressOptions): Promise<string> {
  const img = await loadImage(await readAsDataUrl(file));
  let scale = Math.min(1, opt.maxWidth / img.width, opt.maxHeight / img.height);
  let quality = opt.quality ?? 0.8;
  for (let attempt = 0; attempt < 8; attempt++) {
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    if (opt.type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);
    const url = canvas.toDataURL(opt.type, quality);
    if (dataUrlBytes(url) <= opt.maxBytes) return url;
    scale *= 0.8;
    quality = Math.max(0.4, quality - 0.1);
  }
  throw new ImageTooBigError("image too big");
}
