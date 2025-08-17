// routes/users.js
const express = require("express");
const router = express.Router();

const userController = require("../controllers/userController");

// NOTE: app.js already applies `auth` to /api/users
// Endpoints:
//
// GET    /api/users                 → list others (public info)
// GET    /api/users/random          → random users for "Who to follow"
// GET    /api/users/:id             → public profile by id
// GET    /api/users/by-username/:u  → public profile by username
// POST   /api/users/:id/follow      → follow/unfollow
// POST   /api/users/:id/block       → block/unblock

router.get("/", userController.getAllUsers);
router.get("/random", userController.getRandomUsers);
router.get("/by-username/:username", userController.getUserByUsername);
router.get("/:id", userController.getUserById);
router.post("/:id/follow", userController.toggleFollow);
router.post("/:id/block", userController.toggleBlock);

module.exports = router;
