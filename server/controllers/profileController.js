const User = require("../models/User");
const Tweet = require("../models/Tweet");
const PremiumSubscription = require("../models/PremiumSubscription");
const bcrypt = require("bcryptjs");

// ===== Get own profile (with tweets, counts, verified/premium) =====
exports.getMyProfile = async (req, res) => {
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
      tweets,
      followersCount: user.followers?.length || 0,
      followingCount: user.following?.length || 0,
      blockedCount: user.blockedUsers?.length || 0,
      dateRegistered: user.dateRegistered || user.createdAt,
    });
  } catch (err) {
    console.error("Profile fetch error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ===== Update own profile =====
exports.updateProfile = async (req, res) => {
  try {
    const { currentPassword, name, bio, location, website, dob, newPassword } = req.body;

    if (!currentPassword) return res.status(400).json({ message: "Current password is required" });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(401).json({ message: "Incorrect current password" });

    const updateData = { name, bio, location, website };
    if (dob) updateData.dob = new Date(dob);

    if (req.files?.avatar) updateData.avatar = `/uploads/${req.files.avatar[0].filename}`;
    if (req.files?.coverPhoto) updateData.coverPhoto = `/uploads/${req.files.coverPhoto[0].filename}`;

    if (newPassword?.trim()) {
      const salt = await bcrypt.genSalt(10);
      updateData.password = await bcrypt.hash(newPassword, salt);
    }

    const updatedUser = await User.findByIdAndUpdate(req.user.id, { $set: updateData }, { new: true }).select("-password");

    const baseURL = `${req.protocol}://${req.get("host")}`;
    if (updatedUser.avatar) updatedUser.avatar = `${baseURL}${updatedUser.avatar}`;
    if (updatedUser.coverPhoto) updatedUser.coverPhoto = `${baseURL}${updatedUser.coverPhoto}`;

    res.json(updatedUser);
  } catch (err) {
    console.error("Profile update error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ===== Get verified / premium status =====
exports.getVerifiedStatus = async (req, res) => {
  try {
    const subscription = await PremiumSubscription.findOne({ user: req.user.id });
    res.json(subscription || { status: "inactive" });
  } catch (err) {
    console.error("Verified status error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
