import { Lang } from '../../services/i18n.service';

// Тексты главной страницы (для гостей).
// Лежат здесь, а не в public/i18n/*.json, чтобы не было конфликтов при слиянии веток:
// в общие файлы переводов пишут все участники команды.

export type Direction = 'prog' | 'math' | 'lang' | 'biz';

export interface QuizQuestion {
  q: string;
  options: { text: string; dir: Direction }[];
}

export interface LandingTexts {
  badge: string;
  title1: string;
  titleAccent: string;
  title2: string;
  lead: string;
  pickCourse: string;
  seePrograms: string;
  freeLesson: string;
  todoTitle: string;
  todo: string[];
  capiCaption: string;
  weeks: string;
  stickyStart: string;
  stickyStartSub: string;
  stickySeats: string;
  stickySeatsSub: string;

  tasksTitle: string;
  tasksSub: string;
  hwTitle: string;
  hwText: string;
  hwComment: string;
  hwCommentBy: string;

  catalogTitle: string;
  catalogSub: string;
  directions: Record<Direction | 'all', string>;
  credits: (n: number) => string;
  students: (n: number) => string;
  enroll: string;
  emptyDirection: string;
  showAll: string;
  loading: string;

  quizTitle: string;
  quizSub: string;
  quizStep: (n: number, total: number) => string;
  quiz: QuizQuestion[];
  quizResult: (dir: string) => string;
  quizShow: string;
  quizAgain: string;

  skillsTitle: string;
  skillsSub: string;
  skillsNote: string;
  teamwork: string;
  week: string;

  stepsTitle: string;
  steps: { title: string; text: string }[];

  faqTitle: string;
  faqSub: string;
  faq: { q: string; a: string }[];

  finalTitle: string;
  finalSub: string;
}

const ru: LandingTexts = {
  badge: 'Набор на январь открыт',
  title1: 'Научитесь',
  titleAccent: 'программировать',
  title2: 'за один семестр',
  lead: 'Курсы по базам данных, Python и веб-разработке от преподавателей университета. Практика каждую неделю и проект в портфолио к концу курса.',
  pickCourse: 'Подобрать курс',
  seePrograms: 'Смотреть программы',
  freeLesson: 'первый урок бесплатно',
  todoTitle: 'Неделя 4 на курсе',
  todo: ['Лекция по SQL', '5 задач', 'Разбор ДЗ', 'Мини-проект'],
  capiCaption: 'Капи, талисман школы',
  weeks: 'недель',
  stickyStart: 'Старт 15 января',
  stickyStartSub: 'набор открыт',
  stickySeats: 'Осталось 12 мест',
  stickySeatsSub: 'в группе Databases',

  tasksTitle: 'Учитесь на реальных задачах',
  tasksSub: 'Каждую неделю — короткая лекция, практика и домашнее задание. Преподаватель проверяет работу и пишет, что можно улучшить.',
  hwTitle: 'Домашнее задание, неделя 4',
  hwText: 'Спроектируйте базу данных для онлайн-библиотеки: таблицы, связи и пять SQL-запросов к ним.',
  hwComment: '«Хорошая схема! Добавьте индекс на author_id»',
  hwCommentBy: 'комментарий преподавателя',

  catalogTitle: 'Каталог курсов',
  catalogSub: 'Выберите направление. В каждом курсе — 15 недель, программа от простого к сложному и итоговый проект.',
  directions: { prog: 'Программирование', math: 'Математика', lang: 'Языки', biz: 'Бизнес', all: 'Все курсы' },
  credits: (n) => `${n} ${plural(n, 'кредит', 'кредита', 'кредитов')}`,
  students: (n) => (n ? `Уже учатся: ${n}` : 'Набор открыт'),
  enroll: 'Записаться',
  emptyDirection: 'Курсы этого направления появятся в следующем семестре.',
  showAll: 'Показать все курсы',
  loading: 'Загружаем курсы…',

  quizTitle: 'Не знаете, какой курс выбрать?',
  quizSub: 'Ответьте на 3 вопроса — подскажем, с какого направления начать.',
  quizStep: (n, total) => `вопрос ${n} из ${total}`,
  quiz: [
    {
      q: 'Что вам интереснее?',
      options: [
        { text: 'Создавать сайты и приложения', dir: 'prog' },
        { text: 'Решать задачи и формулы', dir: 'math' },
        { text: 'Общаться и учить языки', dir: 'lang' },
        { text: 'Управлять проектами', dir: 'biz' },
      ],
    },
    {
      q: 'Какой предмет в школе нравился больше?',
      options: [
        { text: 'Информатика', dir: 'prog' },
        { text: 'Алгебра', dir: 'math' },
        { text: 'Английский', dir: 'lang' },
        { text: 'Экономика', dir: 'biz' },
      ],
    },
    {
      q: 'Кем вы видите себя через 5 лет?',
      options: [
        { text: 'Разработчиком', dir: 'prog' },
        { text: 'Аналитиком данных', dir: 'math' },
        { text: 'Переводчиком', dir: 'lang' },
        { text: 'Менеджером', dir: 'biz' },
      ],
    },
  ],
  quizResult: (dir) => `Вам подойдёт направление «${dir}»`,
  quizShow: 'Показать курсы',
  quizAgain: 'Пройти ещё раз',

  skillsTitle: 'Чему вы научитесь',
  skillsSub: 'Навыки, которые пригодятся на стажировке и в первом рабочем проекте.',
  skillsNote: 'настоящий код с первой недели',
  teamwork: 'В команде',
  week: 'нед.',

  stepsTitle: 'Как проходит обучение',
  steps: [
    { title: 'Выберите курс', text: 'Пройдите тест или посмотрите программы и запишитесь в группу.' },
    { title: 'Учитесь каждую неделю', text: 'Лекция, практика и домашнее задание с проверкой преподавателя.' },
    { title: 'Сделайте проект', text: 'В конце курса — итоговый проект и экзамен. Проект останется у вас в портфолио.' },
  ],

  faqTitle: 'Частые вопросы',
  faqSub: 'Не нашли ответ — напишите нам после регистрации.',
  faq: [
    { q: 'Нужен ли опыт?', a: 'Нет. Python и веб-разработка начинаются с нуля.' },
    { q: 'Сколько времени нужно?', a: '6–8 часов в неделю: лекция, практика и домашнее задание.' },
    { q: 'Когда старт?', a: 'Новые группы набираются каждый семестр, в январе и сентябре.' },
    { q: 'На каком языке учёба?', a: 'Есть группы на казахском, русском и английском.' },
  ],

  finalTitle: 'Набор на январь уже открыт',
  finalSub: 'Места в группах ограничены — запишитесь заранее.',
};

const en: LandingTexts = {
  badge: 'January enrollment is open',
  title1: 'Learn to',
  titleAccent: 'code',
  title2: 'in one semester',
  lead: 'Courses in databases, Python and web development from university teachers. Practice every week and a portfolio project by the end of the course.',
  pickCourse: 'Find a course',
  seePrograms: 'See programs',
  freeLesson: 'first lesson is free',
  todoTitle: 'Week 4 of the course',
  todo: ['SQL lecture', '5 exercises', 'Homework review', 'Mini project'],
  capiCaption: 'Capi, our school mascot',
  weeks: 'weeks',
  stickyStart: 'Starts January 15',
  stickyStartSub: 'enrollment open',
  stickySeats: '12 seats left',
  stickySeatsSub: 'in the Databases group',

  tasksTitle: 'Learn on real tasks',
  tasksSub: 'Every week: a short lecture, practice and homework. The teacher reviews your work and tells you what to improve.',
  hwTitle: 'Homework, week 4',
  hwText: 'Design a database for an online library: tables, relations and five SQL queries.',
  hwComment: '“Nice schema! Add an index on author_id”',
  hwCommentBy: 'teacher’s comment',

  catalogTitle: 'Course catalog',
  catalogSub: 'Pick a direction. Every course is 15 weeks long, goes from simple to advanced and ends with a project.',
  directions: { prog: 'Programming', math: 'Math', lang: 'Languages', biz: 'Business', all: 'All courses' },
  credits: (n) => `${n} ${n === 1 ? 'credit' : 'credits'}`,
  students: (n) => (n ? `${n} students enrolled` : 'Enrollment open'),
  enroll: 'Enroll',
  emptyDirection: 'Courses in this direction are coming next semester.',
  showAll: 'Show all courses',
  loading: 'Loading courses…',

  quizTitle: 'Not sure which course to choose?',
  quizSub: 'Answer 3 questions and we’ll suggest where to start.',
  quizStep: (n, total) => `question ${n} of ${total}`,
  quiz: [
    {
      q: 'What do you enjoy more?',
      options: [
        { text: 'Building websites and apps', dir: 'prog' },
        { text: 'Solving problems and formulas', dir: 'math' },
        { text: 'Talking and learning languages', dir: 'lang' },
        { text: 'Managing projects', dir: 'biz' },
      ],
    },
    {
      q: 'Which school subject did you like most?',
      options: [
        { text: 'Computer science', dir: 'prog' },
        { text: 'Algebra', dir: 'math' },
        { text: 'English', dir: 'lang' },
        { text: 'Economics', dir: 'biz' },
      ],
    },
    {
      q: 'Where do you see yourself in 5 years?',
      options: [
        { text: 'Developer', dir: 'prog' },
        { text: 'Data analyst', dir: 'math' },
        { text: 'Translator', dir: 'lang' },
        { text: 'Manager', dir: 'biz' },
      ],
    },
  ],
  quizResult: (dir) => `Your direction: ${dir}`,
  quizShow: 'Show courses',
  quizAgain: 'Start over',

  skillsTitle: 'What you will learn',
  skillsSub: 'Skills you will need at an internship and in your first real project.',
  skillsNote: 'real code from week one',
  teamwork: 'Teamwork',
  week: 'wk',

  stepsTitle: 'How learning works',
  steps: [
    { title: 'Choose a course', text: 'Take the quiz or browse the programs and join a group.' },
    { title: 'Study every week', text: 'A lecture, practice and homework reviewed by your teacher.' },
    { title: 'Build a project', text: 'The course ends with a final project and an exam. The project stays in your portfolio.' },
  ],

  faqTitle: 'FAQ',
  faqSub: 'Didn’t find an answer? Write to us after signing up.',
  faq: [
    { q: 'Do I need experience?', a: 'No. Python and web development start from scratch.' },
    { q: 'How much time does it take?', a: '6–8 hours a week: lecture, practice and homework.' },
    { q: 'When does it start?', a: 'New groups start every semester, in January and September.' },
    { q: 'What language are classes in?', a: 'There are groups in Kazakh, Russian and English.' },
  ],

  finalTitle: 'January enrollment is open',
  finalSub: 'Seats are limited, so sign up early.',
};

const kz: LandingTexts = {
  badge: 'Қаңтарға қабылдау ашық',
  title1: 'Бір семестрде',
  titleAccent: 'бағдарламалауды',
  title2: 'үйреніңіз',
  lead: 'Университет оқытушыларынан деректер қоры, Python және веб-әзірлеу курстары. Әр апта сайын практика және курс соңында портфолиоға жоба.',
  pickCourse: 'Курс таңдау',
  seePrograms: 'Бағдарламаларды көру',
  freeLesson: 'алғашқы сабақ тегін',
  todoTitle: 'Курстың 4-аптасы',
  todo: ['SQL дәрісі', '5 есеп', 'Үй жұмысын талдау', 'Шағын жоба'],
  capiCaption: 'Капи, мектеп тұмары',
  weeks: 'апта',
  stickyStart: '15 қаңтарда басталады',
  stickyStartSub: 'қабылдау ашық',
  stickySeats: '12 орын қалды',
  stickySeatsSub: 'Databases тобында',

  tasksTitle: 'Нақты тапсырмалармен оқыңыз',
  tasksSub: 'Әр апта: қысқа дәріс, практика және үй тапсырмасы. Оқытушы жұмысты тексеріп, нені жақсартуға болатынын жазады.',
  hwTitle: 'Үй тапсырмасы, 4-апта',
  hwText: 'Онлайн-кітапхана үшін деректер қорын жобалаңыз: кестелер, байланыстар және бес SQL сұрауы.',
  hwComment: '«Жақсы схема! author_id-ге индекс қосыңыз»',
  hwCommentBy: 'оқытушының пікірі',

  catalogTitle: 'Курстар каталогы',
  catalogSub: 'Бағытты таңдаңыз. Әр курс 15 апта: қарапайымнан күрделіге дейін және қорытынды жоба.',
  directions: { prog: 'Бағдарламалау', math: 'Математика', lang: 'Тілдер', biz: 'Бизнес', all: 'Барлық курстар' },
  credits: (n) => `${n} кредит`,
  students: (n) => (n ? `Оқып жатыр: ${n}` : 'Қабылдау ашық'),
  enroll: 'Жазылу',
  emptyDirection: 'Бұл бағыттағы курстар келесі семестрде пайда болады.',
  showAll: 'Барлық курстарды көрсету',
  loading: 'Курстар жүктелуде…',

  quizTitle: 'Қай курсты таңдарыңызды білмейсіз бе?',
  quizSub: '3 сұраққа жауап беріңіз — неден бастау керегін айтамыз.',
  quizStep: (n, total) => `${total} сұрақтың ${n}-сі`,
  quiz: [
    {
      q: 'Сізге не қызығырақ?',
      options: [
        { text: 'Сайттар мен қосымшалар жасау', dir: 'prog' },
        { text: 'Есептер мен формулалар шығару', dir: 'math' },
        { text: 'Сөйлесу және тіл үйрену', dir: 'lang' },
        { text: 'Жобаларды басқару', dir: 'biz' },
      ],
    },
    {
      q: 'Мектепте қай пән көбірек ұнады?',
      options: [
        { text: 'Информатика', dir: 'prog' },
        { text: 'Алгебра', dir: 'math' },
        { text: 'Ағылшын тілі', dir: 'lang' },
        { text: 'Экономика', dir: 'biz' },
      ],
    },
    {
      q: '5 жылдан кейін өзіңізді кім ретінде көресіз?',
      options: [
        { text: 'Әзірлеуші', dir: 'prog' },
        { text: 'Деректер талдаушысы', dir: 'math' },
        { text: 'Аудармашы', dir: 'lang' },
        { text: 'Менеджер', dir: 'biz' },
      ],
    },
  ],
  quizResult: (dir) => `Сізге «${dir}» бағыты сәйкес келеді`,
  quizShow: 'Курстарды көрсету',
  quizAgain: 'Қайта өту',

  skillsTitle: 'Нені үйренесіз',
  skillsSub: 'Тағылымдамада және алғашқы жұмыс жобасында керек болатын дағдылар.',
  skillsNote: 'алғашқы аптадан нағыз код',
  teamwork: 'Командада',
  week: 'апта',

  stepsTitle: 'Оқу қалай өтеді',
  steps: [
    { title: 'Курс таңдаңыз', text: 'Тесттен өтіңіз немесе бағдарламаларды қарап, топқа жазылыңыз.' },
    { title: 'Әр апта оқыңыз', text: 'Дәріс, практика және оқытушы тексеретін үй тапсырмасы.' },
    { title: 'Жоба жасаңыз', text: 'Курс соңында қорытынды жоба мен емтихан. Жоба портфолиоңызда қалады.' },
  ],

  faqTitle: 'Жиі қойылатын сұрақтар',
  faqSub: 'Жауап таппадыңыз ба — тіркелгеннен кейін бізге жазыңыз.',
  faq: [
    { q: 'Тәжірибе керек пе?', a: 'Жоқ. Python және веб-әзірлеу нөлден басталады.' },
    { q: 'Қанша уақыт керек?', a: 'Аптасына 6–8 сағат: дәріс, практика және үй тапсырмасы.' },
    { q: 'Қашан басталады?', a: 'Жаңа топтар әр семестрде, қаңтар мен қыркүйекте жиналады.' },
    { q: 'Оқу қай тілде?', a: 'Қазақ, орыс және ағылшын тілдеріндегі топтар бар.' },
  ],

  finalTitle: 'Қаңтарға қабылдау ашық',
  finalSub: 'Топтардағы орын саны шектеулі — алдын ала жазылыңыз.',
};

export const LANDING_TEXTS: Record<Lang, LandingTexts> = { ru, en, kz };

// 1 кредит, 2 кредита, 5 кредитов
function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
