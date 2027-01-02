/** Mens en sending er i gang, blir parten på siden, så siden får svaret og fjerner sitt eget utkast (#3465). */
import { expect, it, vi } from 'vitest';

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

function stoppes(sender: boolean, n: Partial<Navigering> = {}): boolean {
  const slutt = $effect.root(() => bliMensDetSendes(() => sender));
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

it('siden kan lastes på nytt, og historikken i saken stoppes ikke her', () => {
  expect(stoppes(true, { type: 'goto', shallow: true })).toBe(false);
  expect(stoppes(true, { type: 'leave', willUnload: true })).toBe(false);
});
