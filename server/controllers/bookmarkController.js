// controllers/bookmarkController.js
const Bookmark = require("../models/Bookmark");
const Tweet = require("../models/Tweet");

exports.toggleBookmark = async (req, res) => {
  try {
    const userId = req.user.id;
    const { tweetId } = req.params;

    const tweet = await Tweet.findById(tweetId);
    if (!tweet) return res.status(404).json({ message: "Tweet not found" });

    const existing = await Bookmark.findOne({ user: userId, tweet: tweetId });
    let action;

    if (existing) {
      // Remove bookmark
      await Bookmark.deleteOne({ _id: existing._id });
      tweet.bookmarks = tweet.bookmarks.filter(id => id.toString() !== userId);
      action = "removed";
    } else {
      // Add bookmark
      await Bookmark.create({ user: userId, tweet: tweetId });
      if (!tweet.bookmarks.includes(userId)) {
        tweet.bookmarks.push(userId);
      }
      action = "added";
    }

    await tweet.save();

    res.json({
      message: `Bookmark ${action}`,
      isBookmarked: action === "added",
      bookmarksCount: tweet.bookmarks.length,
      tweetId,
    });
  } catch (error) {
    console.error("Toggle bookmark error:", error);
    res.status(500).json({ error: "Server error toggling bookmark" });
  }
};

exports.getBookmarks = async (req, res) => {
  try {
    const userId = req.user.id;
    const bookmarks = await Bookmark.find({ user: userId })
      .populate({
        path: "tweet",
        populate: { path: "user", select: "username name avatar" },
      })
      .sort({ createdAt: -1 })
      .lean();

    res.json(bookmarks);
  } catch (error) {
    console.error("Get bookmarks error:", error);
    res.status(500).json({ error: "Server error fetching bookmarks" });
  }
};

exports.getBookmarkedIds = async (req, res) => {
  try {
    const ids = await Bookmark.find({ user: req.user.id }).distinct("tweet");
    res.json(ids);
  } catch (error) {
    console.error("Get bookmark ids error:", error);
    res.status(500).json({ error: "Server error fetching bookmark ids" });
  }
};

exports.removeBookmark = async (req, res) => {
  try {
    const { tweetId } = req.params;
    const userId = req.user.id;

    const removed = await Bookmark.findOneAndDelete({ user: userId, tweet: tweetId });
    const tweet = await Tweet.findById(tweetId);

    if (tweet) {
      tweet.bookmarks = tweet.bookmarks.filter(id => id.toString() !== userId);
      await tweet.save();
    }

    res.json({
      message: removed ? "Bookmark removed" : "Bookmark not found",
      isBookmarked: false,
      bookmarksCount: tweet ? tweet.bookmarks.length : 0,
      tweetId,
    });
  } catch (error) {
    console.error("Remove bookmark error:", error);
    res.status(500).json({ error: "Server error removing bookmark" });
  }
};
