import { type MarketIndex } from "@/data/stockData";
import { useLiveMarketData } from "@/hooks/useLiveMarketData";
import { isIndexMarketAfterHours } from "@/lib/marketHours";
import { Newspaper, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";

interface MarketTickerProps {
  indices: MarketIndex[];
}

interface TickerHeadline {
  title: string;
  url?: string;
  kind: "news" | "flow";
}

const MONEY_FLOW_TICKER_QUERY =
  "日経平均 OR 米国株 OR NASDAQ OR FRB OR 日銀 OR 米国債 OR ドル円 OR 金価格 OR 原油 OR ビットコイン when:3d";

const fallbackHeadlines: TickerHeadline[] = [
  { title: "日経平均、主要企業の決算動向と為替水準をにらみながら推移", kind: "news" },
  { title: "米金利と日銀政策への思惑でドル円・日米株の資金フローが交錯", kind: "flow" },
  { title: "半導体関連に買い、AI投資とデータセンター需要が支え", kind: "news" },
  { title: "金・原油・暗号資産へ分散資金、リスク選好とヘッジ需要が並存", kind: "flow" },
];

const TICKER_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedTickerHeadlines: { fetchedAt: number; items: TickerHeadline[] } | null = null;

const decodeHtml = (value: string) => {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
};

const extractRssItems = (text: string, kind: "news" | "flow", limit: number): TickerHeadline[] => {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  return Array.from(doc.querySelectorAll("item"))
    .map((item) => {
      const title = decodeHtml(item.querySelector("title")?.textContent?.trim() ?? "");
      const url = item.querySelector("link")?.textContent?.trim() || undefined;
      return { title, url, kind };
    })
    .filter((item) => Boolean(item.title))
    .slice(0, limit);
};

const mergeTickerHeadlines = (
  newsItems: TickerHeadline[],
  flowItems: TickerHeadline[]
): TickerHeadline[] => {
  const merged: TickerHeadline[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(newsItems.length, flowItems.length);

  for (let i = 0; i < maxLen; i += 1) {
    for (const candidate of [flowItems[i], newsItems[i]]) {
      if (!candidate) continue;
      const key = candidate.title.slice(0, 28);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(candidate);
    }
  }

  return merged.length ? merged.slice(0, 14) : fallbackHeadlines;
};

const logoLabelForIndex = (name: string) => {
  if (/日経/.test(name)) return "N";
  if (/TOPIX/.test(name)) return "T";
  if (/ダウ/.test(name)) return "D";
  if (/NASDAQ/.test(name)) return "Q";
  if (/S&P/.test(name)) return "S";
  if (/GOLD/.test(name)) return "G";
  if (/BTC/.test(name)) return "₿";
  if (/USD|JPY/.test(name)) return "FX";
  return "TV";
};


const MarketTicker = ({ indices }: MarketTickerProps) => {
  const { indices: displayIndices } = useLiveMarketData(indices);
  const [headlines, setHeadlines] = useState<TickerHeadline[]>(() =>
    cachedTickerHeadlines ? cachedTickerHeadlines.items : fallbackHeadlines
  );

  useEffect(() => {
    if (
      cachedTickerHeadlines &&
      Date.now() - cachedTickerHeadlines.fetchedAt < TICKER_CACHE_TTL_MS
    ) {
      setHeadlines(cachedTickerHeadlines.items);
      return;
    }

    const controller = new AbortController();

    const loadHeadlines = async () => {
      const flowParams = new URLSearchParams({
        source: "google",
        q: MONEY_FLOW_TICKER_QUERY,
        hl: "ja",
        gl: "JP",
        ceid: "JP:ja",
      });

      const [yahooRes, flowRes] = await Promise.allSettled([
        fetch("/api/news-feeds?source=yahoo", { signal: controller.signal }).then((res) =>
          res.ok ? res.text() : ""
        ),
        fetch(`/api/news-feeds?${flowParams.toString()}`, { signal: controller.signal }).then(
          (res) => (res.ok ? res.text() : "")
        ),
      ]);

      if (controller.signal.aborted) return;

      const newsItems =
        yahooRes.status === "fulfilled" && yahooRes.value
          ? extractRssItems(yahooRes.value, "news", 8)
          : [];
      const flowItems =
        flowRes.status === "fulfilled" && flowRes.value
          ? extractRssItems(flowRes.value, "flow", 8)
          : [];

      const merged = mergeTickerHeadlines(newsItems, flowItems);
      cachedTickerHeadlines = { fetchedAt: Date.now(), items: merged };
      setHeadlines(merged);
    };

    loadHeadlines().catch(() => {
      if (!controller.signal.aborted) setHeadlines(fallbackHeadlines);
    });

    return () => controller.abort();
  }, []);

  return (
    <div className="overflow-hidden border-b border-border bg-card">
      <div className="flex animate-ticker-scroll items-center gap-4 whitespace-nowrap bg-background px-4 py-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
          <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded bg-primary/10 text-primary">
            <TrendingUp className="h-3 w-3" />
          </span>
          <span className="font-bold text-foreground">TradingView</span>
          <span className="text-xs text-muted-foreground font-normal">
            (<span className="text-red-600 dark:text-red-400 font-bold">赤:上昇</span> / <span className="text-blue-600 dark:text-blue-400 font-bold">青:下降</span>)
          </span>
        </div>
        {[...displayIndices, ...displayIndices].map((index, i) => {
          const hasFutures = typeof index.futuresValue === "number";
          const displayName = hasFutures
            ? index.name === "NASDAQ"
              ? "NASDAQ100先物"
              : `${index.name}先物`
            : index.name;
          const displayValue = hasFutures ? (index.futuresValue as number) : index.value;
          const displayChange =
            hasFutures && typeof index.futuresChange === "number"
              ? index.futuresChange
              : index.change;
          const displayChangePercent =
            hasFutures && typeof index.futuresChangePercent === "number"
              ? index.futuresChangePercent
              : index.changePercent;
          const isWhole = hasFutures && (index.name === "日経平均" || index.name === "NYダウ");
          const isUp = displayChange >= 0;
          const isAfterHours = isIndexMarketAfterHours(index.name);

          return (
            <div key={`${index.name}-${i}`} className="flex items-center gap-1.5 text-xs">
              <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 border border-primary/20">
                <span className="text-[9px] font-black text-primary">
                  {logoLabelForIndex(index.name)}
                </span>
              </span>
              <span className="font-semibold text-foreground">{displayName}</span>
              {isAfterHours && (
                <span className="rounded border border-slate-300 bg-slate-100 px-1 py-0 text-[10px] font-semibold text-slate-600">
                  時間外
                </span>
              )}
              <span className="tabular-nums font-bold text-foreground">
                {displayValue.toLocaleString(undefined, {
                  minimumFractionDigits: isWhole ? 0 : 2,
                  maximumFractionDigits: isWhole ? 0 : 2,
                })}
              </span>
              <span
                className={`flex items-center gap-0.5 tabular-nums font-semibold ${
                  isUp ? "text-stock-up" : "text-stock-down"
                }`}
              >
                {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {isUp ? "+" : ""}
                {displayChange.toFixed(isWhole ? 0 : 2)}
                <span>
                  ({isUp ? "+" : ""}
                  {displayChangePercent.toFixed(2)}%)
                </span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-border/60 bg-muted/30">
        <div className="flex animate-ticker-scroll hover:[animation-play-state:paused] gap-8 whitespace-nowrap px-4 py-1.5">
          <div className="flex items-center gap-1 text-xxs font-bold text-primary">
            <Newspaper className="h-3 w-3" />
            NEWS・資金フロー
          </div>
          {[...headlines, ...headlines].map((headline, i) => {
            const content = (
              <>
                {headline.kind === "flow" ? (
                  <span className="rounded border border-sky-200 bg-sky-50 px-1 py-0 text-[10px] font-bold leading-tight text-sky-700 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-300">
                    資金フロー
                  </span>
                ) : (
                  <span className="h-1 w-1 rounded-full bg-primary/70" />
                )}
                <span>{headline.title}</span>
              </>
            );

            return headline.url ? (
              <a
                key={`${headline.title}-${i}`}
                href={headline.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xxs text-foreground transition-colors hover:text-primary hover:underline"
              >
                {content}
              </a>
            ) : (
              <div key={`${headline.title}-${i}`} className="flex items-center gap-1.5 text-xxs text-foreground">
                {content}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MarketTicker;
