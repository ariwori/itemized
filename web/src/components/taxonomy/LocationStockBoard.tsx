import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Box, CalendarDays, MapPin, Package, PackageOpen, RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { apiFetch, invalidateInventoryQueries, openNextProductItem, openPDFForPrint, undoConsumptionBatch } from "../../api";
import { saveMainScrollPosition } from "../../scrollRestore";
import { ConsumeQuantity } from "../products/ConsumeQuantity";
import { BoardCover } from "./BoardCover";
import { useBoardGrouped } from "./StockBoardLayout";

export interface LocationBoardCard {
  product_id: number;
  product_name: string;
  cover_image_id?: string;
  location_id: number;
  location_name: string;
  quantity: number;
  unopened_count: number;
  next_due_on_date: string | null;
  status: "overdue" | "due_soon" | "stock";
}

type BoardUndo = { message: string; undoing?: boolean } & (
  | { items: Array<{ id: number; patch: Record<string, unknown> }> }
  | { batchId: string }
);

type BoardProps = { cards: LocationBoardCard[]; baseLocationName?: string } & (
  | { from: string; shareToken?: never }
  | { from?: never; shareToken: string }
);

interface BoardCardGroup {
  id: number;
  label: string;
  cards: LocationBoardCard[];
}

function relativeLocationName(locationName: string, baseLocationName?: string): string {
  if (!baseLocationName) return locationName;
  if (locationName === baseLocationName) {
    return baseLocationName.split(" > ").at(-1) || baseLocationName;
  }
  const prefix = `${baseLocationName} > `;
  return locationName.startsWith(prefix) ? locationName.slice(prefix.length) : locationName;
}

const stockActionClass = "inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors disabled:opacity-45";

export function LocationStockBoard({ cards, baseLocationName, from, shareToken }: BoardProps) {
  const { t } = useTranslation();
  const grouped = useBoardGrouped();
  const qc = useQueryClient();
  const [target, setTarget] = useState<LocationBoardCard | null>(null);
  const [undoToast, setUndoToast] = useState<BoardUndo | null>(null);
  const [error, setError] = useState("");
  const undoTimerRef = useRef<number | null>(null);
  const undoing = Boolean(undoToast?.undoing);

  const groups = useMemo(() => {
    const result: BoardCardGroup[] = [];
    const byLocation = new Map<number, BoardCardGroup>();
    for (const card of cards) {
      let group = byLocation.get(card.location_id);
      if (!group) {
        group = {
          id: card.location_id,
          label: relativeLocationName(card.location_name, baseLocationName),
          cards: [],
        };
        byLocation.set(card.location_id, group);
        result.push(group);
      }
      group.cards.push(card);
    }
    return result;
  }, [cards, baseLocationName]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const dismissUndoToast = () => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoToast(null);
  };

  const presentUndoToast = (toast: BoardUndo) => {
    setError("");
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoToast(toast);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 8000);
  };

  const open = useMutation({
    mutationFn: (card: LocationBoardCard) => openNextProductItem(card.product_id, card.location_id),
    onMutate: () => setError(""),
    onSuccess: async (result, card) => {
      invalidateInventoryQueries(qc);
      presentUndoToast({
        items: [
          {
            id: result.item.id,
            patch: {
              opened_on_date: result.previous?.opened_on_date ?? null,
              due_on_date: result.previous?.due_on_date ?? null,
            },
          },
        ],
        message: t("products.toasts.openedSingle", {
          name: card.product_name,
          location: t("products.toasts.fromLocation", { location: card.location_name }),
        }),
      });
      if (result.print_warnings?.length) {
        setError(t("products.toasts.printWarning", { warnings: result.print_warnings.join("; ") }));
      }
      try {
        for (const url of result.pdf_urls || []) await openPDFForPrint(url);
      } catch (err) {
        setError(t("products.toasts.printWarning", { warnings: String(err) }));
      }
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : t("products.toasts.openError"));
      invalidateInventoryQueries(qc);
    },
  });

  const handleUndo = async () => {
    const pending = undoToast;
    if (!pending || pending.undoing) return;
    setUndoToast({ ...pending, undoing: true });
    setError("");
    try {
      if ("batchId" in pending) {
        await undoConsumptionBatch(pending.batchId);
        invalidateInventoryQueries(qc);
        dismissUndoToast();
        return;
      }
      const results = await Promise.allSettled(
        pending.items.map((entry) =>
          apiFetch(`/api/items/${entry.id}`, {
            method: "PATCH",
            body: JSON.stringify(entry.patch),
          })
        )
      );
      invalidateInventoryQueries(qc);
      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length > 0) {
        const first = failed[0] as PromiseRejectedResult;
        setUndoToast((prev) => (prev ? { ...prev, undoing: false } : null));
        setError(first.reason instanceof Error ? first.reason.message : t("products.toasts.undoError"));
      } else {
        dismissUndoToast();
      }
    } catch (err) {
      setUndoToast((prev) => (prev ? { ...prev, undoing: false } : null));
      setError(err instanceof Error ? err.message : t("products.toasts.undoError"));
    }
  };

  const renderCard = (card: LocationBoardCard, Heading: "h2" | "h3") => (
    <article
      key={`${card.product_id}-${card.location_id}`}
      className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-1 items-start gap-3">
        <BoardCover key={card.cover_image_id} imageId={card.cover_image_id} shareToken={shareToken} />
        <div className="min-w-0 flex-1 space-y-1.5 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <Heading className="min-w-0 flex-1 basis-16 font-semibold leading-snug">
              {from ? (
                <Link
                  to={`/products/${card.product_id}`}
                  state={{ from }}
                  onClick={() => saveMainScrollPosition(from)}
                  className="hover:text-indigo-700 hover:underline dark:hover:text-indigo-300"
                >
                  {card.product_name}
                </Link>
              ) : card.product_name}
            </Heading>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {t("products.inStockCount", { count: card.quantity })}
            </span>
          </div>
          <p className="flex items-start gap-1 text-xs text-slate-600 dark:text-slate-400">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{relativeLocationName(card.location_name, baseLocationName)}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {card.next_due_on_date ? (
              <time dateTime={card.next_due_on_date}>
                {card.status === "stock" ? t("taxonomy.locationDetail.dueDate", { date: card.next_due_on_date }) : card.next_due_on_date}
              </time>
            ) : t("taxonomy.locationDetail.noDueDate")}
            {card.status === "overdue" && <span className="text-rose-700 dark:text-rose-300">{t("products.statusTabs.overdue")}</span>}
            {card.status === "due_soon" && <span className="text-amber-800 dark:text-amber-300">{t("products.statusTabs.dueSoon")}</span>}
          </p>
        </div>
      </div>
      {from && (
        <div className="flex gap-2">
          <button
            type="button"
            className={`${stockActionClass} bg-slate-100 text-slate-700 enabled:hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:enabled:hover:bg-slate-700`}
            disabled={card.unopened_count === 0 || open.isPending || undoing}
            onClick={() => open.mutate(card)}
          >
            <PackageOpen className="size-4" aria-hidden="true" />
            {t("products.open")}
          </button>
          <button
            type="button"
            className={`${stockActionClass} bg-indigo-50 text-indigo-700 enabled:hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:enabled:hover:bg-indigo-500/25`}
            disabled={undoing || open.isPending}
            onClick={() => setTarget(card)}
          >
            <Box className="size-4" aria-hidden="true" />
            {t("products.consume")}
          </button>
        </div>
      )}
    </article>
  );

  return (
    <div className="space-y-4">
      {cards.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-sm text-slate-600 dark:text-slate-400">
          <Package className="size-9 text-slate-400" aria-hidden="true" />
          {t("taxonomy.locationDetail.noItemsStored")}
        </div>
      ) : grouped ? (
        groups.map((group) => (
          <section key={group.id} aria-label={group.label} className="space-y-2">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
              <h2 className="min-w-0 text-sm font-semibold text-slate-800 [overflow-wrap:anywhere] sm:text-base dark:text-slate-100">
                {group.label}
              </h2>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {group.cards.map((card) => renderCard(card, "h3"))}
            </div>
          </section>
        ))
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map((card) => renderCard(card, "h2"))}
        </div>
      )}
      {(error || undoToast) && (
        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(8rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md flex-col gap-2">
          {error && (
            <div
              role="alert"
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 shadow-2xl dark:border-rose-500/40 dark:bg-rose-950/95 dark:text-rose-200"
            >
              <span className="[overflow-wrap:anywhere]">{error}</span>
              <button
                type="button"
                aria-label={t("products.toasts.dismissErrorAria")}
                onClick={() => setError("")}
                className="shrink-0 rounded p-0.5 hover:bg-rose-200/60 dark:hover:bg-rose-900"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          {undoToast && (
            <div
              role="status"
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-xs text-slate-800 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
            >
              <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{undoToast.message}</span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={undoing}
                  onClick={() => void handleUndo()}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 dark:hover:bg-indigo-500"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {undoing ? t("products.toasts.undoing") : t("products.toasts.undo")}
                </button>
                <button
                  type="button"
                  aria-label={t("products.toasts.dismissToastAria")}
                  disabled={undoing}
                  onClick={dismissUndoToast}
                  className="rounded p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {target && (
        <ConsumeQuantity
          target={{
            productId: target.product_id,
            name: `${target.product_name} · ${target.location_name}`,
            locationId: target.location_id,
            available: target.quantity,
          }}
          onCancel={() => setTarget(null)}
          onConsumed={(batch) => {
            setTarget(null);
            presentUndoToast({
              batchId: batch.batch_id,
              message: batch.consumed_count === 1
                ? t("products.toasts.consumedSingle", {
                    name: target.product_name,
                    location: t("products.toasts.fromLocation", { location: target.location_name }),
                  })
                : `${t("products.toasts.consumedMany", { count: batch.consumed_count })}${t("products.toasts.fromLocation", { location: target.location_name })}`,
            });
            invalidateInventoryQueries(qc);
          }}
        />
      )}
    </div>
  );
}
