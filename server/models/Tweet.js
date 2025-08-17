// models/Tweet.js
const mongoose = require("mongoose");

function extractHashtags(text) {
  if (!text || typeof text !== "string") return [];
  const re = /#([A-Za-z0-9_]+)/g;
  const out = new Set();
  let m;
  while ((m = re.exec(text))) {
    // normalize to single-leading-# + lowercase
    out.add("#" + String(m[1]).toLowerCase());
  }
  return Array.from(out);
}

const tweetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    content: { type: String, trim: true, maxlength: 280 },

    images: [{ type: String }], // e.g. "/uploads/xxx.jpg"

    // Engagement
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    retweets: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // Relationships
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null }, // parent tweet if this is a reply
    replies: [{ type: mongoose.Schema.Types.ObjectId, ref: "Tweet" }], // optional: can be populated/maintained by controller
    quoteOf: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null }, // reserved for quote posts

    // Entities
    hashtags: [{ type: String, index: true }], // normalized like "#javascript"
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // Convenience flag (kept for backward compat; auto-set from replyTo)
    isReply: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// ---------- Virtual counts ----------
tweetSchema.virtual("likesCount").get(function () {
  return (this.likes && this.likes.length) || 0;
});
tweetSchema.virtual("retweetsCount").get(function () {
  return (this.retweets && this.retweets.length) || 0;
});
tweetSchema.virtual("bookmarksCount").get(function () {
  return (this.bookmarks && this.bookmarks.length) || 0;
});
tweetSchema.virtual("repliesCount").get(function () {
  return (this.replies && this.replies.length) || 0;
});

// ---------- Derive entities before validate/save ----------
tweetSchema.pre("validate", function (next) {
  // Keep isReply in sync with replyTo
  this.isReply = !!this.replyTo;

  // Extract hashtags from content (merge with any existing, then unique + normalize)
  const found = extractHashtags(this.content);
  if (Array.isArray(this.hashtags) && this.hashtags.length) {
    const prior = this.hashtags.map((h) => {
      const core = String(h || "").trim().replace(/^#+/, "");
      return core ? "#" + core.toLowerCase() : "";
    });
    this.hashtags = Array.from(new Set([...prior, ...found])).filter(Boolean);
  } else {
    this.hashtags = found;
  }

  next();
});

// Helpful static for controllers (optional use)
tweetSchema.statics.extractHashtags = extractHashtags;

// Index for faster timeline sorts and hashtag lookups
tweetSchema.index({ createdAt: -1 });
tweetSchema.index({ "user": 1, createdAt: -1 });

module.exports = mongoose.model("Tweet", tweetSchema);
