// server/src/controllers/employeeReviewController.js
// WHY: The employee sees the customer reviews the ADMIN APPROVED for the employee's OWN jobs. Nothing is created or changed here.
// ROUTE: GET /api/reviews (routes/employeeReviewRoutes.js; protect + employeeOnly)
// OWNERSHIP: review.employee must be the logged-in employee, so no one sees another employee's reviews.
// PRIVACY: the customer is shown as "First name + last initial" (for example "Kobi T.").
// DATA: reviews (shared, read only). Only status "approved" is returned.

const Review = require("../models/Review");
// Loaded so populate() can find them.
require("../models/Service");
require("../models/User");
require("../models/Booking");

const MAX_LIST = 50;

const populateSpec = [
  { path: "customer", select: "firstName lastName", strictPopulate: false },
  { path: "service", select: "name", strictPopulate: false },
  { path: "booking", select: "bookingId", strictPopulate: false },
];

// "Kobi Thev" -> "Kobi T."
const shortName = (customer) => {
  const first = String(customer?.firstName || "").trim();
  const last = String(customer?.lastName || "").trim();

  if (!first && !last) return "Customer";

  return last ? `${first} ${last[0].toUpperCase()}.`.trim() : first;
};

const clampRating = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;

  return Math.min(5, Math.max(1, Math.round(number)));
};

// GET /api/reviews
const getMyReviews = async (req, res) => {
  try {
    const all = await Review.find({
      employee: req.user._id,
      status: { $regex: /^approved$/i },
    })
      .populate(populateSpec)
      .sort({ reviewedAt: -1, createdAt: -1 })
      .limit(500)
      .lean();

    // Summary over ALL approved reviews.
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let total = 0;

    all.forEach((review) => {
      const rating = clampRating(review.rating);
      if (rating > 0) {
        distribution[rating] += 1;
        total += rating;
      }
    });

    const count = Object.values(distribution).reduce((sum, n) => sum + n, 0);
    const average = count > 0 ? Math.round((total / count) * 10) / 10 : 0;

    const reviews = all.slice(0, MAX_LIST).map((review) => ({
      id: review._id.toString(),
      rating: clampRating(review.rating),
      comment: String(review.comment || "").trim(),
      customerName: shortName(review.customer),
      serviceName: review.service?.name || "Service",
      bookingId: review.booking?.bookingId || "",
      featured: !!review.featured,
      date: review.reviewedAt || review.createdAt || null,
    }));

    return res.json({
      success: true,
      summary: { average, count, distribution },
      reviews,
    });
  } catch (error) {
    console.error("getMyReviews error:", error.message);

    return res.status(500).json({ success: false, message: "Failed to load reviews" });
  }
};

module.exports = { getMyReviews };