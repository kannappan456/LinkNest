export default function StatusBadge({ loading, error, health }) {
  if (loading) {
    return (
      <span className="status-pill">
        <span className="status-dot" />
        Checking API...
      </span>
    );
  }

  if (error || !health?.success) {
    return (
      <span className="status-pill error" title={error || 'API unavailable'}>
        <span className="status-dot" />
        API Offline
      </span>
    );
  }

  return (
    <span className="status-pill healthy">
      <span className="status-dot" />
      API &amp; MongoDB Connected
    </span>
  );
}
