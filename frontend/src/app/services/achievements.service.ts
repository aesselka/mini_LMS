import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { Enrollment } from '../catalog/course';
import { CourseService } from '../catalog/course-service';
import { API_URL } from './api.config';
import { AuthService } from './auth.service';
import { I18nService } from './i18n.service';
import { PreferencesService } from './preferences.service';
import { ToastService } from './toast.service';

// Цифры, из которых считаются достижения (у студента и преподавателя — свои)
type Stats = Record<string, number>;

interface AchievementDef {
  id: string;
  icon: string; // эмодзи
  target: number; // сколько нужно
  decimals?: number; // для GPA показываем 2 знака
  value: (s: Stats, local: { petClicks: number; searchUsed: boolean }) => number;
}

export interface Achievement {
  id: string;
  icon: string;
  titleKey: string; // ach.<id>.title
  descKey: string; // ach.<id>.desc
  value: number;
  target: number;
  decimals: number;
  unlocked: boolean;
  percent: number; // 0–100 для полоски прогресса
}

// общие «весёлые» достижения — считаются в браузере
const FUN_DEFS: AchievementDef[] = [
  { id: 'explorer', icon: '🧭', target: 1, value: (_s, l) => (l.searchUsed ? 1 : 0) },
  { id: 'capyFriend', icon: '🤎', target: 10, value: (_s, l) => l.petClicks },
];

const STUDENT_DEFS: AchievementDef[] = [
  { id: 'firstCourse', icon: '🌱', target: 1, value: (s) => s['courses'] },
  { id: 'fullLoad', icon: '📚', target: 4, value: (s) => s['courses'] },
  { id: 'firstSubmission', icon: '✍️', target: 1, value: (s) => s['submissions'] },
  { id: 'hardWorker', icon: '💪', target: 5, value: (s) => s['submissions'] },
  { id: 'firstGrade', icon: '⭐', target: 1, value: (s) => s['graded'] },
  { id: 'credits15', icon: '🎯', target: 15, value: (s) => s['credits'] },
  { id: 'goodStudent', icon: '🎓', target: 3, decimals: 2, value: (s) => s['gpa'] },
  { id: 'honor', icon: '🏆', target: 3.67, decimals: 2, value: (s) => s['gpa'] },
  ...FUN_DEFS,
];

// у преподавателя свои достижения: курсы, уроки, проверка работ
const TEACHER_DEFS: AchievementDef[] = [
  { id: 'tFirstCourse', icon: '🌱', target: 1, value: (s) => s['courses'] },
  { id: 'tFaculty', icon: '🏫', target: 3, value: (s) => s['courses'] },
  { id: 'tFirstLesson', icon: '📖', target: 1, value: (s) => s['lessons'] },
  { id: 'tProgram', icon: '🗂️', target: 10, value: (s) => s['lessons'] },
  { id: 'tFirstAssignment', icon: '📝', target: 1, value: (s) => s['assignments'] },
  { id: 'tFirstCheck', icon: '✅', target: 1, value: (s) => s['checked'] },
  { id: 'tChecker', icon: '⚡', target: 20, value: (s) => s['checked'] },
  { id: 'tFinalGrades', icon: '🎓', target: 5, value: (s) => s['finalGrades'] },
  { id: 'tPopular', icon: '👥', target: 20, value: (s) => s['students'] },
  { id: 'tFullHouse', icon: '🏟️', target: 1, value: (s) => s['fullCourses'] },
  ...FUN_DEFS,
];

const REFRESH_EVERY_MS = 20_000;

// Достижения студента и преподавателя. Считаются из данных API + пара «весёлых» локальных.
// Когда открывается новое — капибара поздравляет всплывающим уведомлением.
@Injectable({ providedIn: 'root' })
export class AchievementsService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private courses = inject(CourseService);
  private prefs = inject(PreferencesService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);

  private stats = signal<Stats | null>(null);
  readonly loading = signal(false);
  private lastRefresh = 0;

  readonly isTeacher = computed(() => this.auth.user()?.role === 'teacher');

  readonly achievements = computed<Achievement[]>(() => {
    const s = this.stats() ?? {};
    const local = { petClicks: this.prefs.petClicks(), searchUsed: this.prefs.searchUsed() };
    return (this.isTeacher() ? TEACHER_DEFS : STUDENT_DEFS).map((d) => {
      const value = d.value(s, local) || 0;
      return {
        id: d.id,
        icon: d.icon,
        titleKey: `ach.${d.id}.title`,
        descKey: `ach.${d.id}.desc`,
        value,
        target: d.target,
        decimals: d.decimals ?? 0,
        unlocked: value >= d.target,
        percent: Math.min(100, Math.round((value / d.target) * 100)),
      };
    });
  });

  readonly unlockedCount = computed(() => this.achievements().filter((a) => a.unlocked).length);

  constructor() {
    // следим за новыми достижениями (в том числе «погладил капибару» прямо сейчас)
    effect(() => {
      const list = this.achievements();
      const user = this.auth.user();
      if (!user || (user.role !== 'student' && user.role !== 'teacher') || !this.stats()) return;
      untracked(() => this.celebrateNew(list, user.id));
    });
  }

  // загрузить данные с сервера (не чаще раза в 20 секунд, если не force)
  refresh(force = false): void {
    const user = this.auth.user();
    if (!user || (user.role !== 'student' && user.role !== 'teacher')) return;
    if (!force && Date.now() - this.lastRefresh < REFRESH_EVERY_MS) return;
    this.lastRefresh = Date.now();
    this.loading.set(true);
    if (user.role === 'teacher') this.refreshTeacher(user.id);
    else this.refreshStudent();
  }

  private refreshStudent(): void {
    forkJoin({
      enrollments: this.courses.myEnrollments().pipe(catchError(() => of([] as Enrollment[]))),
      transcript: this.http
        .get<{ total_credits: number; gpa: number | null }>(`${API_URL}/transcript/`)
        .pipe(catchError(() => of({ total_credits: 0, gpa: null }))),
      submissions: this.http.get<unknown[]>(`${API_URL}/submissions/`).pipe(catchError(() => of([] as unknown[]))),
    }).subscribe(({ enrollments, transcript, submissions }) => {
      this.stats.set({
        courses: enrollments.length,
        graded: enrollments.filter((e: Enrollment) => !!e.grade).length,
        submissions: submissions.length,
        credits: transcript.total_credits ?? 0,
        gpa: transcript.gpa ?? 0,
      });
      this.loading.set(false);
    });
  }

  // бэкенд сам отдаёт преподавателю только его уроки, задания, работы и записи
  private refreshTeacher(userId: number): void {
    const list = <T>(path: string) => this.http.get<T[]>(`${API_URL}/${path}/`).pipe(catchError(() => of([] as T[])));
    forkJoin({
      courses: list<{ teacher?: { id: number }; students_count: number; max_students: number }>('courses'),
      lessons: list<unknown>('lessons'),
      assignments: list<unknown>('assignments'),
      submissions: list<{ score: number | null }>('submissions'),
      enrollments: list<{ grade: string | null }>('enrollments'),
    }).subscribe(({ courses, lessons, assignments, submissions, enrollments }) => {
      const mine = courses.filter((c) => c.teacher?.id === userId);
      this.stats.set({
        courses: mine.length,
        lessons: lessons.length,
        assignments: assignments.length,
        checked: submissions.filter((s) => s.score !== null).length,
        finalGrades: enrollments.filter((e) => !!e.grade).length,
        students: mine.reduce((n, c) => n + c.students_count, 0),
        fullCourses: mine.filter((c) => c.max_students > 0 && c.students_count >= c.max_students).length,
      });
      this.loading.set(false);
    });
  }

  // после выхода из аккаунта
  reset(): void {
    this.stats.set(null);
    this.lastRefresh = 0;
  }

  private celebrateNew(list: Achievement[], userId: number): void {
    const key = `lms_ach_seen_${userId}`;
    const stored = localStorage.getItem(key);
    const unlocked = list.filter((a) => a.unlocked).map((a) => a.id);

    // первый раз — просто запоминаем, чтобы не засыпать человека уведомлениями
    if (stored === null) {
      localStorage.setItem(key, JSON.stringify(unlocked));
      return;
    }

    const seen = new Set<string>(JSON.parse(stored) as string[]);
    const fresh = list.filter((a) => a.unlocked && !seen.has(a.id));
    if (!fresh.length) return;

    for (const a of fresh) {
      this.toast.show('ach.unlocked', { title: this.i18n.t(a.titleKey) }, 'achievement', a.icon, 6000);
      seen.add(a.id);
    }
    localStorage.setItem(key, JSON.stringify([...seen]));
  }
}
