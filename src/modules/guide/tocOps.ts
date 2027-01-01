import type { TocItem } from "./types";

/** Thao tác thuần trên mục lục (có test). Mục con nằm ngay sau mục cha trong mảng; hiển thị thụt vào. */
export const isChild = (i: TocItem) => !!i.parent;
export const childrenOf = (toc: TocItem[], id: string) => toc.filter((i) => i.parent === id);

/** Mục + các mục con của nó, theo thứ tự trong mảng. */
export function groupOf(toc: TocItem[], id: string): TocItem[] {
  const it = toc.find((i) => i.id === id);
  if (!it) return [];
  return it.parent ? [it] : [it, ...childrenOf(toc, id)];
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** Số hiệu kế tiếp: quy trình 0..9,10..; phụ lục A..Z; mục con "3.1", "3.2"... */
export function nextNum(toc: TocItem[], kind: TocItem["kind"], parentId?: string): string {
  if (parentId) {
    const p = toc.find((i) => i.id === parentId);
    const n = childrenOf(toc, parentId).map((c) => parseInt(c.num.split(".").pop() ?? "", 10)).filter(Number.isFinite);
    return `${p?.num ?? "?"}.${(n.length ? Math.max(...n) : 0) + 1}`;
  }
  const tops = toc.filter((i) => !i.parent && i.kind === kind);
  if (kind === "procedure") {
    const n = tops.map((i) => parseInt(i.num, 10)).filter(Number.isFinite);
    return String(n.length ? Math.max(...n) + 1 : 0);
  }
  const used = tops.map((i) => LETTERS.indexOf(i.num.toUpperCase())).filter((i) => i >= 0);
  const idx = (used.length ? Math.max(...used) : -1) + 1;
  return idx < LETTERS.length ? LETTERS[idx] : `A${idx - LETTERS.length + 1}`;
}

/** Mã tài liệu mục mới: không trùng mục có sẵn. */
export function newSectionId(toc: TocItem[], kind: TocItem["kind"], parentId?: string): string {
  const have = new Set(toc.map((i) => i.id));
  const base = parentId ? `${parentId}-sub` : kind === "appendix" ? "ap" : "s";
  for (let n = 1; n < 1000; n++) { const id = `${base}${n}`; if (!have.has(id)) return id; }
  return `${base}${Date.now().toString(36)}`;
}

/** Thêm mục. Mục thường: cuối nhóm cùng loại; mục con: cuối các con của cha. */
export function addItem(toc: TocItem[], item: TocItem): TocItem[] {
  if (item.parent) {
    const grp = groupOf(toc, item.parent);
    const lastId = grp[grp.length - 1]?.id;
    const at = lastId ? toc.findIndex((i) => i.id === lastId) + 1 : toc.length;
    return [...toc.slice(0, at), item, ...toc.slice(at)];
  }
  const sameKind = toc.map((i, k) => ({ i, k })).filter((x) => x.i.kind === item.kind);
  const at = sameKind.length ? sameKind[sameKind.length - 1].k + 1 : item.kind === "procedure" ? 0 : toc.length;
  return [...toc.slice(0, at), item, ...toc.slice(at)];
}

/** Xóa mục (kèm các mục con). Trả về danh sách id bị xóa để xóa tài liệu nội dung tương ứng. */
export function removeItem(toc: TocItem[], id: string): { toc: TocItem[]; removed: string[] } {
  const removed = groupOf(toc, id).map((i) => i.id);
  return { toc: toc.filter((i) => !removed.includes(i.id)), removed };
}

/** Kéo `id` (cả nhóm con) tới trước/sau `targetId`. Không cho kéo vào chính nhóm của nó. */
export function moveItem(toc: TocItem[], id: string, targetId: string, where: "before" | "after"): TocItem[] {
  if (id === targetId) return toc;
  const moving = groupOf(toc, id);
  const ids = new Set(moving.map((i) => i.id));
  if (ids.has(targetId)) return toc;
  const rest = toc.filter((i) => !ids.has(i.id));
  const t = rest.findIndex((i) => i.id === targetId);
  if (t < 0) return toc;
  const target = rest[t];
  // Thả "sau" một mục cha: đặt sau cả nhóm con của nó.
  let at = where === "before" ? t : t + 1;
  if (where === "after" && !target.parent) at = t + 1 + childrenOf(rest, target.id).length;
  // Mục con chỉ được đặt trong nhóm của cha mình; mục thường không đặt vào giữa nhóm con của mục khác.
  const m0 = moving[0];
  const moved = m0.parent && target.parent !== m0.parent && target.id !== m0.parent ? null : moving;
  if (!moved) return toc;
  if (!m0.parent && target.parent) { // thả lên một mục con -> quy về trước/sau nhóm cha của nó
    const pi = rest.findIndex((i) => i.id === target.parent);
    at = where === "before" ? pi : pi + 1 + childrenOf(rest, target.parent).length;
  }
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)];
}

/** Đổi chỗ lên/xuống 1 bậc (dùng cho nút ▲▼, cả trên điện thoại không kéo thả được). */
export function stepItem(toc: TocItem[], id: string, dir: -1 | 1): TocItem[] {
  const it = toc.find((i) => i.id === id);
  if (!it) return toc;
  const siblings = toc.filter((i) => (i.parent ?? "") === (it.parent ?? "") && (it.parent ? true : i.kind === it.kind));
  const k = siblings.findIndex((i) => i.id === id), n = siblings[k + dir];
  return n ? moveItem(toc, id, n.id, dir < 0 ? "before" : "after") : toc;
}

export const patchItem = (toc: TocItem[], id: string, patch: Partial<TocItem>) => toc.map((i) => (i.id === id ? { ...i, ...patch } : i));
