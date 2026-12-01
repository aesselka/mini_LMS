import { Component, computed, inject, input } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Avatar, AvatarColor, PreferencesService, TeacherTheme } from '../../services/preferences.service';

// Голова пиксельной капибары для аватара (та же, что у питомца на сайте)
const HEAD = [
  '..OOO........OOO..',
  '.OBBBO......OBBBO.',
  '.OBDBOOOOOOOOBDBO.',
  '.OBBBBBBBBBBBBBBO.',
  '.OBBBBBBBBBBBBBBO.',
  'OBBBBBBBBBBBBBBBBO',
  'OBBBBBBBBBBBBBBBBO',
  'OBBBWEBBBBBBWEBBBO',
  'OBBBEEDDDDDDEEBBBO',
  'OBBBBBDNDDNDBBBBBO',
  'OBPPBBDDDDDDBBPPBO',
  'OBBBBBBBNNBBBBBBBO',
  'OBBBBBBBBBBBBBBBBO',
  '.OOOOOOOOOOOOOOOO.',
];

// Цвета шерсти и фона для каждого варианта аватара
export const AVATAR_COLORS: Record<AvatarColor, { fur: string; dark: string; bg: string }> = {
  brown: { fur: '#a0673a', dark: '#8a5530', bg: '#f3e3d3' },
  golden: { fur: '#d4a24c', dark: '#b3842f', bg: '#fbf0d6' },
  gray: { fur: '#8d8d94', dark: '#6f6f77', bg: '#e8e8ec' },
  pink: { fur: '#e29aab', dark: '#c97c8f', bg: '#fbe4ea' },
  mint: { fur: '#6fbf9c', dark: '#509f7d', bg: '#dcf3e9' },
  blue: { fur: '#7aa3d9', dark: '#5b86c0', bg: '#e0eaf8' },
};

interface Pixel {
  x: number;
  y: number;
  color: string;
}

type Layer = { x: number; y: number; rows: string[]; colors: Record<string, string> };

// Капибары-преподаватели по предметам: свой фон, рисунок за головой (scene) и предметы поверх (items).
// Координаты — в клетках головы 18×14 (можно выходить за края: аватар с темой рисуется крупнее).
const THEMES: Record<TeacherTheme, { bg: string; scene?: Layer[]; items?: Layer[] }> = {
  // классика: яблоко на голове
  apple: {
    bg: '#fde8e1',
    items: [
      {
        x: 6,
        y: -5,
        rows: ['...gG.', '..GG..', '.RRRR.', 'RRhRRR', 'RRRRRR', '.RRRR.'],
        colors: { g: '#6b4423', G: '#4f9a3a', R: '#d93d3d', h: '#ff8a8a' },
      },
    ],
  },
  // математика: школьная доска и мел
  board: {
    bg: '#2f5d50',
    scene: [
      { x: 0, y: -4, rows: ['.W.', 'WWW', '.W.'], colors: { W: '#e8f1ea' } }, // +
      { x: 15, y: -4, rows: ['WWW', '...', 'WWW'], colors: { W: '#e8f1ea' } }, // =
      { x: -2, y: 8, rows: ['W.W', '.W.', 'W.W'], colors: { W: '#e8f1ea' } }, // x
      { x: 18, y: 8, rows: ['WW', '.W', 'W.', 'WW'], colors: { W: '#e8f1ea' } }, // 2
    ],
  },
  // химия: защитные очки на лбу
  goggles: {
    bg: '#dff3f7',
    items: [
      {
        x: 1,
        y: 2,
        rows: ['.SSSSSSSSSSSSSS.', 'SLLLLSSSSSSLLLLS', 'SLlLLS....SLlLLS', '.SSSS......SSSS.'],
        colors: { S: '#3c4a5c', L: '#bfe9ff', l: '#ffffff' },
      },
    ],
  },
  // музыка: наушники
  headphones: {
    bg: '#f3e8ff',
    items: [
      {
        x: -1,
        y: -4,
        rows: [
          '.....KKKKKKKKKK.....',
          '...KKK........KKK...',
          '..KK............KK..',
          '.KK..............KK.',
          '.K................K.',
          '.K................K.',
          '.K................K.',
        ],
        colors: { K: '#2b2f3a' },
      },
      { x: -3, y: 4, rows: ['.RR', 'RRR', 'RRR', 'RRR', '.RR'], colors: { R: '#e0493f' } },
      { x: 18, y: 4, rows: ['RR.', 'RRR', 'RRR', 'RRR', 'RR.'], colors: { R: '#e0493f' } },
    ],
  },
  // искусство: берет художника
  beret: {
    bg: '#fff3d6',
    items: [
      {
        x: 0,
        y: -3,
        rows: ['.....BBBBBBB......', '...BBBBBBBBBBB....', '..BBBBBBBBBBBBB...', '...hhhhhhhhhhh....'],
        colors: { B: '#b8324a', h: '#8e2338' },
      },
      { x: 8, y: -5, rows: ['.B', 'B.'], colors: { B: '#b8324a' } },
    ],
  },
  // информатика: тёмный фон и код
  code: {
    bg: '#1e293b',
    scene: [
      { x: 0, y: -4, rows: ['.C', 'C.', '.C'], colors: { C: '#5eead4' } }, // <
      { x: 15, y: -5, rows: ['.V', '.V', 'V.', 'V.'], colors: { V: '#a5b4fc' } }, // /
      { x: 17, y: -4, rows: ['C.', '.C', 'C.'], colors: { C: '#5eead4' } }, // >
      { x: -2, y: 9, rows: ['GGG', '...', 'GG.'], colors: { G: '#64748b' } },
      { x: 18, y: 9, rows: ['GG.', '...', 'GGG'], colors: { G: '#64748b' } },
    ],
  },
};

function layerPixels(layers: Layer[] = []): Pixel[] {
  const out: Pixel[] = [];
  for (const layer of layers) {
    layer.rows.forEach((row, dy) =>
      [...row].forEach((ch, dx) => {
        const fill = layer.colors[ch];
        if (fill) out.push({ x: layer.x + dx, y: layer.y + dy, color: fill });
      }),
    );
  }
  return out;
}

export function themeBackground(theme: TeacherTheme): string {
  return THEMES[theme].bg;
}

export function headPixels(color: AvatarColor, theme?: TeacherTheme): Pixel[] {
  const c = AVATAR_COLORS[color];
  const palette: Record<string, string> = {
    O: '#3b2416',
    B: c.fur,
    D: c.dark,
    N: '#2a170c',
    E: '#1a1008',
    W: '#ffffff',
    P: '#e88a8a',
  };
  const pixels: Pixel[] = [];
  HEAD.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const fill = palette[ch];
      if (fill) pixels.push({ x, y, color: fill });
    }),
  );
  if (theme && THEMES[theme]) {
    // фон-рисунок — под головой, предметы — поверх
    return [...layerPixels(THEMES[theme].scene), ...pixels, ...layerPixels(THEMES[theme].items)];
  }
  return pixels;
}

// Аватар пользователя: своё фото, пиксельная капибара или первая буква имени.
// Использование: <app-avatar [size]="64" />  (по умолчанию — аватар текущего пользователя)
//                <app-avatar [size]="48" [preview]="{ kind: 'preset', color: 'mint' }" />
@Component({
  selector: 'app-avatar',
  template: `
    @switch (current().kind) {
      @case ('photo') {
        <img class="av" [src]="photoUrl()" [style.width.px]="size()" [style.height.px]="size()" alt="" />
      }
      @case ('preset') {
        <span class="av" [style.width.px]="size()" [style.height.px]="size()" [style.background]="presetBg()">
          <svg [attr.viewBox]="viewBox()" [attr.width]="size()" [attr.height]="size()" shape-rendering="crispEdges" aria-hidden="true">
            @for (p of presetPixels(); track $index) {
              <svg:rect [attr.x]="p.x" [attr.y]="p.y" width="1" height="1" [attr.fill]="p.color" />
            }
          </svg>
        </span>
      }
      @default {
        <span class="av initials" [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * 0.42">
          {{ letter() }}
        </span>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }
    .av {
      display: grid;
      place-items: center;
      overflow: hidden;
      border-radius: 50%;
      object-fit: cover;
      box-shadow: 0 0 0 1px var(--border);
    }
    .initials {
      background: var(--primary);
      color: var(--on-primary);
      font-weight: 700;
      line-height: 1;
    }
  `,
})
export class AvatarView {
  private auth = inject(AuthService);
  private prefs = inject(PreferencesService);

  readonly size = input(40);
  // показать конкретный вариант (для выбора в настройках); иначе — аватар текущего пользователя
  readonly preview = input<Avatar | null>(null);

  protected current = computed(() => this.preview() ?? this.prefs.avatar());

  protected photoUrl = computed(() => {
    const a = this.current();
    return a.kind === 'photo' ? a.dataUrl : '';
  });

  protected presetPixels = computed(() => {
    const a = this.current();
    return a.kind === 'preset' ? headPixels(a.color, this.theme(a)) : [];
  });

  // у аватара с темой рисунок крупнее (предметы выходят за голову)
  protected viewBox = computed(() => {
    const a = this.current();
    return a.kind === 'preset' && this.theme(a) ? '-4 -7.5 26 26' : '-1.5 -3 21 20';
  });

  // тема преподавателя (неизвестную — например, из старой версии — игнорируем)
  private theme(a: Avatar): TeacherTheme | undefined {
    return a.kind === 'preset' && a.theme && a.theme in THEMES ? a.theme : undefined;
  }

  protected presetBg = computed(() => {
    const a = this.current();
    if (a.kind !== 'preset') return '';
    const theme = this.theme(a);
    return theme ? themeBackground(theme) : AVATAR_COLORS[a.color].bg;
  });

  protected letter = computed(() => {
    const u = this.auth.user();
    return (u?.first_name || u?.username || '?').charAt(0).toUpperCase();
  });
}
