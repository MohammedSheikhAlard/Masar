import { usePerformAction } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  getGetLiveStateQueryKey,
  getListLinesQueryKey,
  useGetLiveState,
  useListLines,
} from "@workspace/api-client-react";

export function useLive() {
  const lines = useListLines({
    query: {
      queryKey: getListLinesQueryKey(),
      staleTime: 5000,
      refetchInterval: 5000,
    },
  });
  const live = useGetLiveState({
    query: { queryKey: getGetLiveStateQueryKey(), refetchInterval: 1000 },
  });
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const action = usePerformAction({
    mutation: {
      onMutate: () => setMessage(""),
      onError: (e) =>
        setMessage((e.data as { error?: string })?.error ?? "تعذّر تنفيذ الطلب"),
      onSuccess: (r, vars) => {
        setMessage(r.message);
        if (vars.data.action === "fare")
          void client.invalidateQueries({ queryKey: getListLinesQueryKey() });
      },
      onSettled: async () => {
        await client.invalidateQueries({ queryKey: getGetLiveStateQueryKey() });
      },
    },
  });
  return {
    action,
    message,
    lines,
    live,
    failed: lines.isError || live.isError,
  };
}
