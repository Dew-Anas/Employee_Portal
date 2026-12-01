// One-off check (read-only). Run from the server folder: node checkIds.js
// Delete this file after use.

require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const col = mongoose.connection.db.collection("employeeprofiles");

  const rows = await col
    .find({ employeeId: { $exists: true } })
    .project({ employeeId: 1, email: 1, registrationStatus: 1 })
    .sort({ employeeId: 1 })
    .toArray();

  console.log("Profiles that have an employeeId:", rows.length);
  rows.forEach((r) => console.log(`- ${JSON.stringify(r.employeeId)} | ${r.email} | ${r.registrationStatus}`));

  const prefix = `EMP-${new Date().getFullYear()}-`;
  const count = await col.countDocuments({ employeeId: new RegExp(`^${prefix}`) });
  const next = `${prefix}${String(count + 1).padStart(4, "0")}`;
  console.log(`\nCount with prefix ${prefix}: ${count}`);
  console.log(`Dev_B code would try: ${next}`);
  console.log("Already used?", rows.some((r) => r.employeeId === next));

  console.log("\nIndexes:");
  (await col.indexes()).forEach((i) => console.log(`- ${i.name}: ${JSON.stringify(i.key)} unique=${!!i.unique} sparse=${!!i.sparse}`));

  await mongoose.disconnect();
})().catch((e) => {
  console.error("Failed:", e.message);
  process.exit(1);
});