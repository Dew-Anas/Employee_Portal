// client/src/components/ratings/RatingBadge.jsx
// WHY: One quiet line under the employee's name on the Profile page: "★ 4.8 (12 reviews)".
//      Tapping it scrolls to the reviews block (#reviews).
// PROPS: summary = { average, count } from useMyReviews (null while loading).

import { LuStar } from "react-icons/lu";

function RatingBadge({ summary }) {
  if (!summary) {
    return <span className="mt-1.5 inline-block h-4 w-28 animate-pulse rounded bg-elevated/70" aria-hidden="true" />;
  }

  if (summary.count === 0) {
    return <p className="mt-1 text-xs text-muted">No ratings yet</p>;
  }

  return (
    <a
      href="#reviews"
      className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink"
      aria-label={`Rated ${summary.average.toFixed(1)} out of 5 from ${summary.count} reviews. Go to reviews`}
    >
      <LuStar size={15} className="fill-amber-400 text-amber-400" />
      <span className="font-semibold text-ink">{summary.average.toFixed(1)}</span>
      <span>
        ({summary.count} {summary.count === 1 ? "review" : "reviews"})
      </span>
    </a>
  );
}

export default RatingBadge;