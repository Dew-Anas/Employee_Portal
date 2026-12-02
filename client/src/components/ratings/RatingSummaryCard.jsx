// client/src/components/ratings/RatingSummaryCard.jsx
// WHY: Compact "Customer rating" card for the Dashboard: score, stars, review count and a link to the reviews on the Profile page.
// DATA: useMyReviews (GET /api/reviews). If it fails the card stays quiet and never breaks the Dashboard.

import { Link } from "react-router-dom";
import { LuArrowRight } from "react-icons/lu";

import useMyReviews from "../../hooks/useMyReviews";
import StarRating from "./StarRating";

function RatingSummaryCard() {
  const { data, loading, error } = useMyReviews();
  const summary = data?.summary;

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Customer rating</p>

      {loading && <div className="mt-4 h-12 animate-pulse rounded-lg bg-elevated/60" aria-hidden="true" />}

      {!loading && error && <p className="mt-4 text-sm text-muted">Not available right now.</p>}

      {!loading && !error && summary?.count === 0 && (
        <p className="mt-4 text-sm text-muted">No reviews yet.</p>
      )}

      {!loading && !error && summary?.count > 0 && (
        <div className="mt-3 flex items-end justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-4xl font-bold leading-none tracking-tight text-ink">
              {summary.average.toFixed(1)}
            </span>
            <span className="text-sm text-muted">/ 5</span>
          </div>

          <div className="text-right">
            <StarRating value={summary.average} size={15} />
            <p className="mt-1 text-xs text-muted">
              {summary.count} {summary.count === 1 ? "review" : "reviews"}
            </p>
          </div>
        </div>
      )}

      <Link
        to="/profile#reviews"
        className="mt-5 flex items-center justify-between border-t border-line pt-4 text-sm font-semibold text-primary transition hover:text-primary/80"
      >
        See reviews
        <LuArrowRight size={17} />
      </Link>
    </section>
  );
}

export default RatingSummaryCard;