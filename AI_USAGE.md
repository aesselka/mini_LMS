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
