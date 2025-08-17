<<<<<<< HEAD
# Twitter Plus

A modern Twitter/X-style app with:
- Auth (JWT/cookies)
- Tweets with images/video
- DMs (realistic UI + read receipts)
- Profiles, search, explore, trends, bookmarks, notifications
- “Grok” AI Q&A (Google Gemini) with safe fallbacks
- Production-friendly Express API + MongoDB
- React + Tailwind UI

## ✨ Features

- **Tweets**: text, media upload (images/videos), optimistic UI prepend.
- **Direct Messages**: threaded 1:1 chat, read/unread, media, optional voice notes.
- **Profiles**: edit profile, avatars/backgrounds, follow/unfollow, who-to-follow.
- **Explore/Trends**: unauthenticated trends endpoint powers RightSidebar.
- **Notifications**: mentions, follows, messages (lightweight).
- **Search**: people and tweets.
- **Grok**: `/api/grok/ask` backed by Google Gemini (or mock mode for dev).
- **Uploads**: static serving from `/uploads/*` (tweets + messages).
- **CORS**: safe defaults for local dev (Vite ports 5173/5174).

## 🧱 Tech Stack

- **Frontend**: React 18, React Router, Axios, TailwindCSS, react-icons, Vite
- **Backend**: Node.js 18+, Express, Mongoose (MongoDB), Multer
- **AI**: `@google/generative-ai` (Gemini)
- **Auth**: custom middleware (`auth`) using JWT/cookies
- **Styling**: Tailwind, dark theme

## 🗂 Monorepo Layout

```
.
├─ client/
│  ├─ src/
│  │  ├─ components/
│  │  ├─ pages/
│  │  ├─ services/
│  │  └─ styles/
│  ├─ index.html
│  └─ vite.config.(ts|js)
│
├─ server/
│  ├─ controllers/
│  ├─ middleware/
│  ├─ models/
│  ├─ routes/
│  ├─ services/
│  ├─ uploads/
│  ├─ app.js
│  └─ server.js
│
├─ .env.example
├─ .gitignore
└─ README.md
```

## ⚙️ Prerequisites

- Node.js 18+
- MongoDB (local/Atlas)
- Google Gemini API key (optional, for Grok)
=======
# twitterplus
Twitter Plus 🚀 — A modern Twitter/X clone built with React, Node.js, MongoDB, and Tailwind CSS. Features JWT authentication, real-time DMs, AI-powered search (Google Gemini), and a responsive UI with dark mode.
>>>>>>> 7773717905d51c8fddcdece755e049a1fb2f7da1
