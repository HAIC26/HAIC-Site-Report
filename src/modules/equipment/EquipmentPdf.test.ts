import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EquipmentPdf, type PdfData } from "./EquipmentPdf";
import { translate } from "@/i18n";
const t: PdfData["t"] = (k, p) => translate("vi", k, p);
const items = Array.from({ length: 70 }, (_, i) => ({ name: `Thiết bị ${i}`, spec: "Ø91", qty: i + 1 }));
describe("pdf smoke", () => {
  it("nhiều trang", () => {
    const base = { project: { id: "p", name: "DA" }, company: {}, preparedBy: "A", lang: "vi" as const, t };
    const a = renderToStaticMarkup(createElement(EquipmentPdf, { data: { ...base, kind: "checkout", log: { id: "l", items } } }));
    expect((a.match(/a4-page/g) || []).length).toBeGreaterThanOrEqual(2);
    const b = renderToStaticMarkup(createElement(EquipmentPdf, { data: { ...base, kind: "checkin", log: { id: "l", items: [], checkin: { items: [{ name: "x", spec: null, issuedQty: 2, returnedQty: 1, damagedQty: 1, lostQty: 0, note: "" }] } } } }));
    expect(b).toContain("Tổng xuất");
    const c = renderToStaticMarkup(createElement(EquipmentPdf, { data: { ...base, kind: "consumables", consumables: [{ id: "1", name: "Nhớt", unit: "lít", issuedQty: 5, dailyLog: { "2026-12-01": 2 } }] } }));
    expect(c).toContain("01/12/2026");
  });
});
