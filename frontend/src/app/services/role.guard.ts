import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const teacherGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.user()?.role === 'teacher' ? true : router.createUrlTree(['/courses']);
};

// «Мои курсы» и симулятор оценок — для студентов. Преподавателя отправляем в его кабинет.
export const notTeacherGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.user()?.role === 'teacher' ? router.createUrlTree(['/teacher']) : true;
};
