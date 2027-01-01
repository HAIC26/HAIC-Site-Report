// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sanitizeGuideHtml as s } from "./sanitize";

describe("sanitizeGuideHtml", () => {
  it("chặn script, sự kiện, iframe, javascript:", () => {
    const out = s(`<p onclick="x()">a</p><script>alert(1)</script><iframe src="x"></iframe><a href="javascript:alert(1)">l</a>`);
    expect(out).not.toMatch(/script|onclick|iframe|javascript:/i); expect(out).toContain("<p>a</p>");
  });
  it("giữ SVG, bảng, figure và data-asset", () => {
    const out = s(`<svg viewBox="0 0 10 10"><rect width="5" height="5" fill="red"/></svg><table><tr><td colspan="2" style="text-align:right">x</td></tr></table><figure><img data-asset="abc" alt="a"><figcaption><span class="en">c</span></figcaption></figure>`);
    expect(out).toContain("<rect"); expect(out).toContain('colspan="2"'); expect(out).toContain('data-asset="abc"'); expect(out).toContain("<figcaption>");
  });
  it("bỏ ảnh ngoài, giữ ảnh data:image", () => {
    expect(s(`<img src="https://evil.example/p.gif">`)).not.toContain("evil");
    expect(s(`<img src="data:image/png;base64,AAAA">`)).toContain("data:image/png");
    expect(s(`<img src="data:image/svg+xml;base64,AAAA">`)).not.toContain("svg+xml");
  });
});
