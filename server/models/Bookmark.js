// models/Bookmark.js
const mongoose = require("mongoose");

const BookmarkSchema = new mongoose.Schema(
  {
    user: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true, 
      index: true 
    },
    tweet: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Tweet", 
      required: true, 
      index: true 
    },
    note: { // Optional user note or tag for the bookmark
      type: String,
      maxlength: 200
    }
  },
  { timestamps: true }
);

// A user can bookmark a specific tweet only once
BookmarkSchema.index({ user: 1, tweet: 1 }, { unique: true });

// Auto-populate for convenience
BookmarkSchema.pre(/^find/, function (next) {
  this.populate("tweet", "content images user likes retweets bookmarks")
      .populate("user", "username name avatar");
  next();
});

module.exports = mongoose.model("Bookmark", BookmarkSchema);
