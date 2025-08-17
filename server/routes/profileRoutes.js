const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");

const auth = require("../middleware/auth");
const User = require("../models/User");
const Tweet = require("../models/Tweet");
const PremiumSubscription = require("../models/PremiumSubscription");

// Multer setup for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// ===== GET My Profile =====
router.get("/", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password").lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    const tweets = await Tweet.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate("user", "username name avatar")
      .lean();

    const baseURL = `${req.protocol}://${req.get("host")}`;
    if (user.avatar) user.avatar = `${baseURL}${user.avatar}`;
    if (user.coverPhoto) user.coverPhoto = `${baseURL}${user.coverPhoto}`;

    res.json({
      ...user,
      followersCount: user.followers?.length || 0,
      followingCount: user.following?.length || 0,
      blockedCount: user.blockedUsers?.length || 0,
      dateRegistered: user.dateRegistered || user.createdAt,
      tweets,
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// ===== UPDATE My Profile (requires current password) =====
router.put(
  "/",
  auth,
  upload.fields([
    { name: "avatar", maxCount: 1 },
    { name: "coverPhoto", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const { currentPassword, name, bio, location, website, newPassword, dob } = req.body;

      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required to update profile" });
      }

      const user = await User.findById(req.user.id);
      if (!user) return res.status(404).json({ message: "User not found" });

      // Verify current password
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: "Incorrect current password" });
      }

      const updateData = { name, bio, location, website };
      if (dob) updateData.dob = new Date(dob);

      if (req.files?.avatar) updateData.avatar = `/uploads/${req.files.avatar[0].filename}`;
      if (req.files?.coverPhoto) updateData.coverPhoto = `/uploads/${req.files.coverPhoto[0].filename}`;

      if (newPassword?.trim()) {
        const salt = await bcrypt.genSalt(10);
        updateData.password = await bcrypt.hash(newPassword, salt);
      }

      const updatedUser = await User.findByIdAndUpdate(
        req.user.id,
        { $set: updateData },
        { new: true }
      ).select("-password");

      const baseURL = `${req.protocol}://${req.get("host")}`;
      if (updatedUser.avatar) updatedUser.avatar = `${baseURL}${updatedUser.avatar}`;
      if (updatedUser.coverPhoto) updatedUser.coverPhoto = `${baseURL}${updatedUser.coverPhoto}`;

      res.json(updatedUser);
    } catch (error) {
      console.error("Profile update error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// ===== GET Verified / Premium Status =====
router.get("/verified", auth, async (req, res) => {
  try {
    const sub = await PremiumSubscription.findOne({ user: req.user.id });
    res.json(sub || { status: "inactive" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
