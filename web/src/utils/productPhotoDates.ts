import { COUNT_MEASUREMENT_UNITS, hasPositiveMeasurement, measurementFromLLM, type MeasurementDraft } from "../components/MeasurementFields";

export const SHELF_LIFE_UNITS = ["days", "weeks", "months", "years"] as const;
type ShelfLifeUnit = typeof SHELF_LIFE_UNITS[number];
export interface PackagedShelfLife {
  value: number;
  unit: ShelfLifeUnit;
}

export interface PhotoSuggestion {
  name?: string;
  brand?: string;
  flavor?: string;
  flavor_conflict?: boolean;
  package_size?: string;
  package_size_conflict?: boolean;
  production_date?: string;
  expiration_date?: string;
  expiration_conflict?: boolean;
  shelf_life_value?: number;
  shelf_life_unit?: string;
}

export function validShelfLife(value: number, unit: string): PackagedShelfLife | undefined {
  if (!Number.isInteger(value) || value < 1 || value > 36600) return undefined;
  const knownUnit = SHELF_LIFE_UNITS.find((candidate) => candidate === unit);
  return knownUnit ? { value, unit: knownUnit } : undefined;
}

export function validPhotoDate(value: string): string {
  if (!/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : "";
}

export function estimateExpiry(productionDate: string, life: PackagedShelfLife | undefined): string {
  if (!validPhotoDate(productionDate) || !life) return "";
  const date = new Date(`${productionDate}T00:00:00Z`);
  if (life.unit === "days" || life.unit === "weeks") {
    date.setUTCDate(date.getUTCDate() + life.value * (life.unit === "weeks" ? 7 : 1));
  } else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + life.value * (life.unit === "years" ? 12 : 1));
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  }
  return validPhotoDate(date.toISOString().slice(0, 10));
}

const DATE_TEXT = "((?:19|20)\\d{2}(?:\\d{4}|[年./-]\\d{1,2}[月./-]\\d{1,2}日?))(?![\\d./-])";

function datesAfter(text: string, label: string): string[] {
  return Array.from(text.matchAll(new RegExp(`(?:${label})\\s*[:：]?\\s*${DATE_TEXT}`, "gi")), ([, token]) => {
    const match = token.match(/^(\d{4})(\d{2})(\d{2})$/) ?? token.match(/^(\d{4})[年./-](\d{1,2})[月./-](\d{1,2})日?$/);
    return match ? validPhotoDate(`${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`) : "";
  }).filter(Boolean);
}

function uniqueValue(values: string[]): string {
  const unique = [...new Set(values.filter(Boolean))];
  return unique.length === 1 ? unique[0] : "";
}

export function suggestionsFromOCR(lines: string[], dateLines = lines, productName?: string): PhotoSuggestion {
  const labelText = lines.join("\n").normalize("NFKC");
  const dateText = dateLines.join("\n").normalize("NFKC");
  const expirations = datesAfter(dateText, "到期日(?:期)?|有效期至|保质期至|食用期限|最佳食用期至|\\b(?:EXP(?:IRY)?|best before|use by)\\b");
  const productions = datesAfter(dateText, "生产日期|生产时间|制造日期|\\b(?:MFG|MFD|production date)\\b");
  const lifespans = Array.from(dateText.matchAll(/(?:保质期|货架期|shelf life)\s*:?\s*(\d{1,5})\s*(个月|月|天|日|周|星期|年|days?|weeks?|months?|years?)/gi));
  const value = uniqueValue(lifespans.map(([, value, unit]) => {
    const units: Record<string, string> = { "个月": "months", 月: "months", 天: "days", 日: "days", 周: "weeks", 星期: "weeks", 年: "years" };
    const lowered = unit.toLowerCase();
    const normalized = units[unit] ?? (lowered.endsWith("s") ? lowered : lowered + "s");
    return validShelfLife(Number(value), normalized) ? `${Number(value)}:${normalized}` : "";
  }));
  const [shelfValue, shelfUnit] = value.split(":");
  const readLabel = (pattern: RegExp) => uniqueValue(Array.from(labelText.matchAll(pattern), (match) => match[1].trim()));
  const labelledFlavors = Array.from(
    labelText.matchAll(/(?:^|\n)[ \t]*(?:口味|[Ff]lavou?r)[ \t]*:?[ \t]*([^\n]{1,60})/g),
    (match) => match[1].split(/[,，;；。]|净含量|淨含量|净重|淨重|规格|規格/, 1)[0].trim(),
  );
  const flavorLines: string[] = [];
  const knownName = productName?.normalize("NFKC").trim();
  const standaloneMeasurements = new Map<string, string>();
  for (const line of lines) {
    const normalized = line.normalize("NFKC").trim();
    const matches = photoMeasurementsIn(normalized);
    const onlySize = matches.length === 1 ? matches[0] : undefined;
    const remainder = onlySize
      ? (normalized.slice(0, onlySize.index) + normalized.slice(onlySize.index + onlySize.text.length)).trim()
      : normalized;
    const withoutProductName = knownName && remainder.endsWith(knownName)
      ? remainder.slice(0, -knownName.length).trim()
      : knownName && remainder.startsWith(knownName)
        ? remainder.slice(knownName.length).trim()
        : remainder;
    const flavor = [remainder, withoutProductName].find((candidate) =>
      /^(?:[\p{Script=Han}]{1,12})(?:[风風]味|味)$/u.test(candidate),
    );
    if (flavor) flavorLines.push(flavor);
    if (onlySize && (!withoutProductName || flavor)) {
      standaloneMeasurements.set(photoMeasurementKey(onlySize.measurement), onlySize.text);
    }
  }
  const labelledSizes = Array.from(
    labelText.matchAll(/(?:净含量|淨含量|净重|淨重|规格|規格)\s*:?\s*([^\n]{1,50})/g),
    (match) => match[1].trim(),
  );
  const flavors = new Map<string, string>();
  for (const text of labelledFlavors.length ? labelledFlavors : flavorLines) {
    const key = photoFlavorKey(text);
    if (key) flavors.set(key, text);
  }
  const sizes = labelledSizes.length
    ? new Map(labelledSizes.map((text) => [photoMeasurementKey(photoMeasurement(text)) || photoLabelKey(text), text]))
    : standaloneMeasurements;
  return {
    name: readLabel(/(?:商品名称|品名|产品名称)\s*:?\s*([^\n]{2,75})/g),
    brand: readLabel(/品牌\s*:?\s*([^\n]{1,60})/g),
    flavor: flavors.size === 1 ? [...flavors.values()][0] : "",
    flavor_conflict: flavors.size > 1,
    package_size: sizes.size === 1 ? [...sizes.values()][0] : "",
    package_size_conflict: sizes.size > 1,
    expiration_date: uniqueValue(expirations),
    expiration_conflict: new Set(expirations).size > 1,
    production_date: uniqueValue(productions),
    shelf_life_value: Number(shelfValue) || undefined,
    shelf_life_unit: shelfUnit,
  };
}

const BASE_UNITS: Record<string, { unit: string; factor: number }> = {
  mg: { unit: "g", factor: 0.001 },
  kg: { unit: "g", factor: 1000 },
  oz: { unit: "g", factor: 28.349523125 },
  lb: { unit: "g", factor: 453.59237 },
  l: { unit: "ml", factor: 1000 },
  mm: { unit: "cm", factor: 0.1 },
  m: { unit: "cm", factor: 100 },
  km: { unit: "cm", factor: 100_000 },
};

export function photoMeasurementKey(measurement: MeasurementDraft): string {
  if (!hasPositiveMeasurement(measurement)) return "";
  const conversion = BASE_UNITS[measurement.unit];
  const value = Number(measurement.value) * (conversion?.factor ?? 1);
  return `${measurement.type}:${conversion?.unit ?? measurement.unit}:${Number(value.toPrecision(12))}`;
}

export function photoLabelKey(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu, "");
}

export function photoFlavorKey(value: string): string {
  return photoLabelKey(value).replace(/(?:口味|风味|風味|味|flavou?r)$/u, "");
}

const PHOTO_COUNT_ALIASES: Record<string, (typeof COUNT_MEASUREMENT_UNITS)[number]> = {
  个: "ct", 個: "ct", 件: "ct", pcs: "ct", pc: "ct", counts: "ct", count: "ct", ea: "ct", each: "ct",
  枚: "piece", pieces: "piece",
  张: "sheet", 張: "sheet", sheets: "sheet",
  片: "slice", slices: "slice",
  粒: "grain", 颗: "grain", 顆: "grain", grains: "grain",
  支: "stick", 枝: "stick", sticks: "stick",
  条: "bar", 條: "bar", bars: "bar",
  块: "block", 塊: "block", blocks: "block",
  管: "tube", tubes: "tube",
  瓶: "bottle", bottles: "bottle",
  罐: "can", 听: "can", 聽: "can", cans: "can",
  袋: "bag", bags: "bag",
  包: "pack", packs: "pack",
  盒: "box", boxes: "box",
  箱: "case", cases: "case",
  桶: "bucket", buckets: "bucket",
  卷: "roll", 捲: "roll", rolls: "roll",
  双: "pair", 雙: "pair", 对: "pair", 對: "pair", pairs: "pair",
  套: "set", sets: "set",
};

const PHOTO_PHYSICAL_ALIASES: Record<string, string> = {
  kg: "kg", g: "g", mg: "mg", oz: "oz", lb: "lb", ml: "ml", l: "l",
  mm: "mm", cm: "cm", m: "m", km: "km",
  千克: "kg", 公斤: "kg", 克: "g", 公克: "g",
  毫升: "ml", 毫公升: "ml", 升: "l", 公升: "l",
  毫米: "mm", 厘米: "cm", 公分: "cm", 米: "m", 公尺: "m", 千米: "km",
};

export function photoMeasurement(text: string): MeasurementDraft {
  const match = text.normalize("NFKC").trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*([\p{L}]+)$/u);
  if (!match) return measurementFromLLM();

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return measurementFromLLM();

  const rawUnit = match[2];
  const countUnit = PHOTO_COUNT_ALIASES[rawUnit] ?? COUNT_MEASUREMENT_UNITS.find((unit) => unit === rawUnit);
  if (countUnit) return measurementFromLLM(value, "count", countUnit);

  const unit = PHOTO_PHYSICAL_ALIASES[rawUnit];
  if (!unit) return measurementFromLLM();
  const type = unit === "l" || unit === "ml" ? "volume" : ["mm", "cm", "m", "km"].includes(unit) ? "length" : "weight";
  return measurementFromLLM(value, type, unit);
}

const photoUnitPattern = [
  ...new Set([...COUNT_MEASUREMENT_UNITS, ...Object.keys(PHOTO_COUNT_ALIASES), ...Object.keys(PHOTO_PHYSICAL_ALIASES)]),
].sort((a, b) => b.length - a.length).join("|");
const embeddedPhotoMeasurement = new RegExp(`\\d+(?:\\.\\d+)?[ \\t]*(?:${photoUnitPattern})(?![a-z])`, "giu");

// The caller normalizes the text first so the returned indexes can be used to
// separate the package measurement from the surrounding variant name.
export function photoMeasurementsIn(normalizedText: string) {
  return Array.from(normalizedText.matchAll(embeddedPhotoMeasurement), (match) => ({
    text: match[0],
    index: match.index,
    measurement: photoMeasurement(match[0]),
  })).filter(({ measurement }) => measurement.type !== "");
}
