import { describe, expect, it } from "vitest";
import { WEATHER_CUSTOM, WEATHER_PRESETS, weatherSelectValue } from "./weather";

describe("thời tiết chọn nhanh", () => {
  it("có đúng 5 mẫu theo thứ tự", () => {
    expect(WEATHER_PRESETS.map((p) => p.value)).toEqual(["Sunny", "Rain", "Heavy rain", "Cloudy", "Storm"]);
  });
  it("ô chọn: trống, mẫu, tự nhập", () => {
    expect(weatherSelectValue(undefined, false)).toBe("");
    expect(weatherSelectValue("Cloudy", false)).toBe("Cloudy");
    expect(weatherSelectValue("Nắng ráo / Sunny", false)).toBe(WEATHER_CUSTOM);
    expect(weatherSelectValue("", true)).toBe(WEATHER_CUSTOM);
  });
});
