import { describe, expect, it } from "vitest";
import { CAPTION_CUSTOM, captionSelectValue, resolveCaption } from "./layoutCaption";
import { translate } from "@/i18n";

const vi = (k: Parameters<typeof translate>[1]) => translate("vi", k);
const en = (k: Parameters<typeof translate>[1]) => translate("en", k);
describe("chú thích mặt bằng", () => {
  it("ô chọn: mặc định / mẫu / tự nhập (kể cả dữ liệu cũ có chữ sẵn)", () => {
    expect(captionSelectValue({}, false)).toBe("");
    expect(captionSelectValue({ layoutCaptionPreset: "survey" }, false)).toBe("survey");
    expect(captionSelectValue({ layoutCaption: "Sơ đồ X" }, false)).toBe(CAPTION_CUSTOM);
    expect(captionSelectValue({}, true)).toBe(CAPTION_CUSTOM);
  });
  it("chữ in ra: mẫu theo ngôn ngữ báo cáo, ưu tiên hơn chữ tự nhập; trống thì mặc định", () => {
    expect(resolveCaption({ layoutCaptionPreset: "borehole" }, vi)).toBe("Mặt bằng bố trí hố khoan");
    expect(resolveCaption({ layoutCaptionPreset: "project", layoutCaption: "x" }, en)).toBe("Project layout plan");
    expect(resolveCaption({ layoutCaption: " Sơ đồ X " }, vi)).toBe("Sơ đồ X");
    expect(resolveCaption({}, vi)).toBe(vi("rp.layoutCaptionDefault"));
  });
});
