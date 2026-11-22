// server/src/routes/skillRoutes.js
// Public route (no login): the Register page needs it before an account exists.

const express = require("express");
const { getSkills } = require("../controllers/skillController");

const router = express.Router();

router.get("/", getSkills);

module.exports = router;