from django.urls import path
from rest_framework.routers import DefaultRouter

from .assistant import assistant_chat

from .views import (AssignmentViewSet, CourseViewSet, EnrollmentViewSet, LessonViewSet, NotificationViewSet,
                    SubmissionViewSet, WaitlistViewSet, my_assignments, my_courses, stats, teacher_courses,
                    transcript)

router = DefaultRouter()
router.register("courses", CourseViewSet, basename="course")
router.register("enrollments", EnrollmentViewSet, basename="enrollment")
router.register("lessons", LessonViewSet, basename="lesson")
router.register("assignments", AssignmentViewSet, basename="assignment")
router.register("submissions", SubmissionViewSet, basename="submission")
router.register("notifications", NotificationViewSet, basename="notification")
router.register("waitlist", WaitlistViewSet, basename="waitlist")

urlpatterns = [
    path("my-courses/", my_courses, name="my-courses"),
    path("stats/", stats, name="stats"),
    path("transcript/", transcript, name="transcript"),
    path("assistant/chat/", assistant_chat, name="assistant-chat"),
    path("teacher/courses/", teacher_courses, name="teacher-courses"),
    path("my-assignments/", my_assignments, name="my-assignments"),
] + router.urls
