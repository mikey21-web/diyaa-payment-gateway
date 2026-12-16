import { Sparkles } from 'lucide-react';

/** Wordmark in the glass-checkout style: gold glyph + product name. */
export function BrandMark() {
  return (
    <span className="brand">
      <span className="brand__icon" aria-hidden="true">
        <Sparkles size={16} />
      </span>
      <span className="brand__name">
        diyaa <span className="brand__sub">checkout</span>
      </span>
    </span>
  );
}
