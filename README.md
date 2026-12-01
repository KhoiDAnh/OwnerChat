# OwnerChat — Modern Visitor-to-Owner Chat Web App

A modern real-time chat web application where visitors first enter their name to chat directly with the website owner.

## Features

- **Name Gate Onboarding**: Visitors must enter their name before starting a chat with the website owner (optional avatar upload right on entry).
- **Real-time Bidirectional Chat (NestJS JavaScript + Socket.IO)**: Instant message delivery, live typing indicators, and online/offline presence.
- **Website Owner Desk**: Built-in Owner Inbox (`Owner Desk →`, default passcode `owner123`) to manage and reply to all visitor chats in real time.
- **Emojis**: Categorized searchable Emoji Picker, recent emojis, quick reaction bar, and large rendering for emoji-only messages.
- **Nicknames**: Change display nicknames anytime with real-time updates and system notices.
- **Shared Notes (60-Character Max)**: Live status note bubbles for both the visitor and owner with strict 60-character validation (`client` + `NestJS` + `Postgres CHECK`).
- **Self-Uploaded Profile Pictures**: Drag-and-drop or file-picker avatar upload (`PNG`, `JPG`, `WEBP`, `GIF`, up to 5 MB) stored in Supabase Storage (`avatars` bucket) or local `/uploads/avatars/`.
- **Incoming Text Notifications**: Web Audio chime, Desktop Browser Notifications (`Notification` API), floating in-app toast banner, and unread browser tab title counter.
- **Pin Messages**: Pin/unpin important messages with a collapsible Pinned Messages drawer and jump-to-message highlight animation.
- **Lookup Messages**: Press `Ctrl+K` / `⌘+K` (or click **Lookup**) to search messages, highlight keywords, and jump through matches (`↑` / `↓`).
- **Settings**: Font size slider & presets (default `14px`), Font type selector (default `Open-Sans`), sound/desktop notification toggles, and Light/Dark mode.

## Tech Stack

- **Backend**: JavaScript + NestJS (`@nestjs/core`, `@nestjs/platform-express`, `@nestjs/platform-socket.io`, Babel)
- **Frontend**: React 19 + Vite + Tailwind CSS + Lucide Icons + Socket.IO Client
- **Database & Storage**: Supabase Postgres & Storage (`supabase/schema.sql`), with automatic local JSON/disk fallback when `SUPABASE_URL` is not yet configured.

## Setup Instructions

1. **Install Node.js (v18+ LTS)** if not already installed on your machine.
2. **Configure Supabase**:
   - Open your Supabase project's **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql).
   - Edit [`backend/.env`](./backend/.env) and set `SUPABASE_URL` to your project URL (e.g. `https://your-project-ref.supabase.co`), and ensure `SUPABASE_API_KEY` is your Supabase Secret or Publishable key.
3. **Install dependencies**:
   ```bash
   npm run install:all
   ```
4. **Run in development (two terminals)**:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
   Then open `http://localhost:5173`.
5. **Or build and serve everything from NestJS**:
   ```bash
   npm run build
   npm start
   ```
   Then open `http://localhost:3001`.
