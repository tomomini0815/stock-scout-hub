import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@/components/ui/sonner";
import { type StockData } from "@/data/stockData";
import {
  addChartWatchlistStock,
  CHART_WATCHLIST_STORAGE_KEY,
  CHART_WATCHLIST_UPDATED_EVENT,
  readChartWatchlist,
  removeChartWatchlistStock,
  type ChartWatchlistStock,
} from "@/lib/chartWatchlist";

export const useWatchlist = () => {
  const [stocks, setStocks] = useState<ChartWatchlistStock[]>(() => readChartWatchlist());

  useEffect(() => {
    const sync = () => setStocks(readChartWatchlist());
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === CHART_WATCHLIST_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(CHART_WATCHLIST_UPDATED_EVENT, sync);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(CHART_WATCHLIST_UPDATED_EVENT, sync);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const codeSet = useMemo(() => new Set(stocks.map((item) => item.code)), [stocks]);

  const isWatched = useCallback((code: string) => codeSet.has(code), [codeSet]);

  const toggleStock = useCallback(
    (
      stock: Pick<StockData, "code" | "name"> & Partial<StockData>,
      sourceLabel?: string
    ) => {
      const exists = codeSet.has(stock.code);
      if (exists) {
        removeChartWatchlistStock(stock.code);
        toast.info(`${stock.name} (${stock.code}) をマイリストから解除しました`);
        return false;
      }

      addChartWatchlistStock({
        code: stock.code,
        name: stock.name,
        market: stock.market || sourceLabel || "東証",
        price: stock.price ?? 0,
        change: stock.change ?? 0,
        changePercent: stock.changePercent ?? 0,
        volume: stock.volume ?? 0,
        open: stock.open ?? 0,
        high: stock.high ?? 0,
        low: stock.low ?? 0,
        previousClose: stock.previousClose ?? 0,
        sourceLabel: sourceLabel || stock.market || "マイリスト",
        addedDate: new Date().toISOString().slice(0, 10),
      });
      toast.success(`${stock.name} (${stock.code}) をマイリストに追加しました`);
      return true;
    },
    [codeSet]
  );

  const removeStock = useCallback((code: string, name?: string) => {
    removeChartWatchlistStock(code);
    if (name) {
      toast.info(`${name} (${code}) をマイリストから解除しました`);
    }
  }, []);

  return {
    stocks,
    codeSet,
    isWatched,
    toggleStock,
    removeStock,
  };
};
