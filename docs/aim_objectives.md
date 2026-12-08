# Aim and Objectives

## Problem

Students and teachers need a centralized platform to manage course enrollment, academic performance, and learning activities. Today these tasks are spread across paper lists, chats, and spreadsheets. Students do not know whether a course is full or requires another course first, and teachers calculate total scores by hand, which takes time and causes mistakes. Existing LMS platforms such as Moodle and Canvas can be complex to navigate and configure for smaller educational institutions.

## Aim

To develop a secure, multilingual web-based learning management system that supports three user roles (student, teacher, administrator) and at least six core functions, simplifying course enrollment, academic performance tracking, and educational administration.

## Objectives

| # | Objective | How we check it |
|---|---|---|
| 1 | **Database schema.** Define 9 linked tables (users, courses, course prerequisites, enrollments, waitlists, lessons, assignments, submissions, notifications) with primary and foreign keys. | ER diagram ([er-diagram.md](er-diagram.md)) and Django models |
| 2 | **Enrollment and API logic.** Implement secured REST endpoints (token authentication) for 3 roles: seat limits, prerequisite checks, waitlist promotion and grading. | Enroll in a full course: the student goes to the waitlist; a free seat gives automatic enrollment; a teacher puts scores and the grade is calculated |
| 3 | **User interface and search.** Provide EN/RU/KZ translation, search across several data types (courses, teachers, pages) and 6+ working functions. | Language switcher in the header (422 translation keys in each language); catalog search and Ctrl+K search |
| 4 | **Admin and verification.** Support create, read, update and delete in Django Admin with role checks, and verify the flows with automated backend tests. | `/admin` as admin; student and teacher cannot open it; backend tests in `backend/courses/tests.py` and `backend/accounts/tests.py` |

## Users

- **Student** — searches and enrolls in courses, submits assignments, sees grades and GPA.
- **Teacher** — manages own courses, lessons and assignments, puts scores.
- **Administrator** — manages users and data, sees statistics.
