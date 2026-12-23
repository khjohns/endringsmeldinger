/**
 * Varselet i skjemaene for vederlaget og fristen, med kjernen i minnet: datoene ved spørsmålet om
 * varselet i byggherrens svar (#3284), og varselet etter punkt 34.1.2 i totalentreprenørens krav når
 * saken gjelder en endring (#3298).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Journalrad, Part } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import { utkastgrensen } from './utkastgrensen.ts';

afterEach(cleanup);

async function saken(journal: Journalrad[], part: Part) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  return kjernesak;
}

const varslet = (journal: Journalrad[], hjemmel: '33.4' | '34.1.2', sendt = '2026-10-05') =>
  skrevet(
    journal,
    'TE',
    {
      type: 'varsel',
      korrespondansetype: 'e_post',
      beskrivelse: 'Varsel',
      varsler: [{ hjemmel }],
      sendt,
      dokumentasjon: ['v-1'],
    },
    new Map([['v-1', { vedlegg_id: 'v-1', filnavn: 'varsel.eml', innhold_sha256: '0'.repeat(64) }]])
  );

const svikt = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    klar_over_forholdet: '2026-10-01',
  },
  utdypning: 'Leire der rapporten sa fjell.',
});

/** Kravet, eller en ny versjon av det når sporet har et krav. */
function krevet(journal: Journalrad[], spor: 'vederlag' | 'frist'): Journalrad[] {
  const foer = utledJournal(journal, KJERNE).spor[spor].gjeldendeKrav;
  const id = foer && spor === 'vederlag' ? { id: kravposterI(foer)[0]!.id } : {};
  const mengde = foer ? 2 : 1;
  return skrevet(journal, 'TE', {
    type: 'krav',
    spor,
    innhold:
      spor === 'vederlag'
        ? {
            kravposter: [
              { ...id, beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: mengde * 100_000 },
            ],
          }
        : { frister: [{ navn: 'Sluttfristen', dager: mengde * 10 }] },
    utdypning: 'Pumpingen tar tid.',
  });
}

describe.each([
  ['vederlagskravet', 'vederlag', '34.1.2'],
  ['fristkravet', 'frist', '33.4'],
] as const)('datoene ved varselet i svaret på %s (#3284)', (_, spor, hjemmel) => {
  async function radene(journal: Journalrad[]) {
    const kjernesak = await saken(journal, 'BH');
    const props = {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    };
    if (spor === 'frist') render(Fristsvar, props);
    else render(Vederlagssvar, props);
    return [...document.querySelectorAll('.datorader .rad')].map((r) =>
      r.textContent!.replace(/\s+/g, ' ').trim()
    );
  }

  const VARSELET_OG_KRAVET = [
    expect.stringMatching(/^Klar over forholdet 1\. oktober 2026/),
    expect.stringMatching(/^Varslet 5\. oktober 2026.*e-post/),
    expect.stringMatching(/^Kravet sendt .*brev 2$/),
    expect.stringMatching(/^Tid til varselet 4 kalenderdager$/),
  ];

  it('et eget varsel står som «Varslet» med datoen totalentreprenøren har oppgitt, og kravet har sin egen rad (VS-U86 punkt 7, 8 og 10, LV-U62)', async () => {
    expect(await radene(krevet(varslet(svikt, hjemmel), spor))).toEqual(VARSELET_OG_KRAVET);
  });

  it('et eget varsel lagt til etter kravet og sendt før det, står som «Varslet» (VS-U86 punkt 10, OV-U102)', async () => {
    expect(await radene(varslet(krevet(svikt, spor), hjemmel))).toEqual(VARSELET_OG_KRAVET);
  });

  it('gjelder svaret en ny kravversjon, er den første versjonen varselet (VS-U86 punkt 7 og 8)', async () => {
    expect(await radene(krevet(krevet(svikt, spor), spor))).toEqual([
      expect.stringMatching(/^Klar over forholdet /),
      expect.stringMatching(/^Varslet .*brev 2$/),
      expect.stringMatching(/^Kravet sendt .*brev 3$/),
      expect.stringMatching(/^Tid til varselet \d+ kalenderdager$/),
    ]);
  });

  it('kontrollsak: er kravet varselet, har det én rad', async () => {
    expect(await radene(krevet(svikt, spor))).toEqual([
      expect.stringMatching(/^Klar over forholdet /),
      expect.stringMatching(spor === 'frist' ? /^Kravet sendt .*brev 2$/ : /^Varslet .*brev 2$/),
      expect.stringMatching(
        spor === 'frist' ? /^Tid til kravet \d+ kalenderdager$/ : /^Tid brukt \d+ kalenderdager$/
      ),
    ]);
  });
});

describe('varselet etter punkt 34.1.2 i kravet om vederlagsjustering når saken gjelder en endring (#3298)', () => {
  async function kravskjemaet(journal: Journalrad[]) {
    const kjernesak = await saken(journal, 'TE');
    const sendt: TilBrevkontrollen[] = [];
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
      onforkast: () => {},
    });
    return sendt;
  }
  const skriv = (navn: string, value: string) =>
    fireEvent.input(screen.getByLabelText(navn, { exact: true }), { target: { value } });
  const varslene = () => screen.queryByRole('region', { name: 'Varslene' });
  const panelet = () => within(screen.getByRole('region', { name: 'Punktene i brevet' }));
  const VEDERLAGET = 'Varsel om vederlagsjustering';

  it('med en kravpost med fast sum er det ingen varsler, og delen og punktet i panelet står ikke (OV-U15)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    expect(varslene()).toBeNull();
    expect(panelet().queryByText('Varslene')).toBeNull();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    expect(varslene()).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(sendt).toHaveLength(1);
    expect(JSON.stringify(sendt[0]!.kommando)).not.toContain('34.1.2');
  });

  it('med regningsarbeid har delen bare varselet for kravposten, og tellingen har bare det (VS-U87)', async () => {
    await kravskjemaet(medGrunnlag);
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
    const delen = within(varslene()!);
    expect(delen.getByText('Varsel før regningsarbeidet settes i gang')).toBeInTheDocument();
    expect(delen.queryByText(VEDERLAGET)).toBeNull();
    expect(delen.getAllByText(/^1 varsel · 1 gis i dette brevet$/).length).toBeGreaterThan(0);
  });

  it('har saken et eget varsel etter punkt 34.1.2, står raden med brevet det er gitt i', async () => {
    await kravskjemaet(varslet(medGrunnlag, '34.1.2'));
    const delen = within(varslene()!);
    expect(delen.getByRole('heading', { name: VEDERLAGET })).toBeInTheDocument();
    expect(delen.getByText(/^Gitt i .*e-post/)).toBeInTheDocument();
    expect(delen.queryByText('Gis i dette brevet.')).toBeNull();
    expect(delen.queryByRole('button', { name: 'Varselet er gitt før' })).toBeNull();
  });

  it('en ny kravversjon viser ikke det første kravet som varselet', async () => {
    await kravskjemaet(krevet(medGrunnlag, 'vederlag'));
    expect(varslene()).toBeNull();
  });

  it('kontrollsak: ved svikt gis varselet i brevet (OV-U15)', async () => {
    await kravskjemaet(svikt);
    const delen = within(varslene()!);
    expect(delen.getByRole('heading', { name: VEDERLAGET })).toBeInTheDocument();
    expect(delen.getByText('Gis i dette brevet.')).toBeInTheDocument();
    expect(panelet().getByRole('link', { name: 'Varslene' })).toBeInTheDocument();
  });
});
