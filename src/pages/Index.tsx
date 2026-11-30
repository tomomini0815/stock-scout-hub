import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MarketTicker from "@/components/MarketTicker";
import MarketOverview from "@/components/MarketOverview";
import MoneyFlowCups from "@/components/MoneyFlowCups";
import StockRankingTable from "@/components/StockRankingTable";
import NewsFeed from "@/components/NewsFeed";
import TradingViewMarketNews from "@/components/TradingViewMarketNews";
import TabbedFundamentalPicks from "@/components/TabbedFundamentalPicks";
import TrendSignalSection from "@/components/TrendSignalSection";
import {
  marketIndices,
  stockUniverse,
  fundamentalPicks,
  undervaluedPicks,
  futureGrowthPicks,
} from "@/data/stockData";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader activeTab="トップ" />
      <MarketTicker indices={marketIndices} />

      <main className="container mx-auto space-y-3 px-2.5 py-2.5 sm:px-4 sm:py-3">
        <div id="top-market-overview" className="scroll-mt-14">
          <MarketOverview indices={marketIndices} />
        </div>

        <div className="scroll-mt-14">
          <MoneyFlowCups indices={marketIndices} stocks={stockUniverse} />
        </div>

        <div id="top-trend-signals" className="scroll-mt-14 [content-visibility:auto] [contain-intrinsic-size:auto_560px]">
          <TrendSignalSection
            stocks={stockUniverse}
            growthPicks={futureGrowthPicks}
            dailyPicks={fundamentalPicks}
          />
        </div>

        <div id="top-picks" className="scroll-mt-14 [content-visibility:auto] [contain-intrinsic-size:auto_420px]">
          <TabbedFundamentalPicks
            dailyPicks={fundamentalPicks}
            growthPicks={futureGrowthPicks}
            undervaluedPicks={undervaluedPicks}
          />
        </div>

        <div id="top-rankings" className="grid scroll-mt-14 grid-cols-1 gap-3 [content-visibility:auto] [contain-intrinsic-size:auto_420px] lg:grid-cols-3">
          <StockRankingTable
            title="📈 値上がりランキング"
            stocks={stockUniverse}
            type="gainers"
            limit={10}
          />
          <StockRankingTable
            title="📉 値下がりランキング"
            stocks={stockUniverse}
            type="losers"
            limit={10}
          />
          <StockRankingTable
            title="🔥 売買代金ランキング"
            stocks={stockUniverse}
            type="active"
            limit={10}
          />
        </div>

        <div id="top-news" className="scroll-mt-14 [content-visibility:auto] [contain-intrinsic-size:auto_500px]">
          <NewsFeed />
          <TradingViewMarketNews />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
};

export default Index;
