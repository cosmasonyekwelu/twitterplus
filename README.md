# Twitter Plus

A modern Twitter/X-style app with:

- Auth (JWT/cookies)
- Tweets with images/video
- DMs (realistic UI and read receipts)
- Profiles, search, explore, trends, bookmarks, notifications
- “Grok” AI Q&A (Google Gemini) with safe fallbacks
- Production-friendly Express API and MongoDB
- React and Tailwind UI

## Features

- **Tweets**: text, media upload (images/videos), optimistic UI prepend.
- **Direct Messages**: threaded 1:1 chat, read/unread, media, optional voice notes.
- **Profiles**: edit profile, avatars/backgrounds, follow/unfollow, who-to-follow.
- **Explore/Trends**: unauthenticated trends endpoint powers RightSidebar.
- **Notifications**: mentions, follows, messages.
- **Search**: people and tweets.
- **Grok**: `/api/grok/ask` backed by Google Gemini (or mock mode for development).
- **Uploads**: static serving from `/uploads/*` (tweets and messages).
- **CORS**: safe defaults for local development (Vite ports 5173/5174).

## Tech Stack

- **Frontend**: React 18, React Router, Axios, TailwindCSS, react-icons, Vite
- **Backend**: Node.js 18+, Express, Mongoose (MongoDB), Multer
- **AI**: `@google/generative-ai` (Gemini)
- **Auth**: custom middleware (`auth`) using JWT/cookies
- **Styling**: Tailwind, dark theme

## Monorepo Layout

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

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- Google Gemini API key (optional, for Grok)
