import { NEWS_ITEMS, type NewsItem } from "@shared/news";

/** Server-curated feed first, bundled feed as an offline fallback. */
export async function fetchNews(): Promise<NewsItem[]> {
  try {
    const response = await fetch("/api/news", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = (await response.json()) as { items?: NewsItem[] };
    if (!Array.isArray(payload.items) || payload.items.length === 0) throw new Error("empty");
    return payload.items;
  } catch {
    return NEWS_ITEMS;
  }
}

export { NEWS_ITEMS };
export type { NewsItem };
