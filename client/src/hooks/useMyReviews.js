// client/src/hooks/useMyReviews.js
// WHY: One place that loads the employee's approved reviews (GET /api/reviews), so the Profile page,
//      the rating badge, the reviews section and the Dashboard card all read the same data the same way.
// RETURNS: { data: { summary, reviews } | null, loading, error, reload }
// NOTE: state is set only inside the request callbacks (never directly in the effect body), so React does not warn.

import { useCallback, useEffect, useState } from "react";

import { getMyReviews } from "../services/reviewService";

export default function useMyReviews() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Changing this number runs the request again (used by reload).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getMyReviews()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(false);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load reviews:", err);
        if (cancelled) return;
        setError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Called from a button click ("Try again").
  const reload = useCallback(() => {
    setLoading(true);
    setError(false);
    setAttempt((n) => n + 1);
  }, []);

  return { data, loading, error, reload };
}