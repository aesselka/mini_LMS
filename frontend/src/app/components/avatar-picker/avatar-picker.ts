import { Component, computed, inject, output, signal } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Avatar, AvatarColor, PreferencesService, TeacherTheme } from '../../services/preferences.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { AvatarView } from '../avatar/avatar';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 МБ

interface Preset {
  id: string; // ключ названия: avatar.preset.<id>
  avatar: Extract<Avatar, { kind: 'preset' }>;
}

const COLORS: AvatarColor[] = ['brown', 'golden', 'gray', 'pink', 'mint', 'blue'];

// студенты — капибары шести цветов
const STUDENT_PRESETS: Preset[] = COLORS.map((color) => ({ id: color, avatar: { kind: 'preset', color } }));

// преподаватели — капибары по предметам
const TEACHER_PRESETS: Preset[] = (
  [
    ['apple', 'brown'],
    ['board', 'golden'],
    ['goggles', 'gray'],
    ['headphones', 'pink'],
    ['beret', 'mint'],
    ['code', 'blue'],
  ] as [TeacherTheme, AvatarColor][]
).map(([theme, color]) => ({ id: theme, avatar: { kind: 'preset', color, theme } }));

// Выбор аватара: пиксельная капибара одного из цветов, своё фото или буква имени.
// Аватар сохраняется сразу (в браузере, отдельно для каждого аккаунта).
@Component({
  selector: 'app-avatar-picker',
  imports: [TranslatePipe, AvatarView],
  templateUrl: './avatar-picker.html',
  styleUrl: './avatar-picker.css',
})
export class AvatarPicker {
  protected prefs = inject(PreferencesService);
  // сообщить странице, что аватар поменялся (для «Сохранено»)
  readonly changed = output<void>();

  private auth = inject(AuthService);
  protected error = signal(''); // ключ перевода

  // у преподавателя свой набор аватаров
  protected readonly isTeacher = computed(() => this.auth.user()?.role === 'teacher');
  protected readonly presets = computed(() => (this.isTeacher() ? TEACHER_PRESETS : STUDENT_PRESETS));

  isSelected(p: Preset): boolean {
    const a = this.prefs.avatar();
    return a.kind === 'preset' && a.color === p.avatar.color && (a.theme ?? null) === (p.avatar.theme ?? null);
  }

  choose(p: Preset): void {
    this.apply(p.avatar);
  }

  useInitials(): void {
    this.apply({ kind: 'initials' });
  }

  async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // чтобы можно было выбрать тот же файл ещё раз
    this.error.set('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.error.set('settings.errors.notImage');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      this.error.set('settings.errors.tooBig');
      return;
    }
    try {
      this.apply({ kind: 'photo', dataUrl: await this.prefs.photoToDataUrl(file) });
    } catch {
      this.error.set('settings.errors.photo');
    }
  }

  private apply(avatar: Avatar): void {
    this.error.set('');
    try {
      this.prefs.setAvatar(avatar);
      this.changed.emit();
    } catch {
      this.error.set('settings.errors.storage'); // память браузера переполнена
    }
  }
}
