import React, { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { GripVertical } from "lucide-react";
import { apiFetch } from "../../api";
import { arrayMove, usePointerSortable } from "../../hooks/usePointerSortable";
import { HierarchyItem } from "../HierarchySelect";
import { FilteredHierarchyEntry } from "./treeFilter";

type Kind = "categories" | "locations";
type Entries<T extends HierarchyItem> = Map<number | null, FilteredHierarchyEntry<T>[]>;
type RenderRow<T extends HierarchyItem> = (entry: FilteredHierarchyEntry<T>, handle: React.ReactNode) => React.ReactNode;

interface GroupProps<T extends HierarchyItem> {
  parentId: number | null;
  byParent: Entries<T>;
  disabled: boolean;
  renderRow: RenderRow<T>;
  onReorder: (parentId: number | null, ids: number[]) => void;
}

// Each sortable item wraps its entire subtree. Moving a parent therefore keeps
// its children attached and only changes the order of its direct siblings.
function SortableGroup<T extends HierarchyItem>({ parentId, byParent, disabled, renderRow, onReorder }: GroupProps<T>) {
  const { t } = useTranslation();
  const siblings = byParent.get(parentId) ?? [];
  const move = (from: number, to: number) => {
    if (!disabled && to >= 0 && to < siblings.length && from !== to) {
      onReorder(parentId, arrayMove(siblings, from, to).map(({ item }) => item.id));
    }
  };
  const sortable = usePointerSortable({ itemCount: siblings.length, disabled, onReorder: move });

  if (!siblings.length) return null;
  return (
    <div className={`divide-y divide-slate-200 dark:divide-slate-800 ${parentId !== null ? "border-t border-slate-200 dark:border-slate-800" : ""}`}>
      {siblings.map((entry, index) => {
        const { item } = entry;
        const label = t("taxonomy.customFields.dragToReorderAria", { name: item.name });
        const indicator = sortable.getRowIndicator(index);
        const handle = (
          <button
            {...sortable.getHandleProps(index, label)}
            title={label}
            onKeyDown={(event) => {
              if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
              event.preventDefault();
              move(index, index + (event.key === "ArrowUp" ? -1 : 1));
            }}
            className="inline-flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 active:cursor-grabbing disabled:cursor-default disabled:opacity-30 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        );
        return (
          <div
            key={item.id}
            data-testid={`taxonomy-subtree-${item.id}`}
            ref={sortable.setItemRef(index)}
            className={`relative ${sortable.activeIndex === index ? "bg-indigo-50/70 dark:bg-indigo-500/10" : ""}`}
          >
            {renderRow(entry, handle)}
            {byParent.has(item.id) && (
              <SortableGroup parentId={item.id} byParent={byParent} disabled={disabled} renderRow={renderRow} onReorder={onReorder} />
            )}
            {indicator !== "none" && (
              <div aria-hidden className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-indigo-500 ${indicator === "before" ? "top-0" : "bottom-0"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function SortableTaxonomyList<T extends HierarchyItem>({
  kind, entries, filtered, renderRow,
}: {
  kind: Kind;
  entries: FilteredHierarchyEntry<T>[];
  filtered: boolean;
  renderRow: RenderRow<T>;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [error, setError] = useState(false);
  const byParent = useMemo(() => {
    const map: Entries<T> = new Map();
    const ids = new Set(entries.map(({ item }) => item.id));
    for (const entry of entries) {
      const parent = entry.item.parent_id;
      const pid = parent !== null && ids.has(parent) ? parent : null;
      const siblings = map.get(pid) ?? [];
      siblings.push(entry);
      map.set(pid, siblings);
    }
    return map;
  }, [entries]);

  const save = async (parentId: number | null, orderedIds: number[]) => {
    if (filtered || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(false);
    const queryKey = [kind];
    type Data = Record<Kind, T[]>;
    await qc.cancelQueries({ queryKey });
    const previous = qc.getQueryData<Data>(queryKey);
    const ranks = new Map(orderedIds.map((id, index) => [id, index]));
    qc.setQueryData<Data>(queryKey, (data) => data && ({
      ...data,
      [kind]: data[kind].map((item) => ranks.has(item.id) ? { ...item, sort_order: ranks.get(item.id)! } : item),
    }));
    try {
      await apiFetch(`/api/${kind}/reorder`, {
        method: "PUT",
        body: JSON.stringify({ parent_id: parentId, ordered_ids: orderedIds }),
      });
    } catch {
      qc.setQueryData(queryKey, previous);
      setError(true);
    } finally {
      await qc.invalidateQueries({ queryKey });
      pendingRef.current = false;
      setPending(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {t(filtered ? "taxonomy.reorder.clearFilter" : "taxonomy.reorder.hint")}
      </p>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t("taxonomy.reorder.error")}</p>}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60">
        <SortableGroup parentId={null} byParent={byParent} disabled={filtered || pending} renderRow={renderRow} onReorder={save} />
      </div>
    </div>
  );
}
