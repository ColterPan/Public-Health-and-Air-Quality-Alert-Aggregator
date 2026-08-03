interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = "Checking conditions…" }: LoadingStateProps) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <p>{message}</p>
    </div>
  );
}
