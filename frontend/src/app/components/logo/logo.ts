import { Component, input } from '@angular/core';

// Логотип CapyClass: пиксельная Капи на стопке учебников со звёздочками.
// Рисуем по «карте пикселей»: одна буква = один квадратик своего цвета, точка = пусто.
const SPRITE = [
  '..........................q...',
  '..........................q...',
  '........................qqrqq.',
  '........aaa........aaa....q...',
  '.......abbba......abbba...q...',
  '.......abcbaaaaaaaabcba.......',
  '.s.....abbbbbbbbbbbbbba.......',
  'sts....abbbbbbbbbbbbbba.......',
  '.s....abbbbbbbbbbbbbbbba......',
  '......abbbbbbbbbbbbbbbba....u.',
  '......abbbdebbbbbbdebbba...umu',
  '......abbbeecccccceebbba....u.',
  '......abbbbbcfccfcbbbbba......',
  '......abggbbccccccbbggba......',
  '......abbbbbbbffbbbbbbba......',
  '......abbbbbbbbbbbbbbbba......',
  '.......aaaaaaaaaaaaaaaa.......',
  '...iiiiiiiiiiiiiiiiiiijiiii...',
  '...hhhhhhhhhhhhhhhhhhhjhhhh...',
  '...hhhhhhhhhhhhhhhhhhhjhhhh...',
  '.....lllmllllllllllllllllll...',
  '.....kkkmkkkkkkkkkkkkkkkkkk...',
  '.....kkkmkkkkkkkkkkkkkkkkkk...',
  '..ooooooooooooooooooooopooo...',
  '..nnnnnnnnnnnnnnnnnnnnnpnnn...',
  '..nnnnnnnnnnnnnnnnnnnnnpnnn...',
];

const COLORS: Record<string, string> = {
  a: '#3b2416',
  b: '#a0673a',
  c: '#8a5530',
  d: '#fff',
  e: '#1a1008',
  f: '#2a170c',
  g: '#e88a8a',
  h: '#10b981',
  i: '#34d399',
  j: '#ecfdf5',
  k: '#f59e0b',
  l: '#fbbf24',
  m: '#fffbeb',
  n: '#4f46e5',
  o: '#818cf8',
  p: '#e0e7ff',
  q: '#facc15',
  r: '#fff7cc',
  s: '#a5b4fc',
  t: '#eef2ff',
  u: '#fcd34d',
};

export const LOGO_WIDTH = SPRITE[0].length;
export const LOGO_HEIGHT = SPRITE.length;

// заранее превращаем карту в список квадратиков (один раз на всё приложение)
const PIXELS = SPRITE.flatMap((row, y) =>
  [...row].flatMap((ch, x) => (COLORS[ch] ? [{ x, y, color: COLORS[ch] }] : [])),
);

@Component({
  selector: 'app-logo',
  template: `
    <svg
      [attr.viewBox]="'0 0 ' + w + ' ' + h"
      [attr.width]="size()"
      [attr.height]="(size() * h) / w"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      @for (p of pixels; track $index) {
        <rect [attr.x]="p.x" [attr.y]="p.y" width="1.02" height="1.02" [attr.fill]="p.color" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }
  `,
})
export class Logo {
  // ширина в пикселях экрана, высота считается сама
  size = input(40);

  protected readonly pixels = PIXELS;
  protected readonly w = LOGO_WIDTH;
  protected readonly h = LOGO_HEIGHT;
}

// Надпись «CapyClass»: «Class» с фиолетовым переливом и пиксельная звёздочка, как на логотипе.
// Размер и цвет «Capy» берутся от родителя (font-size, color).
@Component({
  selector: 'app-wordmark',
  template: `
    <span class="capy">Capy</span><span class="cls">Class</span>
    <svg class="star" viewBox="0 0 5 5" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="0" width="1" height="5" fill="#facc15" />
      <rect x="0" y="2" width="5" height="1" fill="#facc15" />
      <rect x="2" y="2" width="1" height="1" fill="#fff7cc" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: flex-start;
      font-weight: 900;
      letter-spacing: -0.03em;
      white-space: nowrap;
    }

    .cls {
      background: linear-gradient(90deg, #4f46e5, #8b5cf6);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    :host-context([data-theme='dark']) .cls {
      background-image: linear-gradient(90deg, #818cf8, #c4b5fd);
    }

    .star {
      width: 0.42em;
      height: 0.42em;
      margin: -0.05em 0 0 0.1em;
    }
  `,
})
export class Wordmark {}
