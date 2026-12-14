export default function PublicLoading({ label, className = "", ...props }) {
  return (
    <div {...props} className={`public-loading ${className}`} role="status">
      <span className="public-loading-indicator">
        <span className="spinner-border spinner-border-sm text-success" aria-hidden="true" />
        {label}
      </span>
    </div>
  );
}
