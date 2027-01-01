/**
 * Endringsordren er byggherrens svar på forholdet og på kravene i saken den omfatter (EO-U49 punkt
 * 15, 19, 21, 23 og 69). Teksten: oppdragsgiver 1.1.2027 (#3720).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { EO_SAK, FRISTKRAV, inngaarIEndringsordre, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { FAST, forhold, paaberopt, svikt } from '#kjerne/tester/omleggingsforloep.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import type { Sakskortet } from '#lib/kjernesak/endringsordre.ts';
import Vardensak from '../Vardensak.svelte';
import { medEposten, saken, tekst } from './dokumentsak';

afterEach(cleanup);

type Sak = ReturnType<typeof paaberopt>;
const EO: Sakskortet = { sakId: EO_SAK, kode: 'EO-1', tittel: 'Omlagt peling' };
const KORTET = { forhold: 'Påberopelsen og svaret', vederlag: 'Kravet og svaret' };
const kortnavn = (spor: Spor) => (spor === 'forhold' ? KORTET.forhold : KORTET.vederlag);
const UBESVART = /Byggherren har ikke svart/;
const SVARFRISTEN = 'Byggherren skal svare uten ugrunnet opphold';

/** Saken med begge kravene, der `foer` skjer før kravene sendes. */
function medKravene(s: Sak, foer: (s: Sak) => void = () => {}): Sak {
  foer(s);
  s.send('TE', vederlagskrav([FAST]));
  s.send('TE', FRISTKRAV);
  return s;
}
const avslaa = (s: Sak) => void forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });

async function vis(
  journal: Sak['journal'],
  spor: Spor,
  part: Part = 'TE',
  oppslag: (id: string) => Promise<Sakskortet | null> = async () => EO
) {
  const { kjernesak } = await saken(journal, part);
  render(Vardensak, { kjernesak, spor, oppslag, sakslenke: (id: string) => `/p-1/${id}` });
}
const kortet = (spor: Spor) => screen.findByRole('region', { name: kortnavn(spor) });

describe.each([
  ['forhold', 'Endringsordre EO-1 er byggherrens svar på påberopelsen.'],
  ['vederlag', 'Endringsordre EO-1 er byggherrens svar på kravet.'],
  ['frist', 'Endringsordre EO-1 er byggherrens svar på kravet.'],
] as const)('kortet for %s uten et svarbrev', (spor, setningen) => {
  it('sier at byggherren ikke har svart før endringsordren', async () => {
    await vis(medKravene(paaberopt()).journal, spor);
    expect(tekst(await kortet(spor))).toMatch(UBESVART);
  });

  it.each(['TE', 'BH'] as const)(
    'sier til %s at endringsordren er svaret, med lenke til den',
    async (part) => {
      const s = medKravene(paaberopt());
      inngaarIEndringsordre(s);
      await vis(s.journal, spor, part);
      const k = await kortet(spor);
      await waitFor(() => expect(tekst(k)).toContain(setningen));
      expect(tekst(k)).not.toMatch(UBESVART);
      expect(within(k).getByRole('link', { name: 'EO-1' })).toHaveAttribute(
        'href',
        `/p-1/${EO_SAK}`
      );
    }
  );

  it.each([
    ['ikke er hentet', () => new Promise<null>(() => {})],
    ['ikke kan hentes', async () => null],
    ['mangler', async () => ({ ...EO, kode: null })],
  ])('sier det uten nummer og lenke når nummeret %s', async (_, oppslag) => {
    const s = medKravene(paaberopt());
    inngaarIEndringsordre(s);
    await vis(s.journal, spor, 'TE', oppslag);
    const k = await kortet(spor);
    expect(tekst(k)).toContain(setningen.replace('Endringsordre EO-1', 'Endringsordren'));
    expect(within(k).queryByRole('link', { name: /EO|Endringsordre/ })).toBeNull();
  });
});

describe('en sak om svikt (EO-U49 punkt 19)', () => {
  it('sier at endringsordren omfatter saken, og ikke at den er svaret på påberopelsen', async () => {
    const s = medKravene(svikt());
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const k = await kortet('forhold');
    await waitFor(() => expect(tekst(k)).toContain('Endringsordre EO-1 omfatter saken.'));
    expect(tekst(k)).not.toMatch(/Byggherren har ikke svart|svar på påberopelsen/);
  });

  it.each(['vederlag', 'frist'] as const)(
    'sier at endringsordren er svaret på %s',
    async (spor) => {
      const s = medKravene(svikt());
      inngaarIEndringsordre(s);
      await vis(s.journal, spor);
      const k = await kortet(spor);
      await waitFor(() =>
        expect(tekst(k)).toContain('Endringsordre EO-1 er byggherrens svar på kravet.')
      );
    }
  );
});

describe('når byggherren avslo forholdet før endringsordren', () => {
  it.each([
    ['endring', true, paaberopt],
    ['svikt', false, svikt],
  ] as const)('sier kortet at endringsordren er svaret ved %s: %s', async (_, erSvaret, sak) => {
    const s = medKravene(sak(), avslaa);
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const k = await kortet('forhold');
    await screen.findByRole('region', { name: 'Knyttet til' });
    await screen.findAllByRole('link', { name: /EO-1/ });
    expect(tekst(k).includes('Endringsordre EO-1 er byggherrens svar på påberopelsen.')).toBe(
      erSvaret
    );
    expect(tekst(k).includes('og svaret i brev 2')).toBe(!erSvaret);
    // Overskriften sier hvor avslaget står når endringsordren er svaret.
    expect(tekst(k)).toMatch(
      erSvaret ? /Byggherrens standpunkt i brev 2 Byggherren/ : /Byggherrens standpunkt Byggherren/
    );
  });
});

it('et dokument med et svar står ikke i stedet for endringsordren', async () => {
  const s = medKravene(paaberopt());
  const journal = medEposten(s.journal, 'BH', [
    { art: 'svar', avsender: 'BH', gjelder: 'forhold' } as never,
  ]);
  s.journal.splice(0, s.journal.length, ...journal);
  inngaarIEndringsordre(s);
  await vis(s.journal, 'forhold');
  await waitFor(async () =>
    expect(tekst(await kortet('forhold'))).toContain('EO-1 er byggherrens svar på påberopelsen.')
  );
});

describe('«Tilknyttede krav»', () => {
  const kravene = async () => {
    const r = await screen.findByRole('region', { name: 'Tilknyttede krav' });
    const knapp = within(r).getByRole('button', { name: /Tilknyttede krav/ });
    if (knapp.getAttribute('aria-expanded') === 'false') await fireEvent.click(knapp);
    return r;
  };

  it.each([
    ['endring', () => medKravene(paaberopt())],
    ['avslått endring', () => medKravene(paaberopt(), avslaa)],
    ['svikt', () => medKravene(svikt())],
    ['avslått svikt', () => medKravene(svikt(), avslaa)],
  ] as const)('viser kravene med endringsordren som svar ved %s', async (navn, sak) => {
    const s = sak();
    inngaarIEndringsordre(s);
    await vis(s.journal, 'forhold');
    const r = await kravene();
    expect(within(r).getAllByRole('heading', { level: 3 })).toHaveLength(2);
    await waitFor(() => expect(within(r).getAllByRole('link', { name: 'EO-1' })).toHaveLength(2));
    expect(tekst(r)).toContain('Byggherren Svar i endringsordre EO-1');
    expect(tekst(r)).not.toMatch(/Svar ikke registrert|blir subsidiært/);
    // Ved svikt er svaret i brev 2 fortsatt byggherrens svar på forholdet.
    expect(tekst(r).includes('· Brev 2:')).toBe(navn === 'avslått svikt');
  });
});

describe('veiledningen om byggherrens svarfrist ved fristkravet', () => {
  it.each([
    [false, true],
    [true, false],
  ])('når saken inngår i en endringsordre: %s, vises den: %s', async (iEndringsordre, vises) => {
    const s = medKravene(paaberopt());
    if (iEndringsordre) inngaarIEndringsordre(s);
    await vis(s.journal, 'frist', 'BH');
    const brev = await screen.findByRole('list', { name: /^Brevene/ });
    for (const k of within(brev).queryAllByRole('button', { name: /krav om fristforlengelse/i }))
      if (k.getAttribute('aria-expanded') !== 'true') await fireEvent.click(k);
    await waitFor(() => expect(tekst(brev).includes(SVARFRISTEN)).toBe(vises));
  });
});
