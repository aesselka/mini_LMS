from django.conf import settings
from django.core.mail import send_mail
from django.utils.html import escape


def course_link(course):
    # link to the course page on the frontend
    return f"{settings.FRONTEND_URL}/courses/{course.id}"


def make_text(user, lines, button):
    # plain text version - for mail apps without html
    text = f"Hello, {user.username}!\n\n" + "\n".join(lines) + "\n"
    if button:
        label, url = button
        text += f"\n{label}: {url}\n"
    return text


def make_html(user, lines, button):
    # html version - same style as the password reset email
    # escape() so a course title like "<b>" is shown as text
    paragraphs = "".join(f"<p>{escape(line)}</p>" for line in lines)
    button_html = ""
    if button:
        label, url = button
        button_html = (
            f'<p style="text-align:center;margin:24px 0">'
            f'<a href="{escape(url)}" style="background:#4f46e5;color:#fff;padding:12px 24px;'
            f'border-radius:10px;text-decoration:none;font-weight:bold">{escape(label)}</a></p>'
        )
    return (
        '<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;'
        'border:1px solid #e5e7eb;border-radius:16px">'
        '<h2 style="margin:0 0 8px;color:#4f46e5">CapyClass</h2>'
        f"<p>Hello, <b>{escape(user.username)}</b>!</p>"
        f"{paragraphs}{button_html}"
        '<p style="color:#6b7280;font-size:13px">This email was sent automatically by CapyClass.</p>'
        "</div>"
    )


def send_course_email(user, subject, lines, button=None):
    # button = (label, url) or None
    # user has no email - nothing to send
    if not user.email:
        return False
    try:
        send_mail(
            subject=f"CapyClass: {subject}",
            message=make_text(user, lines, button),
            html_message=make_html(user, lines, button),
            from_email=None,  # DEFAULT_FROM_EMAIL from settings
            recipient_list=[user.email],
        )
        return True
    except Exception as exc:
        # email error must not break enrollment, just show it in the terminal
        print(f"[course email] not sent to {user.email}: {exc}")
        return False


def email_enrolled(enrollment):
    course = enrollment.course
    lines = [f"You are enrolled in {course.code} {course.title}."]
    return send_course_email(enrollment.student, f"you are enrolled in {course.code}", lines,
                             ("Open the course", course_link(course)))


def email_waitlist_joined(entry):
    course = entry.course
    lines = [
        f"{course.code} {course.title} is full, so you are in the waitlist.",
        f"Your place in the queue: {entry.position}.",
        "When a seat is free, you will be enrolled automatically.",
    ]
    return send_course_email(entry.student, f"waitlist for {course.code}, place {entry.position}", lines)


def email_promoted(student, course):
    lines = [
        f"A seat is free in {course.code} {course.title}.",
        "You were first in the waitlist, so you are enrolled now.",
    ]
    return send_course_email(student, f"a seat is free - you are enrolled in {course.code}", lines,
                             ("Open the course", course_link(course)))


def email_welcome(user):
    lines = [
        f"Your CapyClass account was created with this email: {user.email}",
        "If you forget your password, use \"Forgot password\" on the login page.",
        "If it was not you, just ignore this email.",
    ]
    return send_course_email(user, "your account is created", lines,
                             ("Log in", f"{settings.FRONTEND_URL}/login"))
