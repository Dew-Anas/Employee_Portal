// server/src/routes/employeeInvoiceRoutes.js
// WHY: Invoice endpoints for the logged-in employee. Mounted in server.js at /api/invoices.
//      GET = read only. POST /:id/acknowledge = "Accept invoice" (saved in our own collection only).

const express = require("express");
const { protect, employeeOnly } = require("../middleware/authMiddleware");
const {
  getMyInvoices,
  getMyInvoiceById,
  acknowledgeInvoice,
} = require("../controllers/employeeInvoiceController");

const router = express.Router();

router.use(protect, employeeOnly);

router.get("/", getMyInvoices);
router.get("/:id", getMyInvoiceById);
router.post("/:id/acknowledge", acknowledgeInvoice);

module.exports = router;