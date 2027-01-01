// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cleanPasted, safeUrl, serializeEditor } from "./serialize";

const root = (h: string) => { const d = document.createElement("div"); d.innerHTML = h; return d; };
describe("serializeEditor", () => {
  it("bỏ src/dataURL của ảnh data-asset và các lớp chỉ dùng khi soạn", () => {
    const out = serializeEditor(root(`<figure class="g-sel" style="width:50%"><img data-asset="a1" src="data:image/png;base64,AAAA" data-ready="1" width="10" class="g-img-missing"><figcaption contenteditable="true">x</figcaption></figure>`));
    expect(out).toContain('data-asset="a1"'); expect(out).not.toMatch(/base64|data-ready|g-sel|g-img-missing|contenteditable|width="10"/); expect(out).toContain("width:50%"); expect(out).not.toContain('class=""');
  });
  it("bỏ mark tìm kiếm, thêm rel cho liên kết, vẫn chặn script", () => {
    const out = serializeEditor(root(`<p>a <mark class="g-hit">b</mark> <a href="https://x.org">l</a><script>1</script></p>`));
    expect(out).toBe('<p>a b <a href="https://x.org" target="_blank" rel="noopener noreferrer">l</a></p>');
  });
});
describe("dán và liên kết", () => {
  it("cleanPasted bỏ định dạng lạ và ảnh ngoài, giữ bảng", () => {
    const out = cleanPasted(`<p style="color:red" class="MsoNormal">a</p><table><tr><td colspan="2" style="x:y">c</td></tr></table><img src="data:image/png;base64,AAAA">`);
    expect(out).not.toMatch(/style|MsoNormal|<img/); expect(out).toContain('colspan="2"');
  });
  it("safeUrl", () => {
    expect(safeUrl("https://a.com")).toBe("https://a.com"); expect(safeUrl("a.com/x")).toBe("https://a.com/x"); expect(safeUrl("javascript:alert(1)")).toBeNull(); expect(safeUrl("data:text/html,x")).toBeNull();
  });
});
