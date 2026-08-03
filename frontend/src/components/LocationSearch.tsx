import { useLocationSearch } from "../hooks/useLocationSearch";
import type { LocationSearchResult } from "../types/locations";

interface LocationSearchProps {
  onSelect: (result: LocationSearchResult) => void;
}

function formatResultLabel(result: LocationSearchResult): string {
  const parts = [result.name, result.admin1, result.country].filter(
    (part): part is string => Boolean(part),
  );
  return parts.join(", ");
}

export function LocationSearch({ onSelect }: LocationSearchProps) {
  const { query, setQuery, results, status, errorMessage } = useLocationSearch();

  const handleSelect = (result: LocationSearchResult): void => {
    onSelect(result);
    setQuery("");
  };

  return (
    <div className="location-search">
      <input
        type="text"
        className="location-search__input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search for a city or place..."
        aria-label="Search for a location"
      />

      {status === "loading" && <p className="location-search__status">Searching…</p>}
      {status === "error" && (
        <p className="location-search__status location-search__status--error">{errorMessage}</p>
      )}
      {status === "success" && results.length === 0 && (
        <p className="location-search__status">No matches found.</p>
      )}

      {results.length > 0 && (
        <ul className="location-search__results">
          {results.map((result, index) => (
            <li key={`${result.name}-${result.latitude}-${result.longitude}-${index}`}>
              <button type="button" onClick={() => handleSelect(result)}>
                {formatResultLabel(result)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
