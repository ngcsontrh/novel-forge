import "~/components/layout/StatusBanner.css";

interface StatusBannerProps {
  loading: boolean;
  progress: string;
  error: string;
}

export function StatusBanner({ loading, progress, error }: StatusBannerProps) {
  if (!progress && !error) return null;

  return (
    <div className={`status ${error ? "error" : ""}`} aria-live="polite">
      {loading && <i />} {error || progress}
    </div>
  );
}
