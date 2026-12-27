import React, { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, Link2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch, type Location } from "../api";
import { HierarchySelect } from "../components/HierarchySelect";

interface BoardShare {
  id: number;
  location_id: number;
  include_children: boolean;
  source_network: string;
  expires_at: number | null;
}

const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const panelClass = "space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900";

type BoardLink = { id: number; url: string; qrUrl: string };

function BoardLinkPanel({ url, qrUrl, onClose }: { url: string; qrUrl: string; onClose?: () => void }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const linkInput = useRef<HTMLInputElement>(null);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
    }
  };

  return (
    <div className="relative flex flex-wrap items-start gap-3 rounded-lg bg-indigo-50 p-3 pr-10 dark:bg-indigo-500/10">
      <div className="min-w-0 flex-1 space-y-2 max-sm:basis-full">
        <label className="block text-sm">
          {t("locationBoard.linkLabel")}
          <input
            ref={linkInput}
            readOnly
            value={url}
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
        href={qrUrl}
        download="itemized-board-qr.png"
        className="inline-flex rounded-lg bg-white"
      >
        <img src={qrUrl} alt={t("settings.printing.qrCode")} width={160} height={160} className="rounded-lg" />
      </a>
      {onClose && (
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={onClose}
          className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg text-slate-600 hover:bg-indigo-100 dark:text-slate-300 dark:hover:bg-indigo-500/20"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function BoardSettingsFields({
  initialBaseUrl,
  initialFooterText,
  onChanged,
  onSaved,
}: {
  initialBaseUrl: string;
  initialFooterText: string;
  onChanged: () => void;
  onSaved: (settings: { baseUrl: string; footerText: string }) => void;
}) {
  const { t } = useTranslation();
  const [baseUrl, setBaseUrl] = useState(initialBaseUrl);
  const [footerText, setFooterText] = useState(initialFooterText);
  const save = useMutation({
    mutationFn: (values: { baseUrl: string; footerText: string }) => apiFetch<{ base_url: string; footer_text: string }>("/api/board-shares/settings", {
      method: "PATCH",
      body: JSON.stringify({ base_url: values.baseUrl, footer_text: values.footerText }),
    }),
    onSuccess: ({ base_url, footer_text }) => {
      setBaseUrl(base_url);
      setFooterText(footer_text);
      onSaved({ baseUrl: base_url, footerText: footer_text });
      onChanged();
    },
  });

  return (
    <form
      className={panelClass}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ baseUrl: baseUrl.trim(), footerText });
      }}
    >
      <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.settingsTitle")}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <label className="block text-sm">
            <span className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.baseUrlLabel")}</span>
            <input
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://itemized.example.com"
              aria-label={t("locationBoard.baseUrlLabel")}
              value={baseUrl}
              onChange={(event) => {
                setBaseUrl(event.currentTarget.value);
                save.reset();
              }}
              className={fieldClass}
            />
          </label>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t("locationBoard.baseUrlHelp")}</p>
        </div>
        <div className="min-w-0">
          <label className="block text-sm">
            <span className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.footerTextLabel")}</span>
            <input
              type="text"
              autoComplete="off"
              maxLength={60}
              aria-label={t("locationBoard.footerTextLabel")}
              value={footerText}
              onChange={(event) => {
                setFooterText(event.currentTarget.value);
                save.reset();
              }}
              className={fieldClass}
            />
          </label>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t("locationBoard.footerTextHelp")}</p>
        </div>
      </div>
      {save.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{save.error.message}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={save.isPending}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {save.isPending ? t("common.saving") : t("common.save")}
        </button>
        {save.isSuccess && (
          <span role="status" className="text-sm text-emerald-700 dark:text-emerald-300">
            {t("locationBoard.settingsSaved")}
          </span>
        )}
      </div>
    </form>
  );
}

function BoardSettingsForm({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const settings = useQuery({
    queryKey: ["board-share-settings"],
    queryFn: () => apiFetch<{ base_url?: string; footer_text?: string }>("/api/board-shares/settings"),
  });
  if (settings.isPending) {
    return (
      <section className={panelClass}>
        <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.settingsTitle")}</h3>
        <p role="status" className="text-sm">{t("common.loading")}</p>
      </section>
    );
  }
  if (settings.isError) {
    return (
      <section className={panelClass}>
        <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.settingsTitle")}</h3>
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{settings.error.message}</p>
          <button
            type="button"
            onClick={() => void settings.refetch()}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"
          >
            {t("locationBoard.retry")}
          </button>
        </div>
      </section>
    );
  }
  return (
    <BoardSettingsFields
      initialBaseUrl={settings.data.base_url ?? ""}
      initialFooterText={settings.data.footer_text ?? ""}
      onChanged={onChanged}
      onSaved={({ baseUrl, footerText }) => qc.setQueryData(["board-share-settings"], { base_url: baseUrl, footer_text: footerText })}
    />
  );
}

export function BoardManagementPage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [location, setLocation] = useState(params.get("location") ?? "");
  const [includeChildren, setIncludeChildren] = useState(params.get("scope") !== "direct");
  const [source, setSource] = useState("");
  const [days, setDays] = useState("7");
  const [issued, setIssued] = useState<BoardLink | null>(null);
  const [viewed, setViewed] = useState<BoardLink | null>(null);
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
      setViewed(null);
      setIssued({ id: share.id, url, qrUrl: `data:image/png;base64,${qr_png}` });
      create.reset();
      void refreshShares();
    },
  });
  const view = useMutation({
    mutationFn: (id: number) => apiFetch<{ share: BoardShare; url: string; qr_png: string }>(`/api/board-shares/${id}`),
    onSuccess: ({ share, url, qr_png }) => {
      setIssued(null);
      setViewed({ id: share.id, url, qrUrl: `data:image/png;base64,${qr_png}` });
    },
  });
  const revoke = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/board-shares/${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      setIssued((previous) => previous?.id === id ? null : previous);
      setViewed((previous) => previous?.id === id ? null : previous);
      void refreshShares();
    },
  });
  const locationOptions = locations.data?.locations ?? [];
  const selectedLocation = locationOptions.find((option) => option.id === Number(location));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/locations" aria-label={t("taxonomy.locationDetail.backToLocationsAria")} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800">
          <ArrowLeft className="size-4" />
        </Link>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t("locationBoard.manage")}</h2>
      </div>
      <BoardSettingsForm onChanged={() => { setIssued(null); setViewed(null); }} />
      <form className={panelClass} onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
        <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.createLink")}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t("locationBoard.shareDetails")}</p>
        <div className="text-sm font-semibold text-slate-900 dark:text-white">
          {t("products.sort.location")}
          <HierarchySelect
            items={locationOptions}
            value={selectedLocation?.id ?? null}
            onChange={(value) => setLocation(value == null ? "" : String(value))}
            ariaLabel={t("products.sort.location")}
            className="mt-1 w-full"
          />
        </div>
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
          <BoardLinkPanel
            key={issued.url}
            url={issued.url}
            qrUrl={issued.qrUrl}
            onClose={() => setIssued(null)}
          />
        )}
      </form>
      <section className={panelClass}>
        <h3 className="font-semibold text-slate-900 dark:text-white">{t("locationBoard.activeLinks")}</h3>
        {shares.isPending && <p role="status" className="text-sm">{t("common.loading")}</p>}
        {shares.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{shares.error.message}</p>}
        {revoke.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{revoke.error.message}</p>}
        {view.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{view.error.message}</p>}
        {shares.data?.shares.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">{t("locationBoard.noLinks")}</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {shares.data?.shares.map((share) => {
            const selected = locationOptions.find((option) => option.id === share.location_id);
            return (
              <li key={share.id} className="py-2.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-expanded={viewed?.id === share.id}
                      disabled={view.isPending || revoke.isPending}
                      onClick={() => {
                        if (viewed?.id === share.id) {
                          setViewed(null);
                        } else {
                          view.mutate(share.id);
                        }
                      }}
                      className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {t("locationBoard.view")}
                    </button>
                    <button
                      type="button"
                      disabled={revoke.isPending}
                      onClick={() => revoke.mutate(share.id)}
                      className="min-h-9 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-500/10"
                    >
                      {t("settings.apiTokens.revoke")}
                    </button>
                  </div>
                </div>
                {viewed?.id === share.id && (
                  <div className="mt-2">
                    <BoardLinkPanel
                      key={viewed.url}
                      url={viewed.url}
                      qrUrl={viewed.qrUrl}
                      onClose={() => setViewed(null)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
