import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CourseFormView } from '../../components/course-form/course-form';
import { I18nService } from '../../services/i18n.service';
import { CourseForm, TeacherCourse, TeacherService, WaitlistEntry, apiError } from '../../services/teacher.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { AssignmentsTab } from './assignments-tab';
import { formatDate } from './dates';
import { LessonsTab } from './lessons-tab';
import { StudentsTab } from './students-tab';

type Tab = 'students' | 'assignments' | 'lessons' | 'waitlist' | 'settings';
const TABS: Tab[] = ['students', 'assignments', 'lessons', 'waitlist', 'settings'];

// Страница одного курса для преподавателя: вкладки студенты / задания / уроки / очередь / настройки.
@Component({
  selector: 'app-teacher-course',
  imports: [TranslatePipe, RouterLink, CourseFormView, StudentsTab, AssignmentsTab, LessonsTab],
  templateUrl: './teacher-course.html',
  styleUrl: './teacher-tabs.css',
})
export class TeacherCoursePage implements OnInit {
  private api = inject(TeacherService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected i18n = inject(I18nService);

  protected readonly tabs = TABS;
  protected course = signal<TeacherCourse | null>(null);
  protected allCourses = signal<TeacherCourse[]>([]);
  protected waitlist = signal<WaitlistEntry[]>([]);
  protected tab = signal<Tab>('students');
  protected openAssignment = signal<number | null>(null);
  protected error = signal('');
  protected busy = signal(false);
  protected saved = signal(false);

  protected id = computed(() => this.course()?.id ?? 0);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    // ?tab=assignments&open=5 — ссылки из кабинета ведут сразу к нужной работе
    this.route.queryParamMap.subscribe((q) => {
      const tab = q.get('tab') as Tab | null;
      if (tab && TABS.includes(tab)) this.tab.set(tab);
      const open = Number(q.get('open'));
      this.openAssignment.set(open || null);
    });
    this.api.course(id).subscribe({
      next: (c) => this.course.set(c),
      error: (e: HttpErrorResponse) => this.error.set(apiError(e)),
    });
    this.api.allCourses().subscribe({ next: (list) => this.allCourses.set(list) });
    this.api.waitlist(id).subscribe({ next: (w) => this.waitlist.set(w) });
  }

  select(tab: Tab): void {
    this.tab.set(tab);
    this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }

  update(form: CourseForm): void {
    const c = this.course();
    if (!c) return;
    this.busy.set(true);
    this.error.set('');
    this.saved.set(false);
    this.api.updateCourse(c.id, form).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.saved.set(true);
        this.course.set(updated);
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(apiError(e));
      },
    });
  }

  remove(): void {
    const c = this.course();
    if (!c || !confirm(this.i18n.t('tc.confirmDeleteCourse', { code: c.code }))) return;
    this.api.deleteCourse(c.id).subscribe({
      next: () => this.router.navigate(['/teacher']),
      error: (e: HttpErrorResponse) => this.error.set(apiError(e)),
    });
  }

  date(d: string): string {
    return formatDate(d, this.i18n.lang(), true);
  }
}
