const mongoose = require("mongoose");
const Service = require("../models/Service");

const clean = (v) => String(v || "").trim();
const keyOf = (v) => clean(v).toLowerCase();

// category _id -> category name (read-only, admin-owned collection)
const getCategoryNames = async () => {
  const rows = await mongoose.connection.db
    .collection("categories")
    .find({}, { projection: { name: 1 } })
    .toArray();

  const map = new Map();
  rows.forEach((row) => map.set(String(row._id), clean(row.name)));
  return map;
};

// Builds [{ name: "Air Conditioning", services: ["AC Repair", "AC Maintenance"] }]
// Uses service.requiredSkills when admin has filled it, otherwise the category name.
const getSkillCatalog = async () => {
  const [services, categoryNames] = await Promise.all([
    Service.find({ status: { $ne: "Inactive" } })
      .select("name category requiredSkills")
      .lean(),
    getCategoryNames(),
  ]);

  const bySkill = new Map(); // lowercase skill -> { name, services:Set }

  services.forEach((service) => {
    const fromService = (service.requiredSkills || []).map(clean).filter(Boolean);
    const fallback = clean(categoryNames.get(String(service.category)));
    const skills = fromService.length ? fromService : fallback ? [fallback] : [];

    skills.forEach((skillName) => {
      const key = keyOf(skillName);
      if (!bySkill.has(key)) bySkill.set(key, { name: skillName, services: new Set() });
      bySkill.get(key).services.add(clean(service.name));
    });
  });

  return [...bySkill.values()]
    .map((entry) => ({
      name: entry.name,
      services: [...entry.services].sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

// Case-insensitive lookup used by registration validation
const findSkill = async (input) => {
  const wanted = keyOf(input);
  if (!wanted) return null;
  const catalog = await getSkillCatalog();
  return catalog.find((skill) => keyOf(skill.name) === wanted) || null;
};

module.exports = { getSkillCatalog, findSkill };