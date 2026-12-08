// server/src/controllers/companyController.js
// WHY: The invoice paper prints the company name / address / phone / email. These come from the
//      admin's contact-page document (companyName, legalName, address, phone, email, ...) so the
//      employee portal never keeps its own copy. READ ONLY: nothing is created or changed here.
// ROUTE: GET /api/company (routes/companyRoutes.js; protect + employeeOnly)
// HOW: the contact collection name is not fixed in our code, so we look for the document that has
//      `companyName` (known names first). The result is cached for 10 minutes.
//      The server console prints "[company] using collection: ..." once, so the name can be hard-coded later.
// FALLBACK: if nothing is found, the page prints its built-in default details (the invoice never breaks).

const mongoose = require("mongoose");

const KNOWN_NAMES = [
  "contactinfos",
  "contactinfo",
  "contacts",
  "contactsettings",
  "contactdetails",
  "contactpages",
  "companyinfos",
  "companyprofiles",
  "companysettings",
];

const CACHE_MS = 10 * 60 * 1000;
let cache = { at: 0, data: null };

const findInCollection = (db, name) =>
  db.collection(name).findOne({ companyName: { $exists: true }, isActive: { $ne: false } });

const loadCompanyDoc = async () => {
  const db = mongoose.connection.db;
  const existing = (await db.listCollections().toArray()).map((item) => item.name);

  const ordered = [
    ...KNOWN_NAMES.filter((name) => existing.includes(name)),
    ...existing.filter((name) => !KNOWN_NAMES.includes(name) && !name.startsWith("system.")),
  ];

  for (const name of ordered) {
    const doc = await findInCollection(db, name);

    if (doc) {
      console.log("[company] using collection:", name);
      return doc;
    }
  }

  return null;
};

const toCompanyDTO = (doc) => ({
  name: doc.companyName || "",
  legalName: doc.legalName || "",
  address: doc.address || "",
  phone: doc.phone || "",
  email: doc.supportEmail || doc.email || "",
  website: doc.website || "",
  workingHours: doc.workingHours || "",
});

// GET /api/company
const getCompany = async (req, res) => {
  try {
    if (cache.data && Date.now() - cache.at < CACHE_MS) {
      return res.json({ success: true, company: cache.data });
    }

    const doc = await loadCompanyDoc();

    if (!doc) {
      return res.json({ success: true, company: null });
    }

    cache = { at: Date.now(), data: toCompanyDTO(doc) };

    return res.json({ success: true, company: cache.data });
  } catch (error) {
    console.error("getCompany error:", error.message);

    return res.status(500).json({ success: false, message: "Failed to load company details" });
  }
};

module.exports = { getCompany };