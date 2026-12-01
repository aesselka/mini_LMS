import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CourseFormView } from '../../components/course-form/course-form';
import { AuthService } from '../../services/auth.service';
import { I18nService } from '../../services/i18n.service';
import {
  Assignment,
  CourseForm,
  Submission,
  TeacherCourse,
  TeacherService,
  apiError,
} from '../../services/teacher.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { daysUntil, formatDate } from '../teacher-course/dates';

// Кабинет преподавателя: мои курсы + «требует внимания» (непроверенные работы, дедлайны).
@Component({
  selector: 'app-teacher-dashboard',
  imports: [TranslatePipe, RouterLink, CourseFormView],
  templateUrl: './teacher-dashboard.html',
  styleUrl: './teacher-dashboard.css',
})
export class TeacherDashboard implements OnInit {
  private api = inject(TeacherService);
  private auth = inject(AuthService);
  private router = inject(Router);
  protected i18n = inject(I18nService);

  protected courses = signal<TeacherCourse[]>([]);
  protected allCourses = signal<TeacherCourse[]>([]);
  protected assignments = signal<Assignment[]>([]);
  protected submissions = signal<Submission[]>([]);
  protected loading = signal(true);
  protected error = signal('');
  protected creating = signal(false);
  protected busy = signal(false);

  protected name = computed(() => {
    const u = this.auth.user();
    return u?.first_name || u?.username || '';
  });

  private courseOf = computed(() => {
    const byAssignment = new Map<number, Assignment>();
    for (const a of this.assignments()) byAssignment.set(a.id, a);
    return byAssignment;
  });

  // непроверенные работы: сначала самые старые
  protected toGrade = computed(() => {
    const mine = new Map(this.courses().map((c) => [c.id, c]));
    return this.submissions()
      .filter((s) => s.score === null)
      .map((s) => ({ s, a: this.courseOf().get(s.assignment) }))
      .filter((x) => x.a && mine.has(x.a.course))
      .map((x) => ({ ...x, course: mine.get(x.a!.course)! }))
      .sort((x, y) => x.s.submitted_at.localeCompare(y.s.submitted_at));
  });

  // дедлайны на ближайшие 7 дней
  protected deadlines = computed(() => {
    const mine = new Map(this.courses().map((c) => [c.id, c]));
    return this.assignments()
      .filter((a) => a.due_date && mine.has(a.course))
      .map((a) => ({ a, course: mine.get(a.course)!, days: daysUntil(a.due_date!) }))
      .filter((x) => x.days >= 0 && x.days <= 7)
      .sort((x, y) => x.days - y.days);
  });

  protected ungradedByCourse = computed(() => {
    const count = new Map<number, number>();
    for (const x of this.toGrade()) count.set(x.course.id, (count.get(x.course.id) ?? 0) + 1);
    return count;
  });

  protected totalStudents = computed(() => this.courses().reduce((n, c) => n + c.students_count, 0));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const me = this.auth.user()?.id;
    forkJoin({
      courses: this.api.allCourses(),
      assignments: this.api.allAssignments(),
      submissions: this.api.allSubmissions(),
    }).subscribe({
      next: ({ courses, assignments, submissions }) => {
        this.allCourses.set(courses);
        this.courses.set(courses.filter((c) => c.teacher?.id === me));
        this.assignments.set(assignments);
        this.submissions.set(submissions);
        this.loading.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(apiError(e));
        this.loading.set(false);
      },
    });
  }

  create(form: CourseForm): void {
    this.busy.set(true);
    this.error.set('');
    this.api.createCourse(form).subscribe({
      next: (c) => {
        this.busy.set(false);
        this.creating.set(false);
        this.router.navigate(['/teacher/courses', c.id]);
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(apiError(e));
      },
    });
  }

  fill(c: TeacherCourse): number {
    return c.max_students ? Math.min(100, Math.round((c.students_count / c.max_students) * 100)) : 0;
  }

  date(d: string): string {
    return formatDate(d, this.i18n.lang());
  }
}
