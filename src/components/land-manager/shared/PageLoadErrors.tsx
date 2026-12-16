"use client";

import { createPageLoadErrors } from "@/lib/frontend/pageLoadErrors";
import { Alert, AlertTitle, Box } from "@mui/material";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useMemo,
  useSyncExternalStore,
} from "react";

type ErrorStore = ReturnType<typeof createPageLoadErrors>;
const ErrorContext = createContext<ErrorStore | null>(null);
const EMPTY: string[] = [];

export function PageLoadErrors({ children }: { children: ReactNode }) {
  const store = useMemo(() => createPageLoadErrors(), []);
  const errors = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => EMPTY
  );

  return (
    <ErrorContext.Provider value={store}>
      {errors.length > 0 && (
        <Alert severity="error" sx={{ mb: 2 }}>
          <AlertTitle>Some data could not be loaded</AlertTitle>
          {errors.map((error) => (
            <Box key={error}>{error}</Box>
          ))}
        </Alert>
      )}
      {children}
    </ErrorContext.Provider>
  );
}

export function PageLoadError({ error }: { error: string | null }) {
  const store = useContext(ErrorContext);
  const owner = useId();
  useEffect(() => {
    if (!store || !error) return;
    store.set(owner, error);
    return () => store.remove(owner);
  }, [store, owner, error]);

  return !store && error ? <Alert severity="error">{error}</Alert> : null;
}
