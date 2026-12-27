/**
 * Rapporten når et dokument i saken har et varsel, et krav eller et svar (OV-U150 punkt 4). Hvert tilfelle
 * har et par uten dokumentet, og tallene er like i begge (OV-U150 punkt 1).
 */
import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import Rapport from '#lib/components/varden/Rapport.svelte';
import { rapportvisning } from '#lib/components/varden/rapporten.ts';
import { STANDARDVALG, type Kolonnevalg } from '#lib/components/varden/rapportvalg.ts';
import type { Kolonne } from '#lib/components/varden/rapporten.ts';
import { medVederlag, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Rapportsvaret } from '#lib/kontroll/rapport.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import type { Punktutkast } from '#kjerne/kommandoer/kommando.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { medEposten } from './dokumentsak.ts';
import { vindusbredde } from './vardenOppsett';

afterEach(cleanup);

const rapporten = (journal: Journalrad[]): Rapportsvaret =>
  rapportsvaret(
    [
      {
        sakId: SAK,
        opprettet: '2026-10-01T08:00:00.000Z',
        sakskode: { kode: 'koe', loepenummer: 1 },
        journal,
      },
    ],
    new Date('2026-12-22T09:42:00Z'),
    KJERNE
  );
const svar = (spor: 'forhold' | 'vederlag'): Punktutkast => ({ avsender: 'BH', art: 'svar', spor });
const uten = rapporten(medVederlag);
const med = rapporten(
  medEposten(medVederlag, 'BH', [
    svar('forhold'),
    svar('vederlag'),
    { avsender: 'TE', art: 'varsel', hjemmel: '33.4' },
  ])
);

function lest(r: Rapportsvaret) {
  const v = rapportvisning(r);
  const rad = v.grupper[0]!.rader[0]!;
  return {
    celle: (kolonne: Kolonne, valg: Kolonnevalg = 'alle') =>
      v.celle(rad, kolonne, valg).map((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)]),
    info: rad.info.flat(),
    setninger: v.utenSvar(rad.koe!),
  };
}

describe('rapporten med et svar og et varsel i et dokument', () => {
  it('cellen med svaret sier at svaret står i et dokument, uten datoen for kravet', () => {
    expect(lest(uten).celle('svarVederlag')).toEqual([
      ['Svar ikke registrert', expect.stringMatching(/^Sendt /), expect.stringMatching(/dager$/)],
    ]);
    expect(lest(med).celle('svarVederlag')).toEqual([['Svar i et dokument']]);
  });

  it('«Samlet» har det samme under kravet', () => {
    expect(lest(uten).celle('krevdVederlag', 'samlet')[0]).toContain('Svar ikke registrert');
    const cellen = lest(med).celle('krevdVederlag', 'samlet')[0]!;
    expect(cellen.at(-1)).toBe('Svar i et dokument');
    expect(cellen).not.toContain('Svar ikke registrert');
  });

  it('et varsel i et dokument står i stedet for «Ikke krevd»', () => {
    expect(lest(uten).celle('krevdFrist')).toEqual([['Ikke krevd']]);
    expect(lest(med).celle('krevdFrist')).toEqual([['Varsel eller krav i et dokument']]);
  });

  it('linja under tittelen og setningene på smal skjerm sier det samme om svaret', () => {
    expect(lest(uten).info).toContainEqual(
      expect.stringMatching(/^Svar ikke registrert på påberopelsen, sendt /)
    );
    expect(lest(med).info).toContain('Svar på påberopelsen i et dokument');
    expect(lest(uten).setninger).toEqual([
      expect.stringMatching(/^Svar ikke registrert på vederlagskravet, sendt /),
    ]);
    expect(lest(med).setninger).toEqual(['Svar på vederlagskravet i et dokument']);
  });

  it('filteret «Uten registrert svar» tar ikke med saken når hvert svar står i et dokument', () => {
    const viser = (r: Rapportsvaret) =>
      rapportvisning(r, { ...STANDARDVALG, filter: 'uten-svar' }).vises.size;
    expect(viser(uten)).toBe(1);
    expect(viser(med)).toBe(0);
    // Kravet om vederlagsjustering har fortsatt ikke svar.
    expect(viser(rapporten(medEposten(medVederlag, 'BH', [svar('forhold')])))).toBe(1);
  });

  it('summene og antallene er de samme', () => {
    expect(med.hele_prosjektet).toEqual(uten.hele_prosjektet);
    expect(med.gruppene).toEqual(uten.gruppene);
  });

  it.each([1440, 390])('siden viser ikke «Svar ikke registrert» om saken på %i px', (bredde) => {
    vindusbredde(bredde);
    const siden = (rapport: Rapportsvaret) => {
      cleanup();
      const { container } = render(Rapport, {
        rapport,
        hentExcel: async () => new Blob(),
        prosjektNavn: 'Skolebygg Nord',
        sakslenke: (id: string) => `/p1/${id}`,
        saksliste: '/p1',
        rapportside: '/p1/rapport',
      });
      // Forklaringen av summene har ordene i anførselstegn.
      return container.textContent?.replace(/«[^»]*»/g, '');
    };
    expect(siden(uten)).toMatch(/Svar ikke registrert/);
    expect(siden(uten)).toMatch(/Ikke krevd/);
    expect(siden(med)).not.toMatch(/Svar ikke registrert|Ikke krevd/);
  });
});
