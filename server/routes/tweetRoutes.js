// routes/tweetRoutes.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const auth = require("../middleware/auth");
const tweetController = require("../controllers/tweetController");

// Ensure uploads dir exists
const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});

const fileFilter = (req, file, cb) => {
  // Only allow images
  if ((file.mimetype || "").startsWith("image/")) return cb(null, true);
  cb(new Error("Only image uploads are allowed"));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
});

// accept any field name; controller will filter
const uploadAny = upload.any();

// ----- ORDER MATTERS -----
// Specific routes before "/:id"
router.post("/", auth, uploadAny, tweetController.createTweet);
router.get("/", auth, tweetController.getTweets);
router.get("/user/:userId", auth, tweetController.getUserTweets);
router.get("/:id", auth, tweetController.getTweetById);
router.post("/like/:id", auth, tweetController.likeTweet);
router.post("/retweet/:id", auth, tweetController.retweetTweet);
router.post("/reply/:id", auth, uploadAny, tweetController.replyTweet);
router.post("/bookmark/:id", auth, tweetController.toggleBookmark);
router.put("/:id", auth, uploadAny, tweetController.editTweet);
router.delete("/:id", auth, tweetController.deleteTweet);

module.exports = router;
