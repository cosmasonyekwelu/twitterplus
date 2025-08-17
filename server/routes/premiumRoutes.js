// routes/premiumRoutes.js
const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const PremiumSubscription = require("../models/PremiumSubscription");

// GET /api/premium
// Get the logged-in user's premium/verified subscription status
router.get("/", auth, async (req, res) => {
  try {
    const subscription = await PremiumSubscription.findOne({ user: req.user.id });

    if (!subscription) {
      return res.json({ status: "inactive", features: [] });
    }

    res.json({
      status: subscription.status || "active",
      features: subscription.features || [],
      startedAt: subscription.startedAt,
    });
  } catch (err) {
    console.error("Error fetching premium subscription:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
