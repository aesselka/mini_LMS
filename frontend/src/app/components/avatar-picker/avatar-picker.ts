import { Component, inject, output, signal } from '@angular/core';
import { Avatar, AvatarColor, PreferencesService } from '../../services/preferences.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { AvatarView } from '../avatar/avatar';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 МБ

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

  protected readonly colors: AvatarColor[] = ['brown', 'golden', 'gray', 'pink', 'mint', 'blue'];
  protected error = signal(''); // ключ перевода

  // готовые варианты для сетки выбора (создаются один раз)
  private readonly presets = new Map<AvatarColor, Avatar>(this.colors.map((color) => [color, { kind: 'preset', color }]));

  presetAvatar(color: AvatarColor): Avatar {
    return this.presets.get(color)!;
  }

  isSelected(color: AvatarColor): boolean {
    const a = this.prefs.avatar();
    return a.kind === 'preset' && a.color === color;
  }

  choosePreset(color: AvatarColor): void {
    this.apply({ kind: 'preset', color });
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
