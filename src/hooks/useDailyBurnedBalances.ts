import { useAsyncData } from "@/hooks/useAsyncData";
import { getBurnedBalances } from "@/lib/backend/actions/resources/burn-actions";
import { ChartPeriod } from "@/lib/shared/chartPeriod";
import { useMemo } from "react";

/** Latest burned balances plus the chart series for `period`. */
export function useDailyBurnedBalances(period: ChartPeriod) {
  const { data, loading, error } = useAsyncData(
    `burned-balances:${period}`,
    () => getBurnedBalances(period),
    { errorMessage: "Failed to fetch data" }
  );
  const errorObject = useMemo(() => (error ? new Error(error) : null), [error]);

  return { data: data ?? null, loading, error: errorObject };
}
