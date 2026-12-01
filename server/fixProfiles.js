// One-off fix (run once, then delete). Run from the server folder: node fixProfiles.js
// WHY: registrations made after the skill change have no `skillCategory`, so the admin approval screen
//      shows Skill "-" and cannot create the employee ID. This fills it from the saved skill name.
// SAFE: only touches OUR collection `employeeprofiles`, only rows that have no skillCategory yet.

require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  const categories = await db.collection("categories").find({}, { projection: { name: 1 } }).toArray();
  const idByName = new Map(categories.map((c) => [String(c.name).trim().toLowerCase(), c._id]));

  const profiles = await db
    .collection("employeeprofiles")
    .find({ $or: [{ skillCategory: { $exists: false } }, { skillCategory: null }] })
    .project({ firstName: 1, lastName: 1, email: 1, skill: 1, skillGroups: 1, registrationStatus: 1 })
    .toArray();

  console.log(`Profiles without skillCategory: ${profiles.length}`);

  let fixed = 0;
  for (const profile of profiles) {
    const name = String(profile.skill || (profile.skillGroups || [])[0] || "").trim().toLowerCase();
    const categoryId = idByName.get(name);

    if (!categoryId) {
      console.log(`- SKIP ${profile.email} (${profile.registrationStatus}): no category matches "${profile.skill || ""}"`);
      continue;
    }

    await db.collection("employeeprofiles").updateOne({ _id: profile._id }, { $set: { skillCategory: categoryId } });
    console.log(`- FIXED ${profile.email} (${profile.registrationStatus}) -> ${profile.skill}`);
    fixed += 1;
  }

  console.log(`Done. Fixed ${fixed} of ${profiles.length}.`);
  await mongoose.disconnect();
})().catch((error) => {
  console.error("Failed:", error.message);
  process.exit(1);
});