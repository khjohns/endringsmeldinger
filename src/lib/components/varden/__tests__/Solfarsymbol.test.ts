/**
 * Symbolet i Solfar har samme geometri i visningen, i faviconet og i prototypen (#2688).
 */

import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Solfarsymbol from '../Solfarsymbol.svelte';

function geometri(svg: Element) {
  return {
    viewBox: svg.getAttribute('viewBox'),
    bue: svg.querySelector('path')?.getAttribute('d'),
    sol: ['cx', 'cy', 'r'].map((a) => svg.querySelector('circle')?.getAttribute(a)),
  };
}

function fraFil(sti: string) {
  const dokument = new DOMParser().parseFromString(
    readFileSync(join(process.cwd(), sti), 'utf8'),
    'image/svg+xml'
  );
  return geometri(dokument.documentElement);
}

describe('symbolet i Solfar', () => {
  it('#2688: symbolet i visningen har samme bue og solskive som faviconet og merket i prototypen', () => {
    const { container } = render(Solfarsymbol, { storrelse: 26 });
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(geometri(svg)).toEqual(fraFil('static/solfar.svg'));
    expect(geometri(svg)).toEqual(fraFil('docs/design/prototyper/solfar/merke.svg'));
  });
});
