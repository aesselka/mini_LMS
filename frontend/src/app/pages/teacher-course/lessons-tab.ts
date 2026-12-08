import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../services/i18n.service';
import { Lesson, TeacherService, apiError } from '../../services/teacher.service';
import { TranslatePipe } from '../../services/translate.pipe';

interface LessonDraft {
  order: number;
  title: string;
  content: string;
}

// Вкладка «Уроки»: программа курса по порядку.
@Component({
  selector: 'app-lessons-tab',
  imports: [FormsModule, TranslatePipe],
  templateUrl: './lessons-tab.html',
  styleUrl: './teacher-tabs.css',
})
export class LessonsTab implements OnInit {
  readonly courseId = input.required<number>();

  private api = inject(TeacherService);
  private i18n = inject(I18nService);

  protected lessons = signal<Lesson[]>([]);
  protected loading = signal(true);
  protected error = signal('');
  protected editing = signal<number | null>(null);
  protected busy = signal(false);
  protected draft: LessonDraft = { order: 1, title: '', content: '' };

  ngOnInit(): void {
    this.api.lessons(this.courseId()).subscribe({
      next: (list) => {
        this.lessons.set(this.sorted(list));
        this.loading.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(apiError(e));
        this.loading.set(false);
      },
    });
  }

  startCreate(): void {
    const next = Math.max(0, ...this.lessons().map((l) => l.order)) + 1;
    this.draft = { order: next, title: '', content: '' };
    this.editing.set(0);
  }

  startEdit(l: Lesson): void {
    this.draft = { order: l.order, title: l.title, content: l.content };
    this.editing.set(l.id);
  }

  save(): void {
    const id = this.editing();
    if (id === null) return;
    const body = { ...this.draft, course: this.courseId() };
    this.busy.set(true);
    this.error.set('');
    const request = id === 0 ? this.api.createLesson(body) : this.api.updateLesson(id, body);
    request.subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.editing.set(null);
        this.lessons.update((list) =>
          this.sorted(id === 0 ? [...list, saved] : list.map((l) => (l.id === saved.id ? saved : l))),
        );
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(apiError(e));
      },
    });
  }

  remove(l: Lesson): void {
    if (!confirm(this.i18n.t('tc.confirmDeleteLesson', { title: l.title }))) return;
    this.api.deleteLesson(l.id).subscribe({
      next: () => this.lessons.update((list) => list.filter((x) => x.id !== l.id)),
      error: (e: HttpErrorResponse) => this.error.set(apiError(e)),
    });
  }

  private sorted(list: Lesson[]): Lesson[] {
    return [...list].sort((a, b) => a.order - b.order);
  }
}
