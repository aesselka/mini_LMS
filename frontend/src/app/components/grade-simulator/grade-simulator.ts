import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../../services/api.config';
import { TranslatePipe } from '../../services/translate.pipe';
import { simulate, targetHints, Weights, DEFAULT_WEIGHTS } from '../../services/grade-simulator';

// Один курс из GET /api/courses/my-standing/
interface CourseStanding {
  course_id: number;
  code: string;
  title: string;
  graded: number; // сколько работ уже оценено
  current_midterm_avg: number | null; // средний % за оценённые работы; null — оценок ещё нет
  midterm_weight?: number;
  final_weight?: number;
}

// Весь ответ GET /api/courses/my-standing/
interface StandingResponse {
  midterm_weight: number; // 0.6
  final_weight: number; // 0.4
  courses: CourseStanding[];
}


// Симулятор «что если»: студент двигает ползунок Final и видит итог, букву и статус стипендии.
// Данные настоящие — средний балл за оценённые работы по каждому курсу.
@Component({
  selector: 'app-grade-simulator',
  imports: [TranslatePipe],
  template: `
    <section class="sim">
      <h3>{{ 'sim.title' | t }}</h3>
      <p class="formula">{{ 'sim.formula' | t }}</p>

      @if (loading()) {
        <p class="muted">{{ 'sim.loading' | t }}</p>
      } @else if (error()) {
        <p class="err">{{ 'sim.loadError' | t }}</p>
      } @else if (!courses().length) {
        <p class="muted">{{ 'sim.noCourses' | t }}</p>
      }

      @for (c of courses(); track c.course_id) {
        @if (c.current_midterm_avg === null) {
          <article class="course empty">
            <header>
              <strong>{{ c.code }} — {{ c.title }}</strong>
            </header>
            <p class="muted">{{ 'sim.noGrades' | t }}</p>
          </article>
        } @else {
          @let r = result(c);
          <article class="course" [class]="r.zone">
            <header>
              <strong>{{ c.code }} — {{ c.title }}</strong>
              <span>{{ 'sim.currentAvg' | t: { avg: c.current_midterm_avg, n: c.graded } }}</span>
            </header>

            <div class="slider">
            <span>{{ 'sim.expectedFinal' | t: { w: finalPercent(c) } }}: <b>{{ finalOf(c) }}</b></span>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                [value]="finalOf(c)"
                (input)="setFinal(c.course_id, $event)"
                [attr.aria-label]="'sim.expectedFinal' | t: { w: finalPercent(c) }"
              />
            </div>

            <div class="result">
              <span>{{ 'sim.total' | t }}: <b>{{ r.total }}%</b></span>
              <span>{{ 'sim.letter' | t }}: <b>{{ r.letter }}</b></span>
              <span>{{ 'sim.gpa' | t }}: <b>{{ r.gpa }}</b></span>
            </div>
            <p class="status">{{ r.statusKey | t }}</p>

            <ul class="hints">
              @for (h of hints(c); track h.goal) {
                <li>{{ h.messageKey | t: h.params }}</li>
              }
            </ul>
          </article>
        }
      }
    </section>
  `,
  styles: `
    .sim {
      display: grid;
      gap: 12px;
      width: 100%;
    }

    .sim h3 {
      margin: 0;
    }

    .formula,
    .muted {
      margin: 0;
      color: var(--text-muted);
      font-size: 14px;
    }

    .err {
      margin: 0;
      color: #d33a2f;
    }

    .course {
      box-sizing: border-box;
      width: 100%;
      padding: 16px;
      border: 2px solid transparent;
      border-radius: 12px;
      background: rgba(128, 128, 128, 0.12);
      transition: background 0.25s, border-color 0.25s;
    }

    .course header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }

    .course.empty p {
      margin: 0;
    }

    .slider {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .slider input[type='range'] {
      box-sizing: border-box;
      width: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
    }

    .result {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      margin-top: 10px;
    }

    .status {
      margin: 8px 0 0;
      font-weight: 600;
    }

    .hints {
      margin: 6px 0 0;
      padding-left: 18px;
      color: var(--text-muted);
      font-size: 13px;
    }

    .high {
      border-color: #2e9e5b;
      background: rgba(46, 158, 91, 0.18);
    }

    .ok {
      border-color: #3b6fd4;
      background: rgba(59, 111, 212, 0.18);
    }

    .risk {
      border-color: #e0a100;
      background: rgba(224, 161, 0, 0.18);
    }

    .fail {
      border-color: #d33a2f;
      background: rgba(211, 58, 47, 0.18);
    }
  `,
})
export class GradeSimulatorComponent implements OnInit {
  private http = inject(HttpClient);

  protected courses = signal<CourseStanding[]>([]);
  protected loading = signal(true);
  protected error = signal(false);
  private weights = signal<Weights>(DEFAULT_WEIGHTS);
  // ожидаемый балл за Final по каждому курсу (по умолчанию 70)
  private finals = signal<Record<number, number>>({});

  ngOnInit(): void {
    this.http.get<StandingResponse>(`${API_URL}/courses/my-standing/`).subscribe({
      next: (data) => {
        this.weights.set({ midterm: data.midterm_weight, final: data.final_weight });
        this.courses.set(data.courses ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

    // веса конкретного курса; если их нет в ответе, берём общие
  weightsOf(c: CourseStanding): Weights {
    return {
      midterm: c.midterm_weight ?? this.weights().midterm,
      final: c.final_weight ?? this.weights().final,
    };
  }

  finalPercent(c?: CourseStanding): number {
    const w = c ? this.weightsOf(c) : this.weights();
    return Math.round(w.final * 100);
  }

  finalOf(c: CourseStanding): number {
    return this.finals()[c.course_id] ?? 70;
  }

  setFinal(courseId: number, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.finals.update((all) => ({ ...all, [courseId]: value }));
  }

  result(c: CourseStanding) {
    return simulate(c.current_midterm_avg ?? 0, this.finalOf(c), this.weightsOf(c));
  }

  hints(c: CourseStanding) {
    return targetHints(c.current_midterm_avg ?? 0, this.weightsOf(c));
  }
}
