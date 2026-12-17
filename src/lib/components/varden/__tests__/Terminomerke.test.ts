/**
 * Kombinasjonsmerket i Termino har samme geometri i visningen, i favikonet og i designpakken (#3048).
 */

import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Terminomerke from '../Terminomerke.svelte';

function symbol(svg: Element) {
  const flate = svg.querySelector('rect')!;
  return {
    flate: [flate.getAttribute('rx'), flate.getAttribute('fill')?.toUpperCase()],
    strekene: [...svg.querySelectorAll('path')]
      .slice(0, 2)
      .map((p) => [p.getAttribute('d'), p.getAttribute('fill')?.toUpperCase()]),
  };
}

function fraFil(sti: string) {
  return new DOMParser().parseFromString(
    readFileSync(join(process.cwd(), sti), 'utf8'),
    'image/svg+xml'
  ).documentElement;
}

describe('kombinasjonsmerket i Termino', () => {
  it('#3048: merket har symbolet og navnet fra topplinjemerket i pakken, og navnet følger temaet', () => {
    const { container } = render(Terminomerke);
    const svg = container.querySelector('svg')!;
    const pakken = fraFil('docs/design/termino/logo/topplinje.svg');

    expect(svg).toHaveAttribute('role', 'img');
    expect(svg).toHaveAttribute('aria-label', 'Termino');
    expect(svg.getAttribute('viewBox')).toBe(pakken.getAttribute('viewBox'));
    expect(symbol(svg)).toEqual(symbol(pakken));
    const [navn, navnIPakken] = [svg, pakken].map((s) => s.querySelectorAll('path')[2]);
    expect(navn.getAttribute('d')).toBe(navnIPakken.getAttribute('d'));
    expect(navn.getAttribute('transform')).toBe(navnIPakken.getAttribute('transform'));
    expect(navn).toHaveAttribute('fill', 'currentColor');
  });

  it('#3048: favikonet er symbolet fra pakken', () => {
    expect(readFileSync(join(process.cwd(), 'static/favicon.svg'), 'utf8')).toBe(
      readFileSync(join(process.cwd(), 'docs/design/termino/ikon/favicon.svg'), 'utf8')
    );
    const { container } = render(Terminomerke);
    expect(symbol(container.querySelector('svg')!)).toEqual(symbol(fraFil('static/favicon.svg')));
  });
});
