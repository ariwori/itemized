import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { customFieldImageUrl } from "../../api";
import { ImageLightbox } from "../CustomFieldImageDisplay";

export function ProductCoverThumbnail({ imageId }: { imageId?: string }) {
  if (!imageId) return null;
  return (
    <span
      aria-hidden="true"
      className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800"
    >
      <img
        src={customFieldImageUrl(imageId, true)}
        alt=""
        width={64}
        height={64}
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
      />
    </span>
  );
}

export function ProductCover({ imageId }: { imageId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const label = t("productForm.coverPhoto");

  return (
    <>
      <button
        type="button"
        aria-label={t("customFields.zoomAria", { name: label })}
        onClick={() => setOpen(true)}
        className="shrink-0 rounded-xl hover:ring-2 hover:ring-indigo-400"
      >
        <ProductCoverThumbnail imageId={imageId} />
      </button>
      {open && <ImageLightbox url={customFieldImageUrl(imageId)} alt={label} onClose={() => setOpen(false)} />}
    </>
  );
}
