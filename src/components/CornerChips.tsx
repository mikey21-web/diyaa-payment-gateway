/**
 * Two floating chamfered glass satellites at the corners of the checkout
 * console – the signature geometry from the glass checkout design.
 *
 * The chamfer is the original 88×88 vector path, normalised to a
 * bounding-box clip so it scales cleanly. Purely decorative.
 */
const CHIP_CLIP =
  'M 0.25 0 L 0.8182 0 Q 1 0 0.9545 0.1273 L 0.1273 0.9545 Q 0 1 0 0.8182 L 0 0.25 A 0.25 0.25 0 0 1 0.25 0 Z';

const CHIP_PATH =
  'M 22 0 L 72 0 Q 88 0 84.0 11.2 L 11.2 84.0 Q 0 88 0 72 L 0 22 A 22 22 0 0 1 22 0 Z';

export function CornerChips() {
  return (
    <div className="corner-chips" aria-hidden="true">
      <svg width="0" height="0" className="corner-chips__defs">
        <defs>
          <clipPath id="chip-clip" clipPathUnits="objectBoundingBox">
            <path d={CHIP_CLIP} />
          </clipPath>
          <linearGradient id="chip-border-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#ffd600" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.3" />
          </linearGradient>
        </defs>
      </svg>

      <div className="corner-chip corner-chip--tl">
        <div className="corner-chip__glass" />
        <svg viewBox="0 0 88 88" fill="none" className="corner-chip__border">
          <path
            d={CHIP_PATH}
            stroke="url(#chip-border-gradient)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      <div className="corner-chip corner-chip--br">
        <div className="corner-chip__glass" />
        <svg viewBox="0 0 88 88" fill="none" className="corner-chip__border">
          <g transform="rotate(180 44 44)">
            <path
              d={CHIP_PATH}
              stroke="url(#chip-border-gradient)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
