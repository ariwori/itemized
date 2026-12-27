import React, { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { fetchSharedBoard } from "../api";
import { StockBoardLayout } from "../components/taxonomy/StockBoardLayout";
import { LocationStockBoard, type LocationBoardCard } from "../components/taxonomy/LocationStockBoard";

interface SharedBoard {
  name: string;
  cards: LocationBoardCard[];
}

export function SharedBoardPage() {
  const { t } = useTranslation();
  const token = useLocation().hash.slice(1);
  const [board, setBoard] = useState<SharedBoard | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useRef<() => void>(null);
  const validToken = /^board_[A-Za-z0-9_-]{43}$/.test(token);

  useEffect(() => {
    setBoard(null);
    setUnavailable(false);
    if (!validToken) return;

    const ctl = new AbortController();
    let retry: number | undefined;
    let pending = false;
    const load = async () => {
      if (pending || ctl.signal.aborted) return;
      window.clearTimeout(retry);
      pending = true;
      setRefreshing(true);
      try {
        const response = await fetchSharedBoard(token, ctl.signal);
        const result: SharedBoard | null = response.ok ? await response.json() : null;
        if (ctl.signal.aborted) return;
        setBoard(result);
        setUnavailable(!response.ok);
        if (response.status === 403) return;
      } catch {
        if (ctl.signal.aborted) return;
        setBoard(null);
        setUnavailable(true);
      } finally {
        pending = false;
        if (!ctl.signal.aborted) setRefreshing(false);
      }
      retry = window.setTimeout(load, 60_000);
    };
    refresh.current = load;
    void load();
    return () => {
      refresh.current = null;
      ctl.abort();
      window.clearTimeout(retry);
    };
  }, [token, validToken]);

  const refreshButton = (
    <button
      type="button"
      aria-label={t("locationBoard.refresh")}
      title={t("locationBoard.refresh")}
      aria-busy={refreshing}
      disabled={refreshing}
      onClick={() => refresh.current?.()}
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      <RefreshCw className={`size-4 ${refreshing ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
    </button>
  );

  return (
    <StockBoardLayout name={board?.name} actions={refreshButton}>
      {!validToken || unavailable ? (
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-sm text-slate-700 dark:text-slate-300">
            {t("locationBoard.unavailable")}
          </p>
          {validToken && refreshButton}
        </div>
      ) : board ? (
        <LocationStockBoard cards={board.cards} baseLocationName={board.name} shareToken={token} />
      ) : (
        <p role="status" className="text-sm">{t("common.loading")}</p>
      )}
    </StockBoardLayout>
  );
}
