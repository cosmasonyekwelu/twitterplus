// routes/search.js
const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Tweet = require("../models/Tweet");

/**
 * GET /api/search
 * Query params:
 *   q      : string (required, trimmed)
 *   type   : "users" | "tweets" | "hashtags" | "all" (default: "all")
 *   limit  : number (soft cap)
 *
 * Always returns 200. When there are no matches, returns empty arrays.
 */
router.get("/", async (req, res) => {
  const rawQ = (req.query.q || "").trim();
  const type = String(req.query.type || "all").toLowerCase();
  const limit = Math.min(Math.max(parseInt(req.query.limit || "20", 10), 1), 50);

  if (!rawQ) {
    return res.status(200).json({ users: [], tweets: [], hashtags: [] });
  }

  try {
    const searchRegex = new RegExp(rawQ, "i");

    const doUsers = type === "users" || type === "all";
    const doTweets = type === "tweets" || type === "all";
    const doTags  = type === "hashtags" || type === "all";

    const [users, tweets, hashtagsAgg] = await Promise.all([
      doUsers
        ? User.find({ $or: [{ username: searchRegex }, { name: searchRegex }] })
            .select("username name avatar handle")
            .limit(limit)
        : Promise.resolve([]),

      doTweets
        ? Tweet.find({ content: searchRegex })
            .populate("user", "username name avatar handle")
            .sort({ createdAt: -1 })
            .limit(limit)
        : Promise.resolve([]),

      doTags
        ? Tweet.aggregate([
            { $unwind: "$hashtags" },
            { $match: { hashtags: { $regex: rawQ, $options: "i" } } },
            { $group: { _id: "$hashtags", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: Math.min(limit, 10) },
          ])
        : Promise.resolve([]),
    ]);

    const hashtags = hashtagsAgg.map((h) => ({ tag: h._id, count: h.count }));

    // Always 200, even if empty
    return res.json({
      users,
      tweets,
      hashtags,
    });
  } catch (err) {
    console.error("search error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
