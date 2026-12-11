# LinkNest — Smart Link Management & URL Shortening Platform

**LinkNest** is a full-stack web application built with React, Node.js, Express, and MongoDB that combines **LinkVault** (bookmark & collection management) and **ShortLink** (URL shortening, custom aliases, redirection, and click analytics) in one clean, responsive SaaS-style workspace.

---

## Problem Statement

Students, developers, and researchers constantly save useful articles, documentation, and study resources across messy browser bookmarks while separately using third-party tools to shorten and track shared URLs. Switching between disconnected tools leads to lost resources, poor organisation, and no unified visibility into link engagement.

## Objectives

1. Provide a single, secure platform to save, categorise, tag, search, and organise web links into collections.
2. Enable fast URL shortening with optional custom aliases and instant HTTP 302 redirection.
3. Track real click activity and display daily click trends and link performance in a clean analytics dashboard.
4. Enforce strict user authentication and data isolation so each user only accesses their own data.

---

## Main Features

### 1. User Authentication & Security
- User registration and login with `bcryptjs` password hashing.
- Stateless JWT authentication protecting all private API routes and frontend pages.
- Strict ownership checks on every link, collection, and short URL.

### 2. LinkVault (Link Management)
- Save, edit, and delete website links with `http://` / `https://` validation.
- Organise links with categories, comma-separated tags, and custom collections.
- Search by title or URL, filter by category/tag/collection, sort by newest/oldest, and toggle favourites.
- Safe collection deletion (unlinks saved links instead of deleting them).

### 3. ShortLink (URL Shortening & Redirection)
- Generate unique, URL-safe 7-character Base62 short codes using `crypto.randomBytes`.
- Optional custom aliases (3–30 characters) with duplicate rejection.
- Public `GET /:shortCode` redirection endpoint (HTTP 302) with active/inactive toggle and open-redirect protection.

### 4. Click Analytics & Dashboard
- Real-time MongoDB-backed dashboard statistics (Saved Links, Collections, Shortened URLs, Total Clicks).
- Analytics page with a responsive 7-day **Clicks Per Day** chart (Recharts), **Most-Clicked URLs**, **Recent Click Activity**, and **Individual Link Performance** table.

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, CSS, React Router, Lucide React, Recharts
- **Backend:** Node.js, Express.js, JavaScript
- **Database:** MongoDB, Mongoose
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, CORS

---

## System Architecture (College Expo Overview)

LinkNest follows a classic **3-tier client–server–database architecture**:

```text
+-------------------+       HTTPS / JSON (JWT)       +-------------------------+       Mongoose ODM       +-------------------+
|   React + Vite    |  <-------------------------->  |  Node.js + Express API  |  <-------------------->  |     MongoDB       |
|  (Frontend UI)    |                                |  (Auth, CRUD, Redirect) |                          |   (Collections)   |
+-------------------+                                +-------------------------+                          +-------------------+
```

1. **Presentation Tier (`frontend/`):** A single-page React application bundled with Vite. Protected routes check authentication via `AuthContext`, while `services/api.js` attaches the JWT `Bearer` token to API requests.
2. **Application Tier (`backend/`):** An Express REST API organised into `routes/`, `controllers/`, `middleware/`, `models/`, and `utils/`. Private endpoints pass through `protect` (`authMiddleware.js`) to verify the JWT and attach `req.user`. The public `GET /:shortCode` route records a `Click` event, increments `totalClicks`, and issues an HTTP `302` redirect.
3. **Data Tier (`MongoDB`):** Mongoose schemas enforce field validation, password hashing hooks, and unique indexes (`User.email`, `ShortUrl.shortCode`).

---

## Folder Structure

```text
LinkNest/
  backend/
    config/
      db.js                    # MongoDB connection (MONGODB_URI / MONGO_URI)
    controllers/
      analyticsController.js   # Clicks per day & summary aggregations
      authController.js        # Register, login, /me
      collectionController.js  # Collections CRUD + link counts
      healthController.js      # API & DB health status
      linkController.js        # LinkVault CRUD, search, filter, favourites
      redirectController.js    # Public /:shortCode HTTP 302 redirect & click tracking
      shortUrlController.js    # ShortLink CRUD & custom alias handling
    middleware/
      authMiddleware.js        # JWT verification middleware (protect)
      errorMiddleware.js       # Centralised 404 & error handler
    models/
      Click.js
      Collection.js
      Link.js
      ShortUrl.js
      User.js
    routes/
      analyticsRoutes.js
      authRoutes.js
      collectionRoutes.js
      healthRoutes.js
      linkRoutes.js
      shortUrlRoutes.js
    utils/
      asyncHandler.js
      generateToken.js
      shortCodeGenerator.js
      validators.js
    .env.example
    package.json
    server.js

  frontend/
    src/
      components/              # Button, Card, ConfirmDialog, LinkCard, LinkFormModal, Modal, ProtectedRoute, Sidebar, StatCard, StatusBadge
      context/
        AuthContext.jsx
      hooks/
        useApiHealth.js
        useAuth.js
      layouts/
        AuthLayout.jsx
        DashboardLayout.jsx
      pages/
        AnalyticsPage.jsx
        CollectionsPage.jsx
        DashboardPage.jsx
        FavouritesPage.jsx
        LoginPage.jsx
        MyLinksPage.jsx
        MyShortLinksPage.jsx
        RegisterPage.jsx
        ShortenUrlPage.jsx
      services/
        api.js
      styles/
        global.css
      App.jsx
      main.jsx
    .env.example
    index.html
    package.json
    vite.config.js

  .gitignore
  README.md
```

---

## Database Models

| Model | Key Fields | Purpose |
| :--- | :--- | :--- |
| **User** | `name`, `email` (unique), `password` (hashed, `select: false`) | Stores user accounts |
| **Collection** | `userId`, `name`, `description` | Organises saved links into folders |
| **Link** | `userId`, `title`, `originalUrl`, `description`, `category`, `tags[]`, `collectionId`, `isFavourite` | Stores LinkVault bookmarks |
| **ShortUrl** | `userId`, `originalUrl`, `shortCode` (unique index), `customAlias`, `title`, `totalClicks`, `isActive` | Stores shortened URLs |
| **Click** | `shortUrlId`, `userId`, `clickedAt`, `referrer` | Tracks individual redirect events |

---

## API Endpoint Overview

### Health
- `GET /api/health` — Returns API status and MongoDB connection state

### Authentication
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Log in and receive a JWT
- `GET /api/auth/me` — Get current user profile *(Protected)*

### Links (LinkVault — *Protected*)
- `POST /api/links` — Create a saved link
- `GET /api/links` — List links (`search`, `category`, `tag`, `collectionId`, `favourite`, `sort`)
- `GET /api/links/:id` — Get a single link
- `PUT /api/links/:id` — Update a link
- `DELETE /api/links/:id` — Delete a link
- `PATCH /api/links/:id/favourite` — Toggle favourite status

### Collections (*Protected*)
- `POST /api/collections` — Create a collection
- `GET /api/collections` — List collections with `linkCount`
- `PUT /api/collections/:id` — Rename/update a collection
- `DELETE /api/collections/:id` — Safely delete a collection (keeps links intact)

### Short URLs & Analytics (*Protected*)
- `POST /api/shorturls` — Shorten a URL (random code or custom alias)
- `GET /api/shorturls` — List user's short URLs (`search`, `sort`)
- `GET /api/shorturls/:id` — Get short URL details + recent clicks
- `PUT /api/shorturls/:id` — Edit `originalUrl`, `title`, or `isActive`
- `DELETE /api/shorturls/:id` — Delete short URL and its click history
- `GET /api/analytics` — Get click summary, 7-day chart data, most-clicked URLs, and recent activity

### Public Redirection
- `GET /:shortCode` — Records a click, increments `totalClicks`, and redirects (`302`)

---

## Installation & Environment Setup

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB (local MongoDB Community Server or MongoDB Atlas)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Update `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/linknest
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
BASE_URL=http://localhost:5000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
```
Update `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running the Application

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Testing Instructions

1. Start MongoDB and both backend/frontend servers.
2. Verify backend health at `http://localhost:5000/api/health`.
3. Register a new account at `http://localhost:5173/register`.
4. Test saving, editing, searching, filtering, and favouriting links in **My Links** and **Collections**.
5. Test shortening a URL with and without a custom alias in **Shorten URL**.
6. Open the generated short URL in an incognito browser window to confirm unauthenticated `302` redirection and live click updates in **Analytics**.
7. Build the frontend for production:
   ```bash
   cd frontend
   npm run build
   ```

---

## Deployment Instructions

### Backend (Render / Railway / VPS)
1. Set `NODE_ENV=production`, `PORT`, `MONGODB_URI` (MongoDB Atlas connection string), `JWT_SECRET`, `CLIENT_URL` (your deployed frontend URL), and `BASE_URL` (your deployed backend URL).
2. Run `npm start` (`node server.js`).

### Frontend (Vercel / Netlify)
1. Set `VITE_API_URL` to your deployed backend API URL (e.g., `https://your-backend.onrender.com/api`).
2. Build command: `npm run build` | Output directory: `dist`.

---

## Screenshots

- *Dashboard:* `[Placeholder — Add screenshot of Dashboard showing live stats and health status]`
- *My Links & Collections:* `[Placeholder — Add screenshot of LinkVault cards, search, and filters]`
- *Shorten URL & Analytics:* `[Placeholder — Add screenshot of ShortLink generator and Recharts Clicks Per Day chart]`

---

## Future Enhancements

- QR code generation for shortened URLs
- Expiring short links (time-based or click-limit)
- Bulk bookmark import/export (HTML/JSON)
- Dark mode theme toggle
