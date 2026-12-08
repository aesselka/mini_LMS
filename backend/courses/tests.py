from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.core import mail
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Assignment, Course, Enrollment, Lesson, Submission

User = get_user_model()


class CoursesApiTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user("admin1", password="x", role="admin")
        self.marat = User.objects.create_user("marat", password="x", role="teacher",
                                              first_name="Marat", last_name="Akhmetov")
        self.gulnar = User.objects.create_user("gulnar", password="x", role="teacher",
                                               first_name="Gulnar", last_name="Iskakova")
        self.student = User.objects.create_user("aruzhan", password="x", role="student")
        self.other_student = User.objects.create_user("timur", password="x", role="student")

        self.db = Course.objects.create(code="CS101", title="Databases", teacher=self.marat)
        self.math = Course.objects.create(code="MATH101", title="Discrete Math", teacher=self.gulnar)

    def codes(self, url):
        return [c["code"] for c in self.client.get(url).json()]

    # courses list and search

    def test_list_courses(self):
        self.assertEqual(self.codes("/api/courses/"), ["CS101", "MATH101"])

    def test_search_by_title(self):
        self.assertEqual(self.codes("/api/courses/?search=data"), ["CS101"])

    def test_search_by_code(self):
        self.assertEqual(self.codes("/api/courses/?search=math"), ["MATH101"])

    def test_search_by_teacher(self):
        self.assertEqual(self.codes("/api/courses/?search=akhmetov"), ["CS101"])

    # who can create courses

    def test_student_cannot_create_course(self):
        self.client.force_authenticate(self.student)
        r = self.client.post("/api/courses/", {"code": "X1", "title": "X"})
        self.assertEqual(r.status_code, 403)

    def test_teacher_creates_course(self):
        self.client.force_authenticate(self.gulnar)
        r = self.client.post("/api/courses/", {"code": "MATH201", "title": "Algebra"})
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Course.objects.get(code="MATH201").teacher, self.gulnar)

    def test_teacher_cannot_edit_other_course(self):
        self.client.force_authenticate(self.gulnar)
        r = self.client.patch(f"/api/courses/{self.db.id}/", {"title": "new"})
        self.assertEqual(r.status_code, 403)

    def test_admin_creates_course(self):
        self.client.force_authenticate(self.admin)
        r = self.client.post("/api/courses/", {"code": "ENG101", "title": "English",
                                               "teacher_id": self.gulnar.id})
        self.assertEqual(r.status_code, 201)

    # enrollments

    def test_student_enrolls(self):
        self.client.force_authenticate(self.student)
        r = self.client.post("/api/enrollments/", {"course": self.db.id})
        self.assertEqual(r.status_code, 201)

    def test_duplicate_enrollment_api(self):
        self.client.force_authenticate(self.student)
        self.client.post("/api/enrollments/", {"course": self.db.id})
        r = self.client.post("/api/enrollments/", {"course": self.db.id})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Enrollment.objects.count(), 1)

    def test_duplicate_enrollment_db(self):
        Enrollment.objects.create(student=self.student, course=self.db)
        with self.assertRaises(IntegrityError):
            Enrollment.objects.create(student=self.student, course=self.db)

    def test_guest_cannot_enroll(self):
        r = self.client.post("/api/enrollments/", {"course": self.db.id})
        self.assertIn(r.status_code, (401, 403))

    def test_teacher_cannot_enroll(self):
        self.client.force_authenticate(self.marat)
        r = self.client.post("/api/enrollments/", {"course": self.math.id})
        self.assertEqual(r.status_code, 400)

    def test_student_sees_only_own_enrollments(self):
        Enrollment.objects.create(student=self.student, course=self.db)
        Enrollment.objects.create(student=self.other_student, course=self.math)
        self.client.force_authenticate(self.student)
        self.assertEqual(len(self.client.get("/api/enrollments/").json()), 1)

    def test_student_unenrolls(self):
        e = Enrollment.objects.create(student=self.student, course=self.db)
        self.client.force_authenticate(self.student)
        r = self.client.delete(f"/api/enrollments/{e.id}/")
        self.assertEqual(r.status_code, 204)


class GradesLessonsStatsTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user("admin1", password="x", role="admin")
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.gulnar = User.objects.create_user("gulnar", password="x", role="teacher")
        self.student = User.objects.create_user("aruzhan", password="x", role="student")
        self.other_student = User.objects.create_user("timur", password="x", role="student")

        self.db = Course.objects.create(code="CS101", title="Databases", teacher=self.marat)
        self.math = Course.objects.create(code="MATH101", title="Discrete Math", teacher=self.gulnar)
        self.enrollment = Enrollment.objects.create(student=self.student, course=self.db)

    # grades

    def test_teacher_sets_grade(self):
        self.client.force_authenticate(self.marat)
        r = self.client.patch(f"/api/enrollments/{self.enrollment.id}/grade/", {"grade": "a"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["grade"], "A")

    def test_wrong_grade(self):
        self.client.force_authenticate(self.marat)
        r = self.client.patch(f"/api/enrollments/{self.enrollment.id}/grade/", {"grade": "Z"})
        self.assertEqual(r.status_code, 400)

    def test_student_cannot_set_grade(self):
        self.client.force_authenticate(self.student)
        r = self.client.patch(f"/api/enrollments/{self.enrollment.id}/grade/", {"grade": "A"})
        self.assertEqual(r.status_code, 403)

    def test_other_teacher_cannot_set_grade(self):
        self.client.force_authenticate(self.gulnar)
        r = self.client.patch(f"/api/enrollments/{self.enrollment.id}/grade/", {"grade": "A"})
        self.assertEqual(r.status_code, 404)  # he doesn't even see this enrollment

    # my courses

    def test_my_courses(self):
        self.enrollment.grade = "B"
        self.enrollment.save()
        self.client.force_authenticate(self.student)
        data = self.client.get("/api/my-courses/").json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["code"], "CS101")
        self.assertEqual(data[0]["grade"], "B")

    # lessons and assignments

    def test_teacher_adds_lesson(self):
        self.client.force_authenticate(self.marat)
        r = self.client.post("/api/lessons/", {"course": self.db.id, "title": "Intro"})
        self.assertEqual(r.status_code, 201)

    def test_teacher_cannot_add_lesson_to_other_course(self):
        self.client.force_authenticate(self.marat)
        r = self.client.post("/api/lessons/", {"course": self.math.id, "title": "Intro"})
        self.assertEqual(r.status_code, 400)

    def test_student_cannot_add_lesson(self):
        self.client.force_authenticate(self.student)
        r = self.client.post("/api/lessons/", {"course": self.db.id, "title": "Intro"})
        self.assertEqual(r.status_code, 403)

    def test_student_sees_lessons_only_of_enrolled_courses(self):
        Lesson.objects.create(course=self.db, title="L1")
        Lesson.objects.create(course=self.math, title="L2")
        self.client.force_authenticate(self.student)
        data = self.client.get("/api/lessons/").json()
        self.assertEqual([l["title"] for l in data], ["L1"])

    def test_teacher_adds_assignment(self):
        self.client.force_authenticate(self.marat)
        r = self.client.post("/api/assignments/", {"course": self.db.id, "title": "ERD",
                                                   "due_date": "2026-12-01"})
        self.assertEqual(r.status_code, 201)

    # submissions

    def test_student_submits_once(self):
        a = Assignment.objects.create(course=self.db, title="ERD")
        self.client.force_authenticate(self.student)
        r = self.client.post("/api/submissions/", {"assignment": a.id, "answer": "my erd"})
        self.assertEqual(r.status_code, 201)
        r = self.client.post("/api/submissions/", {"assignment": a.id, "answer": "again"})
        self.assertEqual(r.status_code, 400)

    def test_not_enrolled_student_cannot_submit(self):
        a = Assignment.objects.create(course=self.db, title="ERD")
        self.client.force_authenticate(self.other_student)
        r = self.client.post("/api/submissions/", {"assignment": a.id, "answer": "x"})
        self.assertEqual(r.status_code, 400)

    def test_teacher_sets_score(self):
        a = Assignment.objects.create(course=self.db, title="ERD", max_score=100)
        s = Submission.objects.create(assignment=a, student=self.student, answer="x")
        self.client.force_authenticate(self.marat)
        r = self.client.patch(f"/api/submissions/{s.id}/score/", {"score": 90})
        self.assertEqual(r.json()["score"], 90)
        r = self.client.patch(f"/api/submissions/{s.id}/score/", {"score": 150})
        self.assertEqual(r.status_code, 400)

    # stats

    def test_stats_for_admin(self):
        self.enrollment.grade = "A"
        self.enrollment.save()
        Enrollment.objects.create(student=self.other_student, course=self.db, grade="C")
        self.client.force_authenticate(self.admin)
        data = self.client.get("/api/stats/").json()
        self.assertEqual(data["total_courses"], 2)
        self.assertEqual(data["total_enrollments"], 2)
        self.assertEqual(data["popular_courses"][0]["code"], "CS101")
        self.assertEqual(data["popular_courses"][0]["average_grade"], 3.0)  # (4 + 2) / 2

    def test_stats_closed_for_student(self):
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get("/api/stats/").status_code, 403)


class CapacityTranscriptTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.student = User.objects.create_user("aruzhan", password="x", role="student")
        self.other_student = User.objects.create_user("timur", password="x", role="student")

        self.db = Course.objects.create(code="CS101", title="Databases", credits=5,
                                        max_students=1, teacher=self.marat)
        self.eng = Course.objects.create(code="ENG101", title="English", credits=3,
                                         teacher=self.marat)

    # seats limit

    def test_seats_left(self):
        r = self.client.get(f"/api/courses/{self.db.id}/")
        self.assertEqual(r.json()["seats_left"], 1)

    def test_course_is_full(self):
        Enrollment.objects.create(student=self.student, course=self.db)
        self.client.force_authenticate(self.other_student)
        r = self.client.post("/api/enrollments/", {"course": self.db.id})
        self.assertEqual(r.status_code, 400)
        self.assertIn("course is full", str(r.json()))
        self.assertEqual(self.client.get(f"/api/courses/{self.db.id}/").json()["seats_left"], 0)

    def test_limit_cannot_be_less_than_enrolled(self):
        Enrollment.objects.create(student=self.student, course=self.eng)
        Enrollment.objects.create(student=self.other_student, course=self.eng)
        self.client.force_authenticate(self.marat)
        r = self.client.patch(f"/api/courses/{self.eng.id}/", {"max_students": 1})
        self.assertEqual(r.status_code, 400)

    # transcript

    def test_transcript_gpa_uses_credits(self):
        Enrollment.objects.create(student=self.student, course=self.db, grade="A")   # 4.0 * 5
        Enrollment.objects.create(student=self.student, course=self.eng, grade="C")  # 2.0 * 3
        self.client.force_authenticate(self.student)
        data = self.client.get("/api/transcript/").json()
        # (4*5 + 2*3) / (5+3) = 26 / 8 = 3.25
        self.assertEqual(data["gpa"], 3.25)
        self.assertEqual(data["total_credits"], 8)

    def test_transcript_skips_courses_without_grade(self):
        Enrollment.objects.create(student=self.student, course=self.db, grade="B")
        Enrollment.objects.create(student=self.student, course=self.eng)
        self.client.force_authenticate(self.student)
        data = self.client.get("/api/transcript/").json()
        self.assertEqual(data["gpa"], 3.0)
        self.assertEqual(data["graded_credits"], 5)

    def test_transcript_empty(self):
        self.client.force_authenticate(self.student)
        self.assertIsNone(self.client.get("/api/transcript/").json()["gpa"])

    def test_transcript_needs_login(self):
        self.assertIn(self.client.get("/api/transcript/").status_code, (401, 403))


class MyStandingTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.student = User.objects.create_user("aruzhan", password="x", role="student")
        self.db = Course.objects.create(code="CS101", title="Databases", teacher=self.marat)
        Enrollment.objects.create(student=self.student, course=self.db)
        self.a1 = Assignment.objects.create(course=self.db, title="ERD", max_score=100)
        self.a2 = Assignment.objects.create(course=self.db, title="SQL", max_score=50)

    def standing(self):
        self.client.force_authenticate(self.student)
        return self.client.get("/api/courses/my-standing/").json()["courses"][0]

    def test_average_in_percent(self):
        Submission.objects.create(assignment=self.a1, student=self.student, answer="x", score=85)
        Submission.objects.create(assignment=self.a2, student=self.student, answer="x", score=40)  # 80%
        data = self.standing()
        self.assertEqual(data["current_midterm_avg"], 82.5)  # (85 + 80) / 2
        self.assertEqual(data["midterm_points"], 49.5)       # 82.5 * 0.6
        self.assertEqual(data["graded"], 2)

    def test_final_needed(self):
        Submission.objects.create(assignment=self.a1, student=self.student, answer="x", score=80)
        data = self.standing()
        self.assertEqual(data["final_needed_for_70"], 55.0)  # (70 - 48) / 0.4
        self.assertIsNone(data["final_needed_for_90"])  # needs 105, not possible

    def test_not_graded_yet(self):
        Submission.objects.create(assignment=self.a1, student=self.student, answer="x")
        data = self.standing()
        self.assertIsNone(data["current_midterm_avg"])
        self.assertEqual(data["submitted"], 1)
        self.assertEqual(data["assignments_total"], 2)

    def test_other_student_scores_not_counted(self):
        other = User.objects.create_user("timur", password="x", role="student")
        Submission.objects.create(assignment=self.a1, student=other, answer="x", score=10)
        Submission.objects.create(assignment=self.a1, student=self.student, answer="x", score=90)
        self.assertEqual(self.standing()["current_midterm_avg"], 90.0)

    def test_needs_login(self):
        r = self.client.get("/api/courses/my-standing/")
        self.assertIn(r.status_code, (401, 403))

    def test_course_weights_in_response(self):
        data = self.standing()
        self.assertEqual(data["midterm_weight"], 0.6)
        self.assertEqual(data["final_weight"], 0.4)

    def test_uses_weights_of_this_course(self):
        # teacher changed weights of this course to 50 / 50
        self.db.midterm_weight = "0.50"
        self.db.final_weight = "0.50"
        self.db.save()
        Submission.objects.create(assignment=self.a1, student=self.student, answer="x", score=80)
        data = self.standing()
        self.assertEqual(data["midterm_weight"], 0.5)
        self.assertEqual(data["final_weight"], 0.5)
        self.assertEqual(data["midterm_points"], 40.0)       # 80 * 0.5
        self.assertEqual(data["final_needed_for_70"], 60.0)  # (70 - 40) / 0.5
        self.assertEqual(data["final_needed_for_90"], 100.0) # (90 - 40) / 0.5


def make_course(code, teacher, **extra):
    # weights are passed as text because of the float default in Course
    return Course.objects.create(code=code, title=code, teacher=teacher,
                                 midterm_weight="0.60", final_weight="0.40", **extra)


class PrerequisitesTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user("admin1", password="x", role="admin")
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.student = User.objects.create_user("aruzhan", password="x", role="student")
        self.db = make_course("CS101", self.marat)
        self.adv = make_course("CS201", self.marat)
        self.adv.prerequisites.add(self.db)

    def enroll(self, course):
        self.client.force_authenticate(self.student)
        return self.client.post("/api/enrollments/", {"course": course.id})

    def test_cannot_enroll_without_prerequisite(self):
        r = self.enroll(self.adv)
        self.assertEqual(r.status_code, 400)
        self.assertIn("you need to pass CS101 first", str(r.json()))

    def test_low_grade_is_not_enough(self):
        Enrollment.objects.create(student=self.student, course=self.db, grade="D")
        self.assertEqual(self.enroll(self.adv).status_code, 400)

    def test_enroll_after_passing(self):
        Enrollment.objects.create(student=self.student, course=self.db, grade="C")
        self.assertEqual(self.enroll(self.adv).status_code, 201)

    def test_course_shows_prerequisites(self):
        data = self.client.get(f"/api/courses/{self.adv.id}/").json()
        self.assertEqual(data["prerequisite_codes"], ["CS101"])

    def test_course_cannot_require_itself(self):
        self.client.force_authenticate(self.marat)
        r = self.client.patch(f"/api/courses/{self.db.id}/", {"prerequisites": [self.db.id]}, format="json")
        self.assertEqual(r.status_code, 400)


class WaitlistTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.aliya = User.objects.create_user("aliya", password="x", role="student")
        self.timur = User.objects.create_user("timur", password="x", role="student")
        self.daniyar = User.objects.create_user("daniyar", password="x", role="student")
        self.web = make_course("CS102", self.marat, max_students=1)
        self.aliya_enrollment = Enrollment.objects.create(student=self.aliya, course=self.web)

    def join(self, student):
        self.client.force_authenticate(student)
        return self.client.post("/api/waitlist/", {"course": self.web.id})

    def test_join_full_course_waitlist(self):
        r = self.join(self.timur)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["position"], 1)
        self.assertEqual(self.join(self.daniyar).json()["position"], 2)

    def test_cannot_join_twice(self):
        self.join(self.timur)
        self.assertEqual(self.join(self.timur).status_code, 400)

    def test_cannot_join_if_free_seats(self):
        self.web.max_students = 5
        self.web.save()
        self.assertEqual(self.join(self.timur).status_code, 400)

    def test_enrolled_student_cannot_join(self):
        self.assertEqual(self.join(self.aliya).status_code, 400)

    def test_first_in_queue_gets_free_seat(self):
        self.join(self.timur)
        self.join(self.daniyar)
        # aliya leaves the course
        self.client.force_authenticate(self.aliya)
        r = self.client.delete(f"/api/enrollments/{self.aliya_enrollment.id}/")
        self.assertEqual(r.status_code, 204)
        # timur was first - now enrolled, and got a notification
        self.assertTrue(Enrollment.objects.filter(student=self.timur, course=self.web).exists())
        self.assertFalse(Enrollment.objects.filter(student=self.daniyar, course=self.web).exists())
        self.assertEqual(self.timur.notifications.count(), 1)
        # daniyar moved to position 1
        self.client.force_authenticate(self.daniyar)
        self.assertEqual(self.client.get("/api/waitlist/").json()[0]["position"], 1)

    def test_raising_limit_promotes_students(self):
        self.join(self.timur)
        self.join(self.daniyar)
        self.client.force_authenticate(self.marat)
        r = self.client.patch(f"/api/courses/{self.web.id}/", {"max_students": 3})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.web.enrollments.count(), 3)
        self.assertEqual(self.web.waitlist.count(), 0)

    def test_student_leaves_waitlist(self):
        entry_id = self.join(self.timur).json()["id"]
        r = self.client.delete(f"/api/waitlist/{entry_id}/")
        self.assertEqual(r.status_code, 204)

    def test_waitlist_needs_prerequisites(self):
        db = make_course("CS101", self.marat)
        self.web.prerequisites.add(db)
        r = self.join(self.timur)
        self.assertEqual(r.status_code, 400)
        self.assertIn("CS101", str(r.json()))


class CourseEmailTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.aliya = User.objects.create_user("aliya", email="aliya@test.kz", password="x", role="student")
        self.timur = User.objects.create_user("timur", email="timur@test.kz", password="x", role="student")
        self.web = make_course("CS102", self.marat, max_students=1)
        # forget welcome emails from creating users
        mail.outbox.clear()

    def enroll(self, student):
        self.client.force_authenticate(student)
        return self.client.post("/api/enrollments/", {"course": self.web.id})

    def test_email_after_enroll(self):
        self.assertEqual(self.enroll(self.aliya).status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["aliya@test.kz"])
        self.assertIn("CS102", mail.outbox[0].subject)
        self.assertIn(f"/courses/{self.web.id}", mail.outbox[0].body)

    def test_no_email_if_enroll_failed(self):
        self.enroll(self.aliya)
        mail.outbox.clear()
        # course is full - 400, no email
        self.assertEqual(self.enroll(self.timur).status_code, 400)
        self.assertEqual(len(mail.outbox), 0)

    def test_email_with_waitlist_place(self):
        self.enroll(self.aliya)
        mail.outbox.clear()
        self.client.force_authenticate(self.timur)
        r = self.client.post("/api/waitlist/", {"course": self.web.id})
        self.assertEqual(r.status_code, 201)
        self.assertEqual(mail.outbox[0].to, ["timur@test.kz"])
        self.assertIn("place 1", mail.outbox[0].subject)

    def test_email_when_promoted_from_waitlist(self):
        enrollment_id = self.enroll(self.aliya).json()["id"]
        self.client.force_authenticate(self.timur)
        self.client.post("/api/waitlist/", {"course": self.web.id})
        mail.outbox.clear()
        # aliya leaves - timur gets the seat and an email
        self.client.force_authenticate(self.aliya)
        self.client.delete(f"/api/enrollments/{enrollment_id}/")
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["timur@test.kz"])
        self.assertIn("enrolled", mail.outbox[0].subject)

    def test_no_email_address_no_error(self):
        no_email = User.objects.create_user("daniyar", password="x", role="student")
        self.assertEqual(self.enroll(no_email).status_code, 201)
        self.assertEqual(len(mail.outbox), 0)


class WelcomeEmailTest(TestCase):
    def register(self, email):
        return APIClient().post("/api/auth/register/", {
            "username": "assel", "email": email, "password": "StrongPass123!", "role": "student",
        })

    def test_welcome_email_after_register(self):
        r = self.register("assel@gmail.com")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["assel@gmail.com"])
        self.assertIn("account is created", mail.outbox[0].subject)
        self.assertIn("/login", mail.outbox[0].body)

    def test_no_welcome_email_if_register_failed(self):
        self.register("not-an-email")
        self.assertEqual(len(mail.outbox), 0)

    def test_only_new_users_get_welcome_email(self):
        user = User.objects.create_user("timur", email="timur@test.kz", password="x")
        mail.outbox.clear()
        # editing the profile is not a registration
        user.first_name = "Timur"
        user.save()
        self.assertEqual(len(mail.outbox), 0)


class HtmlEmailTest(TestCase):
    def setUp(self):
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.aliya = User.objects.create_user("aliya", email="aliya@test.kz", password="x", role="student")
        mail.outbox.clear()

    def enroll(self, course):
        client = APIClient()
        client.force_authenticate(self.aliya)
        return client.post("/api/enrollments/", {"course": course.id})

    def test_email_has_html_with_button(self):
        course = make_course("CS102", self.marat)
        self.enroll(course)
        html, kind = mail.outbox[0].alternatives[0]
        self.assertEqual(kind, "text/html")
        self.assertIn("CapyClass", html)
        self.assertIn("Open the course", html)
        self.assertIn(f"/courses/{course.id}", html)

    def test_course_title_is_escaped_in_html(self):
        course = make_course("CS103", self.marat)
        course.title = "<script>alert(1)</script>"
        course.save()
        self.enroll(course)
        html = mail.outbox[0].alternatives[0][0]
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)


class CourseStudentFieldsTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.marat = User.objects.create_user("marat", password="x", role="teacher")
        self.aliya = User.objects.create_user("aliya", password="x", role="student")
        self.timur = User.objects.create_user("timur", password="x", role="student")
        self.db = make_course("CS101", self.marat)
        self.web = make_course("CS201", self.marat, max_students=1)
        self.web.prerequisites.add(self.db)

    def get_web(self, user):
        self.client.force_authenticate(user)
        return self.client.get(f"/api/courses/{self.web.id}/").json()

    def test_missing_prerequisite_is_shown(self):
        self.assertEqual(self.get_web(self.timur)["missing_prerequisites"], ["CS101"])

    def test_passed_prerequisite_is_not_shown(self):
        Enrollment.objects.create(student=self.timur, course=self.db, grade="B")
        self.assertEqual(self.get_web(self.timur)["missing_prerequisites"], [])

    def test_failed_prerequisite_is_still_shown(self):
        Enrollment.objects.create(student=self.timur, course=self.db, grade="F")
        self.assertEqual(self.get_web(self.timur)["missing_prerequisites"], ["CS101"])

    def test_waitlist_position(self):
        Enrollment.objects.create(student=self.aliya, course=self.web)
        self.assertIsNone(self.get_web(self.timur)["my_waitlist_position"])
        Enrollment.objects.create(student=self.timur, course=self.db, grade="A")
        self.client.post("/api/waitlist/", {"course": self.web.id})
        self.assertEqual(self.get_web(self.timur)["my_waitlist_position"], 1)

    def test_teacher_gets_empty_fields(self):
        data = self.get_web(self.marat)
        self.assertEqual(data["missing_prerequisites"], [])
        self.assertIsNone(data["my_waitlist_position"])

    def test_fields_in_course_list(self):
        self.client.force_authenticate(self.timur)
        data = self.client.get("/api/courses/").json()
        items = data["results"] if isinstance(data, dict) else data
        web = next(c for c in items if c["code"] == "CS201")
        self.assertEqual(web["missing_prerequisites"], ["CS101"])
