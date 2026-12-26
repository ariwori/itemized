import type { HelpPage, HelpTaskEntry } from "./generated/help";

export interface HelpBundle {
  version: string;
  pages: HelpPage[];
  taskEntries: HelpTaskEntry[];
  screenMap: Record<string, string>;
  docsBaseUrl: string;
}

export function usesChineseHelp(language?: string): boolean {
  return Boolean(language && language.toLowerCase().startsWith("zh"));
}

// Merge translated pages with any newer English pages so upstream additions
// remain visible in the Chinese guide until they are translated.
export function mergeHelpPages(translated: HelpPage[], english: HelpPage[]): HelpPage[] {
  const bySlug = new Map(translated.map((page) => [page.slug, page]));
  for (const page of english) {
    if (!bySlug.has(page.slug)) bySlug.set(page.slug, page);
  }
  return Array.from(bySlug.values()).sort(
    (a, b) => a.order - b.order || a.slug.localeCompare(b.slug)
  );
}

export function mergeHelpTaskEntries(
  translated: HelpTaskEntry[],
  english: HelpTaskEntry[]
): HelpTaskEntry[] {
  const bySlug = new Map(translated.map((entry) => [entry.slug, entry]));
  return english.map((entry) => bySlug.get(entry.slug) ?? entry);
}

export async function loadHelpBundle(language?: string): Promise<HelpBundle> {
  const english = await import("./generated/help");
  if (!usesChineseHelp(language)) {
    return {
      version: english.HELP_VERSION,
      pages: english.HELP_PAGES,
      taskEntries: english.HELP_TASK_ENTRIES,
      screenMap: english.HELP_SCREEN_MAP,
      docsBaseUrl: english.HELP_DOCS_BASE_URL,
    };
  }
  const chinese = await import("./generated/help/zh-CN");
  return {
    version: english.HELP_VERSION,
    pages: mergeHelpPages(chinese.HELP_PAGES, english.HELP_PAGES),
    taskEntries: mergeHelpTaskEntries(chinese.HELP_TASK_ENTRIES, english.HELP_TASK_ENTRIES),
    screenMap: english.HELP_SCREEN_MAP,
    docsBaseUrl: english.HELP_DOCS_BASE_URL,
  };
}
