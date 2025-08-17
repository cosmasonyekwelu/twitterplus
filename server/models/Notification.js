const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema({
  user: { // Recipient of the notification
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  fromUser: { // User who triggered the notification
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  tweet: { // Optional link to a tweet
    type: mongoose.Schema.Types.ObjectId,
    ref: "Tweet",
  },
  messageId: { // Optional link to a message (for message notifications)
    type: mongoose.Schema.Types.ObjectId,
    ref: "Message",
  },
  message: { // Optional text (like "X started following you" or "New message from Y")
    type: String,
  },
  type: { // Notification type
    type: String,
    required: true,
    enum: ["like", "follow", "mention", "reply", "retweet", "bookmark", "message", "system"]
  },
  read: { // Read status
    type: Boolean,
    default: false
  },
  readAt: { // Timestamp when read
    type: Date,
  },
  createdAt: { // Creation timestamp
    type: Date,
    default: Date.now
  }
});

// Auto-populate fromUser, tweet, and optionally message
NotificationSchema.pre(/^find/, function (next) {
  this.populate("fromUser", "username name avatar")
      .populate("tweet", "content images")
      .populate("messageId"); // optional
  next();
});

module.exports = mongoose.model("Notification", NotificationSchema);
