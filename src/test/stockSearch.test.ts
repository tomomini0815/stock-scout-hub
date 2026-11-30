import { describe, expect, it, beforeEach } from "vitest";
import {
  readRecentStocks,
  recordRecentStock,
  RECENT_STOCKS_STORAGE_KEY,
  searchStockCandidates,
} from "@/lib/stockSearch";

describe("stockSearch", () => {
  beforeEach(() => {
    window.localStorage.removeItem(RECENT_STOCKS_STORAGE_KEY);
  });

  it("コード完全一致を最優先で返す", () => {
    const results = searchStockCandidates("7203", 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].code).toBe("7203");
  });

  it("銘柄名の部分一致で重複なく候補を返す", () => {
    const results = searchStockCandidates("トヨタ", 8);
    expect(results.length).toBeGreaterThan(0);
    const codes = results.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("最近見た銘柄を新しい順に重複排除して最大6件保存する", () => {
    for (let i = 1; i <= 8; i += 1) {
      recordRecentStock({ code: `100${i}`, name: `テスト銘柄${i}`, market: "プライム" });
    }
    recordRecentStock({ code: "1003", name: "テスト銘柄3", market: "プライム" });

    const recent = readRecentStocks();
    expect(recent).toHaveLength(6);
    expect(recent[0].code).toBe("1003");
    expect(recent[1].code).toBe("1008");
  });
});
