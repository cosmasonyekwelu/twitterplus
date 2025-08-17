const mongoose = require("mongoose");

const trendSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true, unique: true, trim: true }, // e.g. "#NodeJS"
    region: { type: String, default: "Worldwide", index: true },
    count: { type: Number, default: 0 }, // total mentions
    promoted: { type: Boolean, default: false },
    lastMentionedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Trend", trendSchema);
