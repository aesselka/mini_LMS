import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CourseForm, TeacherCourse } from '../../services/teacher.service';
import { TranslatePipe } from '../../services/translate.pipe';

// Форма курса: создание (кабинет) и изменение (вкладка «Настройки»).
@Component({
  selector: 'app-course-form',
  imports: [FormsModule, TranslatePipe],
  templateUrl: './course-form.html',
  styleUrl: './course-form.css',
})
export class CourseFormView {
  // курс для изменения; null — создаём новый
  readonly course = input<TeacherCourse | null>(null);
  // все курсы — из них выбираются пререквизиты
  readonly allCourses = input<TeacherCourse[]>([]);
  readonly busy = input(false);
  readonly submitLabel = input('teacher.create');
  readonly save = output<CourseForm>();
  readonly cancel = output<void>();
  readonly showCancel = input(false);

  protected model: CourseForm = this.empty();
  protected prereqs = signal<number[]>([]);

  // курс не может требовать сам себя
  protected options = computed(() => this.allCourses().filter((c) => c.id !== this.course()?.id));

  constructor() {
    effect(() => {
      const c = this.course();
      this.model = c
        ? {
            code: c.code,
            title: c.title,
            description: c.description ?? '',
            credits: c.credits,
            max_students: c.max_students,
            prerequisites: [...c.prerequisites],
          }
        : this.empty();
      this.prereqs.set([...this.model.prerequisites]);
    });
  }

  togglePrereq(id: number): void {
    this.prereqs.update((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  submit(): void {
    this.save.emit({
      ...this.model,
      code: this.model.code.trim().toUpperCase(),
      title: this.model.title.trim(),
      prerequisites: this.prereqs(),
    });
  }

  private empty(): CourseForm {
    return { code: '', title: '', description: '', credits: 3, max_students: 30, prerequisites: [] };
  }
}
