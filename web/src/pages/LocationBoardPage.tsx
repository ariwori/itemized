import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { apiFetch, type Location } from "../api";
import { LocationStockBoard, type LocationBoardCard } from "../components/taxonomy/LocationStockBoard";
import { StockBoardLayout } from "../components/taxonomy/StockBoardLayout";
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
    queryFn: ({ signal }) => apiFetch<{ location: Location; cards: LocationBoardCard[] }>(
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

  return (
    <StockBoardLayout
      name={name}
      switcher={options.length > 0 && (
        <>
          <ChevronDown className="size-5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <select
            aria-label={t("products.sort.location")}
            value={selected ? id : ""}
            onChange={(event) => navigate(`/locations/${event.currentTarget.value}?view=board${includeChildren ? "" : "&scope=direct"}`)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          >
            {!selected && <option value="" disabled>{name}</option>}
            {options.map((option) => (
              <option key={option.id} value={option.id}>{option.hierarchy_name || option.name}</option>
            ))}
          </select>
        </>
      )}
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
          <Link
            to="/locations"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("taxonomy.locationDetail.backToLocationsAria")}
          </Link>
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
