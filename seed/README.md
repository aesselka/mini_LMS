# Demo data

Demo data is created by the Django management command
`backend/courses/management/commands/seed_lms.py`.

Run:

    cd backend
    python manage.py seed_lms

It creates:

- teachers: `marat`, `gulnar`, `john`
- students: `aruzhan`, `daniyar`, `aliya`, `timur`
- courses CS101, CS102, MATH101, ENG101 with midterm/final weights
- enrollments with scores, lessons and assignments

The password of all demo accounts is `password123` (test data only, not a real password).
