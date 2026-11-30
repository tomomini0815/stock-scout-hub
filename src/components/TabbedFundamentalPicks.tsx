import { useState } from "react";
import FundamentalPicks from "@/components/FundamentalPicks";
import { type FundamentalPick } from "@/data/stockData";

interface TabbedFundamentalPicksProps {
  dailyPicks: FundamentalPick[];
  growthPicks: FundamentalPick[];
  undervaluedPicks: FundamentalPick[];
}

type PickTabKey = "daily" | "growth" | "undervalued";

const TabbedFundamentalPicks = ({
  dailyPicks,
  growthPicks,
  undervaluedPicks,
}: TabbedFundamentalPicksProps) => {
  const [activeTab, setActiveTab] = useState<PickTabKey>("daily");

  const tabs: Array<{
    key: PickTabKey;
    label: string;
    count: number;
    title: string;
    badge: string;
    note: string;
    picks: FundamentalPick[];
  }> = [
    {
      key: "daily",
      label: "本日のおすすめ",
      count: dailyPicks.length,
      title: "本日のおすすめ銘柄",
      badge: "実ファンダメンタル反映",
      note: "会社公表の直近通期実績ベース",
      picks: dailyPicks,
    },
    {
      key: "growth",
      label: "今後の注目",
      count: growthPicks.length,
      title: "今後の注目銘柄",
      badge: "低〜中価格帯も重視",
      note: "AI・半導体後工程・データセンター・通信/電力インフラを市場調査",
      picks: growthPicks,
    },
    {
      key: "undervalued",
      label: "割安銘柄",
      count: undervaluedPicks.length,
      title: "割安銘柄",
      badge: "低PER・低PBR・高還元",
      note: "割安性と財務健全性を複合評価",
      picks: undervaluedPicks,
    },
  ];

  const current = tabs.find((tab) => tab.key === activeTab) ?? tabs[0];

  return (
    <div className="overflow-hidden rounded border border-border bg-card">
      <div
        role="tablist"
        aria-label="注目銘柄カテゴリ"
        className="flex items-center gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x border-b border-border bg-table-header-bg px-2 pt-1.5 no-scrollbar sm:px-3"
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-bold transition-colors ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <FundamentalPicks
        key={current.key}
        picks={current.picks}
        title={current.title}
        badge={current.badge}
        note={current.note}
        compact
        embedded
        initialCount={4}
        defaultOpenChartCount={4}
      />
    </div>
  );
};

export default TabbedFundamentalPicks;
