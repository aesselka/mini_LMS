from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.db.models import Count, F, Q
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from .emails import email_enrolled, email_waitlist_joined
from .models import (GRADE_POINTS, Assignment, Course, Enrollment, Lesson, Notification, Submission,
                     Waitlist, promote_from_waitlist)
from .permissions import (IsAdmin, IsAdminOrTeacherOrReadOnly, can_manage_course,
                          is_admin, is_teacher, visible_courses)
from .serializers import (AssignmentSerializer, CourseSerializer, EnrollmentSerializer, NotificationSerializer,
                          WaitlistSerializer,
                          GradeSerializer, LessonSerializer, MyCourseSerializer,
                          ScoreSerializer, SubmissionSerializer)
from accounts.permissions import IsStudent

User = get_user_model()

# total = 0.6 * midterm + 0.4 * final
MIDTERM_WEIGHT = 0.6
FINAL_WEIGHT = 0.4


# /api/courses/
class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer
    permission_classes = [IsAdminOrTeacherOrReadOnly]

    def get_queryset(self):
        courses = (Course.objects.select_related("teacher")
                   .prefetch_related("prerequisites")
                   .annotate(students_count=Count("enrollments")))

        # search by title, code or teacher
        search = self.request.query_params.get("search")
        if search:
            courses = courses.filter(
                Q(title__icontains=search)
                | Q(code__icontains=search)
                | Q(teacher__first_name__icontains=search)
                | Q(teacher__last_name__icontains=search)
            )
        return courses

    def perform_update(self, serializer):
        course = serializer.save()
        # limit was raised - take students from the waitlist
        promote_from_waitlist(course)

    # GET /api/courses/my-standing/
    @action(detail=False, methods=["get"], url_path="my-standing", permission_classes=[IsStudent])
    def my_standing(self, request):
        enrollments = (Enrollment.objects.filter(student=request.user)
                       .select_related("course", "course__teacher"))
        courses = [course_standing(e.course, request.user) for e in enrollments]
        return Response({
            "student": request.user.get_full_name() or request.user.username,
            "midterm_weight": MIDTERM_WEIGHT,
            "final_weight": FINAL_WEIGHT,
            "courses": courses,
        })


def final_needed(midterm_avg, target, midterm_weight=MIDTERM_WEIGHT, final_weight=FINAL_WEIGHT):
    # what final score gives this total
    if not final_weight:
        return None  # final does not count, can't change the total
    needed = (target - midterm_weight * midterm_avg) / final_weight
    if needed > 100:
        return None  # not possible
    return max(round(needed, 1), 0)


def course_standing(course, student):
    assignments_total = course.assignments.count()
    submissions = Submission.objects.filter(assignment__course=course, student=student)
    graded = submissions.filter(score__isnull=False).select_related("assignment")

    # each work in percent: score / max_score * 100
    percents = [s.score / s.assignment.max_score * 100 for s in graded if s.assignment.max_score]
    avg = round(sum(percents) / len(percents), 1) if percents else None

    # weights of this course (teacher can change them)
    mw = float(course.midterm_weight)
    fw = float(course.final_weight)

    teacher = course.teacher
    return {
        "course_id": course.id,
        "code": course.code,
        "title": course.title,
        "credits": course.credits,
        "teacher": f"{teacher.first_name} {teacher.last_name}".strip() or teacher.username,
        "assignments_total": assignments_total,
        "submitted": submissions.count(),
        "graded": len(percents),
        "current_midterm_avg": avg,
        "midterm_weight": mw,
        "final_weight": fw,
        # how much midterm already gives to the total (max = midterm_weight * 100)
        "midterm_points": round(avg * mw, 1) if avg is not None else None,
        # final score needed for scholarship (70) and high scholarship (90)
        "final_needed_for_70": final_needed(avg, 70, mw, fw) if avg is not None else None,
        "final_needed_for_90": final_needed(avg, 90, mw, fw) if avg is not None else None,
    }


# /api/enrollments/
class EnrollmentViewSet(mixins.ListModelMixin,
                        mixins.CreateModelMixin,
                        mixins.DestroyModelMixin,
                        viewsets.GenericViewSet):
    serializer_class = EnrollmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        enrollments = Enrollment.objects.select_related("student", "course")
        if is_admin(user):
            return enrollments
        if is_teacher(user):
            return enrollments.filter(course__teacher=user)
        return enrollments.filter(student=user)

    def perform_create(self, serializer):
        try:
            enrollment = serializer.save()
        except IntegrityError:
            # db unique constraint as a backup
            raise ValidationError("student is already enrolled in this course")
        email_enrolled(enrollment)

    def perform_destroy(self, instance):
        # student can delete only own enrollment
        if not (is_admin(self.request.user) or instance.student == self.request.user):
            raise PermissionDenied("you can't delete this enrollment")
        course = instance.course
        instance.delete()
        # seat is free now - first student from the waitlist gets it
        promote_from_waitlist(course)

    # PATCH /api/enrollments/<id>/grade/
    @action(detail=True, methods=["patch"])
    def grade(self, request, pk=None):
        enrollment = self.get_object()
        if not can_manage_course(request.user, enrollment.course):
            raise PermissionDenied("only the teacher of this course can set grades")
        data = GradeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        enrollment.grade = data.validated_data["grade"]
        enrollment.save()
        return Response(EnrollmentSerializer(enrollment).data)


# GET /api/my-courses/
@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def my_courses(request):
    enrollments = (Enrollment.objects.filter(student=request.user)
                   .select_related("course", "course__teacher"))
    return Response(MyCourseSerializer(enrollments, many=True).data)


# GET /api/transcript/
@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def transcript(request):
    enrollments = Enrollment.objects.filter(student=request.user).select_related("course")

    courses = []
    total_points = 0
    graded_credits = 0
    for e in enrollments:
        credits = e.course.credits
        points = GRADE_POINTS.get(e.grade)  # None if no grade yet
        courses.append({
            "code": e.course.code,
            "title": e.course.title,
            "credits": credits,
            "grade": e.grade,
            "points": points,
        })
        # only graded courses count in gpa
        if points is not None:
            total_points += points * credits
            graded_credits += credits

    # gpa = sum(points * credits) / sum(credits)
    gpa = round(total_points / graded_credits, 2) if graded_credits else None

    return Response({
        "student": request.user.get_full_name() or request.user.username,
        "courses": courses,
        "total_credits": sum(c["credits"] for c in courses),
        "graded_credits": graded_credits,
        "gpa": gpa,
    })


# base for lessons and assignments: same access rules
class CourseContentViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]
    model = None

    def get_queryset(self):
        items = self.model.objects.filter(course__in=visible_courses(self.request.user))
        # filter by course: ?course=1
        course = self.request.query_params.get("course")
        if course:
            items = items.filter(course_id=course)
        return items

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        # only admin or teacher of the course can change
        if request.method not in permissions.SAFE_METHODS and not can_manage_course(request.user, obj.course):
            raise PermissionDenied("only the teacher of this course can change it")

    def create(self, request, *args, **kwargs):
        if not (is_admin(request.user) or is_teacher(request.user)):
            raise PermissionDenied("only teachers can add this")
        return super().create(request, *args, **kwargs)


# /api/lessons/
class LessonViewSet(CourseContentViewSet):
    serializer_class = LessonSerializer
    model = Lesson


# /api/assignments/
class AssignmentViewSet(CourseContentViewSet):
    serializer_class = AssignmentSerializer
    model = Assignment


# /api/submissions/
class SubmissionViewSet(mixins.ListModelMixin,
                        mixins.CreateModelMixin,
                        viewsets.GenericViewSet):
    serializer_class = SubmissionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        items = Submission.objects.select_related("student", "assignment", "assignment__course")
        if is_admin(user):
            pass
        elif is_teacher(user):
            items = items.filter(assignment__course__teacher=user)
        else:
            items = items.filter(student=user)
        # filter by assignment: ?assignment=1
        assignment = self.request.query_params.get("assignment")
        if assignment:
            items = items.filter(assignment_id=assignment)
        return items

    def perform_create(self, serializer):
        try:
            serializer.save()
        except IntegrityError:
            raise ValidationError("you already submitted this assignment")

    # PATCH /api/submissions/<id>/score/
    @action(detail=True, methods=["patch"])
    def score(self, request, pk=None):
        submission = self.get_object()
        if not can_manage_course(request.user, submission.assignment.course):
            raise PermissionDenied("only the teacher of this course can set score")
        data = ScoreSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        if data.validated_data["score"] > submission.assignment.max_score:
            raise ValidationError(f"max score is {submission.assignment.max_score}")
        submission.score = data.validated_data["score"]
        submission.save()
        return Response(SubmissionSerializer(submission).data)


def average_grade(grades):
    # letters -> points -> average
    points = [GRADE_POINTS[g] for g in grades if g in GRADE_POINTS]
    if not points:
        return None
    return round(sum(points) / len(points), 2)


# GET /api/stats/  (admin only)
@api_view(["GET"])
@permission_classes([IsAdmin])
def stats(request):
    courses = []
    for course in Course.objects.annotate(students_count=Count("enrollments")):
        grades = course.enrollments.values_list("grade", flat=True)
        courses.append({
            "id": course.id,
            "code": course.code,
            "title": course.title,
            "students_count": course.students_count,
            "average_grade": average_grade(grades),
        })

    popular = sorted(courses, key=lambda c: c["students_count"], reverse=True)[:3]

    return Response({
        "total_courses": Course.objects.count(),
        "total_students": User.objects.filter(role="student").count(),
        "total_teachers": User.objects.filter(role="teacher").count(),
        "total_enrollments": Enrollment.objects.count(),
        "average_grade": average_grade(Enrollment.objects.values_list("grade", flat=True)),
        "popular_courses": popular,
        "courses": courses,
    })


# /api/notifications/ — уведомления текущего пользователя (колокольчик на сайте)
#   GET  /api/notifications/            — список, новые сверху
#   POST /api/notifications/{id}/read/  — отметить одно прочитанным
#   POST /api/notifications/read-all/   — отметить все прочитанными
class NotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        # каждый видит только свои уведомления; последние 50
        return Notification.objects.filter(recipient=self.request.user).order_by("-created_at")[:50]

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        updated = Notification.objects.filter(pk=pk, recipient=request.user).update(is_read=True)
        if not updated:
            return Response({"detail": "Not found."}, status=404)
        return Response({"id": int(pk), "is_read": True})

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        count = Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({"updated": count})



# /api/waitlist/
#   GET    /api/waitlist/        - my places in queues (teacher - own courses, admin - all)
#   POST   /api/waitlist/        - join the queue {"course": 2}
#   DELETE /api/waitlist/<id>/   - leave the queue
class WaitlistViewSet(mixins.ListModelMixin,
                      mixins.CreateModelMixin,
                      mixins.DestroyModelMixin,
                      viewsets.GenericViewSet):
    serializer_class = WaitlistSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        items = Waitlist.objects.select_related("student", "course")
        if is_admin(user):
            pass
        elif is_teacher(user):
            items = items.filter(course__teacher=user)
        else:
            items = items.filter(student=user)
        # filter by course: ?course=2
        course = self.request.query_params.get("course")
        if course:
            items = items.filter(course_id=course)
        return items

    def perform_create(self, serializer):
        try:
            entry = serializer.save()
        except IntegrityError:
            raise ValidationError("you are already in the waitlist")
        email_waitlist_joined(entry)

    def perform_destroy(self, instance):
        if not (is_admin(self.request.user) or instance.student == self.request.user):
            raise PermissionDenied("you can't remove this waitlist entry")
        instance.delete()


# GET /api/teacher/courses/ - курсы учителя: студенты, баллы, оценки (admin видит все курсы)
@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def teacher_courses(request):
    user = request.user
    if not (is_teacher(user) or is_admin(user)):
        raise PermissionDenied("only teachers can see this")

    courses = (Course.objects.select_related("teacher")
               .prefetch_related("enrollments__student"))
    if not is_admin(user):
        courses = courses.filter(teacher=user)

    result = []
    for course in courses:
        students = []
        for e in course.enrollments.all():
       
            total = e.midterm_score * course.midterm_weight + e.final_score * course.final_weight
            students.append({
                "enrollment_id": e.id,
                "student_id": e.student_id,
                "name": e.student.get_full_name() or e.student.username,
                "midterm_score": float(e.midterm_score),
                "final_score": float(e.final_score),
                "total_score": round(float(total), 1),
                "grade": e.grade,
            })
        students.sort(key=lambda s: s["name"].lower())
        average = (round(sum(s["total_score"] for s in students) / len(students), 1)
                   if students else None)
        result.append({
            "id": course.id,
            "code": course.code,
            "title": course.title,
            "credits": course.credits,
            "max_students": course.max_students,
            "students_count": len(students),
            "average_total": average,
            "students": students,
        })
    return Response(result)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def my_assignments(request):
    user = request.user
    as_student = not (is_admin(user) or is_teacher(user))

    if is_admin(user):
        assignments = Assignment.objects.all()
    elif is_teacher(user):
        assignments = Assignment.objects.filter(course__teacher=user)
    else:
        assignments = Assignment.objects.filter(course__enrollments__student=user)

    assignments = (assignments.select_related("course")
                   .annotate(submissions_count=Count("submissions"))
                   .order_by(F("due_date").asc(nulls_last=True), "id"))

    own = {}
    if as_student:
        own = {s.assignment_id: s for s in Submission.objects.filter(student=user)}

    items = []
    for a in assignments:
        sub = own.get(a.id)
        if not as_student:
            status = None
        elif sub is None:
            status = "pending"
        elif sub.score is None:
            status = "submitted"
        else:
            status = "graded"
        items.append({
            "id": a.id,
            "title": a.title,
            "course_id": a.course_id,
            "course_code": a.course.code,
            "due_date": a.due_date.isoformat() if a.due_date else None,
            "max_score": a.max_score,
            "status": status,
            "score": sub.score if sub else None,
            "submissions_count": None if as_student else a.submissions_count,
        })
    return Response(items)
