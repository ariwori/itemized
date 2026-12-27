import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { apiFetch, type Location } from "../api";
import { HierarchySelect } from "../components/HierarchySelect";
import { LocationStockBoard, type LocationBoardCard } from "../components/taxonomy/LocationStockBoard";
import { BoardRefreshButton, StockBoardLayout } from "../components/taxonomy/StockBoardLayout";
import { restoreMainScrollPosition } from "../scrollRestore";

export function LocationBoardPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const includeChildren = new URLSearchParams(search).get("scope") !== "direct";
  const from = pathname + search;
  const locations = useQuery({
    queryKey: ["locations"],
    queryFn: () => apiFetch<{ locations: Location[] }>("/api/locations"),
  });
  const board = useQuery({
    queryKey: ["location", id, "board", includeChildren],
    queryFn: ({ signal }) => apiFetch<{ location: Location; cards: LocationBoardCard[]; footer_text?: string }>(
      `/api/locations/${id}/board${includeChildren ? "" : "?scope=direct"}`, { signal }
    ),
    refetchInterval: 60_000,
  });
  const options = locations.data?.locations ?? [];
  const selected = options.find((location) => String(location.id) === id);
  const current = board.data?.location ?? selected;
  const name = current?.hierarchy_name || current?.name || t("productForm.selectLocation");

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (main) main.scrollTop = 0;
  }, [from]);
  useEffect(() => {
    if (board.data) restoreMainScrollPosition(from);
  }, [board.data, from]);

  const refreshBoard = () => {
    void board.refetch();
    void locations.refetch();
  };

  return (
    <StockBoardLayout
      name={name}
      footerText={board.data?.footer_text}
      switcher={options.length > 0 ? (
        <HierarchySelect
          items={options}
          value={selected ? selected.id : null}
          onChange={(value) => {
            if (value == null) return;
            navigate(`/locations/${value}?view=board${includeChildren ? "" : "&scope=direct"}`);
          }}
          ariaLabel={t("products.sort.location")}
          showLabel={false}
          variant="ghost"
          className="shrink-0"
        />
      ) : undefined}
      actions={
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm max-sm:w-full">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              className="size-4 accent-indigo-600"
              checked={includeChildren}
              onChange={(event) => navigate(`${pathname}?view=board${event.currentTarget.checked ? "" : "&scope=direct"}`, { replace: true })}
            />
            {t("locationBoard.includeChildren")}
          </label>
          <div className="flex items-center gap-2">
            <BoardRefreshButton
              refreshing={board.isFetching || locations.isFetching}
              onRefresh={refreshBoard}
            />
            <Link
              to="/locations"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t("taxonomy.locationDetail.backToLocationsAria")}
            </Link>
          </div>
        </div>
      }
    >
      {(locations.isError || board.isError) && (
        <div className="mb-4 flex items-center justify-center gap-3 text-sm">
          <p role="alert">{t("locationBoard.loadError")}</p>
          <button
            type="button"
            onClick={() => {
              if (locations.isError) void locations.refetch();
              if (board.isError) void board.refetch();
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700"
          >
            {t("locationBoard.retry")}
          </button>
        </div>
      )}
      {board.isPending && <p role="status" className="text-sm">{t("common.loading")}</p>}
      {board.data && !board.isError && (
        <LocationStockBoard
          key={from}
          cards={board.data.cards}
          baseLocationName={current?.hierarchy_name || current?.name}
          from={from}
        />
      )}
    </StockBoardLayout>
  );
}
