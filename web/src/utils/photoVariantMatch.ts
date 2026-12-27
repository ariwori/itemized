import type { Product, Variant } from "../api";
import { measurementFromEntity, type HasMeasurement } from "../components/MeasurementFields";
import {
  photoFlavorKey, photoLabelKey, photoMeasurement, photoMeasurementKey, photoMeasurementsIn,
  type PhotoSuggestion,
} from "./productPhotoDates";

export interface PhotoVariantContext {
  product: Pick<Product, "name"> & HasMeasurement;
  variants: Variant[];
}

// Require every recognized component to agree with the saved variant. A
// flavor-only or size-only label can match on its sole component, but a variant
// that defines both requires both. Duplicate or conflicting labels need review.
export function matchPhotoVariant(
  suggestion: Pick<PhotoSuggestion, "flavor" | "flavor_conflict" | "package_size" | "package_size_conflict">,
  { product, variants }: PhotoVariantContext,
): Variant | undefined {
  const recognizedFlavor = photoFlavorKey(suggestion.flavor ?? "");
  const recognizedSize = photoMeasurementKey(photoMeasurement(suggestion.package_size ?? ""));
  if (suggestion.flavor_conflict || suggestion.package_size_conflict ||
      (!recognizedFlavor && !recognizedSize) ||
      (suggestion.flavor?.trim() && !recognizedFlavor) ||
      (suggestion.package_size?.trim() && !recognizedSize)) {
    return undefined;
  }

  const productName = photoLabelKey(product.name);
  const productSize = photoMeasurementKey(measurementFromEntity(product));
  const matches = variants.filter((variant) => {
    const name = variant.name.normalize("NFKC");
    const measurements = photoMeasurementsIn(name);
    if (measurements.length > 1) return false;

    const labelMeasurement = measurements[0];
    const labelSize = labelMeasurement ? photoMeasurementKey(labelMeasurement.measurement) : "";
    const savedSize = photoMeasurementKey(measurementFromEntity(variant));
    if (savedSize && labelSize && savedSize !== labelSize) return false;

    const size = savedSize || labelSize || (recognizedSize ? productSize : "");
    const label = labelMeasurement
      ? name.slice(0, labelMeasurement.index) + name.slice(labelMeasurement.index + labelMeasurement.text.length)
      : name;
    const variantName = photoLabelKey(label);
    const flavorMatches = photoFlavorKey(variantName) === recognizedFlavor ||
      (productName && variantName.startsWith(productName) &&
        photoFlavorKey(variantName.slice(productName.length)) === recognizedFlavor);
    return flavorMatches && size === recognizedSize;
  });

  return matches.length === 1 ? matches[0] : undefined;
}
