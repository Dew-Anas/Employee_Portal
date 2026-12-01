// server/src/models/Invoice.js
// WHY: READ-ONLY view of the shared `invoices` collection (the admin creates invoices; the employee only reads them).
// TEMP-DB: copy of the admin's collection. REAL: when the team's Invoice model is merged, delete this file
//          and point the require in employeeInvoiceController.js to the team's model.
// strict:false = fields we do not list here (items, totals, paymentStatus...) are still returned as saved.

const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: "Quotation" },
  },
  { strict: false, collection: "invoices" }
);

module.exports = mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);