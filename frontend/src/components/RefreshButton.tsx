interface RefreshButtonProps {
  onRefresh: () => void;
  disabled?: boolean;
}

export function RefreshButton({ onRefresh, disabled = false }: RefreshButtonProps) {
  return (
    <button type="button" className="refresh-button" onClick={onRefresh} disabled={disabled}>
      Refresh
    </button>
  );
}
