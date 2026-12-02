// client/src/components/ratings/ReviewsSection.jsx
// WHY: "Customer reviews" block for the Profile page: overall score, how the stars are spread, and the approved reviews.
// PROPS: data, loading, error, onRetry (all from useMyReviews). READ ONLY.
// LOOK: a plain list with thin dividers (like a business profile), not a wall of boxed cards.

import { useState } from "react";

import StarRating from "./StarRating";

const FIRST_PAGE = 4;

const formatDate = (value) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-LK", { dateStyle: "medium" });
};

function Row({ review }) {
  const initial = review.customerName.trim()[0]?.toUpperCase() || "C";

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevated text-sm font-semibold text-ink">
          {initial}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{review.customerName}</p>
          <p className="truncate text-xs text-muted">
            {review.serviceName}
            {formatDate(review.date) ? ` · ${formatDate(review.date)}` : ""}
          </p>
        </div>

        <StarRating value={review.rating} size={14} />
      </div>

      <p className="mt-3 whitespace-pre-wrap wrap-break-word pl-12 text-sm leading-relaxed text-ink/90">
        {review.comment || <span className="text-muted">Rated without a comment.</span>}
      </p>
    </li>
  );
}

function ReviewsSection({ data, loading, error, onRetry }) {
  const [showAll, setShowAll] = useState(false);

  const summary = data?.summary;
  const reviews = data?.reviews || [];
  const shown = showAll ? reviews : reviews.slice(0, FIRST_PAGE);

  return (
    <section id="reviews" className="scroll-mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-lg font-bold text-ink">Customer reviews</h2>
        <p className="text-xs text-muted">Approved by admin</p>
      </div>

      {loading && <div className="mt-5 h-32 animate-pulse rounded-xl bg-elevated/50" aria-hidden="true" />}

      {!loading && error && (
        <p className="mt-5 text-sm text-muted">
          Reviews could not be loaded.{" "}
          <button type="button" onClick={onRetry} className="font-semibold text-primary hover:underline">
            Try again
          </button>
        </p>
      )}

      {!loading && !error && summary?.count === 0 && (
        <p className="mt-5 text-sm text-muted">
          No reviews yet. When a customer reviews your completed work and the admin approves it, it appears here.
        </p>
      )}

      {!loading && !error && summary?.count > 0 && (
        <>
          {/* Score + spread */}
          <div className="mt-5 grid items-center gap-6 border-b border-line pb-6 sm:grid-cols-[auto_1fr] sm:gap-10">
            <div className="flex items-center gap-4 sm:block sm:text-center">
              <p className="font-heading text-5xl font-bold leading-none tracking-tight text-ink">
                {summary.average.toFixed(1)}
              </p>

              <div className="sm:mt-3">
                <StarRating value={summary.average} size={16} />
                <p className="mt-1 text-xs text-muted">
                  {summary.count} {summary.count === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>

            <ul className="space-y-1.5" aria-label="Rating breakdown">
              {[5, 4, 3, 2, 1].map((stars) => {
                const amount = summary.distribution?.[stars] || 0;
                const percent = Math.round((amount / summary.count) * 100);

                return (
                  <li key={stars} className="flex items-center gap-3 text-xs">
                    <span className="w-3 text-right font-medium text-muted">{stars}</span>

                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
                      <span
                        className="block h-full rounded-full bg-amber-400"
                        style={{ width: `${percent}%` }}
                      />
                    </span>

                    <span className="w-7 text-right font-mono text-muted">{amount}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Reviews */}
          <ul className="divide-y divide-line pt-6">
            {shown.map((review) => (
              <Row key={review.id} review={review} />
            ))}
          </ul>

          {reviews.length > FIRST_PAGE && (
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="mt-5 w-full rounded-xl border border-line py-2.5 text-sm font-semibold text-ink transition hover:bg-elevated"
            >
              {showAll ? "Show fewer" : `Show all ${reviews.length} reviews`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default ReviewsSection;