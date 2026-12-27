import React, { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, Link2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch, type Location } from "../api";

interface BoardShare {
  id: number;
  location_id: number;
  include_children: boolean;
  source_network: string;
  expires_at: number | null;
}

const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const panelClass = "space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900";

export function BoardManagementPage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [location, setLocation] = useState(params.get("location") ?? "");
  const [includeChildren, setIncludeChildren] = useState(params.get("scope") !== "direct");
  const [source, setSource] = useState("");
  const [days, setDays] = useState("7");
  const [issued, setIssued] = useState<{ id: number; url: string; qrUrl: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const linkInput = useRef<HTMLInputElement>(null);
  const locations = useQuery({
    queryKey: ["locations"],
    queryFn: () => apiFetch<{ locations: Location[] }>("/api/locations"),
  });
  const shares = useQuery({
    queryKey: ["board-shares"],
    queryFn: () => apiFetch<{ shares: BoardShare[] }>("/api/board-shares"),
  });
  const refreshShares = () => qc.invalidateQueries({ queryKey: ["board-shares"] });
  const create = useMutation({
    gcTime: 0,
    mutationFn: () => apiFetch<{ share: BoardShare; url: string; qr_png: string }>("/api/board-shares", {
      method: "POST",
      body: JSON.stringify({
        location_id: Number(location),
        include_children: includeChildren,
        source_network: source,
        expires_in_days: Number(days),
      }),
    }),
    onSuccess: ({ share, url, qr_png }) => {
      setCopied(false);
      setIssued({ id: share.id, url, qrUrl: `data:image/png;base64,${qr_png}` });
      create.reset();
      void refreshShares();
    },
  });
  const revoke = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/board-shares/${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      setIssued((previous) => previous?.id === id ? null : previous);
      void refreshShares();
    },
  });
  const locationOptions = locations.data?.locations ?? [];
  const selectedLocation = locationOptions.find((option) => option.id === Number(location));

  const copyLink = async () => {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.url);
      setCopied(true);
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/locations" aria-label={t("taxonomy.locationDetail.backToLocationsAria")} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800">
          <ArrowLeft className="size-4" />
        </Link>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t("locationBoard.manage")}</h2>
      </div>
      <form className={panelClass} onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
        <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.createLink")}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t("locationBoard.shareDetails")}</p>
        <label className="block text-sm font-semibold text-slate-900 dark:text-white">
          {t("products.sort.location")}
          <select required value={location} onChange={(event) => setLocation(event.currentTarget.value)} className={fieldClass}>
            <option value="" disabled>{t("productForm.selectLocation")}</option>
            {locationOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.hierarchy_name || option.name}</option>
            ))}
          </select>
        </label>
        <label className="flex min-h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={includeChildren} onChange={(event) => setIncludeChildren(event.currentTarget.checked)} className="size-4 accent-indigo-600" />
          {t("locationBoard.includeChildren")}
        </label>
        {locations.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{t("locationBoard.loadError")}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            {t("locationBoard.source")}
            <input
              required
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              placeholder="192.168.1.0/24"
              value={source}
              onChange={(event) => setSource(event.currentTarget.value)}
              className={fieldClass}
            />
          </label>
          <label className="text-sm">
            {t("locationBoard.validity")}
            <select value={days} onChange={(event) => setDays(event.currentTarget.value)} className={fieldClass}>
              {[1, 7, 30].map((days) => <option key={days} value={days}>{days}</option>)}
              <option value="0">{t("settings.apiTokens.neverExpires")}</option>
            </select>
          </label>
        </div>
        {create.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{create.error.message}</p>}
        <button
          type="submit"
          disabled={create.isPending || !selectedLocation || !source.trim()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Link2 className="size-4" aria-hidden="true" />
          {t("locationBoard.createLink")}
        </button>
        {issued && (
          <div className="flex flex-wrap items-start gap-3 rounded-lg bg-indigo-50 p-3 dark:bg-indigo-500/10">
            <div className="min-w-0 flex-1 space-y-2 max-sm:basis-full">
              <label className="block text-sm">
                {t("locationBoard.copyNow")}
                <input
                  ref={linkInput}
                  readOnly
                  value={issued.url}
                  onFocus={(event) => event.currentTarget.select()}
                  className={fieldClass}
                />
              </label>
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-indigo-300 px-3 text-sm font-semibold text-indigo-800 dark:border-indigo-700 dark:text-indigo-200"
                onClick={() => void copyLink()}
              >
                <Copy className="size-4" aria-hidden="true" />
                <span aria-live="polite">{t(copied ? "settings.apiTokens.copied" : "settings.apiTokens.copy")}</span>
              </button>
            </div>
            <a
              href={issued.qrUrl}
              download="itemized-board-qr.png"
              className="inline-flex rounded-lg bg-white"
            >
              <img src={issued.qrUrl} alt={t("settings.printing.qrCode")} width={160} height={160} className="rounded-lg" />
            </a>
          </div>
        )}
      </form>
      <section className={panelClass}>
        <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.activeLinks")}</h3>
        {shares.isPending && <p role="status" className="text-sm">{t("common.loading")}</p>}
        {shares.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{shares.error.message}</p>}
        {revoke.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{revoke.error.message}</p>}
        {shares.data?.shares.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">{t("locationBoard.noLinks")}</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {shares.data?.shares.map((share) => {
            const selected = locationOptions.find((option) => option.id === share.location_id);
            return (
              <li key={share.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0 space-y-1">
                  <span className="font-semibold text-slate-900 dark:text-white">{selected?.hierarchy_name || selected?.name || share.location_id}</span>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>{share.source_network}</span>
                    <span>{t(share.include_children ? "locationBoard.includeChildren" : "locationBoard.directOnly")}</span>
                    <span>{share.expires_at === null
                      ? t("settings.apiTokens.neverExpires")
                      : t("settings.apiTokens.expiresOn", {
                          date: new Date(share.expires_at * 1000).toLocaleString(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" }),
                        })}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(share.id)}
                  className="min-h-9 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-500/10"
                >
                  {t("settings.apiTokens.revoke")}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
