const Trend = require("../models/Trend");
const Tweet = require("../models/Tweet");

// Normalize a tag (enforce single leading # and lowercase)
function normalizeTopic(s) {
  if (!s) return "";
  const t = String(s).trim();
  if (!t) return "";
  const core = t.replace(/^#+/, "");          // remove all leading # first
  return "#" + core.toLowerCase();            // single # + lowercase
}

// Extract hashtags from a string (returns ["#tag", "#another"])
function extractHashtags(text) {
  if (!text || typeof text !== "string") return [];
  const re = /#([A-Za-z0-9_]+)/g;
  const out = [];
  let m;
  while ((m = re.exec(text))) {
    out.push("#" + m[1].toLowerCase());
  }
  return out;
}

// GET /api/trends?region=Worldwide&limit=10
exports.listTrends = async (req, res) => {
  try {
    const region = req.query.region || "Worldwide";
    const limit = Math.min(parseInt(req.query.limit || "10", 10), 25);

    // Try DB-backed trends first
    let trends = await Trend.find({ region })
      .sort({ promoted: -1, count: -1, updatedAt: -1 })
      .limit(limit)
      .lean();

    // Fallback: compute from recent tweets if none exist
    if (!trends || trends.length === 0) {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // last 7 days

      const rows = await Tweet.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $project: {
            tags: {
              $regexFindAll: { input: "$content", regex: /#([A-Za-z0-9_]+)/g },
            },
          },
        },
        { $unwind: "$tags" },
        {
          $group: {
            _id: {
              $toLower: { $arrayElemAt: ["$tags.captures", 0] }, // capture without '#'
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: limit },
      ]);

      trends = rows.map((r, i) => ({
        _id: String(i),
        topic: "#" + r._id,
        count: r.count,
        tweets: r.count, // alias for frontend
        region,
        promoted: false,
      }));
    } else {
      // Ensure both "count" and "tweets" fields are present for the frontend
      trends = trends.map((t) => ({
        ...t,
        tweets: typeof t.tweets === "number" ? t.tweets : t.count,
      }));
    }

    res.json(trends);
  } catch (err) {
    console.error("listTrends error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/trends (create or bump a trend)
// body: { topic, region?, increment? (default 1), promoted? }
exports.upsertTrend = async (req, res) => {
  try {
    const topic = normalizeTopic(req.body.topic);
    if (!topic) return res.status(400).json({ message: "topic is required" });

    const region = req.body.region || "Worldwide";
    const inc = Number.isFinite(+req.body.increment) ? +req.body.increment : 1;
    const promoted = !!req.body.promoted;

    const t = await Trend.findOneAndUpdate(
      { topic, region },
      {
        $inc: { count: inc },
        $setOnInsert: { promoted },
        $set: { lastMentionedAt: new Date() },
      },
      { upsert: true, new: true }
    );

    res.status(201).json(t);
  } catch (err) {
    console.error("upsertTrend error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/trends/refresh
// Recompute top N from last 7 days and optionally overwrite DB (no delete).
exports.refreshFromTweets = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.body?.limit || "20", 10), 50);
    const region = req.body?.region || "Worldwide";
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const rows = await Tweet.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $project: {
          tags: {
            $regexFindAll: { input: "$content", regex: /#([A-Za-z0-9_]+)/g },
          },
        },
      },
      { $unwind: "$tags" },
      {
        $group: {
          _id: { $toLower: { $arrayElemAt: ["$tags.captures", 0] } },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: limit },
    ]);

    const bulk = rows.map((r) => ({
      updateOne: {
        filter: { topic: "#" + r._id, region },
        update: {
          $set: {
            topic: "#" + r._id,
            region,
            count: r.count,
            lastMentionedAt: new Date(),
          },
        },
        upsert: true,
      },
    }));

    if (bulk.length) await Trend.bulkWrite(bulk);

    const updated = await Trend.find({ region })
      .sort({ promoted: -1, count: -1, updatedAt: -1 })
      .limit(limit)
      .lean();

    res.json(updated);
  } catch (err) {
    console.error("refreshFromTweets error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
