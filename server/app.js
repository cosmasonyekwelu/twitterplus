// app.js
const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

// middleware
const auth = require("./middleware/auth");
const errorHandler = require("./middleware/errorHandler");

// routes
const authRoutes = require("./routes/authRoutes");
const usersRouter = require("./routes/users");
const messageRoutes = require("./routes/messageRoutes");
const tweetRoutes = require("./routes/tweetRoutes");
const searchRouter = require("./routes/search");
const profileRoutes = require("./routes/profileRoutes");
const exploreRoutes = require("./routes/exploreRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const communityRoutes = require("./routes/communityRoutes");
const premiumRoutes = require("./routes/premiumRoutes");
const verifiedOrgRoutes = require("./routes/verifiedOrgRoutes");
const grokRoutes = require("./routes/grokRoutes");
const moreRoutes = require("./routes/moreRoutes");
const trendRoutes = require("./routes/trendRoutes");

const app = express();

/* ============================= CORS ============================= */
const allowedOrigins = [
  process.env.CLIENT_URL, // e.g. http://localhost:5173
  "http://localhost:5173",
  "http://localhost:5174",
].filter(Boolean);

app.use(
  cors({
    credentials: true,
    origin(origin, cb) {
      // Allow same-origin / curl / server-to-server (no Origin header)
      if (!origin) return cb(null, true);
      // Allow listed dev origins
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`CORS blocked for origin: ${origin}`));
    },
  })
);

// Preflight
app.options("*", cors());

/* ====================== Parsers & Static ======================= */
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ============================ Health =========================== */
app.get("/api/health", (req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

/* ============================ Public =========================== */
app.use("/api/auth", authRoutes);
app.use("/api/search", searchRouter);
app.use("/api/trends", trendRoutes);

// Make grok public while debugging 500s.
// If you want it protected, change to: app.use("/api/grok", auth, grokRoutes);
app.use("/api/grok", grokRoutes);

/* =========================== Protected ========================= */
app.use("/api/users", auth, usersRouter);
app.use("/api/messages", auth, messageRoutes);
app.use("/api/tweets", auth, tweetRoutes);
app.use("/api/profile", auth, profileRoutes);
app.use("/api/explore", auth, exploreRoutes);
app.use("/api/notifications", auth, notificationRoutes);
app.use("/api/bookmarks", auth, bookmarkRoutes);
app.use("/api/communities", auth, communityRoutes);
app.use("/api/premium", auth, premiumRoutes);
app.use("/api/verifiedOrgs", auth, verifiedOrgRoutes);
app.use("/api/more", auth, moreRoutes);

/* ===================== Multer error guard ====================== */
app.use((err, req, res, next) => {
  if (!err) return next();
  if (err.name === "MulterError" || err.code === "LIMIT_FILE_SIZE") {
    console.error("Multer error:", err);
    return res.status(400).json({ message: err.message || "Upload error" });
  }
  return next(err);
});

/* ========================= Global errors ======================= */
app.use(errorHandler);

module.exports = app;
