// models/User.js
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    username: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    bio: { type: String, default: "" },
    location: { type: String, default: "" },
    website: { type: String, default: "" },

    avatar: { type: String, default: "/uploads/default-avatar.png" },
    coverPhoto: { type: String, default: "/uploads/default-cover.jpg" },

    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    isVerifiedOrg: { type: Boolean, default: false },

    dob: { type: Date },
    dateRegistered: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Virtual counts (cheap)
userSchema.virtual("followersCount").get(function () {
  return this.followers?.length || 0;
});
userSchema.virtual("followingCount").get(function () {
  return this.following?.length || 0;
});
userSchema.virtual("blockedCount").get(function () {
  return this.blockedUsers?.length || 0;
});

// IMPORTANT: remove the global pre find auto-populate
// (it caused huge memory footprints for simple queries)

userSchema.index({ username: 1 }, { unique: true });

module.exports = mongoose.model("User", userSchema);
