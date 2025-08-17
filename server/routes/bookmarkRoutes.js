// routes/bookmarkRoutes.js
const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const bookmarkController = require("../controllers/bookmarkController");

// GET all bookmarks for the current user (full tweet objects)
router.get("/", auth, bookmarkController.getBookmarks);

// GET only tweet IDs the current user has bookmarked
router.get("/ids", auth, bookmarkController.getBookmarkedIds);

// POST to toggle bookmark on a tweet (add/remove)
router.post("/toggle/:tweetId", auth, bookmarkController.toggleBookmark);

// DELETE to remove a bookmark explicitly (idempotent)
router.delete("/:tweetId", auth, bookmarkController.removeBookmark);

module.exports = router;
