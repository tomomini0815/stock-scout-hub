import { AlertTriangle, BarChart3, CheckCircle2, ChevronDown, ExternalLink, Info, Target } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type FundamentalPick, type StockData } from "@/data/stockData";
import RealStockChart from "@/components/RealStockChart";
import WatchlistStarButton from "@/components/WatchlistStarButton";
import { useLiveNewsSearch } from "@/hooks/useLiveNewsSearch";
import { useLiveStockQuotes } from "@/hooks/useLiveStockQuote";
import { recordRecentStock } from "@/lib/stockSearch";

interface FundamentalPicksProps {
  picks: FundamentalPick[];
  title?: string;
  badge?: string;
  note?: string;
  compact?: boolean;
  embedded?: boolean;
  initialCount?: number;
  defaultOpenChartCount?: number;
}

const toneClass = {
  positive: "bg-stock-up-bg text-stock-up",
  neutral: "bg-muted text-muted-foreground",
};

const scoreCriteria = [
  "業績の質: 売上、利益、キャッシュフロー、利益率の確認できる改善度",
  "成長テーマ: AI、半導体、データセンター、通信/電力など中期需要との結びつき",
  "株価/需給: 価格帯、出来高、チャートのトレンド、移動平均との位置",
  "リスク調整: 市況循環、為替、規制、テーマ過熱、業績変動の大きさを減点",
];

const FundamentalPicks = ({
  picks,
  title = "本日のおすすめ銘柄",
  badge = "実ファンダメンタル反映",
  note = "会社公表の直近通期実績ベース",
  compact = false,
  embedded = false,
  initialCount = compact ? 4 : picks.length,
  defaultOpenChartCount = 0,
}: FundamentalPicksProps) => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [openCharts, setOpenCharts] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(picks.slice(0, defaultOpenChartCount).map((pick) => [pick.code, true]))
  );
  const newsQuery = `${picks.map((pick) => pick.name).join(" OR ")} 株 決算 業績 投資 when:14d`;
  const { news, updatedAt } = useLiveNewsSearch({
    query: newsQuery,
    limit: 12,
  });
  const quoteRequestStocks = useMemo<StockData[]>(
    () =>
      picks.map((pick) => ({
        code: pick.code,
        name: pick.name,
        market: pick.market,
        price: 0,
        change: 0,
        changePercent: 0,
        volume: 0,
        open: 0,
        high: 0,
        low: 0,
        previousClose: 0,
      })),
    [picks]
  );
  const { stocks: livePickStocks, updatedAt: livePickUpdatedAt } = useLiveStockQuotes(quoteRequestStocks);
  const livePickByCode = useMemo(
    () => new Map(livePickStocks.filter((stock) => stock.price > 0).map((stock) => [stock.code, stock])),
    [livePickStocks]
  );

  const visiblePicks = expanded ? picks : picks.slice(0, initialCount);
  const handleToggleExpanded = () => {
    setExpanded((value) => {
      if (!value) {
        setOpenCharts((current) => ({
          ...current,
          ...Object.fromEntries(picks.map((pick) => [pick.code, true])),
        }));
      }

      return !value;
    });
  };

  return (
    <section className={embedded ? "bg-card" : "overflow-hidden rounded border border-border bg-card"}>
      <div className="flex items-start justify-between gap-2 border-b border-border bg-table-header-bg/60 px-2.5 py-2 sm:px-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-center md:justify-between md:gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
            <Target className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-foreground">{title}</h2>
            <span className="group relative inline-flex shrink-0" tabIndex={0}>
              <Info className="h-3.5 w-3.5 cursor-help text-muted-foreground" aria-hidden="true" />
              <span className="pointer-events-none absolute left-0 top-5 z-20 hidden w-[min(18rem,calc(100vw-2rem))] rounded border border-border bg-popover p-2 text-left text-xxs leading-relaxed text-popover-foreground shadow-lg group-hover:block group-focus-within:block">
                <span className="mb-1 block font-bold text-foreground">スコア判断基準</span>
                {scoreCriteria.map((item) => (
                  <span key={item} className="block">・{item}</span>
                ))}
              </span>
            </span>
            <span className="shrink-0 rounded border border-border bg-muted px-2 py-0.5 text-xxs font-bold text-foreground/80 whitespace-nowrap">
              {badge}
            </span>
          </div>
          <span className="min-w-0 text-xxs leading-snug text-muted-foreground md:text-right">
            {note}
          </span>
        </div>
        <span className="shrink-0 self-start whitespace-nowrap text-right text-[10px] font-medium tabular-nums text-muted-foreground">
          {updatedAt || picks[0]?.updatedAt}更新
        </span>
      </div>

      <div className={compact ? "grid grid-cols-1 gap-2 p-2 md:grid-cols-2 xl:grid-cols-4" : "divide-y divide-border"}>
        {visiblePicks.map((pick) => {
          const relatedNews = news.filter((item) => item.title.includes(pick.name) || item.title.includes(pick.code)).slice(0, 2);
          const livePick = livePickByCode.get(pick.code);

          return (
          <article key={pick.code} className={`flex flex-col ${compact ? "rounded border border-border bg-background p-2" : "p-3"}`}>
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    recordRecentStock({
                      code: pick.code,
                      name: pick.name,
                      market: pick.market,
                    });
                    navigate(`/chart?q=${encodeURIComponent(pick.code)}`);
                  }}
                  className="group flex items-center gap-1.5 text-left"
                >
                  <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 font-mono text-xxs font-bold text-primary-foreground">
                    {pick.code}
                  </span>
                  <h3 className="truncate text-sm font-bold text-foreground group-hover:text-primary group-hover:underline">
                    {pick.name}
                  </h3>
                </button>
                <p className="mt-0.5 text-xxs text-muted-foreground">{pick.market}</p>
              </div>
              <div className="flex shrink-0 items-start gap-1.5">
                <WatchlistStarButton
                  stock={{
                    code: pick.code,
                    name: pick.name,
                    market: pick.market,
                    price: livePick?.price ?? 0,
                    change: livePick?.change ?? 0,
                    changePercent: livePick?.changePercent ?? 0,
                  }}
                  sourceLabel={title}
                  size="xs"
                />
                <div className="text-right leading-tight">
                  <div className="text-[10px] text-muted-foreground">スコア</div>
                  <div className={`${compact ? "text-base" : "text-lg"} font-black tabular-nums text-primary`}>{pick.score}</div>
                </div>
              </div>
            </div>

            <div className="mb-2 flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-xxs font-bold ${
                  pick.recommendation === "買い候補"
                    ? "bg-stock-up-bg text-stock-up"
                    : "bg-muted text-foreground"
                }`}
              >
                {pick.recommendation}
              </span>
              <span className="text-xxs text-muted-foreground">短期値動きより業績の質を重視</span>
            </div>

            <p className={`${compact ? "mb-2.5 md:min-h-[5.5rem]" : "mb-3 min-h-[4.5rem]"} text-xs leading-relaxed text-foreground`}>{pick.thesis}</p>

            {(!compact || openCharts[pick.code]) && (
              <RealStockChart
                code={pick.code}
                name={pick.name}
                chartSymbol={pick.chartSymbol}
                chartApiSymbol={pick.chartApiSymbol}
                currentPrice={livePick?.price}
                currentPriceUpdatedAt={livePickUpdatedAt}
                irUrl={compact ? pick.source.url : undefined}
              />
            )}

            <div className={`${compact ? "mb-2" : "mb-3"} grid grid-cols-2 gap-1.5`}>
              {pick.fundamentals.slice(0, compact ? 2 : pick.fundamentals.length).map((item) => (
                <div key={item.label} className="rounded border border-border bg-background p-2">
                  <div className="text-xxs text-muted-foreground">{item.label}</div>
                  <div
                    className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                      toneClass[item.tone ?? "neutral"]
                    }`}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            <div className={`${compact ? "mb-2" : "mb-3"} space-y-1.5`}>
              {!compact && <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-stock-up" />
                選定根拠
              </div>}
              {relatedNews.slice(0, compact ? 1 : 2).map((item) => (
                <a
                  key={`${pick.code}-${item.id}-${item.url}`}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded border border-stock-up/20 bg-stock-up-bg/40 px-2 py-1.5 text-xs leading-relaxed text-foreground hover:bg-stock-up-bg"
                >
                  <span className="mr-1 font-bold text-stock-up">直近材料</span>
                  {item.title}
                  <ExternalLink className="ml-1 inline h-3 w-3 text-primary" />
                </a>
              ))}
              {pick.reasons.slice(0, compact ? 1 : pick.reasons.length).map((reason) => (
                <p key={reason} className={`${compact ? "max-h-[2.6rem] overflow-hidden rounded bg-muted/40 px-2 py-1.5" : "border-l-2 border-stock-up/40 pl-2"} text-xs leading-relaxed text-foreground`}>
                  {compact && <span className="mr-1 font-bold text-stock-up">根拠</span>}
                  {reason}
                </p>
              ))}
            </div>

            {!compact && <div className="mb-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" />
                注意点
              </div>
              {pick.risks.map((risk) => (
                <p key={risk} className="border-l-2 border-border pl-2 text-xs leading-relaxed text-muted-foreground">
                  {risk}
                </p>
              ))}
            </div>}

            {!compact ? <div className="mt-auto flex items-center justify-between border-t border-border pt-2">
              <div className="flex items-center gap-1.5 text-xxs text-muted-foreground">
                <BarChart3 className="h-3 w-3" />
                投資判断は自己責任
              </div>
              <a
                href={pick.source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xxs font-semibold text-primary hover:underline"
              >
                {pick.source.label}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div> : null}
          </article>
        );
        })}
      </div>
      {compact && picks.length > initialCount && (
        <button
          type="button"
          onClick={handleToggleExpanded}
          className="flex w-full items-center justify-center gap-1 whitespace-nowrap border-t border-border px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-muted/50"
        >
          {expanded ? "表示を絞る" : `さらに${picks.length - initialCount}銘柄を見る`}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      )}
    </section>
  );
};

export default FundamentalPicks;
