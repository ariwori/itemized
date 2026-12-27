import React, { useEffect } from "react";
import { LayoutGrid } from "lucide-react";

interface StockBoardLayoutProps {
  name?: string;
  switcher?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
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
        <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                <LayoutGrid className="size-5" aria-hidden="true" />
              </span>
              <div className="relative flex min-h-10 min-w-0 items-center gap-1.5 rounded-md focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2">
                <h1 className="min-w-0 text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{name}</h1>
                {switcher}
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
