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