import React, { useEffect, useState } from "react";
import { CalendarDays, LayoutGrid, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

interface StockBoardLayoutProps {
  name?: string;
  switcher?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function BoardClock() {
  const { i18n } = useTranslation();
  const [now, setNow] = useState(() => new Date());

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
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
      <CalendarDays className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
      <time
        dateTime={now.toISOString()}
        data-testid="board-clock"
        className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
      >
        <span>{dateLabel}</span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">{timeLabel}</span>
      </time>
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

export function StockBoardLayout({ name, switcher, actions, children }: StockBoardLayoutProps) {
  useEffect(() => {
    if (!name) return;
    const previous = document.title;
    document.title = `${name} · itemized`;
    return () => { document.title = previous; };
  }, [name]);

  return (
    <main id="main-content" className="h-dvh overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
      {name && (
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                <LayoutGrid className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-h-10 min-w-0 items-center gap-1.5">
                  <h1 className="min-w-0 text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{name}</h1>
                  {switcher}
                </div>
                <BoardClock />
              </div>
            </div>
            {actions}
          </div>
        </header>
      )}
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">{children}</div>
    </main>
  );
}
