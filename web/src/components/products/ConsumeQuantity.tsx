import React, { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, consumeProductQuantity, type QuantityConsumption } from "../../api";
import { ModalSheet } from "../ModalBackdrop";

export interface ConsumptionTarget {
  productId: number;
  name: string;
  available: number;
  variantId?: number;
  locationId?: number;
}

interface ConsumeQuantityProps {
  target: ConsumptionTarget;
  reason?: "used" | "spoiled";
  inline?: boolean;
  onCancel: () => void;
  onConsumed: (batch: QuantityConsumption) => void;
}

export function ConsumeQuantity({ target, reason, inline, onCancel, onConsumed }: ConsumeQuantityProps) {
  const { t } = useTranslation();
  const [quantity, setQuantity] = useState("1");
  const [available, setAvailable] = useState(target.available);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const hintId = useId();
  const count = Number(quantity);
  const valid = Number.isSafeInteger(count) && count >= 1 && count <= available;
  const title = t("quantityConsume.forProduct", { name: target.name });

  useEffect(() => {
    const opener = document.activeElement;
    heading.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  const close = () => {
    if (!inFlight.current) onCancel();
  };

  const updateQuantity = (next: string) => {
    setQuantity(next);
    setError("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const batch = await consumeProductQuantity(target.productId, count, {
        variantId: target.variantId,
        locationId: target.locationId,
        reason,
      });
      onConsumed(batch);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && typeof err.data?.available_count === "number") {
        setAvailable(err.data.available_count);
        setError(t("quantityConsume.insufficient", { count: err.data.available_count }));
      } else {
        setError(err instanceof Error ? err.message : t("products.toasts.consumeError"));
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const form = (
    <form
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
        }
      }}
      className="space-y-3"
    >
      <div>
        <h3 ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
        <p id={hintId} aria-live="polite" className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {t("quantityConsume.available", { count: available })}
          {valid && <span> · {t("quantityConsume.remaining", { count: available - count })}</span>}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3].map((preset) => (
          <button
            type="button"
            key={preset}
            disabled={busy || preset > available}
            aria-pressed={quantity === String(preset)}
            onClick={() => updateQuantity(String(preset))}
            className={`min-w-10 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${quantity === String(preset)
              ? "border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500/70 dark:bg-amber-500/15 dark:text-amber-200"
              : "border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200"
            }`}
          >
            {preset}
          </button>
        ))}
      </div>
      <label className="block text-sm text-slate-700 dark:text-slate-200">
        {t("quantityConsume.quantity")}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={Math.max(1, available)}
          step={1}
          required
          value={quantity}
          disabled={busy}
          aria-describedby={hintId}
          onChange={(event) => updateQuantity(event.currentTarget.value)}
          className="mt-1 block w-full max-w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
      </label>
      {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={busy} onClick={close} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">
          {t("common.cancel")}
        </button>
        <button type="submit" disabled={busy || !valid} className="rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-50">
          {busy ? t("confirm.working") : reason === "spoiled" ? t("scanner.spoiled") : t("products.consume")}
        </button>
      </div>
    </form>
  );

  return inline ? (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60">{form}</div>
  ) : (
    <ModalSheet padded maxWidthClassName="max-w-md" ariaLabel={title} onClose={close}>{form}</ModalSheet>
  );
}
