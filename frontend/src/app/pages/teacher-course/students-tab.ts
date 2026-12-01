import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { I18nService } from '../../services/i18n.service';
import {
  Assignment,
  CourseStudent,
  GRADES,
  Submission,
  TeacherService,
  apiError,
} from '../../services/teacher.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { formatDate } from './dates';

interface Row {
  enrollment: CourseStudent;
  submitted: number;
  // средний процент по проверенным работам (null — проверенных нет)
  average: number | null;
}

// Вкладка «Студенты»: журнал — сданные работы, средний балл и итоговая буквенная оценка.
@Component({
  selector: 'app-students-tab',
  imports: [TranslatePipe],
  templateUrl: './students-tab.html',
  styleUrl: './teacher-tabs.css',
})
export class StudentsTab implements OnInit {
  readonly courseId = input.required<number>();

  private api = inject(TeacherService);
  protected i18n = inject(I18nService);
  protected readonly grades = GRADES;

  protected students = signal<CourseStudent[]>([]);
  private assignments = signal<Assignment[]>([]);
  private submissions = signal<Submission[]>([]);
  protected loading = signal(true);
  protected error = signal('');
  protected savedId = signal<number | null>(null);
  protected query = signal('');

  protected rows = computed<Row[]>(() => {
    const max = new Map(this.assignments().map((a) => [a.id, a.max_score]));
    const q = this.query().trim().toLowerCase();
    return this.students()
      .filter((e) => !q || e.student.toLowerCase().includes(q))
      .map((enrollment) => {
        const mine = this.submissions().filter((s) => s.student === enrollment.student && max.has(s.assignment));
        const graded = mine.filter((s) => s.score !== null);
        const got = graded.reduce((n, s) => n + (s.score ?? 0), 0);
        const total = graded.reduce((n, s) => n + (max.get(s.assignment) ?? 0), 0);
        return {
          enrollment,
          submitted: mine.length,
          average: total ? Math.round((got / total) * 100) : null,
        };
      });
  });

  protected assignmentCount = computed(() => this.assignments().length);

  ngOnInit(): void {
    const id = this.courseId();
    forkJoin({
      students: this.api.students(id),
      assignments: this.api.assignments(id),
      submissions: this.api.allSubmissions(),
    }).subscribe({
      next: ({ students, assignments, submissions }) => {
        this.students.set(students);
        this.assignments.set(assignments);
        const ids = new Set(assignments.map((a) => a.id));
        this.submissions.set(submissions.filter((s) => ids.has(s.assignment)));
        this.loading.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(apiError(e));
        this.loading.set(false);
      },
    });
  }

  // оценка сохраняется сразу при выборе
  setGrade(row: Row, grade: string): void {
    this.error.set('');
    this.savedId.set(null);
    this.api.setGrade(row.enrollment.id, grade).subscribe({
      next: (updated) => {
        this.students.update((list) => list.map((e) => (e.id === updated.id ? updated : e)));
        this.savedId.set(updated.id);
      },
      error: (e: HttpErrorResponse) => this.error.set(apiError(e)),
    });
  }

  // журнал в CSV — открывается в Excel / Google Таблицах
  exportCsv(): void {
    const head = ['student', 'enrolled', 'submitted', 'average_%', 'grade'];
    const lines = this.rows().map((r) =>
      [r.enrollment.student, r.enrollment.enroll_date, r.submitted, r.average ?? '', r.enrollment.grade ?? '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `gradebook-${this.courseId()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  date(d: string): string {
    return formatDate(d, this.i18n.lang());
  }

  level(avg: number | null): string {
    if (avg === null) return '';
    return avg >= 85 ? 'good' : avg >= 60 ? 'mid' : 'low';
  }
}
