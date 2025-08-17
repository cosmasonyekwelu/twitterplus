// routes/messageRoutes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");

// NOTE: auth is already applied in app.js for /api/messages
const messageController = require("../controllers/messageController");

// ensure upload dir exists
const UP_DIR = path.join(__dirname, "..", "uploads", "messages");
fs.mkdirSync(UP_DIR, { recursive: true });

// Multer storage (messages)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UP_DIR),
  filename: (req, file, cb) =>
    cb(null, Date.now() + "-" + Math.round(Math.random() * 1e9) + path.extname(file.originalname)),
});
const upload = multer({ storage });

// Accept common field names: "media", "file", "image", "video", "audio", and "voiceNote"
const uploadAny = upload.any();

// --------- Routes ---------

// All conversations (last message per peer)
router.get("/conversations", messageController.listConversations);

// Thread with specific user (cursor pagination)
router.get("/with/:userId", messageController.listWithUser);

// Send (text + optional media & voiceNote uploads)
router.post("/", uploadAny, messageController.sendMessage);

// Mark thread read (from :userId → me)
router.post("/read/:userId", messageController.markRead);

// Optional: delete own message
router.delete("/:id", messageController.deleteMessage);

module.exports = router;
