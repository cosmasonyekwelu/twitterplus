// controllers/messageController.js
const mongoose = require("mongoose");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const User = require("../models/User");

// ---------- utils ----------
const myId = (req) => (req.user?.id || req.user?._id)?.toString();

const toAbs = (req, p) => {
  if (!p) return p;
  if (/^https?:\/\//i.test(p)) return p;
  const base = `${req.protocol}://${req.get("host")}`;
  const path = p.startsWith("/") ? p : `/${p}`;
  return `${base}${path}`;
};

const toAbsMedia = (req, media = []) =>
  media.map((m) => ({ ...m, url: toAbs(req, m.url) }));

const absUser = (req, u) =>
  u
    ? {
        _id: u._id,
        username: u.username,
        name: u.name,
        avatar: toAbs(req, u.avatar),
      }
    : null;

function mediaTypeFromMime(mime = "") {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "file";
}

async function notifyMessage({ req, recipientId }) {
  try {
    const fromUser = myId(req);
    if (!recipientId || String(recipientId) === String(fromUser)) return;
    await Notification.create({
      user: recipientId,
      fromUser,
      type: "message",
      message: `New message from ${req.user?.username || "someone"}`,
    });
  } catch (e) {
    // non-blocking
    console.warn("message notification failed:", e.message);
  }
}

// ---------- controllers ----------

// GET /api/messages/conversations?limit=20&cursor=ISO_DATE
exports.listConversations = async (req, res) => {
  try {
    const me = new mongoose.Types.ObjectId(myId(req));
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
    const cursor = req.query.cursor ? new Date(req.query.cursor) : null;

    const pipeline = [
      { $match: { $or: [{ sender: me }, { recipient: me }] } },
      {
        $addFields: {
          otherUser: {
            $cond: [{ $eq: ["$sender", me] }, "$recipient", "$sender"],
          },
        },
      },
      { $sort: { createdAt: -1 } },
      ...(cursor ? [{ $match: { createdAt: { $lt: cursor } } }] : []),
      {
        $group: {
          _id: "$otherUser",
          lastMessage: { $first: "$$ROOT" },
          unreadCount: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$recipient", me] }, { $eq: ["$read", false] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { "lastMessage.createdAt": -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "other",
        },
      },
      { $unwind: "$other" },
      {
        $project: {
          other: { _id: 1, username: 1, name: 1, avatar: 1 },
          lastMessage: {
            _id: 1,
            sender: 1,
            recipient: 1,
            text: 1,
            media: 1,
            voiceNote: 1,
            read: 1,
            createdAt: 1,
          },
          unreadCount: 1,
        },
      },
    ];

    const rows = await Message.aggregate(pipeline);
    const shaped = rows.map((r) => ({
      other: absUser(req, r.other),
      lastMessage: {
        ...r.lastMessage,
        media: toAbsMedia(req, r.lastMessage.media),
        voiceNote: r.lastMessage.voiceNote
          ? { ...r.lastMessage.voiceNote, url: toAbs(req, r.lastMessage.voiceNote.url) }
          : null,
      },
      unreadCount: r.unreadCount || 0,
    }));

    // next cursor for pagination (ISO string of the last item)
    const nextCursor =
      shaped.length > 0 ? shaped[shaped.length - 1].lastMessage.createdAt : null;

    res.json({ conversations: shaped, nextCursor });
  } catch (err) {
    console.error("listConversations error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/messages/with/:userId?limit=40&before=ISO_DATE
exports.listWithUser = async (req, res) => {
  try {
    const me = myId(req);
    const other = req.params.userId;
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 40, 1), 100);
    const before = req.query.before ? new Date(req.query.before) : null;

    const match = {
      $or: [
        { sender: me, recipient: other },
        { sender: other, recipient: me },
      ],
      ...(before ? { createdAt: { $lt: before } } : {}),
    };

    const messages = await Message.find(match)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const shaped = messages
      .map((m) => ({
        ...m,
        media: toAbsMedia(req, m.media),
        voiceNote: m.voiceNote ? { ...m.voiceNote, url: toAbs(req, m.voiceNote.url) } : null,
      }))
      .reverse(); // older → newer for UI

    const nextBefore =
      shaped.length > 0 ? shaped[0].createdAt : null;

    // also send other user's minimal profile
    const otherUser = await User.findById(other).select("username name avatar").lean();

    res.json({
      other: absUser(req, otherUser),
      messages: shaped,
      nextBefore,
    });
  } catch (err) {
    console.error("listWithUser error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/messages
// Accepts multipart/form-data (files) OR JSON (with media array)
exports.sendMessage = async (req, res) => {
  try {
    const sender = myId(req);
    const { recipient, text = "", replyTo = null } = req.body;

    // Collect media from either uploaded files or JSON body
    let media = [];
    if (Array.isArray(req.files) && req.files.length) {
      media = req.files.map((f) => ({
        url: `/uploads/messages/${f.filename}`,
        type: mediaTypeFromMime(f.mimetype),
        mime: f.mimetype,
        size: f.size,
      }));
    } else if (Array.isArray(req.body.media)) {
      // Allow client to POST absolute/relative urls (advanced use)
      media = req.body.media.map((m) => ({
        url: m.url,
        type: m.type || "file",
        mime: m.mime,
        size: m.size,
      }));
    }

    // Optional voice note (handled as an uploaded file with field "voiceNote")
    let voiceNote = null;
    const voice = (req.files || []).find((f) => f.fieldname === "voiceNote");
    if (voice) {
      voiceNote = {
        url: `/uploads/messages/${voice.filename}`,
        duration: parseFloat(req.body.voiceNoteDuration) || undefined,
        mime: voice.mimetype,
        size: voice.size,
      };
    }

    if (!recipient) {
      return res.status(400).json({ message: "Recipient required" });
    }
    if (!text.trim() && media.length === 0 && !voiceNote) {
      return res.status(400).json({ message: "Message content required" });
    }

    const message = await Message.create({
      sender,
      recipient,
      text: text.trim(),
      media,
      voiceNote,
      replyTo: replyTo || null,
      read: false,
    });

    await notifyMessage({ req, recipientId: recipient });

    const shaped = {
      ...message.toObject(),
      media: toAbsMedia(req, message.media),
      voiceNote: message.voiceNote
        ? { ...message.voiceNote, url: toAbs(req, message.voiceNote.url) }
        : null,
    };

    res.status(201).json(shaped);
  } catch (err) {
    console.error("sendMessage error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/messages/read/:userId
// Mark messages from :userId → me as read
exports.markRead = async (req, res) => {
  try {
    const me = myId(req);
    const other = req.params.userId;

    const result = await Message.updateMany(
      { sender: other, recipient: me, read: false },
      { $set: { read: true, readAt: new Date() } }
    );

    res.json({ updated: result.modifiedCount || 0 });
  } catch (err) {
    console.error("markRead error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/messages/:id  (delete your own message)
exports.deleteMessage = async (req, res) => {
  try {
    const me = myId(req);
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: "Message not found" });
    if (String(msg.sender) !== String(me))
      return res.status(403).json({ message: "Cannot delete others' messages" });

    await msg.deleteOne();
    res.json({ message: "Deleted" });
  } catch (err) {
    console.error("deleteMessage error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
