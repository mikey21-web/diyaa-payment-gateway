/** Wordmark + card glyph used in the header. */
export function BrandMark() {
  return (
    <span className="brand">
      <svg className="brand__mark" viewBox="0 0 32 32" role="img" aria-label="Paylane logo">
        <rect width="32" height="32" rx="9" fill="var(--accent)" />
        <rect
          x="7"
          y="10"
          width="18"
          height="13"
          rx="3"
          stroke="var(--accent-ink)"
          strokeWidth="2"
          fill="none"
        />
        <path d="M7 14.5h18" stroke="var(--accent-ink)" strokeWidth="2" />
        <circle cx="20.5" cy="19.5" r="1.6" fill="var(--accent-ink)" />
      </svg>
      <span className="brand__name">paylane</span>
    </span>
  );
}
