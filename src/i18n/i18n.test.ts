import { describe, expect, it } from "vitest";
import { dictionaries, translate } from "./index";

const vi = dictionaries.vi;
const en = dictionaries.en;

describe("i18n", () => {
  const viKeys = Object.keys(vi).sort();
  const enKeys = Object.keys(en).sort();
  it("VI và EN có đúng cùng một bộ khóa", () => {
    expect(enKeys).toEqual(viKeys);
  });
  it("không có bản dịch rỗng", () => {
    for (const k of viKeys) {
      expect((vi as Record<string, string>)[k].trim(), `vi:${k}`).not.toBe("");
      expect((en as Record<string, string>)[k].trim(), `en:${k}`).not.toBe("");
    }
  });
  it("giữ nguyên tham số {..} giữa hai ngôn ngữ", () => {
    const params = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    for (const k of viKeys) expect(params((en as Record<string, string>)[k]), k).toBe(params((vi as Record<string, string>)[k]));
  });
  it("translate thay tham số", () => {
    expect(translate("en", "common.savedAt", { time: "10:00" })).toBe("Saved at 10:00");
    expect(translate("vi", "common.savedAt", { time: "10:00" })).toBe("Đã lưu lúc 10:00");
  });
});
