# AI usage

Each team member describes their own AI use below (student ID only, no names).

## Student 24B030307 (GitHub: raniya999)

**AI tool used:** Claude (Anthropic), chat interface.

| Task | What the AI gave me | What I checked or changed |
|---|---|---|
| Backend endpoints `GET /api/my-assignments/` and `GET /api/teacher/courses/` (`backend/courses/views.py`, `urls.py`) | A first version of both view functions and the two URL lines, based on the existing models (`Assignment`, `Submission`, `Enrollment`) that I pasted into the chat | Ran `python manage.py check`. Created test assignments and submissions in the Django admin. Opened the page as a student and as a teacher and checked the response in the browser Network tab (status 200, correct data). Compared my diff with the original file: restored 14 comment lines from other team members that disappeared when I pasted the code, so only my block and one import line changed |
| Deadline calendar component (`frontend/src/app/components/deadline-calendar/`) | A standalone Angular component with a month grid, colored marks (done / overdue) and month navigation | Fixed the wrong import path (`courses` instead of our real folder `catalog`). Tested month navigation, today's highlight, and the marks for submitted, graded and overdue work with test data |
| Homework list and teacher view in My courses (`my-courses.ts`, `my-courses.html`, `course.ts`, `course-service.ts`, `session.ts`) | Template code for the new blocks and the new service methods | Kept the old student logic unchanged, checked that the page still works for both roles, and checked the empty state (no assignments) |
| Translations EN / RU / KZ | Translation text and a Python script that adds keys to the three JSON files | The first run rewrote the three files (about 75 changed lines per file) and my keys `teacher.*` clashed with existing keys of the teacher cabinet. I reverted the files, renamed my keys to `teacherCourses.*`, and re-ran an append-only script. Final diff: 40 added lines and 1 changed line per file. Checked the three languages in the browser |
| Git help (rebase, pull request, merge conflict in `en.json`, `ru.json`, `kz.json`, `my-courses.html`) | Step-by-step commands | Ran the commands myself, read every conflict, and tested the page again after the merge |

**What I did not use AI for:** deciding what features to build (my own list: teacher view of courses, homework with points, deadline calendar, filters), testing, and writing commit messages.

**Honest note:** the AI sometimes gave wrong details about our project (for example the folder name `courses` instead of `catalog`, and a translation script that overwrote existing files). I found these by running the code and reading `git diff`, not by trusting the answer.

---

## Student 24B031625 (GitHub: almasayana)

**AI tool used:** Google Gemini

| Task | What the AI gave me | What I checked or changed |
|---|---|---|
| Role protection & server-side token invalidation (`backend/accounts/serializers.py`, `views.py`, `urls.py`) | Explanation of privilege escalation and token lifecycle, plus examples of `read_only_fields = ('role',)` in `RegisterSerializer` and `auth_token.delete()` in `LogoutView` | Verified in Postman that passing `"role": "admin"` during registration still creates a `"student"` account, and that calling any protected endpoint with a deleted token after `POST /api/auth/logout/` immediately returns `401 Unauthorized` |
| RBAC permission for the What-if grade simulator (`backend/accounts/permissions.py`, `courses/views.py`) | Template for the custom `IsStudent` permission class and clarification on `401` vs `403` status codes | Bound the `my-standing` query strictly to `request.user` (preventing IDOR) and tested in Postman that `teacher` and `admin` tokens receive `403 Forbidden` |
| API rate limiting / throttling (`backend/config/settings.py`, `accounts/views.py`) | `ScopedRateThrottle` configuration example from DRF and explanation of how in-memory cache windows work | Selected and adjusted specific rate limits (`5/min` for `login`, `3/min` for `register` and `password_reset`) to balance student UX and brute-force/spam protection; manually tested in Postman that the 6th login request within a minute returns `429 Too Many Requests` |
| Security unit tests (`backend/accounts/tests.py`) | Initial `APITestCase` structure for testing rate-limit responses | Adapted the test cases to our project's URLs and custom `User` model, ran `python manage.py test accounts`, and verified all tests pass (`OK`) |


**What I did not use AI for:** choosing which security vulnerabilities to address for our endpoints, selecting the throttle thresholds, manual Postman testing, and verifying the final pull requests.

**Honest note:** AI explanations sometimes used generic URL paths or extra config snippets that did not match our repository layout. I checked every file path against our codebase, ran the test suite locally, and reviewed `git diff` before pushing any commits.

## Student 24B031710 (GitHub: aesselka)

**AI tool used:** Claude Code (Anthropic) in the Claude desktop app, working with my local copy of the repository.

| Task | What the AI gave me | What I checked or changed |
|---|---|---|
| Courses and enrollments API, grades, transcript, seat limit (`backend/courses/views.py`, `serializers.py`, `models.py`; PR #1, #6, #11, #14) | First versions of the viewsets, serializers and the search filter, based on our models | Read every line and asked for simpler code where it was too complex. Ran the tests and checked each endpoint as student, teacher and admin. Checked that a student cannot enroll twice and cannot see other students' data |
| Course prerequisites and waitlist with auto-enroll (`models.py`, `serializers.py`, `views.py`, migrations `0006`, `0007`; PR #23) | The `Waitlist` model, `promote_from_waitlist()`, the prerequisite check and a merge migration for the migration conflict | Checked that `python manage.py migrate` works on a clean database for the whole team. Tested in the browser: enrolling in CS201 without passing CS101 gives an error, a full course puts the student in the queue, and when a seat is free the first student is enrolled and gets a notification |
| Emails for registration, enrollment and waitlist (`backend/courses/emails.py`, `signals.py`; PR #28) | A helper for sending emails, HTML email template, a Django signal for the welcome email | The first idea was to change the registration view, but that file belongs to a teammate, so I chose a signal inside my own app. Tested with my real Gmail account. Checked that an email error does not break enrollment and that HTML in a course title is escaped |
| Course API fields `missing_prerequisites` and `my_waitlist_position` (`serializers.py`) | The two serializer fields | Made sure they use the same `has_passed()` check as enrollment, so the page and the API always agree. Checked teacher / admin get `[]` and `null` |
| Tests (`backend/courses/tests.py`) | Test cases, including email tests with `mail.outbox` | Ran `python manage.py test` after every change (78 tests, OK). Checked that tests also cover the failing cases (full course, missing prerequisite, no email when enrollment fails) |
| Diagrams in `docs/` (use-case, ER, architecture) | Drawings based on our models | Compared every table, primary key and foreign key in the ER diagram with `models.py` |

**What I did not use AI for:** choosing which features to build for my part, deciding to change only files in `backend/courses/`, manual testing in the browser and with my own Gmail, and making commits and pull requests.

**Honest note:** the AI sometimes suggested changing files that belong to other team members (for example the registration view). I did not accept these changes and kept my work inside `backend/courses/`. Emails are still sent during the request, which can make enrollment slower; this is in our plan to fix.

---

## Student 24B031922 (GitHub: queekoo)

**AI tool used:** Claude (Anthropic), chat interface.

| Task | What the AI gave me | What I checked or changed |
|---|---|---|
| Login, registration, password reset, EN/RU/KZ translations (`frontend/src/app/pages/`, `public/i18n/`) | First versions of the pages and the translation keys | Checked every page in the three languages in the browser |
| Password reset emails (`backend/config/resend_backend.py`, `settings.py`) | An email backend for Resend | Sent a real reset email to myself. The API key is only in an environment variable, not in the code |
| Teacher cabinet, profile editing, Capy assistant (`pages/teacher-*`, `pages/profile-edit/`, `components/assistant/`) | Angular components and styles | Tested as a student and as a teacher in the browser, light and dark theme |
| Landing page and logo (`pages/landing/`, `components/logo/`) | Several design mockups, then the code for the one I chose | I chose the design and asked for changes many times. Checked the page in the browser |
| Git help (branches, merge conflicts) | Commands | Ran them myself and checked `git status` before every commit |

**What I did not use AI for:** choosing the design and features, testing in the browser, and making pull requests.

**Honest note:** sometimes the AI code had style conflicts with our global CSS or broke an existing route. I found these by testing the pages and fixed them.
### Student 24B031726 (GitHub: Karshyga07)

AI tool used: Gemini, chat interface.

| Task | What the AI gave me | What I checked or changed |
| :--- | :--- | :--- |
| Django admin setup and local checks (`backend/courses/admin.py`) | Admin configuration examples and local server/migration commands | Checked `admin.py`, ran migrations and `runserver`, verified `/admin/` access locally |
| User permissions and GitHub account access | Commands to check/update user flags and steps to switch Git/GitHub credentials | Verified account access and worked on account/auth setup for `aesselka/mini_LMS` |
| Working tree and commit preparation | Git commands for checking status and committing changes | Checked `git status` so local database changes were excluded, committed `backend/courses/admin.py` |

