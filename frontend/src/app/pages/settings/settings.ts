import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvatarView } from '../../components/avatar/avatar';
import { I18nService } from '../../services/i18n.service';
import { PreferencesService } from '../../services/preferences.service';
import { ThemeService } from '../../services/theme.service';
import { TranslatePipe } from '../../services/translate.pipe';

// Страница «Настройки»: тема, язык и питомец-капибара (аватар — в «Редактировать профиль»)
@Component({
  selector: 'app-settings',
  imports: [RouterLink, TranslatePipe, AvatarView],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class Settings {
  protected prefs = inject(PreferencesService);
  protected theme = inject(ThemeService);
  protected i18n = inject(I18nService);

  protected error = signal(''); // ключ перевода
  protected saved = signal(false); // короткое «Сохранено»
  private savedTimer?: ReturnType<typeof setTimeout>;

  togglePet(): void {
    this.save(() => this.prefs.setPetEnabled(!this.prefs.petEnabled()));
  }

  private save(action: () => void): void {
    this.error.set('');
    try {
      action();
    } catch {
      this.error.set('settings.errors.storage'); // память браузера переполнена
      return;
    }
    this.saved.set(true);
    clearTimeout(this.savedTimer);
    this.savedTimer = setTimeout(() => this.saved.set(false), 1500);
  }
}
