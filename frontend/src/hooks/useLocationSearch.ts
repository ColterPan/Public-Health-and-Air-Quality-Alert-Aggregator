import { useEffect, useRef, useState } from "react";
import { ApiError } from "../api/apiError";
import { searchLocations } from "../api/locationsApi";
import type { LocationSearchResult } from "../types/locations";

const DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

type SearchStatus = "idle" | "loading" | "success" | "error";

interface UseLocationSearchResult {
  query: string;
  setQuery: (value: string) => void;
  results: LocationSearchResult[];
  status: SearchStatus;
  errorMessage: string | null;
}

export function useLocationSearch(): UseLocationSearchResult {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Guards against a slower, earlier search overwriting a later one's result.
  const latestRequestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      latestRequestIdRef.current += 1;
      setResults([]);
      setStatus("idle");
      setErrorMessage(null);
      return;
    }

    const requestId = ++latestRequestIdRef.current;
    setStatus("loading");

    const timer = setTimeout(() => {
      searchLocations(trimmed)
        .then((found) => {
          if (requestId !== latestRequestIdRef.current) {
            return;
          }
          setResults(found);
          setStatus("success");
          setErrorMessage(null);
        })
        .catch((error: unknown) => {
          if (requestId !== latestRequestIdRef.current) {
            return;
          }
          setResults([]);
          setStatus("error");
          setErrorMessage(error instanceof ApiError ? error.message : "Location search failed.");
        });
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  return { query, setQuery, results, status, errorMessage };
}
