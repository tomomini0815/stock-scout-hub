import { type MarketIndex } from "@/data/stockData";
import { useLiveMarketData } from "@/hooks/useLiveMarketData";
import { isIndexMarketAfterHours } from "@/lib/marketHours";
import { Newspaper, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

interface MarketTickerProps {
  indices: MarketIndex[];
}

interface TickerHeadline {
  title: string;
  url?: string;
  kind: "news" | "flow" | "catalyst";
}

const CATALYST_TICKER_QUERY =
  "(トランプ OR 関税 OR 輸出規制 OR 半導体規制 OR エヌビディア OR NVIDIA OR 制裁 OR 地政学 OR FOMC OR 日銀 OR 急騰 OR 急落 OR 大幅高 OR 大幅安 OR 反発 OR 続落) (株 OR 市場 OR 半導体 OR 為替 OR 金利) when:2d";

const MONEY_FLOW_TICKER_QUERY =
  "日経平均 OR TOPIX OR 米国株 OR NASDAQ OR FRB OR 日銀 OR 米国債 OR 米金利 OR ドル円 OR 半導体 OR AI OR 防衛 when:2d";

const COMMODITY_CRYPTO_TICKER_QUERY =
  "ビットコイン OR BTC OR 暗号資産 OR 金価格 OR 金先物 OR NY金 OR 原油 OR WTI OR シルバー when:2d";

const fallbackHeadlines: TickerHeadline[] = [
  { title: "日経平均、主要企業の決算動向と為替水準をにらみながら推移", kind: "news" },
  { title: "米金利と日銀政策への思惑でドル円・日米株の資金フローが交錯", kind: "flow" },
  { title: "半導体・AI関連に買い、米国ハイテク株高とデータセンター需要が支え", kind: "catalyst" },
  { title: "金・原油・暗号資産へ分散資金、リスク選好とヘッジ需要が並存", kind: "flow" },
];

const TICKER_CACHE_TTL_MS = 5 * 60 * 1000;
const TICKER_SPEED_PX_PER_SEC = 65;
let cachedTickerHeadlines: { fetchedAt: number; items: TickerHeadline[] } | null = null;

const decodeHtml = (value: string) => {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
};

const extractRssItems = (
  text: string,
  kind: TickerHeadline["kind"],
  limit: number
): TickerHeadline[] => {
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
  catalystItems: TickerHeadline[],
  flowItems: TickerHeadline[],
  newsItems: TickerHeadline[]
): TickerHeadline[] => {
  const merged: TickerHeadline[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(catalystItems.length, flowItems.length, newsItems.length);

  for (let i = 0; i < maxLen; i += 1) {
    for (const candidate of [catalystItems[i], flowItems[i], newsItems[i]]) {
      if (!candidate) continue;
      const key = candidate.title.replace(/\s+/g, "").slice(0, 26);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(candidate);
    }
  }

  return merged.length ? merged.slice(0, 80) : fallbackHeadlines;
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
  const indexTrackRef = useRef<HTMLDivElement>(null);
  const newsTrackRef = useRef<HTMLDivElement>(null);
  const [indexDurationSec, setIndexDurationSec] = useState(45);
  const [newsDurationSec, setNewsDurationSec] = useState(60);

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
      const buildGoogleUrl = (q: string) => {
        const params = new URLSearchParams({
          source: "google",
          q,
          hl: "ja",
          gl: "JP",
          ceid: "JP:ja",
        });
        return `/api/news-feeds?${params.toString()}`;
      };

      const fetchText = (url: string) =>
        fetch(url, { signal: controller.signal }).then((res) => (res.ok ? res.text() : ""));

      const [catalystRes, flowRes, commodityRes, yahooRes] = await Promise.allSettled([
        fetchText(buildGoogleUrl(CATALYST_TICKER_QUERY)),
        fetchText(buildGoogleUrl(MONEY_FLOW_TICKER_QUERY)),
        fetchText(buildGoogleUrl(COMMODITY_CRYPTO_TICKER_QUERY)),
        fetchText("/api/news-feeds?source=yahoo"),
      ]);

      if (controller.signal.aborted) return;

      const catalystItems =
        catalystRes.status === "fulfilled" && catalystRes.value
          ? extractRssItems(catalystRes.value, "catalyst", 25)
          : [];
      const flowMainItems =
        flowRes.status === "fulfilled" && flowRes.value
          ? extractRssItems(flowRes.value, "flow", 20)
          : [];
      const flowCommodityItems =
        commodityRes.status === "fulfilled" && commodityRes.value
          ? extractRssItems(commodityRes.value, "flow", 15)
          : [];
      const newsItems =
        yahooRes.status === "fulfilled" && yahooRes.value
          ? extractRssItems(yahooRes.value, "news", 20)
          : [];

      const merged = mergeTickerHeadlines(
        catalystItems,
        [...flowMainItems, ...flowCommodityItems],
        newsItems
      );
      cachedTickerHeadlines = { fetchedAt: Date.now(), items: merged };
      setHeadlines(merged);
    };

    loadHeadlines().catch(() => {
      if (!controller.signal.aborted) setHeadlines(fallbackHeadlines);
    });

    return () => controller.abort();
  }, []);

  // 上段（指数）と下段（ニュース）の実幅を計測し、同じ移動速度（px/秒）に完全統一する
  useLayoutEffect(() => {
    const updateDurations = () => {
      if (indexTrackRef.current) {
        const halfWidth = indexTrackRef.current.scrollWidth / 2;
        if (halfWidth > 0) {
          setIndexDurationSec(Math.max(15, Number((halfWidth / TICKER_SPEED_PX_PER_SEC).toFixed(2))));
        }
      }
      if (newsTrackRef.current) {
        const halfWidth = newsTrackRef.current.scrollWidth / 2;
        if (halfWidth > 0) {
          setNewsDurationSec(Math.max(15, Number((halfWidth / TICKER_SPEED_PX_PER_SEC).toFixed(2))));
        }
      }
    };

    updateDurations();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateDurations);
    if (indexTrackRef.current) observer.observe(indexTrackRef.current);
    if (newsTrackRef.current) observer.observe(newsTrackRef.current);
    return () => observer.disconnect();
  }, [displayIndices, headlines]);

  return (
    <div className="overflow-hidden border-b border-border bg-card">
      <div
        ref={indexTrackRef}
        className="flex w-max animate-ticker-scroll hover:[animation-play-state:paused] items-center gap-4 whitespace-nowrap bg-background px-4 py-1.5"
        style={{ animationDuration: `${indexDurationSec}s` }}
      >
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
        <div
          ref={newsTrackRef}
          className="flex w-max animate-ticker-scroll hover:[animation-play-state:paused] gap-7 whitespace-nowrap px-4 py-1.5"
          style={{ animationDuration: `${newsDurationSec}s` }}
        >
          <div className="flex items-center gap-1 text-xxs font-bold text-primary">
            <Newspaper className="h-3 w-3" />
            <span>騰落材料・資金フロー ({headlines.length}件)</span>
          </div>
          {[...headlines, ...headlines].map((headline, i) => {
            const content = (
              <>
                {headline.kind === "catalyst" ? (
                  <span className="rounded border border-red-200 bg-red-50 px-1 py-0 text-[10px] font-bold leading-tight text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300">
                    騰落材料
                  </span>
                ) : headline.kind === "flow" ? (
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
