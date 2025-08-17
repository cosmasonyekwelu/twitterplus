// models/Message.js
const mongoose = require("mongoose");

const MediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true }, // e.g. /uploads/messages/xxx.png
    type: { type: String, enum: ["image", "video", "audio", "file"], required: true },
    // optional extras (e.g. width/height, mime, size)
    mime: String,
    size: Number,
    duration: Number, // for audio/video if you want
  },
  { _id: false }
);

const VoiceNoteSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    duration: Number, // seconds
    mime: String,
    size: Number,
  },
  { _id: false }
);

const MessageSchema = new mongoose.Schema(
  {
    sender:     { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    text:       { type: String, default: "" },
    media:      { type: [MediaSchema], default: [] },
    voiceNote:  { type: VoiceNoteSchema, default: null },

    replyTo:    { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },

    read:       { type: Boolean, default: false },
    readAt:     { type: Date, default: null },
  },
  { timestamps: true }
);

// Helpful indexes for queries
MessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });
MessageSchema.index({ recipient: 1, sender: 1, createdAt: -1 });
MessageSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Message", MessageSchema);
