from decimal import Decimal
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.utils import timezone

from .emails import email_promoted


class Course(models.Model):
    title = models.CharField(max_length=255, verbose_name="Course Title")
    code = models.CharField(max_length=20, unique=True)
    description = models.TextField(blank=True, null=True, verbose_name="Description")
    credits = models.PositiveSmallIntegerField(default=3)

    max_students = models.PositiveSmallIntegerField(default=30)

    midterm_weight = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        default=Decimal("0.60"),  # Decimal, а не float: 0.60 как float не проходит full_clean()
        validators=[MinValueValidator(0), MaxValueValidator(1)],
        verbose_name="Midterm Weight",
    )
    final_weight = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        default=Decimal("0.40"),
        validators=[MinValueValidator(0), MaxValueValidator(1)],
        verbose_name="Final Weight",
    )

    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="courses_taught",
        limit_choices_to={"role": "teacher"},
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Created At")

    class Meta:
        ordering = ["code"]

    def clean(self):
        super().clean()
        if (
            self.midterm_weight is not None
            and self.final_weight is not None
            and float(self.midterm_weight + self.final_weight) != 1.0
        ):
            raise ValidationError(
                "The sum of midterm_weight and final_weight must equal 1.0 (for example, 0.6 and 0.4)."
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.code} - {self.title}"


class Enrollment(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="enrollments",
        limit_choices_to={"role": "student"},
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="enrollments")
    enroll_date = models.DateField(auto_now_add=True)

    midterm_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0.00,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        verbose_name="Midterm Score (0-100)",
    )
    final_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0.00,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        verbose_name="Final Score (0-100)",
    )

    grade = models.CharField(max_length=2, blank=True, null=True, verbose_name="Final Grade")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "course"], name="unique_student_course"),
        ]

    @property
    def total_score(self):
        """Automatic calculation of total score based on course weights."""
        return (
            self.midterm_score * self.course.midterm_weight
            + self.final_score * self.course.final_weight
        )

    def __str__(self):
        return f"{self.student} -> {self.course.code}"


GRADE_POINTS = {
    "A": 4.0, "A-": 3.67,
    "B+": 3.33, "B": 3.0, "B-": 2.67,
    "C+": 2.33, "C": 2.0, "C-": 1.67,
    "D+": 1.33, "D": 1.0,
    "F": 0.0,
}

# grade C (2.0) or higher = course is passed
PASS_POINTS = 2.0


def has_passed(student, course):
    enrollment = Enrollment.objects.filter(student=student, course=course).first()
    if not enrollment:
        return False
    return GRADE_POINTS.get(enrollment.grade, 0) >= PASS_POINTS


# queue for a full course
class Waitlist(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="waitlist",
        limit_choices_to={"role": "student"},
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="waitlist")
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["joined_at", "id"]  # first come - first served
        constraints = [
            models.UniqueConstraint(fields=["student", "course"], name="unique_waitlist_student_course"),
        ]

    @property
    def position(self):
        # place in the queue: 1, 2, 3...
        return Waitlist.objects.filter(course=self.course, id__lte=self.id).count()

    def __str__(self):
        return f"{self.student} waits for {self.course.code}"


def promote_from_waitlist(course):
    """when a seat is free, first student in the queue is enrolled automatically"""
    promoted = []
    with transaction.atomic():
        while course.enrollments.count() < course.max_students:
            first = course.waitlist.select_related("student").first()
            if first is None:
                break
            Enrollment.objects.create(student=first.student, course=course)
            first.delete()
            Notification.objects.create(
                recipient=first.student,
                message=f"Место освободилось: вы записаны на курс {course.code} из листа ожидания.",
            )
            promoted.append(first.student)
    # send emails after the enrollments are saved
    for student in promoted:
        email_promoted(student, course)
    return promoted


class Lesson(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=255)
    content = models.TextField(blank=True)
    order = models.PositiveSmallIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["course", "order"]

    def __str__(self):
        return f"{self.course.code}: {self.title}"


class Assignment(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="assignments")
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    due_date = models.DateField(blank=True, null=True)
    max_score = models.PositiveSmallIntegerField(default=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["course", "due_date"]

    def __str__(self):
        return f"{self.course.code}: {self.title}"


class Submission(models.Model):
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name="submissions")
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="submissions",
        limit_choices_to={"role": "student"},
    )
    answer = models.TextField()
    submitted_at = models.DateTimeField(auto_now_add=True)
    score = models.PositiveSmallIntegerField(blank=True, null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["assignment", "student"], name="unique_assignment_student"),
        ]

    def __str__(self):
        return f"{self.student} -> {self.assignment.title}"


class Notification(models.Model):
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
        verbose_name="Recipient",
    )
    message = models.CharField(max_length=255, verbose_name="Message")
    is_read = models.BooleanField(default=False, verbose_name="Read")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Created At")

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Notification"
        verbose_name_plural = "Notifications"

    def __str__(self):
        return f"{self.recipient}: {self.message}"


def notify_deadline_approaching(assignment, days_left=1):
    """Reminds students (without submission) and the teacher about an approaching due_date."""
    if not assignment.due_date:
        return

    diff_days = (assignment.due_date - timezone.localdate()).days
    if 0 <= diff_days <= days_left:
        submitted_student_ids = set(
            assignment.submissions.values_list("student_id", flat=True)
        )
        enrollments = assignment.course.enrollments.select_related("student")

        for enrollment in enrollments:
            if enrollment.student_id not in submitted_student_ids:
                Notification.objects.get_or_create(
                    recipient=enrollment.student,
                    message=(
                        f"Upcoming deadline ({assignment.due_date}) for assignment "
                        f"'{assignment.title}' ({assignment.course.code})."
                    ),
                )

        if assignment.course.teacher:
            Notification.objects.get_or_create(
                recipient=assignment.course.teacher,
                message=(
                    f"Deadline {assignment.due_date} for assignment '{assignment.title}' "
                    f"({assignment.course.code})."
                ),
            )


def notify_grade_and_threshold(enrollment, passing_score=Decimal("50.00")):
    """Notifies about grades and warns if score is below the passing threshold."""
    total = Decimal(str(enrollment.total_score)).quantize(Decimal("0.01"))

    Notification.objects.create(
        recipient=enrollment.student,
        message=(
            f"Scores updated for course {enrollment.course.code}: "
            f"Midterm {enrollment.midterm_score}, Final {enrollment.final_score}, "
            f"total score {total}."
        ),
    )

    if total < passing_score:
        missing = (passing_score - total).quantize(Decimal("0.01"))
        Notification.objects.create(
            recipient=enrollment.student,
            message=(
                f"Short by {missing} point(s) from the passing threshold ({passing_score}) "
                f"for course {enrollment.course.code}."
            ),
        )
        if enrollment.course.teacher:
            Notification.objects.create(
                recipient=enrollment.course.teacher,
                message=(
                    f"Student {enrollment.student} is short by {missing} point(s) "
                    f"from the passing threshold ({passing_score}) for course {enrollment.course.code}."
                ),
            )
class Waitlist(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="waitlist_entries",
        limit_choices_to={"role": "student"},
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name="waitlist_entries",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(fields=["student", "course"], name="unique_student_course_waitlist"),
        ]

    def __str__(self):
        return f"{self.student} -> {self.course.code} (waitlist)"