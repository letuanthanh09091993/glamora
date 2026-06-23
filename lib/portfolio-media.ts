import type { PortfolioItem, UserAccount } from "@/lib/auth-types";

function hashUrlStable(url: string): string {
  let h = 2166136261;
  for (let i = 0; i < url.length; i++) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function makeStableItemId(url: string, kind: PortfolioItem["kind"]): string {
  return `pi-${kind}-${hashUrlStable(url)}`;
}

/**
 * Keeps `portfolioItems` aligned with current image/video URL lists and preserves metadata when URLs match.
 */
export function syncPortfolioItemsWithUrls(
  user: UserAccount | null | undefined,
  nextImages: string[],
  nextVideos: string[],
): PortfolioItem[] {
  const prev = user?.portfolioItems;
  const byUrl = new Map((prev ?? []).map((i) => [i.url, i]));
  const out: PortfolioItem[] = [];

  for (const url of nextImages) {
    const ex = byUrl.get(url);
    if (ex?.kind === "image") out.push(ex);
    else out.push({ id: makeStableItemId(url, "image"), url, kind: "image" });
  }
  for (const url of nextVideos) {
    const ex = byUrl.get(url);
    if (ex?.kind === "video") out.push(ex);
    else out.push({ id: makeStableItemId(url, "video"), url, kind: "video" });
  }
  return out;
}

export function getStablePortfolioItems(user: UserAccount): PortfolioItem[] {
  const fromItems = user.portfolioItems ?? [];
  const fromUrls = syncPortfolioItemsWithUrls(
    user,
    user.portfolioImageUrls ?? [],
    user.portfolioVideoUrls ?? [],
  );
  if (fromItems.length === 0) return fromUrls;
  if (fromUrls.length === 0) return [...fromItems];
  return mergePortfolioItemsUnique(fromItems, fromUrls);
}

/** Canonical key for matching the same media across id/url variants. */
export function portfolioItemDedupeKey(item: PortfolioItem): string {
  const url = item.url?.trim();
  if (url) {
    try {
      const u = new URL(url);
      return `${u.origin}${u.pathname}`.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  }
  return item.id;
}

/** One row per URL (prefers real DB uuid over synthetic `pi-` ids). */
export function dedupePortfolioItems(items: PortfolioItem[]): PortfolioItem[] {
  const map = new Map<string, PortfolioItem>();

  for (const item of items) {
    const key = portfolioItemDedupeKey(item);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }
    const prevSynthetic = prev.id.startsWith("pi-");
    const nextSynthetic = item.id.startsWith("pi-");
    if (prevSynthetic && !nextSynthetic) {
      map.set(key, item);
    }
  }

  return Array.from(map.values());
}

/** Merge lists; first list wins order; dedupe by id and url. */
export function mergePortfolioItemsUnique(
  primary: PortfolioItem[],
  ...rest: PortfolioItem[][]
): PortfolioItem[] {
  const seenId = new Set<string>();
  const seenUrl = new Set<string>();
  const out: PortfolioItem[] = [];

  const tryAdd = (it: PortfolioItem) => {
    const urlKey = portfolioItemDedupeKey(it);
    if (seenId.has(it.id) || seenUrl.has(urlKey)) return;
    seenId.add(it.id);
    seenUrl.add(urlKey);
    out.push(it);
  };

  for (const it of primary) tryAdd(it);
  for (const list of rest) {
    for (const it of list) tryAdd(it);
  }
  return out;
}

const FILTER_ALL = "all";
const FILTER_UNCAT = "__uncat__";

export { FILTER_ALL, FILTER_UNCAT };

export function itemMatchesFilter(
  value: string | undefined,
  filter: string,
): boolean {
  if (filter === FILTER_ALL) return true;
  const v = value?.trim();
  if (filter === FILTER_UNCAT) return !v;
  return v === filter;
}

export function uniqueNonEmptyStrings(values: Iterable<string | undefined>): string[] {
  const set = new Set<string>();
  for (const v of values) {
    const t = v?.trim();
    if (t) set.add(t);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}
