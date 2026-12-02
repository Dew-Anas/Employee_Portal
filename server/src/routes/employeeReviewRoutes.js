// server/src/routes/employeeReviewRoutes.js
// WHY: Read-only review endpoint for the logged-in employee. Mounted in server.js at /api/reviews.

const express = require("express");
const { protect, employeeOnly } = require("../middleware/authMiddleware");
const { getMyReviews } = require("../controllers/employeeReviewController");

const router = express.Router();

router.use(protect, employeeOnly);

router.get("/", getMyReviews);

module.exports = router;