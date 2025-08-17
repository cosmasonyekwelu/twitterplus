const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const notificationController = require("../controllers/notificationController");

router.get("/", auth, notificationController.getNotifications);
router.patch("/:id/read", auth, notificationController.markAsRead);
router.patch("/mark-all-read", auth, notificationController.markAllRead);
router.delete("/:id", auth, notificationController.deleteNotification);
router.delete("/clear", auth, notificationController.clearNotifications);

module.exports = router;
