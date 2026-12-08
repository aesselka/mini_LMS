import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AvatarPicker } from '../../components/avatar-picker/avatar-picker';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { TranslatePipe } from '../../services/translate.pipe';

type Field = 'username' | 'first_name' | 'last_name' | 'email';
type NickState = 'same' | 'checking' | 'free' | 'taken' | 'invalid';

// ответы бэкенда -> ключи перевода
const SERVER_ERRORS: Record<string, string> = {
  'This username is already taken.': 'editProfile.err.usernameTaken',
  'Username: 3-30 characters, only letters, digits and . _ - @ +': 'editProfile.err.usernameFormat',
  'This email is already used by another account.': 'editProfile.err.emailTaken',
  'Enter a valid email address.': 'editProfile.err.emailFormat',
};

const USERNAME_RE = /^[\p{L}\p{N}_.@+-]{3,30}$/u; // как на бэкенде
const EMAIL_RE = /^[\w.+-]+@[\w.-]+\.\w+$/;

// «Редактировать профиль»: аватар, ник и личные данные. Ник и email не должны повторяться.
@Component({
  selector: 'app-profile-edit',
  imports: [TranslatePipe, RouterLink, AvatarPicker],
  templateUrl: './profile-edit.html',
  styleUrl: './profile-edit.css',
})
export class ProfileEdit implements OnDestroy {
  protected auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  private user = this.auth.user();
  protected username = signal(this.user?.username ?? '');
  protected firstName = signal(this.user?.first_name ?? '');
  protected lastName = signal(this.user?.last_name ?? '');
  protected email = signal(this.user?.email ?? '');

  protected nick = signal<NickState>('same');
  protected errors = signal<Partial<Record<Field, string>>>({});
  protected saving = signal(false);
  protected avatarSaved = signal(false);
  private checkTimer?: ReturnType<typeof setTimeout>;
  private avatarTimer?: ReturnType<typeof setTimeout>;

  protected changed = computed(() => {
    const u = this.auth.user();
    if (!u) return false;
    return (
      this.username().trim() !== u.username ||
      this.firstName().trim() !== (u.first_name ?? '') ||
      this.lastName().trim() !== (u.last_name ?? '') ||
      this.email().trim().toLowerCase() !== (u.email ?? '').toLowerCase()
    );
  });

  protected emailInvalid = computed(() => !!this.email().trim() && !EMAIL_RE.test(this.email().trim()));

  protected canSave = computed(
    () =>
      this.changed() &&
      !this.saving() &&
      !this.emailInvalid() &&
      !!this.email().trim() &&
      (this.nick() === 'same' || this.nick() === 'free'),
  );

  // ---------- ник: проверка «свободен / занят» во время ввода ----------
  onUsername(value: string): void {
    this.username.set(value);
    this.clearError('username');
    clearTimeout(this.checkTimer);
    const nick = value.trim();
    if (nick.toLowerCase() === (this.auth.user()?.username ?? '').toLowerCase()) {
      this.nick.set('same');
      return;
    }
    if (!USERNAME_RE.test(nick)) {
      this.nick.set('invalid');
      return;
    }
    this.nick.set('checking');
    this.checkTimer = setTimeout(() => {
      this.auth.checkUsername(nick).subscribe({
        next: (res) => {
          if (this.username().trim() === nick) this.nick.set(res.available ? 'free' : 'taken');
        },
        error: () => this.nick.set('free'), // проверка не удалась — окончательно проверит сохранение
      });
    }, 400);
  }

  set(field: Exclude<Field, 'username'>, value: string): void {
    ({ first_name: this.firstName, last_name: this.lastName, email: this.email })[field].set(value);
    this.clearError(field);
  }

  save(): void {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.errors.set({});
    this.auth
      .updateProfile({
        username: this.username().trim(),
        first_name: this.firstName().trim(),
        last_name: this.lastName().trim(),
        email: this.email().trim(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.show('editProfile.savedToast', undefined, 'success', '✓');
          this.router.navigate(['/profile']);
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          const body = (err.error ?? {}) as Record<string, unknown>;
          const next: Partial<Record<Field, string>> = {};
          for (const field of ['username', 'first_name', 'last_name', 'email'] as Field[]) {
            const msg = Array.isArray(body[field]) ? String((body[field] as unknown[])[0]) : '';
            if (msg) next[field] = SERVER_ERRORS[msg] ?? msg;
          }
          if (!Object.keys(next).length) next.email = err.status === 0 ? 'errors.network' : 'editProfile.err.unknown';
          if (next.username) this.nick.set('taken');
          this.errors.set(next);
        },
      });
  }

  onAvatarChanged(): void {
    this.avatarSaved.set(true);
    clearTimeout(this.avatarTimer);
    this.avatarTimer = setTimeout(() => this.avatarSaved.set(false), 1500);
  }

  ngOnDestroy(): void {
    clearTimeout(this.checkTimer);
    clearTimeout(this.avatarTimer);
  }

  private clearError(field: Field): void {
    if (this.errors()[field]) this.errors.update((e) => ({ ...e, [field]: undefined }));
  }
}
