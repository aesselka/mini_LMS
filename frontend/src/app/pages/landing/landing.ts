import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Course, teacherName } from '../../catalog/course';
import { CourseService } from '../../catalog/course-service';
import { CapyScene } from '../../components/assistant/capy-scene';
import { I18nService } from '../../services/i18n.service';
import { Direction, LANDING_TEXTS } from './landing.texts';

type Tab = Direction | 'all';
type Icon = 'db' | 'web' | 'code' | 'schema' | 'math' | 'lang' | 'biz' | 'book';

// Кусочек кода в блоке «Чему вы научитесь»: строки из цветных частей
// k — ключевое слово, s — строка, f — функция/класс, c — комментарий/вывод
type Token = [cls: '' | 'k' | 's' | 'f' | 'c', text: string];

interface Snippet {
  name: string; // если пусто — подпись берётся из перевода (teamwork)
  weeks: string;
  color: string;
  lines: Token[][];
}

// Направление курса угадываем по коду: CS101 → программирование, MATH201 → математика и т.д.
const DIRECTION_BY_PREFIX: [RegExp, Direction][] = [
  [/^(CS|INFT|SE|IT|SWE|CSE)/i, 'prog'],
  [/^(MATH|STAT|CALC)/i, 'math'],
  [/^(ENG|KAZ|RUS|LANG|FL|TURK)/i, 'lang'],
  [/^(BUS|MGMT|ECON|FIN|MKT|ACC)/i, 'biz'],
];

// Если сервер выключен или курсов ещё нет — показываем примеры, чтобы страница не была пустой
const DEMO_COURSES: Course[] = [
  demo(1, 'CS101', 'Databases', 'Marat', 'Akhmetov', 5),
  demo(2, 'CS102', 'Web Programming', 'Marat', 'Akhmetov', 5),
  demo(3, 'CS205', 'Python Basics', 'Aigerim', 'Sadykova', 4),
  demo(4, 'INFT3107', 'Information Systems', 'Ainur', 'Issabek', 3),
];

const SNIPPETS: Snippet[] = [
  { name: 'Python', weeks: '1–3', color: '#10b981', lines: [
    [['k', 'def'], ['', ' '], ['f', 'greet'], ['', '(name):']],
    [['', '  '], ['k', 'return'], ['', ' '], ['s', 'f"Сәлем, {name}!"']],
  ] },
  { name: 'SQL', weeks: '4–6', color: '#f59e0b', lines: [
    [['k', 'SELECT'], ['', ' title']],
    [['k', 'FROM'], ['', ' books']],
    [['k', 'WHERE'], ['', ' year > '], ['s', '2020'], ['', ';']],
  ] },
  { name: 'HTML & CSS', weeks: '7–9', color: '#ec4899', lines: [
    [['c', '<h1'], ['', ' class='], ['s', '"title"'], ['c', '>']],
    [['', '  Library']],
    [['c', '</h1>']],
  ] },
  { name: 'JavaScript', weeks: '7–9', color: '#eab308', lines: [
    [['k', 'const'], ['', ' res = '], ['k', 'await']],
    [['', '  '], ['f', 'fetch'], ['', '('], ['s', '"/api/books"'], ['', ');']],
  ] },
  { name: 'Django', weeks: '10–12', color: '#0ea5e9', lines: [
    [['k', 'class'], ['', ' '], ['f', 'Book'], ['', '(Model):']],
    [['', '  title = '], ['f', 'CharField'], ['', '()']],
  ] },
  { name: 'REST API', weeks: '10–12', color: '#8b5cf6', lines: [
    [['k', 'GET'], ['', ' /api/books/']],
    [['c', '→ 200 OK']],
    [['', '[{ '], ['s', '"id"'], ['', ': 1 }]']],
  ] },
  { name: 'Git', weeks: '13–15', color: '#f97316', lines: [
    [['', '$ git checkout -b '], ['s', 'feature']],
    [['', '$ git commit -m '], ['s', '"add cart"']],
  ] },
  { name: '', weeks: '13–15', color: '#4f46e5', lines: [
    [['c', 'PR #12'], ['', ' add cart']],
    [['k', '✓ approved'], ['', ' by Aigerim']],
    [['c', 'merged into main']],
  ] },
];

// Главная страница для гостей: реклама курсов в стиле «тетради».
// Вошедший пользователь сюда не попадает (guestGuard отправит его в профиль).
@Component({
  selector: 'app-landing',
  imports: [RouterLink, CapyScene],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  private i18n = inject(I18nService);
  private api = inject(CourseService);

  // все тексты на текущем языке
  protected t = computed(() => LANDING_TEXTS[this.i18n.lang()]);

  protected readonly tabs: Tab[] = ['prog', 'math', 'lang', 'biz', 'all'];
  protected readonly snippets = SNIPPETS;
  protected readonly teacherName = teacherName;

  // ---------- карточка «Неделя 4»: пункты можно отмечать ----------
  protected todoDone = signal([true, true, false, false]);
  protected todoProgress = computed(() => {
    const done = this.todoDone();
    return Math.round((done.filter(Boolean).length / done.length) * 100);
  });

  toggleTodo(i: number): void {
    this.todoDone.update((list) => list.map((v, idx) => (idx === i ? !v : v)));
  }

  // ---------- каталог ----------
  protected courses = signal<Course[]>([]);
  protected loading = signal(true);
  protected tab = signal<Tab>('prog');

  protected visibleCourses = computed(() => {
    const tab = this.tab();
    const list = tab === 'all' ? this.courses() : this.courses().filter((c) => this.directionOf(c) === tab);
    return list.slice(0, 4);
  });

  constructor() {
    // GET /api/courses/ открыт и для гостей
    this.api.getCourses().subscribe({
      next: (list) => {
        this.courses.set(list.length ? list : DEMO_COURSES);
        this.loading.set(false);
      },
      error: () => {
        this.courses.set(DEMO_COURSES);
        this.loading.set(false);
      },
    });
  }

  directionOf(c: Course): Direction | null {
    const found = DIRECTION_BY_PREFIX.find(([re]) => re.test(c.code));
    return found ? found[1] : null;
  }

  // иконка курса: по названию, а если не узнали — по направлению
  iconOf(c: Course): Icon {
    const text = `${c.code} ${c.title}`.toLowerCase();
    if (/data|sql|база|баз/.test(text)) return 'db';
    if (/web|веб|html|front/.test(text)) return 'web';
    if (/python|program|код|алгоритм/.test(text)) return 'code';
    if (/system|систем|uml|design|анализ/.test(text)) return 'schema';
    const dir = this.directionOf(c);
    if (dir === 'math') return 'math';
    if (dir === 'lang') return 'lang';
    if (dir === 'biz') return 'biz';
    return dir === 'prog' ? 'code' : 'book';
  }

  // ---------- тест «какой курс выбрать» ----------
  protected quizStep = signal(0); // номер текущего вопроса
  protected quizAnswers = signal<Direction[]>([]);
  protected quizDone = computed(() => this.quizAnswers().length >= this.t().quiz.length);

  // направление, которое выбрали чаще всего
  protected quizResult = computed<Direction>(() => {
    const count: Record<Direction, number> = { prog: 0, math: 0, lang: 0, biz: 0 };
    for (const d of this.quizAnswers()) count[d]++;
    return (Object.keys(count) as Direction[]).reduce((a, b) => (count[b] > count[a] ? b : a));
  });

  answer(dir: Direction): void {
    this.quizAnswers.update((list) => [...list, dir]);
    this.quizStep.update((n) => n + 1);
  }

  restartQuiz(): void {
    this.quizAnswers.set([]);
    this.quizStep.set(0);
  }

  showQuizCourses(): void {
    this.tab.set(this.quizResult());
    this.scrollTo('catalog');
  }

  // плавная прокрутка к блоку страницы
  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function demo(id: number, code: string, title: string, first: string, last: string, credits: number): Course {
  return {
    id,
    code,
    title,
    description: null,
    credits,
    teacher: { id, username: first.toLowerCase(), first_name: first, last_name: last },
    students_count: 0,
    created_at: '',
  };
}
