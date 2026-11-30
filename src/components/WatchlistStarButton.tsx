import { Star } from "lucide-react";
import { type MouseEvent } from "react";
import { type StockData } from "@/data/stockData";
import { useWatchlist } from "@/hooks/useWatchlist";

interface WatchlistStarButtonProps {
  stock: Pick<StockData, "code" | "name"> & Partial<StockData>;
  sourceLabel?: string;
  size?: "xs" | "sm";
  className?: string;
}

const WatchlistStarButton = ({
  stock,
  sourceLabel,
  size = "sm",
  className = "",
}: WatchlistStarButtonProps) => {
  const { isWatched, toggleStock } = useWatchlist();
  const active = isWatched(stock.code);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggleStock(stock, sourceLabel);
  };

  const dimensionClass = size === "xs" ? "h-6 w-6" : "h-7 w-7";
  const iconClass = size === "xs" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? `${stock.name}をマイリストから解除` : `${stock.name}をマイリストに追加`}
      aria-pressed={active}
      title={active ? "マイリストから解除" : "マイリストに追加"}
      className={`inline-flex shrink-0 items-center justify-center rounded border transition-colors ${dimensionClass} ${
        active
          ? "border-amber-300 bg-amber-50 text-amber-500 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-400"
          : "border-transparent text-muted-foreground/70 hover:border-border hover:bg-muted hover:text-amber-500"
      } ${className}`}
    >
      <Star className={`${iconClass} ${active ? "fill-current" : ""}`} aria-hidden="true" />
    </button>
  );
};

export default WatchlistStarButton;
