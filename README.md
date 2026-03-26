# 🎓 UniSIS — Student Information System

A full-stack web application for managing university students, courses, attendance, and grades.

---

## 📁 Project Structure

```
sis/
├── backend/
│   ├── server.js          ← Express server entry point
│   ├── db.js              ← SQLite database + seed data
│   ├── middleware.js       ← JWT auth middleware
│   ├── package.json
│   └── routes/
│       ├── auth.js         ← Login / Register
│       ├── students.js     ← Student CRUD
│       ├── courses.js      ← Course CRUD
│       ├── attendance.js   ← Mark & view attendance
│       ├── grades.js       ← Enter & view grades
│       └── dashboard.js    ← Analytics & stats
└── frontend/
    └── public/
        └── index.html      ← Full SPA frontend
```

---

## 🚀 Quick Start

### 1. Install Backend Dependencies

```bash
cd sis/backend
npm install
```

### 2. Start the Backend Server

```bash
node server.js
```

Server starts at: **http://localhost:5000**

### 3. Open the Frontend

Open `frontend/public/index.html` in your browser, OR visit **http://localhost:5000** (the backend serves it automatically).

---

## 🔐 Default Login

| Username | Password |
|----------|----------|
| `admin`  | `admin123` |

---

## ✨ Features

### Dashboard
- Live statistics: total students, courses, departments
- Average attendance percentage
- Students by department (Doughnut chart)
- Students by year (Bar chart)
- Grade distribution chart
- Top performers leaderboard
- Recently enrolled students

### Students
- Add / Edit / Delete students
- Fields: Roll No, Name, Email, Phone, DOB, Gender, Department, Year, Semester, Address, Guardian info
- Filter by Department, Year
- Search by name, roll no, email

### Courses
- Add / Edit / Delete courses
- Code, Name, Department, Credits, Year, Semester, Instructor
- Filter by Department

### Attendance
- Select course + date → mark attendance
- Mark All Present / All Absent
- Per-student Present/Absent toggle
- Summary view with % and progress bars
- Color-coded: Green (≥75%), Amber (≥50%), Red (<50%)

### Grades & Results
- Enter Internal (20%), Midterm (30%), Final (50%) marks
- Auto-calculated total and letter grade
- Grade scale: O, A+, A, B+, B, C, F
- Filter by course, semester, academic year

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login |
| GET | `/api/students` | List students |
| POST | `/api/students` | Add student |
| PUT | `/api/students/:id` | Update student |
| DELETE | `/api/students/:id` | Delete student |
| GET | `/api/courses` | List courses |
| POST | `/api/courses` | Add course |
| GET | `/api/attendance` | Get attendance |
| GET | `/api/attendance/summary` | Attendance summary |
| POST | `/api/attendance` | Mark attendance |
| GET | `/api/grades` | Get grades |
| POST | `/api/grades` | Save grade |
| GET | `/api/dashboard/stats` | Dashboard stats |

---

## 🛠 Tech Stack

- **Backend**: Node.js + Express.js
- **Database**: SQLite (via better-sqlite3) — no setup needed
- **Auth**: JWT (JSON Web Tokens) + bcrypt
- **Frontend**: Vanilla HTML/CSS/JS (Single Page Application)
- **Charts**: Chart.js

---

## 📦 Dependencies

```json
{
  "express": "HTTP server",
  "cors": "Cross-origin requests",
  "bcryptjs": "Password hashing",
  "jsonwebtoken": "JWT auth",
  "better-sqlite3": "SQLite database",
  "uuid": "Unique IDs"
}
```
