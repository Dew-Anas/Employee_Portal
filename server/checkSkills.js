// One-off check (read-only). Delete after use.
require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Cluster host:", mongoose.connection.host);
  console.log("Database:", mongoose.connection.name);

  const rows = await mongoose.connection.db
    .collection("services")
    .find({}, { projection: { name: 1, requiredSkills: 1, updatedAt: 1 } })
    .toArray();

  rows.forEach((r) =>
    console.log(`- ${r.name} | ${JSON.stringify(r.requiredSkills)} | updated ${r.updatedAt?.toISOString?.() || r.updatedAt}`)
  );

  await mongoose.disconnect();
})().catch((e) => {
  console.error("Check failed:", e.message);
  process.exit(1);
});