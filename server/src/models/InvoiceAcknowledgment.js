// server/src/models/InvoiceAcknowledgment.js
// WHY: Our OWN collection (invoiceacknowledgments). When the employee presses "Accept invoice", one row is saved here.
//      The admin's `invoices` collection is never changed by the employee portal.
// ONE row per invoice + employee (unique index), so pressing the button twice is harmless.

const mongoose = require("mongoose");

const invoiceAcknowledgmentSchema = new mongoose.Schema(
  {
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    acknowledgedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

invoiceAcknowledgmentSchema.index({ invoice: 1, employee: 1 }, { unique: true });

module.exports =
  mongoose.models.InvoiceAcknowledgment ||
  mongoose.model("InvoiceAcknowledgment", invoiceAcknowledgmentSchema);