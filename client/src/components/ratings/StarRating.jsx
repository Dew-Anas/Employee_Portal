// client/src/components/ratings/StarRating.jsx
// WHY: Shows a rating as 5 stars. Supports half / part stars (for example 4.6) by clipping a gold row over a grey row.

import { LuStar } from "react-icons/lu";

function Row({ size, className = "" }) {
  return (
    <span className={`inline-flex gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <LuStar key={n} size={size} className="shrink-0 fill-current" />
      ))}
    </span>
  );
}

function StarRating({ value = 0, size = 16, label }) {
  const percent = Math.min(100, Math.max(0, (Number(value) / 5) * 100));

  return (
    <span
      className="relative inline-flex"
      role="img"
      aria-label={label || `${Number(value).toFixed(1)} out of 5 stars`}
    >
      <Row size={size} className="text-elevated" />

      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${percent}%` }}>
        <Row size={size} className="text-amber-400" />
      </span>
    </span>
  );
}

export default StarRating;