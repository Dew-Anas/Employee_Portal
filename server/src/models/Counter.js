// server/src/models/Counter.js
// WHY: Used by utils/getNextId.js to make the next invoice number (INV-2026-0005 ...). The `counters` collection is shared.
// TEMP-DB: Copy of Dev_A / Dev_B server/models/Counter.js (both are identical).
// REAL: Delete this file when the team's model is merged (duplicate model names cause OverwriteModelError).
// autoIndex:false = this copy never creates or changes indexes on the shared collection.

const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    year: { type: Number, required: true },
    seq: { type: Number, default: 0 },
  },
  { autoIndex: false }
);

module.exports = mongoose.models.Counter || mongoose.model("Counter", counterSchema);