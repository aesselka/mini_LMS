import { Component, computed, input, signal } from '@angular/core';
import { AssignmentItem } from '../../catalog/course';
import { TranslatePipe } from '../../services/translate.pipe';

interface Cell { day: number; key: string; today: boolean; items: AssignmentItem[]; }

const pad = (n: number) => String(n).padStart(2, '0');
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

@Component({
  selector: 'app-deadline-calendar',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    <section class="cal">
      <header class="cal-head">
        <h2>{{ 'calendar.title' | t }}</h2>
        <div class="nav">
          <button type="button" (click)="shift(-1)" [attr.aria-label]="'calendar.prev' | t">&lsaquo;</button>
          <span class="month">{{ ('calendar.m' + month()) | t }} {{ year() }}</span>
          <button type="button" (click)="shift(1)" [attr.aria-label]="'calendar.next' | t">&rsaquo;</button>
        </div>
      </header>

      <div class="grid">
        @for (d of weekdays; track d) { <div class="wd">{{ ('calendar.d' + d) | t }}</div> }
        @for (c of cells(); track $index) {
          @if (c) {
            <div class="day" [class.today]="c.today">
              <span class="num">{{ c.day }}</span>
              @for (a of c.items; track a.id) {
                <span class="chip" [class.done]="isDone(a)" [class.late]="isLate(a, c.key)" [title]="a.title">{{ a.course_code }}</span>
              }
            </div>
          } @else {
            <div class="day empty"></div>
          }
        }
      </div>
    </section>
  `,
  styles: `
    .cal { margin-top: 28px; }
    .cal-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .cal-head h2 { margin: 0; font-size: 1.15rem; }
    .nav { display: flex; align-items: center; gap: 10px; }
    .nav button { border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; border-radius: 8px; width: 32px; height: 32px; cursor: pointer; font-size: 1.1rem; }
    .month { min-width: 130px; text-align: center; font-weight: 600; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .wd { text-align: center; font-size: .8rem; opacity: .7; padding: 4px 0; }
    .day { min-height: 64px; border: 1px solid rgba(128,128,128,.25); border-radius: 8px; padding: 4px; display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
    .day.empty { border-color: transparent; }
    .day.today { border-color: currentColor; }
    .num { font-size: .78rem; opacity: .7; }
    .chip { font-size: .7rem; padding: 1px 5px; border-radius: 6px; background: rgba(79,110,247,.18); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .chip.done { background: rgba(46,160,67,.22); }
    .chip.late { background: rgba(220,53,69,.25); }
    @media (max-width: 560px) { .day { min-height: 52px; } .chip { font-size: .62rem; padding: 0 3px; } }
  `,
})
export class DeadlineCalendar {
  readonly items = input<AssignmentItem[]>([]);

  readonly weekdays = [0, 1, 2, 3, 4, 5, 6]; // Mon..Sun
  private readonly cursor = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  private readonly todayKey = dateKey(new Date());

  readonly month = computed(() => this.cursor().getMonth());
  readonly year = computed(() => this.cursor().getFullYear());

  readonly cells = computed<(Cell | null)[]>(() => {
    const year = this.year();
    const month = this.month();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const byDate = new Map<string, AssignmentItem[]>();
    for (const a of this.items()) {
      if (!a.due_date) continue;
      byDate.set(a.due_date, [...(byDate.get(a.due_date) ?? []), a]);
    }

    const cells: (Cell | null)[] = Array(offset).fill(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${year}-${pad(month + 1)}-${pad(day)}`;
      cells.push({ day, key, today: key === this.todayKey, items: byDate.get(key) ?? [] });
    }
    return cells;
  });

  shift(delta: number): void {
    this.cursor.update(c => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  }

  isDone(a: AssignmentItem): boolean {
    return a.status === 'submitted' || a.status === 'graded';
  }

  isLate(a: AssignmentItem, key: string): boolean {
    return a.status === 'pending' && key < this.todayKey;
  }
}