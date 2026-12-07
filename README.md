# SIK Safaris — Explore, Chill & Create Memories

SIK Safaris is a full-stack East African safari adventures and Uganda beach trips platform featuring package discovery, bookings, digital QR departure tickets, a live ticket design studio, mobile QR check-in, upcoming event alerts, and an owner/co-owner management desk.

---

## Features

- **East Africa Adventures & Uganda Beach Trips**: Dedicated packages directory with category filtering, multi-currency conversion (`USD`, `UGX`, `KES`, `TZS`, `RWF`, `EUR`, `GBP`), and full itinerary & inclusions inspection on click.
- **Trip Booking & Stay Tiers**: Interactive reservation workflow with dynamic guest pricing and Camping & Stay Tier options (`Bush Canvas`, `Signature Tented`, `Private Fly-Camp`) on overland adventures.
- **Digital QR Departure Passes & Ticket Studio**: Branded digital passes with per-section tracking and counting (Adventures, Beach Trips, and individual packages), tier tagging (`VIP`, `Group`, `Early Bird`, `Regular`), and customizable ticket design presets.
- **Mobile QR Scanner & Device Pairing**: Owner-issued QR pairing codes so field staff can scan tickets with their mobile camera, while co-owners access the scanner directly from their co-owner account.
- **Incoming Events & Activity Calendar**: Live notifications separating upcoming **Incoming Trips** and **Incoming Adventures**, interactive event likes, and a monthly calendar with owner event creation/removal.
- **Owner & Co-Owner Workspace**: Role-gated management for client accounts, inquiries, direct client chat, business partners & ledger tracking, pricing rates, and ticket issuance.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `qrcode`, `jsqr`
- **Backend**: Node.js, Express (`server.ts`, `server/routes.ts`, `server/auth.ts`, `server/store.ts`)
- **Authentication**: Firebase Auth (Google Sign-In) + server-side session cookies & token verification

---

## Getting Started

### Prerequisites

- Node.js 20+ (or Bun)
- npm

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Environment variables defined in `.env.example`:

- `GEMINI_API_KEY` — API key if using server-side generative features
- `APP_URL` — Public application base URL
- `OWNER_PASSWORD` — Optional owner passcode override (if unset, the password used on first owner sign-in is claimed and saved on the server)

### 3. Run in Development

```bash
npm run dev
```

The app runs on `http://localhost:3000` with Vite middleware served by Express.

### 4. Type-Check & Build for Production

```bash
npm run lint
npm run build
npm start
```

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Express + Vite development server on port `3000` |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm start` | Starts the production Node server (`node server.ts`) |
| `npm run preview` | Previews the production Vite build |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Removes generated `dist/` and `server.js` build artifacts |

---

## Project Structure

```text
├── index.html                  # HTML entry point & typography setup
├── server.ts                   # Express + Vite server entry point
├── server/
│   ├── auth.ts                 # Session cookies, password hashing, QR tokens
│   ├── firebaseVerify.ts       # Firebase ID token verification
│   ├── routes.ts               # REST API endpoints (/api/*)
│   └── store.ts                # Persistent JSON database store
├── src/
│   ├── App.tsx                 # Main application shell, state & live polling
│   ├── index.css               # Tailwind CSS v4 theme & motion styles
│   ├── data/safariData.ts      # Catalog, pricing defaults, currency config
│   ├── services/api.ts         # Frontend API client
│   ├── types/safari.ts         # Shared TypeScript interfaces
│   ├── utils/                  # Firebase Auth & QR ticket rendering helpers
│   └── components/             # UI sections, calendar, booking & owner modals
├── public/                     # Static brand assets
├── .env.example                # Environment variable template
└── package.json                # Dependencies and npm scripts
```

---

## Submitting to GitHub

`.gitignore` is already configured to exclude `node_modules/`, `dist/`, local `.env*` secrets, and runtime `data/` storage. To push this repository to GitHub:

```bash
git init
git add .
git commit -m "Initial commit: SIK Safaris platform"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```
