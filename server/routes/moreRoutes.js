const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");

router.get("/", auth, (req, res) => {
  res.json({ links: ["Settings", "Help Center", "Keyboard Shortcuts"] });
});

module.exports = router;
