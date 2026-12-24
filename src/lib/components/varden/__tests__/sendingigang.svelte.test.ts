/** Mens en sending er i gang, blir parten på siden, så siden får svaret og fjerner sitt eget utkast (#3465). */
import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Navigering = {
  type: string;
  shallow: boolean;
  willUnload: boolean;
  cancel: () => void;
};
const navigasjon = vi.hoisted(() => ({ foer: null as unknown as (n: Navigering) => void }));
vi.mock('$app/navigation', () => ({
  beforeNavigate: (f: (n: Navigering) => void) => (navigasjon.foer = f),
}));
import { bliMensDetSendes } from '../sendingigang.svelte.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function stoppes(sender: boolean, n: Partial<Navigering> = {}, etter = 0): boolean {
  const slutt = $effect.root(() => bliMensDetSendes(() => sender));
  flushSync();
  vi.advanceTimersByTime(etter);
  const cancel = vi.fn();
  navigasjon.foer({ type: 'link', shallow: false, willUnload: false, cancel, ...n });
  slutt();
  return cancel.mock.calls.length > 0;
}

it('parten blir på siden til svaret er kommet', () => {
  expect(stoppes(true)).toBe(true);
  expect(stoppes(true, { type: 'popstate' })).toBe(true);
  expect(stoppes(false)).toBe(false);
});

it('parten kan gå mellom delene av saken, laste siden på nytt og gå videre når fristen er ute', () => {
  expect(stoppes(true, { type: 'goto', shallow: true })).toBe(false);
  expect(stoppes(true, { type: 'leave', willUnload: true })).toBe(false);
  expect(stoppes(true, {}, 30_000)).toBe(false);
});
