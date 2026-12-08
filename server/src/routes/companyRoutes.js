// server/src/routes/companyRoutes.js
// WHY: Read-only company details for the invoice paper. Mounted in server.js at /api/company.

const express = require("express");
const { protect, employeeOnly } = require("../middleware/authMiddleware");
const { getCompany } = require("../controllers/companyController");

const router = express.Router();

router.use(protect, employeeOnly);

router.get("/", getCompany);

module.exports = router;