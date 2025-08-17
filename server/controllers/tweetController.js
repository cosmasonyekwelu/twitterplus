// controllers/tweetController.js
const path = require("path");
const fs = require("fs");
const Tweet = require("../models/Tweet");
const Bookmark = require("../models/Bookmark");
const Notification = require("../models/Notification");

// ---------- helpers ----------
function toAbsolute(urlPath, req) {
  if (!urlPath) return urlPath;
  const baseURL = `${req.protocol}://${req.get("host")}`;
  return /^https?:\/\//i.test(urlPath) ? urlPath : `${baseURL}${urlPath}`;
}

function serializeTweet(doc, req) {
  const t = doc?.toObject ? doc.toObject() : doc || {};
  if (t.user && t.user.avatar) t.user.avatar = toAbsolute(t.user.avatar, req);
  if (Array.isArray(t.images)) t.images = t.images.map((p) => toAbsolute(p, req));
  return t;
}

// Map url like "/uploads/xxx.jpg" → absolute disk path
function urlToDiskPath(urlLike) {
  if (!urlLike) return null;
  // Normalize: strip domain if absolute
  let rel = String(urlLike).replace(/^https?:\/\/[^/]+/i, ""); // keep path only
  if (!rel.startsWith("/")) rel = "/" + rel;
  if (!rel.startsWith("/uploads/")) return null;
  return path.join(__dirname, "..", rel); // ../uploads/xxx.ext
}

// Best-effort unlink (ignore errors)
function tryDeleteFile(urlLike) {
  const disk = urlToDiskPath(urlLike);
  if (!disk) return;
  fs.stat(disk, (err) => {
    if (!err) fs.unlink(disk, () => {});
  });
}

// Accept common client field names and normalize to URLs
function collectImages(req) {
  const accept = new Set(["images", "image", "file", "photo", "media"]);
  const picked = [];

  if (Array.isArray(req.files)) {
    for (const f of req.files) if (accept.has(f.fieldname)) picked.push(f);
  } else if (req.files && typeof req.files === "object") {
    for (const key of Object.keys(req.files)) {
      if (accept.has(key) && Array.isArray(req.files[key])) picked.push(...req.files[key]);
    }
  }

  const MAX = 4;
  return picked.slice(0, MAX).map((f) => `/uploads/${f.filename}`);
}

async function createNotification(type, fromUser, toUser, tweetId, message) {
  if (!toUser || !fromUser) return;
  if (String(fromUser) === String(toUser)) return;
  await Notification.create({ type, fromUser, user: toUser, tweet: tweetId, message });
}

function countsSnapshot(tweet) {
  return {
    likesCount: tweet.likes?.length || 0,
    retweetsCount: tweet.retweets?.length || 0,
    bookmarksCount: tweet.bookmarks?.length || 0,
    repliesCount: tweet.replies?.length || 0,
  };
}

function getPageAndLimit(req) {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

// ---------- controllers ----------

exports.createTweet = async (req, res) => {
  try {
    const images = collectImages(req);
    const tweet = await Tweet.create({
      user: req.user.id,
      content: req.body.content || "",
      images,
    });
    await tweet.populate("user", "username name avatar");
    res.status(201).json({ message: "Tweet created", tweet: serializeTweet(tweet, req) });
  } catch (err) {
    console.error("createTweet error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getTweets = async (req, res) => {
  try {
    const { skip, limit } = getPageAndLimit(req);
    const tweets = await Tweet.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("user content images likes retweets bookmarks replies replyTo createdAt")
      .populate("user", "username name avatar")
      .lean();

    res.json(tweets.map((t) => serializeTweet(t, req)));
  } catch (err) {
    console.error("getTweets error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getTweetById = async (req, res) => {
  try {
    const tweet = await Tweet.findById(req.params.id)
      .select("user content images likes retweets bookmarks replies replyTo createdAt")
      .populate("user", "username name avatar")
      .lean();
    if (!tweet) return res.status(404).json({ message: "Tweet not found" });
    res.json(serializeTweet(tweet, req));
  } catch (err) {
    console.error("getTweetById error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getUserTweets = async (req, res) => {
  try {
    const { skip, limit } = getPageAndLimit(req);
    const tweets = await Tweet.find({ user: req.params.userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("user content images likes retweets bookmarks replies replyTo createdAt")
      .populate("user", "username name avatar")
      .lean();

    res.json(tweets.map((t) => serializeTweet(t, req)));
  } catch (err) {
    console.error("getUserTweets error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.likeTweet = async (req, res) => {
  try {
    const tweet = await Tweet.findById(req.params.id);
    if (!tweet) return res.status(404).json({ message: "Tweet not found" });

    const hasLiked = tweet.likes.includes(req.user.id);
    if (hasLiked) {
      tweet.likes.pull(req.user.id);
    } else {
      tweet.likes.push(req.user.id);
      await createNotification("like", req.user.id, tweet.user, tweet._id);
    }
    await tweet.save();
    res.json({
      message: hasLiked ? "Like removed" : "Tweet liked",
      liked: !hasLiked,
      ...countsSnapshot(tweet),
    });
  } catch (err) {
    console.error("likeTweet error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.retweetTweet = async (req, res) => {
  try {
    const tweet = await Tweet.findById(req.params.id);
    if (!tweet) return res.status(404).json({ message: "Tweet not found" });

    const hasRetweeted = tweet.retweets.includes(req.user.id);
    if (hasRetweeted) {
      tweet.retweets.pull(req.user.id);
    } else {
      tweet.retweets.push(req.user.id);
      await createNotification("retweet", req.user.id, tweet.user, tweet._id);
    }
    await tweet.save();
    res.json({
      message: hasRetweeted ? "Retweet removed" : "Retweeted",
      retweeted: !hasRetweeted,
      ...countsSnapshot(tweet),
    });
  } catch (err) {
    console.error("retweetTweet error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.replyTweet = async (req, res) => {
  try {
    const parentTweet = await Tweet.findById(req.params.id);
    if (!parentTweet) return res.status(404).json({ message: "Parent tweet not found" });

    const images = collectImages(req);
    const reply = await Tweet.create({
      user: req.user.id,
      content: req.body.content || "",
      replyTo: parentTweet._id,
      images,
    });

    parentTweet.replies = parentTweet.replies || [];
    parentTweet.replies.push(reply._id);
    await parentTweet.save();

    await createNotification("reply", req.user.id, parentTweet.user, parentTweet._id);

    const populated = await Tweet.findById(reply._id)
      .select("user content images likes retweets bookmarks replies replyTo createdAt")
      .populate("user", "username name avatar");
    res.status(201).json({
      message: "Reply posted",
      reply: serializeTweet(populated, req),
      parentCounts: countsSnapshot(parentTweet),
    });
  } catch (err) {
    console.error("replyTweet error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.toggleBookmark = async (req, res) => {
  try {
    const tweetId = req.params.id;
    const userId = req.user.id;

    const existing = await Bookmark.findOne({ user: userId, tweet: tweetId });
    let bookmarked;
    if (existing) {
      await Bookmark.deleteOne({ _id: existing._id });
      bookmarked = false;
    } else {
      await Bookmark.create({ user: userId, tweet: tweetId });
      bookmarked = true;
    }

    const tweet = await Tweet.findById(tweetId);
    if (tweet) {
      tweet.bookmarks = tweet.bookmarks || [];
      if (bookmarked) {
        if (!tweet.bookmarks.includes(userId)) tweet.bookmarks.push(userId);
      } else {
        tweet.bookmarks.pull(userId);
      }
      await tweet.save();
    }

    res.json({
      message: bookmarked ? "Bookmark added" : "Bookmark removed",
      bookmarked,
      ...(tweet ? countsSnapshot(tweet) : {}),
    });
  } catch (err) {
    console.error("toggleBookmark error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// --------- EDIT TWEET with image replace/remove support ----------
exports.editTweet = async (req, res) => {
  try {
    const tweet = await Tweet.findById(req.params.id);
    if (!tweet) return res.status(404).json({ message: "Tweet not found" });
    if (String(tweet.user) !== String(req.user.id))
      return res.status(403).json({ message: "Cannot edit others' tweets" });

    // Update text (if provided)
    if (req.body.content !== undefined) {
      tweet.content = req.body.content;
    }

    // Newly uploaded images from this request
    const newImages = collectImages(req); // ["/uploads/xxx.jpg", ...]

    // Helpers to parse arrays sent as JSON string or CSV
    const parseList = (v) => {
      if (v == null) return [];
      if (Array.isArray(v)) return v;
      const s = String(v).trim();
      if (!s) return [];
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
      // fallback CSV
      return s.split(",").map((x) => x.trim()).filter(Boolean);
    };

    const replaceImages = String(req.body.replaceImages || "").toLowerCase() === "true";
    const removeImages  = parseList(req.body.removeImages); // optional subset to remove
    const keepImages    = parseList(req.body.keepImages);   // optional subset to keep

    const MAX = 4;

    if (replaceImages) {
      // When replacing: we can optionally respect keepImages; otherwise wipe all old
      let base = [];
      if (keepImages.length) {
        // keep only those that exist on the tweet
        base = (tweet.images || []).filter((url) => keepImages.includes(url));
        // delete everything that is not kept
        (tweet.images || [])
          .filter((url) => !keepImages.includes(url))
          .forEach(tryDeleteFile);
      } else {
        // delete all existing files
        (tweet.images || []).forEach(tryDeleteFile);
      }

      // Merge base + new, cap at 4
      tweet.images = [...base, ...newImages].slice(0, MAX);
    } else {
      // Not replacing: start from current images
      let current = Array.isArray(tweet.images) ? [...tweet.images] : [];

      // Remove asked-for images (and delete from disk)
      if (removeImages.length) {
        const toRemove = new Set(removeImages);
        current.forEach((url) => {
          if (toRemove.has(url)) tryDeleteFile(url);
        });
        current = current.filter((url) => !toRemove.has(url));
      }

      // Append new files, cap at 4
      tweet.images = [...current, ...newImages].slice(0, MAX);
    }

    await tweet.save();
    await tweet.populate("user", "username name avatar");

    res.json({ message: "Tweet updated", tweet: serializeTweet(tweet, req) });
  } catch (err) {
    console.error("editTweet error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.deleteTweet = async (req, res) => {
  try {
    const tweet = await Tweet.findById(req.params.id);
    if (!tweet) return res.status(404).json({ message: "Tweet not found" });
    if (String(tweet.user) !== String(req.user.id))
      return res.status(403).json({ message: "Cannot delete others' tweets" });

    // If this tweet is a reply, remove it from parent's replies[]
    if (tweet.replyTo) {
      await Tweet.findByIdAndUpdate(tweet.replyTo, { $pull: { replies: tweet._id } });
    }

    // Delete any image files belonging to this tweet
    (tweet.images || []).forEach(tryDeleteFile);

    await tweet.deleteOne();
    res.json({ message: "Tweet deleted" });
  } catch (err) {
    console.error("deleteTweet error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
