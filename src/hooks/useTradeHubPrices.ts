import { useAsyncData } from "@/hooks/useAsyncData";
import { getTradeHubResourcePrices } from "@/lib/backend/actions/resources/prices-actions";

/**
 * Every trade hub pool symbol and the DEC prices of the liquid ones (plus SPS
 * and VOUCHER).
 */
export function useTradeHubPrices() {
  const { data, loading, error, refetch } = useAsyncData(
    "trade-hub-resource-prices",
    () => getTradeHubResourcePrices(),
    { errorMessage: "Could not load prices." }
  );

  return {
    prices: data?.prices ?? null,
    pools: data?.pools ?? [],
    loading,
    error: error ? "Could not load prices." : null,
    fetchPrices: refetch,
  };
}
