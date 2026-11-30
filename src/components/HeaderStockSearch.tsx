import { Clock, Search, Star, X } from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import WatchlistStarButton from "@/components/WatchlistStarButton";
import { useWatchlist } from "@/hooks/useWatchlist";
import {
  findSearchableStock,
  readRecentStocks,
  RECENT_STOCKS_UPDATED_EVENT,
  recordRecentStock,
  searchStockCandidates,
  type RecentStockEntry,
  type SearchableStock,
} from "@/lib/stockSearch";

interface HeaderStockSearchProps {
  onNavigate?: () => void;
}

interface DisplayCandidate {
  code: string;
  name: string;
  market: string;
  price?: number;
  changePercent?: number;
  sourceLabel?: string;
  section: "recent" | "watchlist" | "match" | "popular";
}

const HeaderStockSearch = ({ onNavigate }: HeaderStockSearchProps) => {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentStocks, setRecentStocks] = useState<RecentStockEntry[]>(() => readRecentStocks());
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { stocks: watchlistStocks } = useWatchlist();

  useEffect(() => {
    const syncRecent = () => setRecentStocks(readRecentStocks());
    window.addEventListener(RECENT_STOCKS_UPDATED_EVENT, syncRecent);
    return () => window.removeEventListener(RECENT_STOCKS_UPDATED_EVENT, syncRecent);
  }, []);

  // グローバルショートカット: "/" または "Cmd+K / Ctrl+K" で即フォーカス
  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTypingTarget =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
        return;
      }

      if (event.key === "/" && !isTypingTarget && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // 外側クリックでサジェストを閉じる
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isOpen]);

  const candidates = useMemo<DisplayCandidate[]>(() => {
    const trimmed = query.trim();
    if (trimmed) {
      return searchStockCandidates(trimmed, 8).map((stock: SearchableStock) => ({
        code: stock.code,
        name: stock.name,
        market: stock.market,
        price: stock.price,
        changePercent: stock.changePercent,
        sourceLabel: stock.sourceLabel,
        section: "match",
      }));
    }

    const list: DisplayCandidate[] = [];
    const seen = new Set<string>();

    for (const recent of recentStocks.slice(0, 4)) {
      if (seen.has(recent.code)) continue;
      seen.add(recent.code);
      list.push({
        code: recent.code,
        name: recent.name,
        market: recent.market,
        section: "recent",
      });
    }

    for (const item of watchlistStocks.slice(0, 4)) {
      if (seen.has(item.code)) continue;
      seen.add(item.code);
      list.push({
        code: item.code,
        name: item.name,
        market: item.market,
        price: item.price > 0 ? item.price : undefined,
        changePercent: item.price > 0 ? item.changePercent : undefined,
        sourceLabel: "マイリスト",
        section: "watchlist",
      });
    }

    if (list.length < 6) {
      for (const popular of searchStockCandidates("", 6)) {
        if (seen.has(popular.code)) continue;
        seen.add(popular.code);
        list.push({
          code: popular.code,
          name: popular.name,
          market: popular.market,
          price: popular.price,
          changePercent: popular.changePercent,
          sourceLabel: popular.sourceLabel,
          section: "popular",
        });
        if (list.length >= 6) break;
      }
    }

    return list;
  }, [query, recentStocks, watchlistStocks]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, isOpen]);

  const goToStock = (
    stock: { code: string; name?: string; market?: string },
    destination: "chart" | "health" = "chart"
  ) => {
    const code = stock.code.trim().toUpperCase();
    if (!code) return;

    const matched = stock.name ? undefined : findSearchableStock(code);
    recordRecentStock({
      code,
      name: stock.name || matched?.name || code,
      market: stock.market || matched?.market || "東証",
    });

    if (destination === "health") {
      navigate(`/advisor?tab=health&code=${encodeURIComponent(code)}`);
    } else {
      navigate(`/chart?q=${encodeURIComponent(code)}`);
      window.dispatchEvent(new CustomEvent("stock-search-navigate", { detail: { code } }));
    }

    setIsOpen(false);
    setActiveIndex(-1);
    setQuery("");
    inputRef.current?.blur();
    onNavigate?.();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeIndex >= 0 && candidates[activeIndex]) {
      goToStock(candidates[activeIndex], "chart");
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setIsOpen(true);
      return;
    }

    const matched = findSearchableStock(trimmed);
    if (matched) {
      goToStock(matched, "chart");
    } else {
      goToStock({ code: trimmed.toUpperCase() }, "chart");
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
      return;
    }

    if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setIsOpen(true);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1 < candidates.length ? prev + 1 : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : candidates.length - 1));
    }
  };

  const groupedSections = useMemo(() => {
    const order: Array<{ key: DisplayCandidate["section"]; label: string }> = [
      { key: "match", label: "検索候補" },
      { key: "recent", label: "最近見た銘柄" },
      { key: "watchlist", label: "マイリスト" },
      { key: "popular", label: "主要銘柄" },
    ];
    return order
      .map((section) => ({
        ...section,
        items: candidates
          .map((item, globalIndex) => ({ item, globalIndex }))
          .filter(({ item }) => item.section === section.key),
      }))
      .filter((group) => group.items.length > 0);
  }, [candidates]);

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleSubmit} className="flex items-center gap-1">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            aria-label="銘柄コードまたは銘柄名で検索"
            placeholder="銘柄検索 (コード・社名)"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            className="h-9 w-36 rounded bg-nav-bg pl-2.5 pr-7 text-base text-nav-foreground placeholder:text-xs placeholder:text-nav-foreground/75 focus:outline-none focus:ring-1 focus:ring-header-accent sm:h-8 sm:w-60 sm:pr-11 sm:text-xs"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="検索語をクリア"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-nav-foreground/70 hover:text-nav-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-nav-foreground/25 bg-header-bg/60 px-1.5 py-0.5 font-mono text-[10px] text-nav-foreground/70 sm:inline-block"
            >
              /
            </kbd>
          )}
        </div>
        <button
          type="submit"
          aria-label="銘柄検索"
          className="inline-flex h-9 w-9 items-center justify-center rounded bg-nav-bg text-nav-foreground/90 transition-colors hover:bg-nav-hover hover:text-header-accent focus:outline-none focus:ring-1 focus:ring-header-accent sm:h-8 sm:w-8"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {isOpen && (
        <div
          role="listbox"
          className="absolute right-0 top-full z-50 mt-1.5 w-[min(22rem,calc(100vw-1.25rem))] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-xl"
        >
          {groupedSections.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              該当する銘柄が見つかりません。Enter でコード直接検索できます。
            </div>
          ) : (
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-border/60">
              {groupedSections.map((group) => (
                <div key={group.key} className="p-1.5">
                  <div className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {group.key === "recent" && <Clock className="h-3 w-3" />}
                    {group.key === "watchlist" && <Star className="h-3 w-3 text-amber-500" />}
                    <span>{group.label}</span>
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map(({ item, globalIndex }) => {
                      const isSelected = globalIndex === activeIndex;
                      const isUp = (item.changePercent ?? 0) > 0;
                      const isDown = (item.changePercent ?? 0) < 0;
                      return (
                        <div
                          key={`${group.key}-${item.code}`}
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(globalIndex)}
                          onClick={() => goToStock(item, "chart")}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors ${
                            isSelected ? "bg-muted" : "hover:bg-muted/70"
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                              {item.code}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-foreground">
                                {item.name}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                                <span className="truncate">{item.sourceLabel || item.market}</span>
                                {typeof item.price === "number" && item.price > 0 && (
                                  <span className="tabular-nums font-semibold text-foreground/80">
                                    ¥{item.price.toLocaleString()}
                                  </span>
                                )}
                                {typeof item.changePercent === "number" && item.price && item.price > 0 ? (
                                  <span
                                    className={`tabular-nums font-bold ${
                                      isUp
                                        ? "text-stock-up"
                                        : isDown
                                        ? "text-stock-down"
                                        : "text-muted-foreground"
                                    }`}
                                  >
                                    {isUp ? "+" : ""}
                                    {item.changePercent.toFixed(2)}%
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                goToStock(item, "health");
                              }}
                              className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                              title="銘柄カルテで分析"
                            >
                              カルテ
                            </button>
                            <WatchlistStarButton
                              stock={{
                                code: item.code,
                                name: item.name,
                                market: item.market,
                                price: item.price ?? 0,
                                changePercent: item.changePercent ?? 0,
                              }}
                              sourceLabel={item.sourceLabel || item.market}
                              size="xs"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-2.5 py-1.5 text-[10px] text-muted-foreground">
            <span>↑↓ 選択 / Enter チャート表示</span>
            <span className="hidden sm:inline">ショートカット: / または ⌘K</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default HeaderStockSearch;
