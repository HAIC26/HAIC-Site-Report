/** Độ rộng (%) các cột bảng địa chất: STT, Hố khoan, N/E thiết kế, N/E thực tế, Cao độ, ĐVT, KL HĐ, KL HT, Phát sinh, Tỉ lệ. */
const FULL = [3.5, 9, 11, 11, 11, 11, 5.5, 4, 8, 10.5, 7, 8.5];

/** Bỏ 2 cột thực tế thì chia lại để tổng vẫn 100% (bảng giữ nguyên bề ngang), cột tọa độ thiết kế rộng ra theo tỉ lệ. */
export function geoColWidths(showActual: boolean): number[] {
  if (showActual) return FULL;
  const kept = FULL.filter((_, i) => i !== 4 && i !== 5);
  const sum = kept.reduce((a, b) => a + b, 0);
  const w = kept.map((x) => Math.round((x * 100 / sum) * 100) / 100);
  w[w.length - 1] = Math.round((100 - w.slice(0, -1).reduce((a, b) => a + b, 0)) * 100) / 100; // bù sai số làm tròn
  return w;
}
