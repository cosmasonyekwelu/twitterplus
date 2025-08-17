const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const Community = require("../models/Community");

router.get("/", auth, async (req, res) => {
  try {
    const communities = await Community.find().populate("members", "username");
    res.json(communities);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
