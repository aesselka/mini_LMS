import { Routes } from '@angular/router';

import { TeacherDashboard } from './pages/teacher-dashboard/teacher-dashboard';
import { TeacherCoursePage } from './pages/teacher-course/teacher-course';
import { notTeacherGuard, teacherGuard } from './services/role.guard';

import { CourseList } from './catalog/course-list/course-list';
import { CourseDetail } from './catalog/course-detail/course-detail';
import { MyCourses } from './catalog/my-courses/my-courses';

import { Login } from './pages/login/login';
import { Profile } from './pages/profile/profile';
import { Register } from './pages/register/register';
import { ForgotPassword } from './pages/forgot-password/forgot-password';
import { ResetPassword } from './pages/reset-password/reset-password';
import { Settings } from './pages/settings/settings';
import { ProfileEdit } from './pages/profile-edit/profile-edit';
import { Achievements } from './pages/achievements/achievements';
import { Landing } from './pages/landing/landing';
import { authGuard, guestGuard } from './services/auth.guard';

export const routes: Routes = [
  // главная для гостей (вошедшего guestGuard отправит в профиль)
  { path: '', pathMatch: 'full', component: Landing, canActivate: [guestGuard] },

  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'register', component: Register, canActivate: [guestGuard] },
  { path: 'profile', component: Profile, canActivate: [authGuard] },
  { path: 'profile/edit', component: ProfileEdit, canActivate: [authGuard] },
  { path: 'settings', component: Settings, canActivate: [authGuard] },
  { path: 'achievements', component: Achievements, canActivate: [authGuard] },
  { path: 'forgot-password', component: ForgotPassword, canActivate: [guestGuard] },
  { path: 'reset-password', component: ResetPassword, canActivate: [guestGuard] },

  { path: 'courses', component: CourseList, canActivate: [authGuard] },
  { path: 'courses/:id', component: CourseDetail, canActivate: [authGuard] },
  { path: 'my-courses', component: MyCourses, canActivate: [authGuard, notTeacherGuard] },

  { path: 'teacher', component: TeacherDashboard, canActivate: [authGuard, teacherGuard] },
  { path: 'teacher/courses/:id', component: TeacherCoursePage, canActivate: [authGuard, teacherGuard] },

  { path: '**', redirectTo: '' },
];


