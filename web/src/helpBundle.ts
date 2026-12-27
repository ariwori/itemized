import { HELP_VERSION, HELP_DOCS_BASE_URL, HELP_TASK_ENTRIES, HELP_SCREEN_MAP, HELP_PAGES, type HelpPage, type HelpTaskEntry } from "./generated/help";
import { LOCALIZED_HELP_PAGES } from "./generated/help/locales";
import { normalizeLanguageCode, type SupportedLanguage } from "./i18n/languages";

export interface HelpBundle {
  language: SupportedLanguage;
  version: string;
  pages: HelpPage[];
  taskEntries: HelpTaskEntry[];
  screenMap: Record<string, string>;
  docsBaseUrl: string;
}

// The canonical English catalog defines navigation and screen IDs. Replace
// individual articles when a matching translation exists, never hide new guides.
export function mergeHelpPages(translated: HelpPage[], english: HelpPage[]): HelpPage[] {
  const bySlug = new Map(translated.map((page) => [page.slug, page]));
  return english.map((page) => bySlug.get(page.slug) ?? page);
}

export function getHelpBundle(language?: string): HelpBundle {
  const lang = normalizeLanguageCode(language) ?? "en";
  return {
    language: lang,
    version: HELP_VERSION,
    pages: mergeHelpPages(LOCALIZED_HELP_PAGES[lang] ?? [], HELP_PAGES),
    taskEntries: HELP_TASK_ENTRIES,
    screenMap: HELP_SCREEN_MAP,
    docsBaseUrl: HELP_DOCS_BASE_URL,
  };
}
