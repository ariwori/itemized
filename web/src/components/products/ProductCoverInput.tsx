import React, { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch, AuthStatus, customFieldImageUrl, uploadProductCoverImage } from "../../api";
import { downscaleImage } from "../../utils/imageResize";
import { formatFileSizeLimit } from "../CustomFieldsInputs";

interface ProductCoverInputProps {
  imageId?: string | null;
  savedPhotos: { id: string; label: string }[];
  uploading: boolean;
  onUploadingChange: (uploading: boolean) => void;
  onChange: (imageId: string | null) => void;
}

const controlClass = "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800";

export function ProductCoverInput({ imageId, savedPhotos, uploading, onUploadingChange, onChange }: ProductCoverInputProps) {
  const { t } = useTranslation();
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const { data: status } = useQuery({
    queryKey: ["auth-status"],
    queryFn: () => apiFetch<AuthStatus>("/api/auth/status"),
  });
  const disabled = status?.media_uploads_enabled === false;
  const label = t("productForm.coverPhoto");

  const upload = async (source: File | string) => {
    setError(null);
    onUploadingChange(true);
    try {
      if (typeof source !== "string") {
        // Normalize JPEG orientation and let browsers that decode other camera
        // formats convert them to an accepted format.
        source = await downscaleImage(source, {
          fallbackName: "product-cover",
          reencode: source.type !== "image/png" && source.type !== "image/webp",
        });
        const maxSize = status?.media_max_file_size;
        if (maxSize != null && source.size > maxSize) {
          setError(t("customFields.imageTooLarge", { maxSize: formatFileSizeLimit(maxSize) }));
          return;
        }
      }
      const result = await uploadProductCoverImage(source);
      onChange(result.image.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customFields.uploadFailed"));
    } finally {
      onUploadingChange(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void upload(file);
  };

  return (
    <fieldset className="space-y-2">
      <legend className="text-xs text-slate-600 dark:text-slate-400">{label}</legend>
      <div className="flex flex-wrap items-start gap-3">
        {imageId && (
          <img
            src={customFieldImageUrl(imageId, true)}
            alt={t("customFields.imagePreviewAlt", { name: label })}
            className="size-24 rounded-lg border border-slate-200 object-contain dark:border-slate-700"
          />
        )}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <input ref={picker} type="file" accept="image/*" hidden onChange={handleFileChange} />
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={handleFileChange} />
            <button type="button" className={controlClass} disabled={disabled || uploading} onClick={() => picker.current?.click()}>
              <ImagePlus aria-hidden="true" className="size-4" />
              {t(imageId ? "customFields.replacePhoto" : "customFields.uploadPhoto")}
            </button>
            <button type="button" className={`sm:hidden ${controlClass}`} disabled={disabled || uploading} onClick={() => camera.current?.click()}>
              <Camera aria-hidden="true" className="size-4" />
              {t("productForm.takeCoverPhoto")}
            </button>
            {imageId && (
              <button type="button" className={controlClass} disabled={disabled || uploading} onClick={() => {
                setError(null);
                onChange(null);
              }}>
                {t("common.remove")}
              </button>
            )}
          </div>
          {savedPhotos.length > 0 && (
            <select
              aria-label={t("productForm.useSavedPhoto")}
              className={`max-w-full ${controlClass}`}
              value=""
              disabled={disabled || uploading}
              onChange={(event) => {
                if (event.currentTarget.value) void upload(event.currentTarget.value);
              }}
            >
              <option value="" disabled>{t("productForm.useSavedPhoto")}</option>
              {savedPhotos.map((photo) => <option key={photo.id} value={photo.id}>{photo.label}</option>)}
            </select>
          )}
          {uploading && <div role="status" className="text-xs text-slate-600 dark:text-slate-400">{t("customFields.uploading")}</div>}
        </div>
      </div>
      {disabled && <p className="text-xs text-amber-700 dark:text-amber-300">{t("customFields.uploadsDisabledDemo")}</p>}
      {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
    </fieldset>
  );
}
