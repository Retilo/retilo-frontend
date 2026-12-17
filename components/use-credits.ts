"use client";
import useSWR from "swr";
import { api } from "@/lib/api";

const fetcher = (url: string) => api.get(url).then((r) => r.data?.data ?? r.data);

export function useCredits() {
  const { data, error, mutate } = useSWR("/v1/credits", fetcher, { refreshInterval: 60_000 });
  return {
    balance:   data?.balance as number | undefined,
    plan:      data?.plan    as string | undefined,
    isLoading: !data && !error,
    isLow:     typeof data?.balance === "number" && data.balance < 100,
    mutate,
  };
}
