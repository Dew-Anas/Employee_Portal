// server/src/models/Invoice.js
// WHY: The shared `invoices` collection. The employee portal READS invoices (employeeInvoiceController) and creates ONE
//      invoice when a job is completed (utils/invoiceHelper.js createInvoiceForBooking, same rules as Dev_A's admin code).
// TEMP-DB: Loose copy of the team's Invoice model (Dev_A and Dev_B versions differ a little).
// REAL: When the team's Invoice model is merged, delete this file and point the requires in
//       employeeInvoiceController.js and utils/invoiceHelper.js to the team's model.
// strict:false = fields we do not list here (items, totals, status...) are still saved and returned as they are.
// autoIndex:false = this copy never creates or changes indexes on the shared collection.
// timestamps:true = createdAt / updatedAt, like the team's model.

const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: "Quotation" },
  },
  { strict: false, timestamps: true, collection: "invoices", autoIndex: false }
);

module.exports = mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);