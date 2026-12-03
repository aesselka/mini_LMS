# CapyClass (Mini-LMS)

- **Lecture time:** Thursday, 16:00–19:00
- **Group number and name:** 6 — Mini-LMS
- **Team number:** Team 6
- **Project name:** CapyClass (Mini-LMS)

## Team Members & Contributions

| Student ID | GitHub Username | My Contribution |
|---|---|---|
| 24B031625 | [@almasayana](https://github.com/almasayana) | Backend: authentication, RBAC permissions, token invalidation, rate limiting (throttling) |
| 24B031710 | [@aesselka](https://github.com/aesselka) | Database + Backend: courses and enrollments REST API, prerequisites, waitlist, course emails |
| 24B031922 | [@queekoo](https://github.com/queekoo) | Frontend: login, registration, multi-language (EN/RU/KZ), Capy assistant, UI/UX redesign |
| 24B030307 | [@raniya999](https://github.com/raniya999) | Frontend: course catalog, my courses (homework list, deadline calendar), grade simulator, user profiles |
| 24B031724 | [@Karshyga07](https://github.com/Karshyga07) | Admin panel, grades, and notifications |

---

## What the System Does

**CapyClass (Mini-LMS)** is a web-based learning management system that connects students, teachers, and administrators in one place with support for three languages (**EN / RU / KZ**):
- **Students** can browse and search the course catalog, enroll in courses (with automatic checks for seat limits, duplicate enrollments, and prerequisites, plus a waitlist with auto-enrollment), view grades and transcripts, and simulate final scores.
- **Teachers** can create courses, lessons, and assignments, and enter midterm and final scores with automatic total score and letter grade calculation.
- **Administrators** can manage users, search and filter records, export users to CSV, and view system statistics.

---

## Demo Components Status

| Component | Status | What is Done |
|---|---|---|
| **5+ Functions** | **Works** | 1. Register, log in, reset password by email<br>2. Course catalog and enrollment with seat limit, prerequisites, and waitlist<br>3. Teacher cabinet: create courses, lessons, assignments<br>4. Scores, grades, transcript, and final grade simulator<br>5. Notifications and emails<br>6. Achievements and Capy assistant |
| **Multi-language** | **Works** | English, Russian, and Kazakh (`EN / RU / KZ`). Switch in the header; the choice is saved in the browser |
| **Search** | **Works** | Live search in the catalog by course title, code, or teacher name (`?search=`); quick search (`Ctrl+K`) for pages and actions; search in the admin panel |
| **Admin Panel** | **Works** | Django admin: users, courses, enrollments, lessons, assignments, submissions, notifications with filters and search; export users to CSV; admin profile with system statistics |

---

## How to Run the Project

### Tools Needed
- Python 3.13+
- Node.js 20 or newer (`npm`)
- Git

### 1. Backend Setup (Terminal 1)
```bash
git clone https://github.com/aesselka/mini_LMS.git
cd mini_LMS/backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_lms
python manage.py runserver
```
Backend runs at http://127.0.0.1:8000 (Django Admin panel: http://127.0.0.1:8000/admin)

### 2. Frontend Setup (Terminal 2)
```bash
cd mini_LMS/frontend
npm install
npm start
```
Frontend opens at http://localhost:4200
