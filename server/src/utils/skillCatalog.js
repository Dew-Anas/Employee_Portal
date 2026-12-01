// server/src/utils/skillCatalog.js
// WHY: Register page needs the work groups (categories) and the services inside each group,
//      so the employee ticks every service he can do (one or many, in any group).
// DATA: read live from the admin's `categories` and `services` collections (read-only, never edited here).
// SKILLS SAVED TO users.skills (what admin assign compares with service.requiredSkills):
//      for each ticked service -> its requiredSkills if admin filled them, otherwise the service name.

const mongoose = require("mongoose");
const Service = require("../models/Service");

const clean = (v) => String(v || "").trim();
const keyOf = (v) => clean(v).toLowerCase();
const byName = (a, b) => a.name.localeCompare(b.name);

// Internal: [{ id, name, services:[{ id, name, requiredSkills }] }] grouped by CATEGORY
const loadCatalog = async () => {
  const [categories, services] = await Promise.all([
    mongoose.connection.db
      .collection("categories")
      .find({ status: { $ne: "Inactive" } }, { projection: { name: 1 } })
      .toArray(),
    Service.find({ status: { $ne: "Inactive" } })
      .select("name category requiredSkills")
      .lean(),
  ]);

  const groups = new Map();
  categories.forEach((category) => {
    groups.set(String(category._id), {
      id: String(category._id),
      name: clean(category.name),
      services: [],
    });
  });

  services.forEach((service) => {
    const group = groups.get(String(service.category));
    if (!group) return;

    group.services.push({
      id: String(service._id),
      name: clean(service.name),
      requiredSkills: (service.requiredSkills || []).map(clean).filter(Boolean),
    });
  });

  return [...groups.values()]
    .filter((group) => group.name && group.services.length > 0)
    .map((group) => ({ ...group, services: group.services.sort(byName) }))
    .sort(byName);
};

// Public (GET /api/skills): [{ id, name, services:[{ id, name }] }]
const getSkillCatalog = async () => {
  const catalog = await loadCatalog();

  return catalog.map((group) => ({
    id: group.id,
    name: group.name,
    services: group.services.map(({ id, name }) => ({ id, name })),
  }));
};

// Registration check: every ticked service must exist. The employee may tick services in
// several categories. Returns { categories:[String], categoryIds:[String], services:[{ id, name }], skills:[String] } or { error }.
const resolveSelection = async (serviceIds) => {
  const ids = [...new Set((Array.isArray(serviceIds) ? serviceIds : []).map(String))];

  if (ids.length === 0) return { error: "Tick at least one service you can do" };

  const catalog = await loadCatalog();
  const picked = [];
  const categories = [];
  const categoryIds = [];

  catalog.forEach((group) => {
    const inGroup = group.services.filter((service) => ids.includes(service.id));
    if (inGroup.length > 0) {
      categories.push(group.name);
      categoryIds.push(group.id);
      picked.push(...inGroup);
    }
  });

  if (picked.length !== ids.length) {
    return { error: "One or more selected services are not available" };
  }

  const skills = new Map();
  picked.forEach((service) => {
    const names = service.requiredSkills.length ? service.requiredSkills : [service.name];
    names.forEach((name) => skills.set(keyOf(name), name));
  });

  return {
    categories,
    categoryIds,
    services: picked.map(({ id, name }) => ({ id, name })),
    skills: [...skills.values()],
  };
};

module.exports = { getSkillCatalog, resolveSelection };