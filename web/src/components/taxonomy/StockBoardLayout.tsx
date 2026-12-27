import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, LayoutGrid, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

export const BOARD_GROUP_BY_LOCATION_STORAGE_KEY = "itemized.boardGroupByLocation";

export const BoardGroupedContext = createContext(false);

export function useBoardGrouped(): boolean {
  return useContext(BoardGroupedContext);
}

export function readSavedBoardGrouping(): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    return window.localStorage.getItem(BOARD_GROUP_BY_LOCATION_STORAGE_KEY) === "grouped";
  } catch {
    return false;
  }
}

function writeSavedBoardGrouping(grouped: boolean): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(BOARD_GROUP_BY_LOCATION_STORAGE_KEY, grouped ? "grouped" : "flat");
  } catch {
    // Ignore local storage failures; the toggle still works for the current view.
  }
}

interface StockBoardLayoutProps {
  name?: string;
  footerText?: string;
  switcher?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function BoardClock({ footerText = "" }: { footerText?: string }) {
  const { i18n } = useTranslation();
  const [now, setNow] = useState(() => new Date());
  const contentRef = useRef<HTMLDivElement>(null);
  const footerTextRef = useRef<HTMLSpanElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const [sameLine, setSameLine] = useState(false);

  useEffect(() => {
    let timer: number;
    const update = () => {
      setNow(new Date());
      timer = window.setTimeout(update, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = window.setTimeout(update, 60_000 - (Date.now() % 60_000) + 50);
    return () => window.clearTimeout(timer);
  }, []);

  const locale = i18n.resolvedLanguage || i18n.language || undefined;
  const dateLabel = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  // A separator only makes sense while the optional text and clock share a line.
  useLayoutEffect(() => {
    if (!footerText) {
      setSameLine(false);
      return;
    }
    const content = contentRef.current;
    const text = footerTextRef.current;
    const clock = clockRef.current;
    if (!content || !text || !clock) {
      setSameLine(false);
      return;
    }
    const measure = () => {
      const textRect = text.getBoundingClientRect();
      const clockRect = clock.getBoundingClientRect();
      const textCenter = (textRect.top + textRect.bottom) / 2;
      const clockCenter = (clockRect.top + clockRect.bottom) / 2;
      setSameLine(
        Math.abs(textCenter - clockCenter) < 2 &&
          clockRect.left - textRect.right >= 4
      );
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(content);
    observer?.observe(text);
    observer?.observe(clock);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [footerText]);

  return (
    <div
      ref={contentRef}
      className="flex w-full max-w-xl flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300"
    >
      {footerText && (
        <span
          ref={footerTextRef}
          data-testid="board-footer-text"
          className="min-w-0 max-w-full text-center font-semibold [overflow-wrap:anywhere] text-slate-800 dark:text-slate-100"
        >
          {footerText}
        </span>
      )}
      <span
        ref={clockRef}
        data-testid="board-clock-group"
        className="relative inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        {footerText && sameLine && (
          <span
            aria-hidden="true"
            data-testid="board-clock-separator"
            className="pointer-events-none absolute right-full top-1/2 mr-0.5 flex w-1 -translate-y-1/2 justify-center"
          >
            ·
          </span>
        )}
        <CalendarDays className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
        <time
          dateTime={now.toISOString()}
          data-testid="board-clock"
          className="inline-flex items-center gap-1.5"
        >
          <span>{dateLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">{timeLabel}</span>
        </time>
      </span>
    </div>
  );
}

export function BoardRefreshButton({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t("locationBoard.refresh")}
      title={t("locationBoard.refresh")}
      aria-busy={refreshing}
      disabled={refreshing}
      onClick={onRefresh}
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      <RefreshCw className={`size-4 ${refreshing ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
    </button>
  );
}

export function StockBoardLayout({ name, footerText, switcher, actions, children }: StockBoardLayoutProps) {
  const { t } = useTranslation();
  const [grouped, setGrouped] = useState(readSavedBoardGrouping);

  useEffect(() => {
    writeSavedBoardGrouping(grouped);
  }, [grouped]);

  useEffect(() => {
    if (!name) return;
    const previous = document.title;
    document.title = `${name} · itemized`;
    return () => { document.title = previous; };
  }, [name]);

  return (
    <BoardGroupedContext.Provider value={grouped}>
      <main id="main-content" className="h-dvh overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
        {name && (
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  data-testid="board-group-toggle"
                  aria-label={t("locationBoard.groupByLocation")}
                  aria-pressed={grouped}
                  title={t("locationBoard.groupByLocation")}
                  onClick={() => setGrouped((value) => !value)}
                  className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
                    grouped
                      ? "bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400"
                      : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                  }`}
                >
                  <LayoutGrid className="size-5" aria-hidden="true" />
                </button>
                <div className="flex min-h-10 min-w-0 flex-1 items-center gap-1.5">
                  <h1 className="min-w-0 text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{name}</h1>
                  {switcher}
                </div>
              </div>
              {actions}
            </div>
          </header>
        )}
        <div
          className={`mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6 ${
            footerText
              ? "pb-[calc(8rem+env(safe-area-inset-bottom))] sm:pb-28"
              : "pb-24 sm:pb-28"
          }`}
        >
          {children}
        </div>
        <footer
          data-testid="board-clock-container"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center border-t border-slate-200 bg-white/95 px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-1px_4px_rgba(15,23,42,0.04)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"
        >
          <BoardClock footerText={footerText} />
        </footer>
      </main>
    </BoardGroupedContext.Provider>
  );
}
