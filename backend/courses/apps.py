from django.apps import AppConfig


class CoursesConfig(AppConfig):
    name = 'courses'

    def ready(self):
        # connect signals (welcome email after registration)
        from . import signals  # noqa: F401
