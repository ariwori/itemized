import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { fetchSharedBoard } from "../api";
import { BoardRefreshButton, StockBoardLayout } from "../components/taxonomy/StockBoardLayout";
import { LocationStockBoard, type LocationBoardCard } from "../components/taxonomy/LocationStockBoard";

interface SharedBoard {
  name: string;
  footer_text?: string;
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
    <BoardRefreshButton refreshing={refreshing} onRefresh={() => refresh.current?.()} />
  );

  return (
    <StockBoardLayout name={board?.name} footerText={board?.footer_text} actions={refreshButton}>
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
