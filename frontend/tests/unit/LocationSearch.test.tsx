import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/hooks/useLocationSearch", () => ({ useLocationSearch: vi.fn() }));

import { LocationSearch } from "../../src/components/LocationSearch";
import { useLocationSearch } from "../../src/hooks/useLocationSearch";

const SAMPLE_RESULT = { name: "Tokyo", country: "Japan", admin1: "Tokyo", latitude: 35.6895, longitude: 139.69171 };

describe("LocationSearch", () => {
  const setQuery = vi.fn();

  beforeEach(() => {
    setQuery.mockReset();
  });

  it("calls setQuery as the user types", async () => {
    vi.mocked(useLocationSearch).mockReturnValue({
      query: "",
      setQuery,
      results: [],
      status: "idle",
      errorMessage: null,
    });
    const user = userEvent.setup();
    render(<LocationSearch onSelect={vi.fn()} />);

    await user.type(screen.getByLabelText("Search for a location"), "T");

    expect(setQuery).toHaveBeenCalled();
  });

  it("shows a loading indicator while searching", () => {
    vi.mocked(useLocationSearch).mockReturnValue({
      query: "To",
      setQuery,
      results: [],
      status: "loading",
      errorMessage: null,
    });
    render(<LocationSearch onSelect={vi.fn()} />);

    expect(screen.getByText(/searching/i)).toBeInTheDocument();
  });

  it("shows the error message on failure", () => {
    vi.mocked(useLocationSearch).mockReturnValue({
      query: "To",
      setQuery,
      results: [],
      status: "error",
      errorMessage: "Location search failed.",
    });
    render(<LocationSearch onSelect={vi.fn()} />);

    expect(screen.getByText("Location search failed.")).toBeInTheDocument();
  });

  it("shows a no-matches message when the search succeeded with zero results", () => {
    vi.mocked(useLocationSearch).mockReturnValue({
      query: "zzz",
      setQuery,
      results: [],
      status: "success",
      errorMessage: null,
    });
    render(<LocationSearch onSelect={vi.fn()} />);

    expect(screen.getByText(/no matches/i)).toBeInTheDocument();
  });

  it("renders results and calls onSelect with the chosen result, then clears the query", async () => {
    vi.mocked(useLocationSearch).mockReturnValue({
      query: "Tokyo",
      setQuery,
      results: [SAMPLE_RESULT],
      status: "success",
      errorMessage: null,
    });
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<LocationSearch onSelect={onSelect} />);

    await user.click(screen.getByRole("button", { name: "Tokyo, Tokyo, Japan" }));

    expect(onSelect).toHaveBeenCalledWith(SAMPLE_RESULT);
    expect(setQuery).toHaveBeenCalledWith("");
  });

  it("omits missing admin1/country parts from the result label", () => {
    vi.mocked(useLocationSearch).mockReturnValue({
      query: "Atlantis",
      setQuery,
      results: [{ name: "Atlantis", country: null, admin1: null, latitude: 0, longitude: 0 }],
      status: "success",
      errorMessage: null,
    });
    render(<LocationSearch onSelect={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Atlantis" })).toBeInTheDocument();
  });
});
