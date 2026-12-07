import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { translate } from "@/i18n";
import { buildCombinedTeam } from "./calc";
import { CombinedPayment, SinglePayment } from "./PaymentDocument";
import type { DrillTeamPayment } from "./types";

const t = (key: never, p?: Record<string, string | number>) => translate("vi", key, p);
const c = { project: { id: "p", name: "DA 1" }, company: {}, userName: "U", lang: "vi", t, exportedAt: "x" } as never;
describe("PaymentDocument", () => {
  it("dựng được phiếu đơn và phiếu tổng hợp", () => {
    const team = buildCombinedTeam("A", { id: "a", team: "A", method: "contract", soilRate: 10, rockRate: 20 } as DrillTeamPayment, [{ id: "1", name: "BH1", soilM: 2, rockM: 3 }]);
    const html = renderToStaticMarkup(createElement(CombinedPayment, { c, teams: [team] }));
    expect(html).toContain("BH1"); expect(html).toContain("$80");
    const one = renderToStaticMarkup(createElement(SinglePayment, { c, team: "A", rep: "R", input: team, totals: team.totals }));
    expect(one).toContain("$80"); expect(one).toContain("BẢNG THANH TOÁN KHOÁN");
  });
});
