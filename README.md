# University ERP

A full-stack University ERP for the existing `UniversityERP` SQL Server database. The application covers four functional areas on one shared database and one shared API:

1. **Admissions** — applications, status workflow, admission documents, and student creation.
2. **Student Management** — students, courses, registrations, and academic records.
3. **Examination Management** — exams, exam entries, results/grades, invigilators, and assignments.
4. **Assets & Facilities** — rooms, equipment, and room allocations.

The dashboard is driven entirely by live SQL Server queries (counts, status distribution, students per course, equipment availability, exams by month, and latest records). It contains no hardcoded statistics.

## Tech stack

| Layer    | Technology |
| -------- | ---------- |
| Frontend | React 19, Vite 6, React Router 7, TanStack Query 5, Recharts 3, Lucide icons |
| Backend  | Node.js, Express 4, Zod validation, `mssql` + `msnodesqlv8` |
| Database | Microsoft SQL Server, existing `UniversityERP` database (14 tables) |

The backend uses **Windows integrated authentication** through an ODBC connection string. SQL Server TCP/IP does **not** need to be enabled because `msnodesqlv8` uses the native ODBC client.

## Prerequisites

- Node.js 18+ (tested with Node 26) and npm.
- SQL Server with the existing `UniversityERP` database restored/attached.
- **ODBC Driver 17 for SQL Server** installed on the machine running the backend.
- A Windows account with access to the database (the current Windows login is used).

## Setup

```powershell
# From the repository root
npm install

# Configure the backend (already present in this workspace)
# server/.env
#   PORT=5000
#   DB_CONNECTION_STRING=Driver={ODBC Driver 17 for SQL Server};Server=localhost;Database=UniversityERP;Trusted_Connection=Yes;TrustServerCertificate=Yes;
#   CLIENT_ORIGIN=http://localhost:5173

# Run backend (http://localhost:5000) and frontend (http://localhost:5173) together
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` to the backend on port 5000.

### Production build

```powershell
npm run build      # builds the client into client/dist
npm start          # starts the Express server (serves the API)
```

## npm scripts

| Script | Description |
| ------ | ----------- |
| `npm run dev` | Start the API and Vite dev server concurrently. |
| `npm run build` | Build the frontend. |
| `npm start` | Start the API server. |
| `npm run seed` | Insert an optional demo dataset (skipped when applications/students/courses already exist). |
| `npm run reset -- --yes` | Delete **all** data and reset identity counters. Development only. |
| `npm run smoke` | Run API smoke checks against a running backend (health, lists, dashboard, validation, create/delete). |

The seed script inserts a small, clearly named demo dataset (6 applications, 3 students, 5 courses, 9 registrations, 4 exams with results/grades and academic records, 4 invigilators with assignments, 4 rooms, 7 equipment items, and 4 room allocations). Run `npm run reset -- --yes` to return to an empty database.

## Database rules enforced by the application

The existing schema in `D:\Erp\erppp.sql` is the single source of truth. No tables, columns, constraints, or relationships were added or changed.

- **One student per application:** students can only be created from an `Approved` application; `Student.application_id` is unique.
- **Statuses:** `Submitted`, `Under Review`, `Approved`, `Rejected`.
- **Room types:** `Classroom`, `Laboratory`, `Lecture Hall`, `Exam Hall`.
- **Equipment statuses:** `Available`, `In Use`, `Maintenance`, `Out of Service` (database default is `Available`).
- **Grades:** calculated from the score — A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F below 60. Scores must be between 0 and 100.
- **Academic records:** one per exam result, created/updated/deleted in the same transaction as the result.
- **Deletions:** records with dependent data are protected. For example, an application cannot be deleted while it has a student; a course cannot be deleted while it has registrations or exams; a student cannot be deleted while registrations, entries/results, or academic records exist.
- **Warnings (non-blocking):**
  - Adding a student to an exam when the student is not registered in the exam's course.
  - Allocating rooms when their total capacity is below the exam's entry count.

Exam entries, results, and allocation data are created inside transactions so multi-record operations stay consistent.

## Cross-module workflow

```
Application (Submitted → Under Review → Approved)
  └─ Create student (only when Approved)
       └─ Register student in courses
            └─ Create exam for the course
                 ├─ Add exam entries
                 │    └─ Record result (score → automatic grade)
                 │         └─ Academic record created automatically
                 ├─ Assign invigilators
                 └─ Allocate rooms (capacity checked against entries)
```

Because every module uses the same API and database, changes appear everywhere: approving an application unlocks student creation, recording a result creates the academic record and updates the dashboard, and allocating a room updates the room, the exam, and the allocations list.

## Project structure

```
UniversityERP/
├─ client/                    React + Vite frontend
│  ├─ src/
│  │  ├─ api/                 fetch client, endpoints, query keys
│  │  ├─ components/          UI kit, forms, layout, charts, toasts
│  │  ├─ hooks/               debounce hook
│  │  ├─ pages/               admissions, students, examinations, assets
│  │  ├─ styles/              tokens, global, layout, components
│  │  └─ utils/               formatting and constants
│  └─ vite.config.js          port 5173, /api proxy to 5000
├─ server/                    Express API
│  ├─ scripts/                seed.js, reset.js, smoke-test.js
│  └─ src/
│     ├─ config/              environment and constants
│     ├─ db/                  SQL Server pool and helpers
│     ├─ middleware/          error handling
│     ├─ modules/             dashboard, admissions, students, examinations, assets
│     └─ utils/               pagination, sorting, grading, SQL error mapping
└─ package.json               workspace scripts
```

## API overview

All list endpoints support `page`, `pageSize`, `search`, `sortBy`, and `sortDir`, plus module-specific filters. List responses use `{ data, meta: { page, pageSize, total, totalPages } }`; detail responses use `{ data }`.

| Module | Endpoints |
| ------ | --------- |
| Dashboard | `GET /api/dashboard` |
| Admissions | `/api/applications`, `/api/admission-documents` (plus `POST /api/applications/:id/status` and `POST /api/applications/:id/student`) |
| Students | `/api/students`, `/api/courses`, `/api/course-registrations`, `/api/academic-records` |
| Examinations | `/api/exams`, `/api/exam-entries`, `/api/exam-results`, `/api/invigilators`, `/api/exam-invigilators` |
| Assets | `/api/rooms`, `/api/equipment`, `/api/room-allocations` |
| Health | `GET /api/health` |

Mutation responses may include a `warning` message (exam entry without course registration, insufficient room capacity); the UI displays it as a warning toast.

## Notes and limitations

- No authentication/authorization in this version.
- The schema has no timestamp columns, so "latest" dashboard sections use descending IDs rather than true activity time.
- Admission documents store metadata only (`doc_type`); the schema has no file/attachment columns.
- Academic records represent one exam result each, not a course-level aggregate.
- Rooms have no name/number column, so they are labeled `Room #ID — type, capacity`.
