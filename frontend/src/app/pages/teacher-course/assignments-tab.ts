import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { I18nService } from '../../services/i18n.service';
import { Assignment, CourseStudent, Submission, TeacherService, apiError } from '../../services/teacher.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { daysUntil, formatDate } from './dates';

interface AssignmentDraft {
  title: string;
  description: string;
  due_date: string;
  max_score: number;
}

// Вкладка «Задания»: создать / изменить / удалить задание и проверить сданные работы.
@Component({
  selector: 'app-assignments-tab',
  imports: [FormsModule, TranslatePipe],
  templateUrl: './assignments-tab.html',
  styleUrl: './teacher-tabs.css',
})
export class AssignmentsTab implements OnInit {
  readonly courseId = input.required<number>();
  // какое задание раскрыть сразу (ссылка «проверить» из кабинета)
  readonly openId = input<number | null>(null);

  private api = inject(TeacherService);
  protected i18n = inject(I18nService);

  protected assignments = signal<Assignment[]>([]);
  protected submissions = signal<Submission[]>([]);
  protected students = signal<CourseStudent[]>([]);
  protected loading = signal(true);
  protected error = signal('');

  // форма: null — закрыта, 0 — новое задание, id — изменение
  protected editing = signal<number | null>(null);
  protected draft: AssignmentDraft = this.emptyDraft();
  protected busy = signal(false);

  protected expanded = signal<number | null>(null);
  // баллы, которые преподаватель вводит, до сохранения
  protected scores: Record<number, number | null> = {};
  protected savedId = signal<number | null>(null);

  protected byAssignment = computed(() => {
    const map = new Map<number, Submission[]>();
    for (const s of this.submissions()) {
      map.set(s.assignment, [...(map.get(s.assignment) ?? []), s]);
    }
    return map;
  });

  constructor() {
    effect(() => {
      const id = this.openId();
      if (id) this.expanded.set(id);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const id = this.courseId();
    forkJoin({
      assignments: this.api.assignments(id),
      submissions: this.api.allSubmissions(),
      students: this.api.students(id),
    }).subscribe({
      next: ({ assignments, submissions, students }) => {
        const ids = new Set(assignments.map((a) => a.id));
        this.assignments.set(assignments);
        this.submissions.set(submissions.filter((s) => ids.has(s.assignment)));
        this.students.set(students);
        for (const s of this.submissions()) this.scores[s.id] = s.score;
        this.loading.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(apiError(e));
        this.loading.set(false);
      },
    });
  }

  // ---------- форма задания ----------
  startCreate(): void {
    this.draft = this.emptyDraft();
    this.editing.set(0);
  }

  startEdit(a: Assignment): void {
    this.draft = { title: a.title, description: a.description, due_date: a.due_date ?? '', max_score: a.max_score };
    this.editing.set(a.id);
  }

  saveDraft(): void {
    const id = this.editing();
    if (id === null) return;
    const body = { ...this.draft, due_date: this.draft.due_date || null, course: this.courseId() };
    this.busy.set(true);
    this.error.set('');
    const request = id === 0 ? this.api.createAssignment(body) : this.api.updateAssignment(id, body);
    request.subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.editing.set(null);
        this.assignments.update((list) =>
          (id === 0 ? [...list, saved] : list.map((a) => (a.id === saved.id ? saved : a))).sort((x, y) =>
            (x.due_date ?? '9999').localeCompare(y.due_date ?? '9999'),
          ),
        );
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(apiError(e));
      },
    });
  }

  remove(a: Assignment): void {
    if (!confirm(this.i18n.t('tc.confirmDeleteAssignment', { title: a.title }))) return;
    this.api.deleteAssignment(a.id).subscribe({
      next: () => this.assignments.update((list) => list.filter((x) => x.id !== a.id)),
      error: (e: HttpErrorResponse) => this.error.set(apiError(e)),
    });
  }

  // ---------- проверка работ ----------
  toggle(a: Assignment): void {
    this.expanded.update((id) => (id === a.id ? null : a.id));
  }

  ungraded(a: Assignment): number {
    return (this.byAssignment().get(a.id) ?? []).filter((s) => s.score === null).length;
  }

  // кто из записанных ещё не сдал
  missing(a: Assignment): string[] {
    const done = new Set((this.byAssignment().get(a.id) ?? []).map((s) => s.student));
    return this.students()
      .map((e) => e.student)
      .filter((name) => !done.has(name));
  }

  saveScore(s: Submission, a: Assignment): void {
    const score = this.scores[s.id];
    if (score === null || score === undefined || score < 0 || score > a.max_score) {
      this.error.set(this.i18n.t('tc.scoreRange', { max: a.max_score }));
      return;
    }
    this.error.set('');
    this.savedId.set(null);
    this.api.setScore(s.id, Math.round(score)).subscribe({
      next: (updated) => {
        this.submissions.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        this.savedId.set(updated.id);
      },
      error: (e: HttpErrorResponse) => this.error.set(apiError(e)),
    });
  }

  due(a: Assignment): { text: string; late: boolean } {
    if (!a.due_date) return { text: this.i18n.t('tc.noDue'), late: false };
    const days = daysUntil(a.due_date);
    return { text: formatDate(a.due_date, this.i18n.lang()), late: days < 0 };
  }

  date(d: string): string {
    return formatDate(d, this.i18n.lang(), true);
  }

  private emptyDraft(): AssignmentDraft {
    return { title: '', description: '', due_date: '', max_score: 100 };
  }
}
