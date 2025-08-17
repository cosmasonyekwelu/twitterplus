const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const tc = require("../controllers/trendController");

// If you want trends to be public, remove `auth` from the GET line.
router.get("/", auth, tc.listTrends);

// Optional management endpoints (keep protected):
router.post("/", auth, tc.upsertTrend);
router.post("/refresh", auth, tc.refreshFromTweets);

module.exports = router;
