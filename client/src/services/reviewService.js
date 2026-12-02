// client/src/services/reviewService.js
// WHY: Load the employee's approved customer reviews. The shared Axios instance adds the employee's token.

import api from "./api";

// GET /api/reviews  ->  { summary: { average, count, distribution }, reviews: [...] }
export const getMyReviews = async () => {
  const res = await api.get("/reviews");
  return res.data;
};