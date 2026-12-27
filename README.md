# ShikshaSetu — School Management & Administration Portal

**ShikshaSetu** is a complete, database-driven, bilingual (English & Hindi) full-stack MERN school management portal with an integrated Website CMS, Online Examination System, Admission Management, Digital Student Profiles, Attendance Analytics, Notices, Calendar, and Transfer Certificates for **Classes 9, 10, 11, and 12**.

---

## Core Modules

- **Dynamic Public Website & White + Orange Design System**: Every text block, hero banner, Principal profile, faculty card, facility, gallery photo, achievement, notice, navigation link, footer column, and contact setting is served live from MongoDB via `/api/cms/public`.
- **Headmaster Website Management (CMS)**: 14-section CMS inside the Super Admin dashboard with image upload/replacement (JPG, PNG, WebP, PDF with MIME & magic-byte validation).
- **Complete Bilingual i18n (`react-i18next`)**: Live English/Hindi switching on the public site and every dashboard without page redirects; persists to `localStorage` and user preferences (`PATCH /api/auth/preferences`).
- **Role-Based Access Control (Server-Side Enforced)**:
  - **Headmaster / Super Admin**: Full ERP + Website CMS + faculty account creation + online exam & result publication.
  - **Faculty / Teacher**: Scoped to assigned classes, sections, and subjects; forced password change on first login.
  - **Parent / Guardian**: Online admissions, application tracking, linked child profile, attendance, upcoming exams & published PDF report cards.
  - **Student**: Personal profile, attendance, timed online examinations, published results & PDF downloads.
- **Online Examination & Test Portal**: MCQ, True/False, Short Answer, Descriptive questions; server-enforced timer & availability window; answer-key stripping; auto-save & auto-submit; automatic objective grading + manual descriptive grading; result privacy before publication; live homepage announcements for upcoming tests and declared results (aggregate metadata only).
- **Authentication & Email Security**: `bcryptjs` password hashing, JWT access + rotating HttpOnly refresh cookies, 72-hour expiring temporary passwords with mandatory first-login change, single-use 30-min SHA-256 hashed password reset tokens, and honest Nodemailer SMTP status reporting.
- **Private Document Storage & ERP**: Admission documents stored under `backend/uploads/private/` (never exposed via `express.static`), streamed strictly after JWT + RBAC + ownership checks.

---

## Local Development Setup

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Seed database (ERP + CMS + Online Examinations) — development only
npm run seed
node backend/src/seeds/seedCms.js
node backend/src/seeds/seedExamsAndClean.js

# 4. Run servers
npm run dev:backend   # http://localhost:5000
npm run dev:frontend  # http://localhost:5173
```

### Development Seed Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| Headmaster (Super Admin) | `headmaster@shikshasetu.edu` | `Admin@1234` |
| Faculty (Class 9A / 10A) | `anita.verma@shikshasetu.edu` | `Teacher@1234` |
| Parent / Guardian | `parent1@shikshasetu.edu` | `Parent@1234` |
| Student | `student1@shikshasetu.edu` | `Student@1234` |

---

## Environment Variables (`backend/.env`)

- `PORT` (default `5000`)
- `NODE_ENV` (`development` | `production`)
- `MONGODB_URI` (MongoDB Atlas or self-hosted URI)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (strong random 64-char hex strings)
- `CORS_ORIGIN` (comma-separated frontend domain(s))
- `MAX_FILE_SIZE_MB` (default `5`)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (required for faculty invite & password reset email delivery)
- `S3_BUCKET`, `S3_REGION` (optional cloud storage configuration)

---

## Testing & Production Build

```bash
# Backend integration, RBAC, privacy & online-exam security tests
npm run test:backend

# Frontend TypeScript check & Vite production build
npm run build:frontend
```

---

## Production Deployment

### Backend (`backend/Dockerfile` or Node Host)
- Deploy `backend/` to Render, Railway, Fly.io, AWS ECS, or a Docker VPS using `backend/Dockerfile`.
- Configure persistent volumes for `uploads/private` and `uploads/cms` (or attach S3/Cloudinary storage).
- Set all production secrets (`MONGODB_URI`, `JWT_*`, `SMTP_*`, `CORS_ORIGIN`) via platform environment variables — never commit `.env`.
- Schedule daily `mongodump` backups and encrypted storage snapshots.

### Frontend (`frontend/vercel.json`)
- Deploy `frontend/` to Vercel, Netlify, or Nginx with build command `npm run build` and output directory `dist`.
- Set `VITE_API_URL=https://api.your-school-domain.com/api`.
- `frontend/vercel.json` provides SPA route fallback for React Router.
