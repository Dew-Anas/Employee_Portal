// server/src/utils/getNextId.js
// WHY: Next running number for a name, e.g. getNextId("INV", "INV") -> "INV-2026-0005". Atomic (findOneAndUpdate + $inc).
// TEMP-DB: Copy of Dev_A / Dev_B server/utils/getNextId.js (both are identical).
// REAL: Delete this file when the team's file is merged.

const Counter = require("../models/Counter");

const getNextId = async (name, prefix) => {
  const year = new Date().getFullYear();

  const counter = await Counter.findOneAndUpdate(
    { name, year },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );

  return `${prefix}-${year}-${String(counter.seq).padStart(4, "0")}`;
};

module.exports = getNextId;