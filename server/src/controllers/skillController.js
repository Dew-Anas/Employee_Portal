// server/src/controllers/skillController.js
// WHY: Public list of skills for the Register page dropdown (GET /api/skills).
// DATA: utils/skillCatalog.js (skill names come from the admin's services).

const { getSkillCatalog } = require("../utils/skillCatalog");

const getSkills = async (req, res) => {
  try {
    const skills = await getSkillCatalog();
    return res.status(200).json({ success: true, skills });
  } catch (error) {
    console.error("Get skills error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load skills" });
  }
};

module.exports = { getSkills };