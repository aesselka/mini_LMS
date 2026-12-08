from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver

from .emails import email_welcome


# new user saved for the first time - send a welcome email
@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def send_welcome_email(sender, instance, created, **kwargs):
    if created:
        email_welcome(instance)
