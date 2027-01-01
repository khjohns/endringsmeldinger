import { isRedirect } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCaseList } from '#lib/api/cases.ts';
import { load as nyEndringsordre } from '../routes/[prosjektId]/endringsordre/+page.ts';
import { load as nySak } from '../routes/[prosjektId]/ny/+page.ts';

vi.mock('#lib/api/cases.ts', () => ({ fetchCaseList: vi.fn() }));
const somPart = (part: 'TE' | 'BH' | null) =>
  vi.mocked(fetchCaseList).mockResolvedValue({ part, saker: [] } as never);
beforeEach(() => void somPart('TE'));

const kjor = async (load: typeof nySak | typeof nyEndringsordre, project: unknown) => {
  try {
    await load({ parent: async () => ({ project }), params: { prosjektId: 'p1' } } as never);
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
    expect(await kjor(load, { id: 'p1', is_active: false })).toBe('/p1');
  });

  it('åpnes når kontrakten er aktiv, eller når prosjektet ikke er hentet', async () => {
    expect(await kjor(load, { id: 'p1', is_active: true })).toBeNull();
    expect(await kjor(load, null)).toBeNull();
  });
});

// Kilde: sikkerhetsinvarianten om utkast i CLAUDE.md, #3465.
describe('skjemaet for en ny sak, der totalentreprenørens utkast vises,', () => {
  const aktiv = { id: 'p1', is_active: true };

  it.each(['BH', null] as const)('åpnes ikke når kontraktssiden er %s', async (part) => {
    somPart(part);
    expect(await kjor(nySak, aktiv)).toBe('/p1');
  });

  it('åpnes ikke når kontraktssiden ikke kan hentes', async () => {
    vi.mocked(fetchCaseList).mockRejectedValue(new Error('Nettet er nede.'));
    expect(await kjor(nySak, aktiv)).toBe('/p1');
  });
});

// Kilde: GR-U40 punkt 9 og VS-U146 punkt 20, #3671.
it('skjemaet for en ny sak får alle KOE-sakene i prosjektet, også de avsluttede, og ikke EO-sakene', async () => {
  const sak = { sakstittel: 'Peler', loepenummer: 1, avsluttet_av_te: false };
  vi.mocked(fetchCaseList).mockResolvedValue({
    part: 'TE',
    saker: [
      { ...sak, sak_id: 'aapen', sakstype: 'krav_om_endringsordre', kode: 'koe' },
      {
        ...sak,
        sak_id: 'avsluttet',
        sakstype: 'krav_om_endringsordre',
        kode: null,
        loepenummer: null,
        avsluttet_av_te: true,
      },
      { ...sak, sak_id: 'eo', sakstype: 'endringsordre', kode: 'eo' },
    ],
  } as never);
  const data = await nySak({
    parent: async () => ({ project: { id: 'p1', is_active: true } }),
    params: { prosjektId: 'p1' },
  } as never);
  expect(data).toEqual({
    kandidater: [
      { sakId: 'aapen', tittel: 'Peler', sakskode: { kode: 'koe', loepenummer: 1 } },
      { sakId: 'avsluttet', tittel: 'Peler', sakskode: null },
    ],
  });
});
