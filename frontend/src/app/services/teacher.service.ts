import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from './api.config';
import { AuthService } from './auth.service';

export interface TeacherCourse {
  id: number;
  code: string;
  title: string;
  description: string | null;
  credits: number;
  max_students: number;
  seats_left: number;
  waitlist_count: number;
  prerequisites: number[];
  prerequisite_codes: string[];
  students_count: number;
  teacher?: { id: number; username: string; first_name: string; last_name: string };
}

// поля, которые преподаватель может отправить при создании / изменении курса
export interface CourseForm {
  code: string;
  title: string;
  description: string;
  credits: number;
  max_students: number;
  prerequisites: number[];
}

export interface CourseStudent {
  id: number;
  student: string;
  course: number;
  enroll_date: string;
  grade: string | null;
}

export interface Lesson {
  id: number;
  course: number;
  title: string;
  content: string;
  order: number;
  created_at: string;
}

export interface Assignment {
  id: number;
  course: number;
  title: string;
  description: string;
  due_date: string | null;
  max_score: number;
  created_at: string;
}

export interface Submission {
  id: number;
  assignment: number;
  assignment_title: string;
  student: string;
  answer: string;
  submitted_at: string;
  score: number | null;
}

export interface WaitlistEntry {
  id: number;
  student: string;
  course: number;
  course_code: string;
  position: number;
  joined_at: string;
}

// буквенные оценки — те же, что в GRADE_POINTS на бэкенде
export const GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];

@Injectable({ providedIn: 'root' })
export class TeacherService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  // ---------- курсы ----------
  allCourses(): Observable<TeacherCourse[]> {
    return this.http.get<TeacherCourse[]>(`${API_URL}/courses/`);
  }

  myCourses(): Observable<TeacherCourse[]> {
    const me = this.auth.user()?.id;
    return this.allCourses().pipe(map((list) => list.filter((c) => c.teacher?.id === me)));
  }

  course(id: number): Observable<TeacherCourse> {
    return this.http.get<TeacherCourse>(`${API_URL}/courses/${id}/`);
  }

  createCourse(data: CourseForm): Observable<TeacherCourse> {
    return this.http.post<TeacherCourse>(`${API_URL}/courses/`, data);
  }

  updateCourse(id: number, data: Partial<CourseForm>): Observable<TeacherCourse> {
    return this.http.patch<TeacherCourse>(`${API_URL}/courses/${id}/`, data);
  }

  deleteCourse(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/courses/${id}/`);
  }

  // ---------- студенты и оценки ----------
  allStudents(): Observable<CourseStudent[]> {
    return this.http.get<CourseStudent[]>(`${API_URL}/enrollments/`);
  }

  students(courseId: number): Observable<CourseStudent[]> {
    return this.allStudents().pipe(map((list) => list.filter((e) => e.course === courseId)));
  }

  setGrade(enrollmentId: number, grade: string): Observable<CourseStudent> {
    return this.http.patch<CourseStudent>(`${API_URL}/enrollments/${enrollmentId}/grade/`, { grade });
  }

  // ---------- уроки ----------
  lessons(courseId: number): Observable<Lesson[]> {
    return this.http.get<Lesson[]>(`${API_URL}/lessons/`, { params: { course: courseId } });
  }

  createLesson(data: Partial<Lesson>): Observable<Lesson> {
    return this.http.post<Lesson>(`${API_URL}/lessons/`, data);
  }

  updateLesson(id: number, data: Partial<Lesson>): Observable<Lesson> {
    return this.http.patch<Lesson>(`${API_URL}/lessons/${id}/`, data);
  }

  deleteLesson(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/lessons/${id}/`);
  }

  // ---------- задания и сданные работы ----------
  allAssignments(): Observable<Assignment[]> {
    return this.http.get<Assignment[]>(`${API_URL}/assignments/`);
  }

  assignments(courseId: number): Observable<Assignment[]> {
    return this.http.get<Assignment[]>(`${API_URL}/assignments/`, { params: { course: courseId } });
  }

  createAssignment(data: Partial<Assignment>): Observable<Assignment> {
    return this.http.post<Assignment>(`${API_URL}/assignments/`, data);
  }

  updateAssignment(id: number, data: Partial<Assignment>): Observable<Assignment> {
    return this.http.patch<Assignment>(`${API_URL}/assignments/${id}/`, data);
  }

  deleteAssignment(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/assignments/${id}/`);
  }

  // все работы по курсам преподавателя (бэкенд сам отдаёт только его)
  allSubmissions(): Observable<Submission[]> {
    return this.http.get<Submission[]>(`${API_URL}/submissions/`);
  }

  setScore(submissionId: number, score: number): Observable<Submission> {
    return this.http.patch<Submission>(`${API_URL}/submissions/${submissionId}/score/`, { score });
  }

  // ---------- очередь ----------
  waitlist(courseId: number): Observable<WaitlistEntry[]> {
    return this.http.get<WaitlistEntry[]>(`${API_URL}/waitlist/`, { params: { course: courseId } });
  }
}

// Текст ошибки от DRF: {"field": ["msg"]} / {"detail": "msg"} / ["msg"] -> одна строка
export function apiError(e: { error?: unknown; status?: number }): string {
  const body = e.error;
  if (typeof body === 'string' && body && !body.startsWith('<')) return body;
  if (Array.isArray(body)) return body.join(' ');
  if (body && typeof body === 'object') {
    return Object.entries(body as Record<string, unknown>)
      .map(([field, msg]) => {
        const text = Array.isArray(msg) ? msg.join(' ') : String(msg);
        return field === 'detail' || field === 'non_field_errors' ? text : `${field}: ${text}`;
      })
      .join('\n');
  }
  return `Error ${e.status ?? ''}`.trim();
}
