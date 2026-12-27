import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../../api";
import { downscaleImage } from "../../utils/imageResize";
import {
  estimateExpiry, photoMeasurement, SHELF_LIFE_UNITS, suggestionsFromOCR, validPhotoDate, validShelfLife,
  type PackagedShelfLife, type PhotoSuggestion,
} from "../../utils/productPhotoDates";
import { ImageLightbox } from "../CustomFieldImageDisplay";
import { formatMeasurement, type MeasurementDraft } from "../MeasurementFields";
import { matchPhotoVariant, type PhotoVariantContext } from "../../utils/photoVariantMatch";

export interface ProductPhotoDraft {
  cover?: File;
  variantId?: number;
  name: string;
  expirationDate: string;
  shelfLife?: PackagedShelfLife;
  measurement: MeasurementDraft;
}

interface PhotoChoice {
  id: number;
  file: File;
  dateCloseup: boolean;
}

interface ProductPhotoIntakeProps {
  open: boolean;
  allowAI: boolean;
  allowCover: boolean;
  productName?: string;
  variantContext?: PhotoVariantContext;
  disableDates?: boolean;
  onApply: (draft: ProductPhotoDraft) => void;
  onClose: () => void;
}

const control = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const action = "rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50";

function PhotoPreview({ file }: { file: File }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  if (!url) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("customFields.zoomAria", { name: file.name })} className="block w-full rounded-lg hover:ring-2 hover:ring-emerald-500">
        <img className="aspect-square w-full rounded-lg bg-slate-100 object-contain dark:bg-slate-800" src={url} alt="" />
      </button>
      {open && <ImageLightbox url={url} alt={file.name} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ProductPhotoIntake({
  open, allowAI, allowCover, productName, variantContext, disableDates, onApply, onClose,
}: ProductPhotoIntakeProps) {
  const { t, i18n } = useTranslation();
  const [photos, setPhotos] = useState<PhotoChoice[]>([]);
  const [cover, setCover] = useState<number | null>(null);
  const [suggestion, setSuggestion] = useState<PhotoSuggestion>({});
  const [recognizedText, setRecognizedText] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [variantChoice, setVariantChoice] = useState<number | null>();
  const nextID = useRef(0);
  const selectionGroup = useId();
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const resetVariantReview = () => {
    if (!variantContext) return;
    setSuggestion({});
    setRecognizedText([]);
    setVariantChoice(undefined);
    setReview(false);
  };

  const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const available = Math.max(0, 4 - photos.length);
    setError(files.length > available ? t("photoIntake.limit") : "");
    const added = files.slice(0, available).map((file) => ({ id: nextID.current++, file, dateCloseup: false }));
    setPhotos([...photos, ...added]);
    if (added.length) resetVariantReview();
  };

  const removePhoto = (id: number) => {
    setPhotos(photos.filter((photo) => photo.id !== id));
    if (id === cover) setCover(null);
    resetVariantReview();
  };

  const recognize = async (method: "ocr" | "vision") => {
    if (request.current || !photos.length) return;
    const abort = new AbortController();
    request.current = abort;
    setBusy(true);
    setError("");
    try {
      let result: PhotoSuggestion;
      if (method === "ocr") {
        const { readProductText } = await import("../../utils/productOcr");
        const groups = await readProductText(photos.map((photo) => photo.file), abort.signal);
        if (abort.signal.aborted) return;
        const closeups = groups.filter((_, i) => photos[i]?.dateCloseup).flat();
        setRecognizedText([...new Set(groups.flat())]);
        result = suggestionsFromOCR(groups.flat(), closeups.length ? closeups : groups.flat(), variantContext?.product.name);
      } else {
        const data = new FormData();
        for (const photo of photos) {
          const file = await downscaleImage(photo.file, { reencode: photo.file.type !== "image/png" && photo.file.type !== "image/webp" });
          if (abort.signal.aborted) return;
          data.append("files", file, file.name || "product.jpg");
        }
        result = await apiFetch<PhotoSuggestion>("/api/workflows/purchase/recognize-photos", {
          method: "POST", headers: {}, body: data, signal: abort.signal,
        });
      }
      if (abort.signal.aborted) return;
      const suggestedName = result.name && [result.brand, result.name, result.flavor]
        .filter((word) => word && (word === result.name || !result.name?.includes(word)))
        .filter((word, index, words) => words.indexOf(word) === index).join(" ");
      setSuggestion({ ...result, name: suggestedName || "" });
      setVariantChoice(undefined);
      setReview(true);
    } catch {
      if (!abort.signal.aborted) setError(t("photoIntake.failed"));
    } finally {
      if (request.current === abort) {
        request.current = null;
        setBusy(false);
      }
    }
  };

  const life = validShelfLife(suggestion.shelf_life_value ?? 0, suggestion.shelf_life_unit ?? "");
  const calculatedDate = suggestion.expiration_date || suggestion.expiration_conflict
    ? "" : estimateExpiry(suggestion.production_date ?? "", life);
  const expiry = validPhotoDate(suggestion.expiration_date ?? "") || calculatedDate;

  const matchedVariant = variantContext && matchPhotoVariant(suggestion, variantContext);
  const reviewedVariantId = variantChoice === undefined ? matchedVariant?.id : variantChoice;

  const apply = () => onApply({
    cover: allowCover ? photos.find((photo) => photo.id === cover)?.file : undefined,
    variantId: reviewedVariantId ?? undefined,
    name: suggestion.name?.trim() ?? "",
    measurement: photoMeasurement(suggestion.package_size ?? ""),
    expirationDate: disableDates ? "" : expiry,
    shelfLife: life,
  });

  if (!open) return null;
  return (
    <section aria-label={t("photoIntake.title")} className="space-y-3 rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex flex-wrap gap-2">
        <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={addPhotos} />
        <input hidden ref={picker} type="file" accept="image/*" multiple onChange={addPhotos} />
        <button type="button" disabled={busy || photos.length === 4} className={`inline-flex items-center gap-2 ${control}`} onClick={() => camera.current?.click()}>
          <Camera className="size-4" aria-hidden="true" />{t("productForm.takeCoverPhoto")}
        </button>
        <button type="button" disabled={busy || photos.length === 4} className={`inline-flex items-center gap-2 ${control}`} onClick={() => picker.current?.click()}>
          <ImagePlus className="size-4" aria-hidden="true" />{t("photoIntake.choosePhotos")}
        </button>
      </div>
      {photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {photos.map((photo) => (
            <div key={photo.id} className="min-w-0 space-y-1.5 rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-700">
              <PhotoPreview file={photo.file} />
              {allowCover && (
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={cover === photo.id} disabled={busy} onChange={(event) => setCover(event.currentTarget.checked ? photo.id : null)} />
                  {t("productForm.coverPhoto")}
                </label>
              )}
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={photo.dateCloseup} disabled={busy} onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setPhotos(photos.map((item) => item.id === photo.id ? { ...item, dateCloseup: checked } : item));
                  resetVariantReview();
                }} />
                {t("photoIntake.dateCloseup")}
              </label>
              <button type="button" disabled={busy} onClick={() => removePhoto(photo.id)} className="underline disabled:opacity-50">{t("common.remove")}</button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !photos.length} className={action} onClick={() => void recognize("ocr")}>{t("photoIntake.localOCR")}</button>
        <button type="button" disabled={busy || !photos.length || !allowAI} className={control} onClick={() => void recognize("vision")}>{t("photoIntake.aiVision")}</button>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">{t(allowAI ? "photoIntake.aiNotice" : "photoIntake.aiSetup")}</p>
      {busy && <p role="status">{t("photoIntake.recognizing")}</p>}
      {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
      {!review && (
        <button type="button" disabled={busy} className="underline disabled:opacity-50" onClick={() => setReview(true)}>{t("photoIntake.enterManually")}</button>
      )}
      {review && (
        <fieldset disabled={busy} className="grid gap-2">
          {!productName && (
            <label className="grid gap-1">{t("productForm.nameLabel")}
              <input className={control} value={suggestion.name ?? ""} onChange={(e) => setSuggestion({ ...suggestion, name: e.target.value })} />
            </label>
          )}
          {variantContext && (
            <label className="grid gap-1">{t("photoIntake.flavor")}
              <input className={control} value={suggestion.flavor ?? ""} onChange={(e) => setSuggestion({ ...suggestion, flavor: e.target.value, flavor_conflict: false })} />
            </label>
          )}
          {(!productName || variantContext) && (
            <label className="grid gap-1">{t("photoIntake.packageSize")}
              <input className={control} value={suggestion.package_size ?? ""} onChange={(e) => setSuggestion({ ...suggestion, package_size: e.target.value, package_size_conflict: false })} placeholder="500 g" />
            </label>
          )}
          {variantContext && variantContext.variants.length > 0 && (
            <div>
              <label className="grid gap-1">{t("photoIntake.variantToApply")}
                <select
                  className={control}
                  value={reviewedVariantId ?? ""}
                  onChange={(e) => setVariantChoice(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">{t("photoIntake.keepVariant")}</option>
                  {variantContext.variants.map((variant) => {
                    const measurement = formatMeasurement(variant);
                    return (
                      <option key={variant.id} value={variant.id}>
                        {measurement ? `${variant.name} · ${measurement}` : variant.name}
                      </option>
                    );
                  })}
                </select>
              </label>
              {!reviewedVariantId && (suggestion.flavor || suggestion.package_size || suggestion.flavor_conflict || suggestion.package_size_conflict) && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t("photoIntake.noUniqueVariant")}</p>
              )}
            </div>
          )}
          {!disableDates && (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="grid gap-1">{t("photoIntake.productionDate")}
                  <input className={control} type="date" value={validPhotoDate(suggestion.production_date ?? "")} onChange={(e) => setSuggestion({ ...suggestion, production_date: e.target.value })} />
                </label>
                <label className="grid gap-1">{t("photoIntake.expirationDate")}
                  <input className={control} type="date" value={expiry} onChange={(e) => setSuggestion({ ...suggestion, expiration_date: e.target.value, expiration_conflict: true })} />
                </label>
              </div>
              {calculatedDate && <p className="text-xs text-slate-600 dark:text-slate-400">{t("photoIntake.estimated")}</p>}
            </>
          )}
          <label className="grid gap-1" htmlFor={selectionGroup}>{t("photoIntake.shelfLife")}</label>
          <div className="flex flex-wrap gap-2">
            <input id={selectionGroup} className={`w-28 ${control}`} type="number" min={1} max={36600} step={1} value={suggestion.shelf_life_value || ""} onChange={(e) => setSuggestion({ ...suggestion, shelf_life_value: Number(e.target.value) })} />
            <select aria-label={t("photoIntake.shelfLifeUnit")} className={control} value={suggestion.shelf_life_unit ?? ""} onChange={(e) => setSuggestion({ ...suggestion, shelf_life_unit: e.target.value })}>
              <option value="">—</option>
              {SHELF_LIFE_UNITS.map((unit) => (
                <option key={unit} value={unit}>{new Intl.NumberFormat(i18n.language, { style: "unit", unit: unit.slice(0, -1), unitDisplay: "long" }).formatToParts(2).find(({ type }) => type === "unit")?.value ?? unit}</option>
              ))}
            </select>
          </div>
          {recognizedText.length > 0 && (
            <details className="text-xs">
              <summary>{t("photoIntake.recognizedText")}</summary>
              <ul className="mt-1 max-h-36 space-y-1 overflow-auto">
                {recognizedText.map((line) => <li key={line}>{productName ? line : <button type="button" className="text-left underline" onClick={() => setSuggestion({ ...suggestion, name: line })}>{line}</button>}</li>)}
              </ul>
            </details>
          )}
        </fieldset>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={control} onClick={() => {
          request.current?.abort();
          request.current = null;
          setBusy(false);
          onClose();
        }}>{t("common.cancel")}</button>
        <button type="button" disabled={busy || (!review && cover === null)} className={action} onClick={apply}>{t("common.apply")}</button>
      </div>
    </section>
  );
}
