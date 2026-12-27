import React, { useEffect, useRef, useState } from "react";
import { Package } from "lucide-react";
import { customFieldImageUrl, fetchSharedBoard } from "../../api";

export function BoardCover({ imageId, shareToken }: { imageId?: string; shareToken?: string }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState(() =>
    imageId && !shareToken ? customFieldImageUrl(imageId, true) : undefined
  );

  useEffect(() => {
    if (!shareToken || !imageId || !frame.current) return;
    const ctl = new AbortController();
    let url: string | undefined;
    const load = async () => {
      try {
        const response = await fetchSharedBoard(shareToken, ctl.signal, imageId);
        if (!response.ok) return;
        const blob = await response.blob();
        if (ctl.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      } catch {
        // The product remains identifiable by name when a photo is unavailable.
      }
    };
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === "undefined") {
      void load();
    } else {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect();
          void load();
        }
      }, { rootMargin: "180px" });
      observer.observe(frame.current);
    }
    return () => {
      observer?.disconnect();
      ctl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [imageId, shareToken]);

  return (
    <span ref={frame} aria-hidden="true" className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
      {src ? (
        <img
          src={src}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          onError={() => setSrc(undefined)}
          className="size-full object-cover"
        />
      ) : <Package className="size-6" />}
    </span>
  );
}
