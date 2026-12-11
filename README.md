# LinkNest — Smart Link Management & URL Shortening Platform

\<p align="center">
&#x20; \<strong>One workspace for saving, organising, shortening and tracking links.\</strong>
\</p>

\<p align="center">
&#x20; \<a href="[https://linknest-frontend.onrender.com](https://linknest-frontend.onrender.com)">Live Application\</a> ·
&#x20; \<a href="[https://linknest-backend-ccnk.onrender.com/api/health](https://linknest-backend-ccnk.onrender.com/api/health)">Backend Health\</a> ·
&#x20; \<a href="[https://github.com/kannappan456/LinkNest](https://github.com/kannappan456/LinkNest)">GitHub Repository\</a>
\</p>

---

## Overview

LinkNest is a full-stack web application that combines two useful tools into one platform:

- **LinkVault:** Save, organise, categorise and manage bookmarks and web resources.
- **ShortLink:** Create shortened URLs, customise aliases, manage redirects and analyse click activity.

Instead of switching between separate bookmarking and URL-shortening services, LinkNest provides a unified workspace with authentication, collections, sharing, QR codes and advanced analytics.

## Live Deployment

| Component | Platform           | URL                                                                                      |
| --------- | ------------------ | ---------------------------------------------------------------------------------------- |
| Frontend  | Render Static Site | [https://linknest-frontend.onrender.com](https://linknest-frontend.onrender.com)         |
| Backend   | Render Web Service | [https://linknest-backend-ccnk.onrender.com](https://linknest-backend-ccnk.onrender.com) |
| Database  | MongoDB Atlas      | Cloud database                                                                           |

## Key Features

### 1. Authentication & User Management

- User registration and login.
- Secure password hashing using bcrypt.
- JWT-based authentication.
- Protected application routes and API endpoints.
- User profile management.
- Password change functionality.
- User-specific data isolation.

### 2. LinkVault — Bookmark Management

- Save, edit and delete bookmarks.
- Organise links into custom collections.
- Categories, tags and favourites.
- Search, filtering and sorting.
- Collection management.
- Collection cover image uploads.
- Share collections with other users.
- Manage sharing permissions and revoke access.

### 3. ShortLink — URL Shortening

- Generate unique shortened URLs.
- Create custom aliases.
- Edit and delete shortened URLs.
- Enable or disable short links.
- Pause and resume links.
- Optional expiration dates.
- Password-protected short links.
- Maximum-click restrictions.
- Automatic HTTP 302 redirection.

### 4. QR Code Studio

- Generate QR codes for shortened URLs.
- Live QR code preview.
- Custom colours and styling.
- Square, rounded and dot patterns.
- Optional centre logo.
- Contrast and logo-size warnings.
- Download QR codes in PNG and SVG formats.

### 5. Advanced Analytics

- Dashboard statistics and performance summaries.
- Date presets and custom date ranges.
- Daily, weekday and hourly click trends.
- Analytics comparisons.
- Device, browser and operating-system breakdowns.
- Traffic source breakdowns.
- QR, direct and unknown traffic classification.
- Individual short-link analytics.
- Most-clicked links and recent activity.
- CSV and PDF analytics exports.

Analytics use stored click records. The application avoids storing raw IP addresses, visitor identities and geographic visitor information.

### 6. Data Export & Sharing

- Export link information.
- Excel and PDF exports.
- CSV analytics exports.
- Share shortened URLs.
- Share collections with other users.

## Technology Stack

| Layer              | Technologies                         |
| ------------------ | ------------------------------------ |
| Frontend           | React 19, Vite, JavaScript, CSS      |
| UI & Visualisation | Lucide React, Recharts               |
| Backend            | Node.js, Express.js                  |
| Database           | MongoDB, Mongoose                    |
| Authentication     | JSON Web Tokens, bcrypt              |
| File Storage       | MongoDB GridFS                       |
| Testing            | Backend and frontend automated tests |
| Deployment         | Render                               |
| Database Hosting   | MongoDB Atlas                        |
| Version Control    | Git and GitHub                       |

## System Architecture

LinkNest follows a three-tier client-server-database architecture.

```text
+--------------------------+
|      Presentation Tier   |
|                          |
|       React + Vite       |
|       Frontend UI        |
+------------+-------------+
             |
             | HTTPS / JSON
             | JWT Authentication
             |
+------------v-------------+
|     Application Tier     |
|                          |
|      Node.js + Express   |
|                          |
| Authentication           |
| Link Management          |
| Collections              |
| URL Shortening           |
| Redirection              |
| Analytics                |
+------------+-------------+
             |
             | Mongoose ODM
             |
+------------v-------------+
|        Data Tier         |
|                          |
|       MongoDB Atlas      |
|                          |
| Users                    |
| Links                    |
| Collections              |
| Short URLs               |
| Click Records            |
| GridFS Files             |
+--------------------------+
```

### Architecture Description

**Presentation Tier — Frontend**

The React application provides the user interface, authentication screens, dashboard, link management, collections, QR code studio and analytics.

**Application Tier — Backend**

The Express API handles authentication, business logic, CRUD operations, URL shortening, redirects, sharing and analytics.

**Data Tier — Database**

MongoDB stores user accounts, saved links, collections, shortened URLs and click records. GridFS is used for collection cover images.

## Project Structure

```text
LinkNest/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── tests/
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── styles/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## Database Models

| Model      | Purpose                                            |
| ---------- | -------------------------------------------------- |
| User       | Stores user account and authentication information |
| Link       | Stores saved bookmarks and their metadata          |
| Collection | Organises bookmarks and sharing information        |
| ShortUrl   | Stores shortened URLs and configuration            |
| Click      | Stores click activity for analytics                |

## API Overview

All API routes use the `/api` prefix unless otherwise specified.

| Method | Endpoint             | Purpose                       |
| ------ | -------------------- | ----------------------------- |
| GET    | `/api/health`        | Backend and database health   |
| POST   | `/api/auth/register` | Register a user               |
| POST   | `/api/auth/login`    | Authenticate a user           |
| GET    | `/api/auth/me`       | Get authenticated user        |
| GET    | `/api/links`         | Retrieve saved links          |
| POST   | `/api/links`         | Create a saved link           |
| PUT    | `/api/links/:id`     | Update a saved link           |
| DELETE | `/api/links/:id`     | Delete a saved link           |
| GET    | `/api/collections`   | Retrieve collections          |
| POST   | `/api/collections`   | Create a collection           |
| GET    | `/api/shorturls`     | Retrieve shortened URLs       |
| POST   | `/api/shorturls`     | Create a shortened URL        |
| GET    | `/api/analytics`     | Retrieve analytics            |
| GET    | `/:shortCode`        | Public short-link redirection |

Additional endpoints support profile management, collection sharing, QR-related data, exports, click analytics and short-link controls.

## Local Installation & Setup

### Prerequisites

- Node.js and npm.
- MongoDB Community Server or MongoDB Atlas.
- Git.
- Visual Studio Code (recommended).

### 1. Clone the Repository

```bash
git clone https://github.com/kannappan456/LinkNest.git
cd LinkNest
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory.

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/linknest
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
BASE_URL=http://localhost:5000
```

Start the backend:

```bash
npm run dev
```

### 3. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` directory.

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open the application:

```text
http://localhost:5173
```

## Testing

The project includes automated backend and frontend tests.

Run backend tests:

```bash
cd backend
npm test
```

Run frontend tests:

```bash
cd frontend
npm test
```

Build the frontend for production:

```bash
cd frontend
npm run build
```

## Production Deployment

LinkNest is deployed using Render and MongoDB Atlas.

### Backend Deployment

- Platform: Render Web Service.
- Root Directory: `backend`.
- Build Command: `npm install`.
- Start Command: `npm start`.

Backend environment variables:

```env
NODE_ENV=production
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_production_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=https://linknest-frontend.onrender.com
BASE_URL=https://linknest-backend-ccnk.onrender.com
```

Render automatically provides the production port.

### Frontend Deployment

- Platform: Render Static Site.
- Root Directory: `frontend`.
- Build Command: `npm install && npm run build`.
- Publish Directory: `dist`.

Frontend environment variable:

```env
VITE_API_URL=https://linknest-backend-ccnk.onrender.com/api
```

The frontend communicates with the deployed backend through this API URL.

**Security:** Never commit real `.env` files, database passwords, JWT secrets or other credentials to GitHub. Use Render environment variables for production configuration.

## Future Enhancements

- Additional analytics and reporting capabilities.
- Further UI and accessibility improvements.
- Additional sharing and collaboration features.
- Performance and scalability improvements.

## Project Information

**Project Name:** LinkNest — Smart Link Management & URL Shortening Platform

**Repository:** [kannappan456/LinkNest](https://github.com/kannappan456/LinkNest)

**Live Application:** [Open LinkNest](https://linknest-frontend.onrender.com)

**Backend:** [LinkNest API](https://linknest-backend-ccnk.onrender.com)

---

\<p align="center">   Built with React, Node.js, Express and MongoDB. \</p>
