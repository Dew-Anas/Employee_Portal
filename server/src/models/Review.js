// server/src/models/Review.js
// WHY: READ-ONLY view of the shared `reviews` collection (the customer writes a review, the admin approves it; the employee only reads).
// TEMP-DB: copy of the team's collection. REAL: when the team's Review model is merged, delete this file
//          and point the require in employeeReviewController.js to the team's model.
// strict:false = fields we do not list here (featured, moderationNote...) are still returned as saved.

const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
    rating: Number,
    comment: String,
    status: String,
  },
  { strict: false, collection: "reviews" }
);

module.exports = mongoose.models.Review || mongoose.model("Review", reviewSchema);