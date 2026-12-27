import { describe, expect, it } from "vitest";
import { estimateExpiry, photoMeasurement, suggestionsFromOCR } from "./productPhotoDates";

describe("packaging date suggestions", () => {
  it("reads only labelled complete dates and keeps a printed expiration", () => {
    const suggestion = suggestionsFromOCR([
      "产品名称：纯牛奶", "净含量：250毫升", "生产日期 2026年1月31日", "保质期 6个月", "有效期至 2026-07-30",
    ]);
    expect(suggestion).toMatchObject({
      name: "纯牛奶", production_date: "2026-01-31", expiration_date: "2026-07-30", shelf_life_value: 6, shelf_life_unit: "months",
    });
    expect(photoMeasurement(suggestion.package_size!)).toEqual({ type: "volume", unit: "ml", value: "250" });
    expect(suggestionsFromOCR(["20260801", "EXP 2026012", "生产日期 2026-02-30"]).expiration_date).toBe("");
  });

  it("leaves conflicting date labels for manual review", () => {
    expect(suggestionsFromOCR(["EXP 20261004", "EXP 2026/10/14"])).toMatchObject({
      expiration_date: "", expiration_conflict: true,
    });
  });

  it("clamps calendar months and years to the target month's last day", () => {
    expect(estimateExpiry("2026-01-31", { value: 1, unit: "months" })).toBe("2026-02-28");
    expect(estimateExpiry("2024-02-29", { value: 1, unit: "years" })).toBe("2025-02-28");
  });
});

describe("package count suggestions", () => {
  it.each([
    ["１０枚", "10", "piece"],
    ["6 瓶", "6", "bottle"],
    ["12 slices", "12", "slice"],
    ["４條", "4", "bar"],
    ["2 箱", "2", "case"],
    ["3 pcs", "3", "ct"],
  ])("retains the printed count unit in %s", (text, value, unit) => {
    expect(photoMeasurement(text)).toEqual({ type: "count", value, unit });
  });

  it("uses a single package size but leaves conflicting candidates for review", () => {
    expect(suggestionsFromOCR(["淨含量：6瓶", "250 mL"]).package_size).toBe("6瓶");
    expect(suggestionsFromOCR(["六个核桃", "6瓶", "6 瓶"]).package_size).toBe("6 瓶");
    expect(suggestionsFromOCR(["6 瓶", "250 mL"]).package_size).toBe("");
    expect(photoMeasurement("6 瓶 × 250 mL").type).toBe("");
  });
});
