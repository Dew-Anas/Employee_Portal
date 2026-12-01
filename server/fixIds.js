// One-off fix (run once, then delete). Run from the server folder: node fixIds.js
// WHY: Dev_B's approve code picks the next Employee ID as (count + 1). A gap in the numbers
//      (EMP-2026-0007 missing) makes that number already taken, so every new approval fails.
// WHAT: renumbers the existing EMP-<year>-NNNN ids in order (0001, 0002, ...) so there is no gap.
// SAFE: only our collection `employeeprofiles`, only the employeeId field.

require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const col = mongoose.connection.db.collection("employeeprofiles");

  const prefix = `EMP-${new Date().getFullYear()}-`;
  const rows = await col
    .find({ employeeId: new RegExp(`^${prefix}\\d+$`) })
    .project({ employeeId: 1, email: 1 })
    .sort({ employeeId: 1 })
    .toArray();

  console.log(`Found ${rows.length} ids with prefix ${prefix}`);

  // Ascending order: each new number is always lower than the old one, so it is already free.
  let changed = 0;
  for (let i = 0; i < rows.length; i += 1) {
    const wanted = `${prefix}${String(i + 1).padStart(4, "0")}`;
    if (rows[i].employeeId === wanted) continue;

    await col.updateOne({ _id: rows[i]._id }, { $set: { employeeId: wanted } });
    console.log(`- ${rows[i].email}: ${rows[i].employeeId} -> ${wanted}`);
    changed += 1;
  }

  console.log(`Done. Changed ${changed}. Next id will be ${prefix}${String(rows.length + 1).padStart(4, "0")}`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error("Failed:", e.message);
  process.exit(1);
});