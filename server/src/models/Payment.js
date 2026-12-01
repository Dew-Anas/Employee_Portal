// server/src/models/Payment.js
// WHY: READ-ONLY view of the shared `payments` collection. The admin records payments; the employee portal only reads
//      them to show "Amount paid" and the payment history on an invoice.
// TEMP-DB: Copy of Dev_B's server/models/Payment.js.
// REAL: Delete this file when Dev_B's model is merged (duplicate model names cause OverwriteModelError).
// autoIndex:false = this copy never creates or changes indexes on the shared collection.

const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    paymentNo: { type: String, required: true, unique: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", required: true },
    date: { type: Date, default: Date.now },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String },
    referenceNo: { type: String, default: "" },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, autoIndex: false }
);

module.exports = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);