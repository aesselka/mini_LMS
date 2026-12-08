import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AssignmentItem, Course, Enrollment, TeacherCourse, errorText, teacherName } from '../course';
import { CourseService } from '../course-service';
import { Session } from '../../core/session';
import { TranslatePipe } from '../../services/translate.pipe';
import { GradeSimulatorComponent } from '../../components/grade-simulator/grade-simulator';
import { DeadlineCalendar } from '../../components/deadline-calendar/deadline-calendar';

interface Row { enrollment: Enrollment; course: Course | undefined; }

@Component({
  selector: 'app-my-courses',
  standalone: true,
  imports: [RouterLink, TranslatePipe, GradeSimulatorComponent, DeadlineCalendar],
  templateUrl: './my-courses.html',
  styleUrl: './my-courses.css',
})
export class MyCourses {
  private api = inject(CourseService);
  protected session = inject(Session);

  // student
  readonly rows = signal<Row[]>([]);
  readonly confirmId = signal<number | null>(null);   // enrollment waiting for "Yes, leave"
  readonly busyId = signal<number | null>(null);
  readonly rowError = signal('');

  // teacher
  readonly teacherCourses = signal<TeacherCourse[]>([]);
  readonly openId = signal<number | null>(null);      // course with expanded student list

  // both: homework + deadlines
  readonly assignments = signal<AssignmentItem[]>([]);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly teacherName = teacherName;

  constructor() {
    if (!this.session.token()) { this.loading.set(false); return; }

    // homework and deadlines: the page works even if this request fails
    this.api.myAssignments().subscribe({
      next: list => this.assignments.set(list),
      error: () => { /* no homework block */ },
    });

    if (this.session.isTeacher()) {
      this.api.teacherCourses().subscribe({
        next: list => { this.teacherCourses.set(list); this.loading.set(false); },
        error: err => { this.error.set(errorText(err, 'myCourses.loadError')); this.loading.set(false); },
      });
      return;
    }

    // the enrollment only has course id + title, so join with the course list for code / teacher
    forkJoin({ enrollments: this.api.myEnrollments(), courses: this.api.getCourses() }).subscribe({
      next: ({ enrollments, courses }) => {
        const byId = new Map(courses.map(c => [c.id, c]));
        this.rows.set(enrollments.map(e => ({ enrollment: e, course: byId.get(e.course) })));
        this.loading.set(false);
      },
      error: err => {
        this.error.set(errorText(err, 'myCourses.loadError'));
        this.loading.set(false);
      },
    });
  }

  toggleCourse(id: number): void {
    this.openId.update(cur => (cur === id ? null : id));
  }

  leave(row: Row): void {
    this.busyId.set(row.enrollment.id);
    this.rowError.set('');
    this.api.unenroll(row.enrollment.id, row.enrollment.course).subscribe({
      next: () => {
        this.rows.update(list => list.filter(r => r.enrollment.id !== row.enrollment.id));
        this.busyId.set(null);
        this.confirmId.set(null);
      },
      error: err => { this.busyId.set(null); this.rowError.set(errorText(err)); },
    });
  }
}