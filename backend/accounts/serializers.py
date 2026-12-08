from rest_framework import serializers
from django.contrib.auth import get_user_model
import re

User = get_user_model()

# Сообщения об ошибках — фронтенд переводит их по этим точным строкам
USERNAME_TAKEN = "This username is already taken."
USERNAME_INVALID = "Username: 3-30 characters, only letters, digits and . _ - @ +"
EMAIL_TAKEN = "This email is already used by another account."
EMAIL_INVALID = "Enter a valid email address."

USERNAME_RE = re.compile(r"^[\w.@+\-]{3,30}$")
EMAIL_RE = re.compile(r"^[\w\.\-+]+@[\w\.-]+\.\w+$")


def check_username(value, exclude_id=None):
    """Ник: формат + уникальность без учёта регистра (Ryuimi == ryuimi)."""
    value = (value or "").strip()
    if not USERNAME_RE.match(value):
        raise serializers.ValidationError(USERNAME_INVALID)
    taken = User.objects.filter(username__iexact=value)
    if exclude_id:
        taken = taken.exclude(id=exclude_id)
    if taken.exists():
        raise serializers.ValidationError(USERNAME_TAKEN)
    return value


def check_email(value, exclude_id=None):
    """Email: формат + один email — один аккаунт."""
    value = (value or "").strip().lower()
    if not EMAIL_RE.match(value):
        raise serializers.ValidationError(EMAIL_INVALID)
    taken = User.objects.filter(email__iexact=value)
    if exclude_id:
        taken = taken.exclude(id=exclude_id)
    if taken.exists():
        raise serializers.ValidationError(EMAIL_TAKEN)
    return value


class UserRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'first_name', 'last_name', 'role']
        read_only_fields = ['role']

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role='student'
        )
        return user


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role']
        read_only_fields = ['id', 'role']
        # проверки ника делаем сами (без учёта регистра), встроенную отключаем
        extra_kwargs = {'username': {'validators': []}}

    def _self_id(self):
        return self.instance.id if self.instance else None

    def validate_username(self, value):
        return check_username(value, self._self_id())

    def validate_email(self, value):
        return check_email(value, self._self_id())

    def validate_first_name(self, value):
        return value.strip()

    def validate_last_name(self, value):
        return value.strip()


class RegisterSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'role')
        read_only_fields = ('role',)
        extra_kwargs = {'password': {'write_only': True}, 'username': {'validators': []}}

    # 1. Email: format + not used by another account
    def validate_email(self, value):
        if not value:
            raise serializers.ValidationError("Email field is required.")
        return check_email(value)

    # username must be unique (case-insensitive)
    def validate_username(self, value):
        return check_username(value)

    # 2. Password strength validation
    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("Password must be at least 8 characters long.")
        return value

    def create(self, validated_data):
        validated_data['role'] = 'student'
        return User.objects.create_user(**validated_data)