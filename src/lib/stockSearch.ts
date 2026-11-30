import {
  growth250ConstituentStocks,
  jpxNikkei400ConstituentStocks,
  jpxPrime150ConstituentStocks,
  topixConstituentStocks,
  toshoReitConstituentStocks,
} from "@/data/japaneseIndexConstituents";
import { nikkei225Stocks, stockUniverse, type StockData } from "@/data/stockData";
import { readChartWatchlist } from "@/lib/chartWatchlist";

export type SearchableStock = StockData & {
  sourceLabel: string;
  sourceId: string;
};

export interface RecentStockEntry {
  code: string;
  name: string;
  market: string;
  viewedAt: number;
}

export const RECENT_STOCKS_STORAGE_KEY = "stock-scout-recent-stocks";
export const RECENT_STOCKS_UPDATED_EVENT = "stock-scout-recent-stocks-updated";
const MAX_RECENT_STOCKS = 6;

export const readRecentStocks = (): RecentStockEntry[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STOCKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentStockEntry =>
          Boolean(item) &&
          typeof item.code === "string" &&
          typeof item.name === "string"
      )
      .slice(0, MAX_RECENT_STOCKS);
  } catch {
    return [];
  }
};

export const recordRecentStock = (stock: {
  code: string;
  name: string;
  market?: string;
}) => {
  if (typeof window === "undefined" || !stock.code) return;
  try {
    const current = readRecentStocks().filter((item) => item.code !== stock.code);
    const next: RecentStockEntry[] = [
      {
        code: stock.code,
        name: stock.name || stock.code,
        market: stock.market || "東証",
        viewedAt: Date.now(),
      },
      ...current,
    ].slice(0, MAX_RECENT_STOCKS);
    window.localStorage.setItem(RECENT_STOCKS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_STOCKS_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
};

const baseSearchSources: Array<{ stocks: StockData[]; sourceLabel: string; sourceId: string }> = [
  { stocks: stockUniverse, sourceLabel: "銘柄・チャート", sourceId: "chart" },
  { stocks: nikkei225Stocks, sourceLabel: "日経225", sourceId: "nikkei225" },
  { stocks: topixConstituentStocks, sourceLabel: "TOPIX", sourceId: "topix" },
  { stocks: jpxPrime150ConstituentStocks, sourceLabel: "JPXプライム150", sourceId: "prime150" },
  { stocks: jpxNikkei400ConstituentStocks, sourceLabel: "JPX日経400", sourceId: "jpx400" },
  { stocks: growth250ConstituentStocks, sourceLabel: "東証グロース市場250", sourceId: "growth250" },
  { stocks: toshoReitConstituentStocks, sourceLabel: "東証REIT指数", sourceId: "reit" },
];

const getSearchSources = () => [
  { stocks: readChartWatchlist(), sourceLabel: "追加銘柄", sourceId: "watchlist" },
  ...baseSearchSources,
];

const toSearchableStock = (
  stock: StockData,
  source: { sourceLabel: string; sourceId: string }
): SearchableStock => ({
  ...stock,
  sourceLabel: source.sourceLabel,
  sourceId: source.sourceId,
});

const findInSources = (predicate: (stock: StockData) => boolean) => {
  const seenCodes = new Set<string>();
  for (const source of getSearchSources()) {
    for (const stock of source.stocks) {
      if (seenCodes.has(stock.code)) continue;
      seenCodes.add(stock.code);
      if (predicate(stock)) return toSearchableStock(stock, source);
    }
  }

  return undefined;
};

export const findSearchableStock = (query: string): SearchableStock | undefined => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return undefined;

  if (
    normalized === "n225" ||
    normalized === "^n225" ||
    normalized === "ni225" ||
    normalized === "日経平均" ||
    normalized === "日経225" ||
    normalized === "日経平均株価"
  ) {
    return {
      code: "N225",
      name: "日経平均株価",
      market: "主要指数",
      price: 39098.68,
      change: 435.62,
      changePercent: 1.13,
      volume: 1450000000,
      open: 38850.0,
      high: 39150.0,
      low: 38780.0,
      previousClose: 38663.06,
      sourceLabel: "主要指数",
      sourceId: "index",
    };
  }

  return findInSources((stock) => stock.code.toLowerCase() === normalized)
    ?? findInSources((stock) => stock.name.toLowerCase().includes(normalized));
};

const NIKKEI_INDEX_STOCK: SearchableStock = {
  code: "N225",
  name: "日経平均株価",
  market: "主要指数",
  price: 39098.68,
  change: 435.62,
  changePercent: 1.13,
  volume: 1450000000,
  open: 38850.0,
  high: 39150.0,
  low: 38780.0,
  previousClose: 38663.06,
  sourceLabel: "主要指数",
  sourceId: "index",
};

export const searchStockCandidates = (query: string, limit = 8): SearchableStock[] => {
  const normalized = query.trim().toLowerCase();
  const seenCodes = new Set<string>();

  if (!normalized) {
    const defaults: SearchableStock[] = [];
    for (const stock of stockUniverse) {
      if (seenCodes.has(stock.code)) continue;
      seenCodes.add(stock.code);
      defaults.push(toSearchableStock(stock, { sourceLabel: "主要銘柄", sourceId: "chart" }));
      if (defaults.length >= limit) break;
    }
    return defaults;
  }

  const scored: Array<{ stock: SearchableStock; score: number }> = [];

  if (
    "n225".includes(normalized) ||
    "日経平均株価".includes(normalized) ||
    "日経225".includes(normalized)
  ) {
    scored.push({ stock: NIKKEI_INDEX_STOCK, score: normalized === "n225" ? 100 : 85 });
    seenCodes.add("N225");
  }

  for (const source of getSearchSources()) {
    for (const stock of source.stocks) {
      if (seenCodes.has(stock.code)) continue;
      const codeLower = stock.code.toLowerCase();
      const nameLower = stock.name.toLowerCase();
      let score = 0;

      if (codeLower === normalized) score = 100;
      else if (codeLower.startsWith(normalized)) score = 90;
      else if (nameLower === normalized) score = 88;
      else if (nameLower.startsWith(normalized)) score = 80;
      else if (codeLower.includes(normalized)) score = 70;
      else if (nameLower.includes(normalized)) score = 60;

      if (score > 0) {
        seenCodes.add(stock.code);
        if (source.sourceId === "watchlist") score += 4;
        scored.push({ stock: toSearchableStock(stock, source), score });
      }
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.stock.code.localeCompare(b.stock.code))
    .slice(0, limit)
    .map((entry) => entry.stock);
};
