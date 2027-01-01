// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { uniquifyIds } from "./svgIds";

describe("uniquifyIds", () => {
  it("đổi id và mọi tham chiếu url(#), href", () => {
    document.body.innerHTML = `<div id="r"><svg><defs><pattern id="p1"/><linearGradient id="g"/></defs><rect fill="url(#p1)"/><rect style="fill:url('#g')"/><use href="#p1"/><use xlink:href="#g"/><rect fill="url(#other)"/></svg></div>`;
    const r = document.getElementById("r")!;
    expect(uniquifyIds(r, "-p")).toBe(2);                       // p1, g (không tính chính vùng gốc)
    const h = r.innerHTML;
    expect(h).toContain('id="p1-p"'); expect(h).toContain('fill="url(#p1-p)"'); expect(h).toContain("url('#g-p')"); expect(h).toContain('href="#p1-p"'); expect(h).toContain('url(#other)');
    expect(document.getElementById("p1")).toBeNull();
  });
});
