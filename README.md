# Student Records

A full-stack Student Record Management System built with **React (Vite + TypeScript)**, **Node.js + Express.js REST API**, and a **built-in persistent JSON file database** (`data/students.json`). No Docker, local SQL Server, MongoDB URI, or `CORS_ORIGIN` configuration is required.

## Folder Structure

```text
├── data/
│   └── students.json           # Auto-created persistent JSON database (18 sample records on first boot)
├── server/
│   ├── data/sampleStudents.ts  # 18 sample Indian engineering student records
│   ├── routes/students.ts      # REST CRUD, stats, export & bulk import routes
│   ├── store/studentStore.ts   # Atomic persistent JSON database store with write queue
│   ├── utils/validation.ts     # Zod schemas & formula-safe CSV formatter
│   ├── index.ts                # Express server + Vite dev / dist static serving
│   └── seed.ts                 # Standalone seed script (npm run seed)
├── src/
│   ├── components/             # Modular UI components (Table, Modals, Stats, JSON studio)
│   ├── lib/api.ts              # Typed REST API client
│   ├── types/student.ts        # Shared TypeScript types & constants
│   ├── App.tsx                 # Main workspace shell
│   └── index.css               # Tailwind v4 design tokens
├── .env.example                # Optional PORT configuration (default 10000 in prod)
└── package.json                # Single-command workflow scripts
```

## VS Code Local Setup

1. Install **Node.js 20 LTS+**.
2. Open this folder in **VS Code**, open the integrated terminal, and run:
   ```bash
   npm install
   npm run build
   npm start
   ```
3. Open **http://localhost:10000** in your browser.
   - `data/students.json` is automatically created and seeded with 18 Indian engineering student records on first startup.
   - To re-upsert the 18 sample records at any time without removing custom records, run:
     ```bash
     npm run seed
     ```
   - For live development, run `npm run dev`.

## REST API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Checks JSON database status and record count | `200`, `503` |
| `GET` | `/api/students` | List records with `?search=&department=&status=&sortBy=&sortOrder=&page=&limit=` | `200` |
| `GET` | `/api/students/stats` | Summary metrics (total, avg CGPA, avg attendance, dept counts) | `200` |
| `GET` | `/api/students/export` | Download filtered records (`?format=json` or `?format=csv`) | `200` |
| `GET` | `/api/students/sample` | Read-only sample seed payload | `200` |
| `POST` | `/api/students/import` | Bulk JSON import (`{ mode: "skip" \| "upsert", records: [...] }`) | `200`, `400` |
| `GET` | `/api/students/:id` | Get a single student record by ID | `200`, `400`, `404` |
| `POST` | `/api/students` | Create a new student record | `201`, `400`, `409` |
| `PUT` | `/api/students/:id` | Update an existing student record | `200`, `400`, `404`, `409` |
| `DELETE` | `/api/students/:id` | Delete a student record | `200`, `400`, `404` |

## Practical Viva `curl` Examples

### 1. Check Health
```bash
curl -i http://localhost:10000/api/health
```

### 2. List Students (Filtered & Paginated)
```bash
curl "http://localhost:10000/api/students?department=CSE&status=Active&page=1&limit=5"
```

### 3. Create Student (JSON Payload)
```bash
curl -X POST http://localhost:10000/api/students \
  -H "Content-Type: application/json" \
  -d '{
    "rollNumber": "0822CS241099",
    "fullName": "Riya Deshpande",
    "email": "riya.deshpande@college.edu.in",
    "department": "CSE",
    "semester": 4,
    "cgpa": 9.12,
    "attendance": 94.5,
    "status": "Active"
  }'
```

### 4. Update Student
```bash
curl -X PUT http://localhost:10000/api/students/<STUDENT_ID> \
  -H "Content-Type: application/json" \
  -d '{
    "rollNumber": "0822CS241099",
    "fullName": "Riya Deshpande",
    "email": "riya.deshpande@college.edu.in",
    "department": "CSE",
    "semester": 5,
    "cgpa": 9.25,
    "attendance": 96.0,
    "status": "Active"
  }'
```

### 5. Delete Student
```bash
curl -X DELETE http://localhost:10000/api/students/<STUDENT_ID>
```

## Validation & Safety
- All incoming fields are validated with **Zod** before writing to disk.
- Duplicate roll numbers return `409 Conflict`, invalid IDs return `400 Bad Request`, and missing records return `404 Not Found`.
- Disk writes use a serialized queue with atomic temp-file renames so concurrent requests cannot corrupt `data/students.json`.
- CSV exports neutralize leading spreadsheet formula characters (`=`, `+`, `-`, `@`).
