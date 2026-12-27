import { describe, expect, it } from "vitest";
import type { Variant } from "../api";
import { matchPhotoVariant } from "./photoVariantMatch";
import { suggestionsFromOCR } from "./productPhotoDates";

const emptyMeasurement = {
  volume_value: null, volume_unit: null, weight_value: null, weight_unit: null,
  length_value: null, length_unit: null, count_value: null, count_unit: null,
};
const product = { name: "酸奶", ...emptyMeasurement };
const variant = (id: number, name: string, volume?: number): Variant => ({
  ...emptyMeasurement, id, name, product_id: 1, barcodes: [],
  volume_value: volume ?? null, volume_unit: volume ? "ml" : null,
});
const variants = [
  variant(10, "草莓味 250 mL", 250),
  variant(11, "草莓味 500 mL", 500),
  variant(12, "原味 250 mL", 250),
];

describe("packaging photo variant matching", () => {
  it("matches both flavor and package size, including equivalent measurement units", () => {
    expect(matchPhotoVariant({ flavor: "草莓", package_size: "0.25 L" }, { product, variants })?.id).toBe(10);
    expect(matchPhotoVariant({ flavor: "原味", package_size: "250毫升" }, { product, variants })?.id).toBe(12);
  });

  it("reads an unlabelled flavor next to the package size from local OCR", () => {
    const suggestion = suggestionsFromOCR(["酸奶", "草莓口味 ２５０毫升"]);
    expect(suggestion).toMatchObject({ flavor: "草莓口味", package_size: "250毫升" });
    expect(matchPhotoVariant(suggestion, { product, variants: [variant(13, "酸奶 草莓（250 毫升）")] })?.id).toBe(13);
  });

  it("treats equivalent units and flavor spellings from several photos as one suggestion", () => {
    const suggestion = suggestionsFromOCR(["口味：草莓", "口味：草莓味", "规格：0.25 L", "净含量：250 mL"]);
    expect(suggestion).toMatchObject({ flavor_conflict: false, package_size_conflict: false });
    expect(matchPhotoVariant(suggestion, { product, variants })?.id).toBe(10);
  });

  it("matches a size-only variant on a known count and unit", () => {
    const boxes = [
      { ...variant(14, "6 瓶"), count_value: 6, count_unit: "bottle" },
      { ...variant(15, "6 袋"), count_value: 6, count_unit: "bag" },
    ];
    expect(matchPhotoVariant({ package_size: "6 bottles" }, { product, variants: boxes })?.id).toBe(14);
  });

  it("leaves missing, conflicting or duplicate evidence for manual selection", () => {
    const context = { product, variants };
    expect(matchPhotoVariant({ flavor: "草莓" }, context)).toBeUndefined();
    expect(matchPhotoVariant({ package_size: "250 mL" }, context)).toBeUndefined();
    expect(matchPhotoVariant({ flavor: "草莓香蕉", package_size: "250 mL" }, context)).toBeUndefined();
    expect(matchPhotoVariant({ flavor: "草莓", package_size: "6 瓶 × 250 mL" }, context)).toBeUndefined();
    expect(matchPhotoVariant({ flavor: "草莓", package_size: "250 mL" }, {
      product, variants: [...variants, variant(16, "草莓 250ml", 250)],
    })).toBeUndefined();
    const conflicting = suggestionsFromOCR(["口味：草莓", "口味：原味", "规格：250 mL"]);
    expect(conflicting.flavor_conflict).toBe(true);
    expect(matchPhotoVariant(conflicting, context)).toBeUndefined();
  });

  it("ignores a variant whose label contradicts its saved measurement", () => {
    expect(matchPhotoVariant({ flavor: "草莓", package_size: "250 mL" }, {
      product, variants: [variant(17, "草莓味 250mL", 500)],
    })).toBeUndefined();
  });
});
