# AuctionHub – E-Auction Management System (MERN Stack)

AuctionHub is a complete, production-ready E-Auction Management System where every registered user has **one unified account** to act as both a **seller** (listing and managing auctions) and a **buyer** (discovering products, watching auctions, and placing real-time bids), configured for **Vercel (Frontend)**, **Render (Backend)**, **MongoDB Atlas**, **Cloudinary**, and **Nodemailer**.

## Architecture Overview

- **Frontend (`client/` → Vercel):** React 18, Vite, Tailwind CSS, React Router v7, Axios, Recharts, Socket.IO Client, Lucide Icons. Includes `vercel.json` SPA rewrites.
- **Backend (`server/` → Render):** Node.js, Express.js, Mongoose ODM, Socket.IO, JWT, bcryptjs, Multer + Cloudinary, Nodemailer, Helmet, `express-rate-limit`, `express-mongo-sanitize`. Includes `render.yaml` and `/api/health` readiness endpoint.
- **Database:** MongoDB Atlas (`Users`, `Auctions`, `Bids`, `Categories`, `Notifications`, `Watchlists`, `Transactions`, `Reviews`, `Reports`).

## Core Features

1. **Unified Single-Account System:** One registration & login supports buying, selling, dashboard analytics, watchlist, and notifications. Self-bidding is prevented on both frontend and backend.
2. **Authentication & Verification:** Split-screen Login, Register, Forgot Password, Reset Password, Email Verification (`/verify-email/:token`), and Profile Settings with notification preferences.
3. **Marketplace Home & Discovery:** "Discover. Bid. Win." hero search, Featured, Newly Listed, Ending Soon, Trending, Personalized Recommendations (based on user interests & viewed categories), 10 Categories, and How It Works.
4. **Real-Time Atomic Bidding (Socket.IO):** Atomic `findOneAndUpdate` compare-and-set validation prevents race conditions on simultaneous bids, broadcasts `bid:placed` and `auction:bidUpdate` live, and sends instant outbid alerts + emails.
5. **Server-Authoritative Timer & Auto-Closing:** Background scheduler (`server/src/jobs/auctionScheduler.js`) activates upcoming auctions at `startDate`, sends starting-soon & ending-soon alerts, closes expired auctions (`sold`, `reserve_not_met`, `no_bids`), and creates pending transactions. Anti-sniping extension is disabled by default unless an admin enables it.
6. **Unified Dashboard & Admin Console:** Recharts analytics charts, My Auctions, My Bids, Won Auctions, Watchlist, Notifications dropdown, Transactions, and protected Admin Console (users, auctions, bids, reports, categories, stats).

---

## Local Development Setup

### 1. Configure Environment Variables
Copy the example env files:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Edit `server/.env`:
- Set `MONGODB_URI` to your local MongoDB or MongoDB Atlas connection string (or set `USE_MEMORY_DB=true` for an instant embedded MongoDB demo without local installation).
- Optionally add `CLOUDINARY_*` and `SMTP_*` credentials (if omitted in local dev, uploads fall back to `/uploads` and emails log preview notices to the server console).

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Seed Demo Data (when using MongoDB / Atlas)
```bash
npm run seed
```
Demo accounts:
- **User (Buyer & Seller):** `ganapathi@example.com` / `Demo@123`
- **User (Buyer & Seller):** `ananya@example.com` / `Demo@123`
- **Admin:** `admin@auctionhub.com` / `Admin@123`

### 4. Run Locally
Backend (`http://localhost:5000`):
```bash
npm run dev:server
```
Frontend (`http://localhost:5173`):
```bash
npm run dev:client
```

### 5. Run Tests & Production Build
```bash
npm test
npm run build:client
```

---

## Production Deployment Guide

### Step 1: MongoDB Atlas & Cloudinary
1. Create a free MongoDB Atlas cluster, allow network access (`0.0.0.0/0` for Render), and copy the `mongodb+srv://...` connection string.
2. Create a Cloudinary account and copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

### Step 2: Deploy Backend on Render
1. Connect your GitHub repository to Render and select **Blueprint** (`render.yaml`) or create a **Web Service** with:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
2. Set the environment variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<strong-random-secret>`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
   - `ALLOW_VERCEL_PREVIEWS=true`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `GEMINI_API_KEY` (or `OPENAI_API_KEY`) and `AI_MODEL=gemini-2.5-flash` for live AI Listing Assistant, Deal Insights, and Marketplace AI Concierge
   - `AUTO_SEED=true` (optional, seeds demo categories/admin/sample listings only when database has zero auctions)
3. Copy your deployed Render URL (e.g. `https://auctionhub-api.onrender.com`).

### Step 3: Deploy Frontend on Vercel
1. Import the same repository in Vercel with:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
2. Set Environment Variables in Vercel:
   - `VITE_API_URL=https://auctionhub-api.onrender.com`
   - `VITE_SOCKET_URL=https://auctionhub-api.onrender.com`
3. Deploy! `client/vercel.json` automatically routes all client-side React Router paths to `index.html`.
4. Update `CLIENT_URL` on Render to match your exact Vercel production domain (`https://your-app.vercel.app`) and redeploy if needed.
