export interface Teacher {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
}

export interface Course {
  id: number;
  code: string;
  title: string;
  description: string | null;
  credits: number;
  teacher: Teacher;
  students_count: number;
  created_at: string;
}

export interface Enrollment {
  id: number;
  student: string;
  course: number;
  course_title: string;
  enroll_date: string;
  grade: string | null;
}

export function teacherName(t: Teacher): string {
  const full = `${t.first_name} ${t.last_name}`.trim();
  return full || t.username;
}


export function errorText(err: any, fallback = 'errors.unknown'): string {
  const body = err?.error;
  if (err?.status === 0) return 'errors.network';
  if (err?.status === 401) return 'errors.sessionExpired';
  if (typeof body === 'string' && body.length < 200) return body;
  if (Array.isArray(body) && body.length) return String(body[0]);
  if (body && typeof body === 'object') {
    if (typeof body.detail === 'string') return body.detail;
    const first = Object.values(body)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
    if (typeof first === 'string') return first;
  }
  return fallback;
}

export interface TeacherStudent {
  enrollment_id: number;
  student_id: number;
  name: string;
  midterm_score: number;
  final_score: number;
  total_score: number;
  grade: string | null;
}

export interface TeacherCourse {
  id: number;
  code: string;
  title: string;
  credits: number;
  max_students: number;
  students_count: number;
  average_total: number | null;
  students: TeacherStudent[];
}

export interface AssignmentItem {
  id: number;
  title: string;
  course_id: number;
  course_code: string;
  due_date: string | null;      
  max_score: number;
  status: 'pending' | 'submitted' | 'graded' | null; 
  score: number | null;
  submissions_count: number | null;  
}