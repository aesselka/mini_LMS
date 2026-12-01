// Даты для кабинета преподавателя (без DatePipe, чтобы не подключать локали Angular).
const LOCALES: Record<string, string> = { en: 'en-GB', ru: 'ru-RU', kz: 'kk-KZ' };

export function formatDate(value: string, lang: string, withTime = false): string {
  const date = new Date(value.length === 10 ? value + 'T00:00:00' : value);
  if (isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(LOCALES[lang] ?? 'ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

// сколько дней до даты "YYYY-MM-DD" (0 — сегодня, отрицательное — прошло)
export function daysUntil(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(isoDate + 'T00:00:00');
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
}
