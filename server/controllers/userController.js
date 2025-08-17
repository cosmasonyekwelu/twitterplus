// controllers/userController.js
const mongoose = require("mongoose");
const User = require("../models/User");
const Notification = require("../models/Notification");

// ---------- helpers ----------
const eqId = (a, b) => String(a) === String(b);
const hasId = (arr = [], id) => arr?.some?.((x) => String(x) === String(id));

function abs(req, p) {
  if (!p) return p;
  const base = `${req.protocol}://${req.get("host")}`;
  return /^https?:\/\//i.test(p) ? p : `${base}${p}`;
}

function shapePublicUser(u, req, currentUserId) {
  const isFollowing = hasId(u.followers, currentUserId);
  const isBlocked   = hasId(u.blockedUsers, currentUserId);
  const isOwn       = eqId(u._id, currentUserId);

  return {
    _id: u._id,
    name: u.name,
    username: u.username,
    // email: u.email, // uncomment if you truly want this in public payloads
    bio: u.bio || "",
    location: u.location || "",
    website: u.website || "",
    avatar: abs(req, u.avatar),
    coverPhoto: abs(req, u.coverPhoto),
    followersCount: u.followers?.length || 0,
    followingCount: u.following?.length || 0,
    blockedCount: u.blockedUsers?.length || 0,
    isVerifiedOrg: !!u.isVerifiedOrg,
    dob: u.dob || null,
    dateRegistered: u.dateRegistered || u.createdAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    isFollowing,
    isBlocked,
    isOwnProfile: isOwn,
  };
}

// ---------- controllers ----------

// Get all users except the logged-in user
exports.getAllUsers = async (req, res) => {
  try {
    const meId = req.user?.id;
    const users = await User.find(meId ? { _id: { $ne: meId } } : {})
      .select("username name avatar bio followers following blockedUsers coverPhoto isVerifiedOrg createdAt dateRegistered")
      .lean();

    const shaped = users.map((u) => shapePublicUser(u, req, meId));
    res.json(shaped);
  } catch (err) {
    console.error("getAllUsers error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Random users (used by right sidebar)
exports.getRandomUsers = async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(10, parseInt(req.query.limit) || 3));
    const list = await User.aggregate([{ $sample: { size: limit } }]);
    // best-effort absolute avatars
    const shaped = list.map((u) => ({
      ...u,
      avatar: abs(req, u.avatar),
    }));
    res.json(shaped);
  } catch (err) {
    console.error("getRandomUsers error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get public profile BY ID
exports.getUserById = async (req, res) => {
  try {
    const currentUserId = req.user?.id;
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const u = await User.findById(id).select("-password").lean();
    if (!u) return res.status(404).json({ message: "User not found" });

    res.json(shapePublicUser(u, req, currentUserId));
  } catch (err) {
    console.error("getUserById error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get public profile BY USERNAME
exports.getUserByUsername = async (req, res) => {
  try {
    const currentUserId = req.user?.id;
    const username = (req.params.username || "").trim();
    if (!username) return res.status(400).json({ message: "Username required" });

    const u = await User.findOne({ username }).select("-password").lean();
    if (!u) return res.status(404).json({ message: "User not found" });

    res.json(shapePublicUser(u, req, currentUserId));
  } catch (err) {
    console.error("getUserByUsername error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Follow / Unfollow
exports.toggleFollow = async (req, res) => {
  try {
    const meId = req.user.id;
    const targetId = req.params.id;

    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (eqId(meId, targetId)) {
      return res.status(400).json({ message: "Can't follow yourself" });
    }

    const [meUser, targetUser] = await Promise.all([
      User.findById(meId),
      User.findById(targetId),
    ]);
    if (!targetUser) return res.status(404).json({ message: "User not found" });

    // respect blocks (both directions)
    if (hasId(meUser.blockedUsers, targetId) || hasId(targetUser.blockedUsers, meId)) {
      return res.status(403).json({ message: "Cannot follow due to block" });
    }

    const isFollowing = hasId(meUser.following, targetId);

    if (isFollowing) {
      meUser.following.pull(targetId);
      targetUser.followers.pull(meId);
      await Notification.deleteOne({ user: targetId, fromUser: meId, type: "follow" });
    } else {
      if (!hasId(meUser.following, targetId)) meUser.following.push(targetId);
      if (!hasId(targetUser.followers, meId)) targetUser.followers.push(meId);
      await Notification.create({
        user: targetId,
        fromUser: meId,
        type: "follow",
        message: `${meUser.username} started following you.`,
      });
    }

    await Promise.all([meUser.save(), targetUser.save()]);

    res.json({
      following: !isFollowing,
      myFollowingCount: meUser.following.length,
      theirFollowersCount: targetUser.followers.length,
    });
  } catch (err) {
    console.error("toggleFollow error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Block / Unblock
exports.toggleBlock = async (req, res) => {
  try {
    const meId = req.user.id;
    const targetId = req.params.id;

    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (eqId(meId, targetId)) {
      return res.status(400).json({ message: "Can't block yourself" });
    }

    const [meUser, targetUser] = await Promise.all([
      User.findById(meId),
      User.findById(targetId),
    ]);
    if (!targetUser) return res.status(404).json({ message: "User not found" });

    meUser.blockedUsers ||= [];
    const isBlocked = hasId(meUser.blockedUsers, targetId);

    if (isBlocked) {
      // UNBLOCK
      meUser.blockedUsers.pull(targetId);
      await meUser.save();
      return res.json({ blocked: false, myBlockedCount: meUser.blockedUsers.length });
    } else {
      // BLOCK
      if (!hasId(meUser.blockedUsers, targetId)) meUser.blockedUsers.push(targetId);

      // sever follow relationships both ways
      meUser.following.pull(targetId);
      meUser.followers.pull(targetId);
      targetUser.following.pull(meId);
      targetUser.followers.pull(meId);

      await Promise.all([meUser.save(), targetUser.save()]);

      return res.json({ blocked: true, myBlockedCount: meUser.blockedUsers.length });
    }
  } catch (err) {
    console.error("toggleBlock error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
