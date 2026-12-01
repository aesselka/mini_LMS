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


class ProfileEditTest(TestCase):
    """Редактирование профиля: ник и email не должны повторяться."""

    def setUp(self):
        self.client = APIClient()
        self.me = User.objects.create_user("ryuimi", email="k@kbtu.kz", password="x")
        User.objects.create_user("aruzhan", email="aru@kbtu.kz", password="x")
        self.client.force_authenticate(self.me)

    def patch(self, **data):
        return self.client.patch("/api/auth/me/", data, format="json")

    def test_change_username_and_name(self):
        r = self.patch(username="capy_fan", first_name=" Kamshat ", last_name="N")
        self.assertEqual(r.status_code, 200)
        self.me.refresh_from_db()
        self.assertEqual((self.me.username, self.me.first_name), ("capy_fan", "Kamshat"))

    def test_username_taken_any_case(self):
        r = self.patch(username="ARUZHAN")
        self.assertEqual(r.status_code, 400)
        self.assertIn("already taken", r.json()["username"][0])

    def test_email_taken(self):
        r = self.patch(email="ARU@kbtu.kz")
        self.assertEqual(r.status_code, 400)
        self.assertIn("already used", r.json()["email"][0])

    def test_keep_own_values(self):
        r = self.patch(username="Ryuimi", email="k@kbtu.kz")
        self.assertEqual(r.status_code, 200)

    def test_role_cannot_be_changed(self):
        self.patch(role="admin")
        self.me.refresh_from_db()
        self.assertEqual(self.me.role, "student")

    def test_check_username(self):
        self.assertFalse(self.client.get("/api/auth/check-username/", {"username": "aruzhan"}).json()["available"])
        self.assertTrue(self.client.get("/api/auth/check-username/", {"username": "ryuimi"}).json()["available"])
        self.assertFalse(self.client.get("/api/auth/check-username/", {"username": "a b"}).json()["available"])

    def test_register_duplicate_email(self):
        anon = APIClient()
        r = anon.post("/api/auth/register/", {"username": "newbie", "email": "K@kbtu.kz", "password": "longpassword1"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.json())
