import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { load as nyEndringsordre } from '../routes/[prosjektId]/endringsordre/+page.ts';
import { load as nySak } from '../routes/[prosjektId]/ny/+page.ts';

const kjor = async (load: typeof nySak | typeof nyEndringsordre, project: unknown) => {
  try {
    await load({ params: { prosjektId: 'p1' }, parent: async () => ({ project }) } as never);
    return null;
  } catch (feil) {
    if (!isRedirect(feil)) throw feil;
    return feil.location;
  }
};

// Kilde: DL-U17 punkt 10, #3233.
describe.each([
  ['en ny sak', nySak],
  ['en ny endringsordre', nyEndringsordre],
] as const)('skjemaet for %s', (_, load) => {
  it('sender videre til sakslisten når kontrakten er inaktiv', async () => {
    expect(await kjor(load, { is_active: false })).toBe('/p1');
  });

  it('åpnes når kontrakten er aktiv, eller når prosjektet ikke er hentet', async () => {
    expect(await kjor(load, { is_active: true })).toBeNull();
    expect(await kjor(load, null)).toBeNull();
  });
});
