const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const Tweet = require("../models/Tweet");

router.get("/", auth, async (req, res) => {
  try {
    const tweets = await Tweet.find()
      .sort({ createdAt: -1 })
      .limit(20)
      .populate("user", "username avatar");
    res.json(tweets);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
