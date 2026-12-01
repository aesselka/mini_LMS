from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

User = get_user_model()
URL = "/api/auth/password-reset/"


class PasswordResetDevLinkTest(TestCase):
    """Блок «режим разработки» со ссылкой виден только без настоящей почты."""

    def setUp(self):
        self.client = APIClient()
        User.objects.create_user("ryuimi", email="k@kbtu.kz", password="x")

    @override_settings(DEBUG=True, EMAIL_CONFIGURED=False)
    def test_link_shown_without_real_email(self):
        data = self.client.post(URL, {"email": "k@kbtu.kz"}, format="json").json()
        self.assertIn("dev_reset_link", data)

    @override_settings(DEBUG=True, EMAIL_CONFIGURED=True)
    def test_link_hidden_when_email_configured(self):
        data = self.client.post(URL, {"email": "k@kbtu.kz"}, format="json").json()
        self.assertNotIn("dev_reset_link", data)

    @override_settings(DEBUG=False, EMAIL_CONFIGURED=False)
    def test_link_hidden_in_production(self):
        data = self.client.post(URL, {"email": "k@kbtu.kz"}, format="json").json()
        self.assertNotIn("dev_reset_link", data)
