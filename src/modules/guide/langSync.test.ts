// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { applyTranslation, chunk, collectJobs, counterpart, markAfterEdit, translateText, TranslateLimitError } from "./langSync";

const mk = (h: string) => { document.body.innerHTML = `<div id="r">${h}</div>`; return document.getElementById("r")!; };
describe("đồng bộ song ngữ", () => {
  it("tìm đoạn tương ứng ở khối và ở ô bảng", () => {
    const r = mk(`<p class="en">a</p><p class="vi">b</p><table><tr><td><span class="en">x</span><span class="vi vi-inline">y</span></td></tr></table>`);
    expect(counterpart(r.querySelector("p.en")!)?.textContent).toBe("b");
    expect(counterpart(r.querySelector("span.vi")!)?.textContent).toBe("x");
    expect(counterpart(mk(`<p class="en">only</p>`).firstElementChild!)).toBeNull();
  });
  it("sửa EN thì VI thành cần cập nhật; sửa lại VI thì hết", () => {
    const r = mk(`<p class="en">Hello <b>world</b></p><p class="vi">Xin chào</p>`);
    markAfterEdit(r.querySelector("b")!.firstChild, r);
    expect(r.querySelector(".vi")!.classList.contains("g-stale")).toBe(true);
    markAfterEdit(r.querySelector(".vi")!.firstChild, r);
    expect(r.querySelector(".vi")!.classList.contains("g-stale")).toBe(false);
    expect(r.querySelector(".en")!.classList.contains("g-stale")).toBe(true);
  });
  it("collectJobs lấy đoạn cần cập nhật và đoạn còn trống, bỏ bảng/danh sách", () => {
    const r = mk(`<p class="en">New text</p><p class="vi g-stale">Cũ</p><p class="en">Has text</p><p class="vi">&#8203;</p><p class="en">Same</p><p class="vi">Giống</p><div class="en"><ul><li>x</li></ul></div><div class="vi"></div>`);
    const jobs = collectJobs(r);
    expect(jobs.map((j) => `${j.from}>${j.to}:${j.text}`)).toEqual(["en>vi:New text", "en>vi:Has text"]);
  });
  it("applyTranslation ghi bản dịch và đánh dấu cần xem lại", () => {
    const r = mk(`<p class="en">Hi</p><p class="vi g-stale">x</p>`); const [j] = collectJobs(r);
    applyTranslation(j, "Chào"); const v = r.querySelector(".vi")!;
    expect(v.textContent).toBe("Chào"); expect(v.classList.contains("g-review")).toBe(true); expect(v.classList.contains("g-stale")).toBe(false);
  });
  it("chunk cắt theo câu, không vượt giới hạn", () => {
    const t = "One sentence here. ".repeat(60); const c = chunk(t, 100);
    expect(c.every((x) => x.length <= 100)).toBe(true); expect(c.join(" ").replace(/\s+/g, " ")).toContain("One sentence here.");
    expect(chunk("x".repeat(250), 100).length).toBe(3);
  });
  it("translateText gọi API, giữ token {{project}}, báo lỗi hết hạn mức", async () => {
    const ok = (async (u: string) => ({ ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: decodeURIComponent(u.split("q=")[1].split("&")[0]).toUpperCase() } }) })) as never;
    expect(await translateText("for {{project}} now", "en", "vi", ok)).toBe("FOR {{project}} NOW");
    const lim = (async () => ({ ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS" } }) })) as never;
    await expect(translateText("a", "en", "vi", lim)).rejects.toBeInstanceOf(TranslateLimitError);
    await expect(translateText("a", "en", "vi", (async () => ({ ok: false, status: 429 })) as never)).rejects.toBeInstanceOf(TranslateLimitError);
  });
});
