import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/services/api";

// GET `url` on mount / when it changes. Keeps previous data while reloading.
export function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: Boolean(url), error: null });

  const reload = useCallback(async () => {
    if (!url) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const { data } = await api.get(url);
      setState({ data, loading: false, error: null });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: errorMessage(err) }));
    }
  }, [url]);

  useEffect(() => { reload(); }, [reload]);

  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}
