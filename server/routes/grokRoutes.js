// routes/grokRoutes.js
const express = require("express");
const router = express.Router();
const grok = require("../controllers/grokController");

router.post("/ask", grok.ask);

module.exports = router;
