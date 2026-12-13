/**
 * Brevtråden, versjon 2 (#2560): datolinja med relasjonene, flatene, vedleggene i en lukket rad og
 * akseptfristen med dagene som er igjen. Forventningene er de forventede resultatene i #2560, med
 * ordene i språkfila («Datolinja i brevtråden» og «Navigasjonen i brevtråden») og regelen for et
 * brev som gjelder flere spor i system.md (MM-U10, oppdragsgiver 30.11).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { minnebane } from '#kjerne/tester/bane.ts';
import { finn, kjoerBrukerforloep } from '#kjerne/tester/brukerforloep.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Spor } from '#kjerne/typer.ts';
import { brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
import Brevtraad from '#lib/components/varden/Brevtraad.svelte';
import { brevene, flaten, type Brevet, type Leveringen } from '#lib/components/varden/lesing.ts';
import { TRAADEN, brevref, dagerIgjen } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

async function utledning(steg: Handling[]): Promise<Utledning> {
  const forloep: Forloep = { id: 'brevtraaden', rader: [], start: null, steg, kontroller: [] };
  return (await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }))).utledning();
}

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
};
const FRISTKRAVET: Handling = {
  handling: 'krav',
  spor: 'frist',
  frister: [{ frist_id: 1, dager: 10 }],
  navn: 'K-f1',
};
const forholdet = (resultat: string) => ({
  spor: 'forhold',
  navn: 'S-g1',
  resultat,
  varslet_i_tide: true,
});
const fristen = (vurdering: Record<string, unknown> = {}) => ({
  spor: 'frist',
  navn: 'S-f1',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  ...vurdering,
});
const brevet = (...svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  navn: 'D3',
  svar,
});

/** Datolinja for brevet etter datoen, som tekst. */
function datolinja(u: Utledning, dokument: string, spor: Spor): string[] {
  const alle = new Map(brevene(u).map((b) => [b.id, b]));
  return TRAADEN.datolinja(brevtraaden(u).get(dokument) ?? [], spor, (id) => alle.get(id)).map(
    (ledd) => ledd.map((l) => ('brev' in l ? brevref(l.brev) : l.tekst)).join('')
  );
}

const nummer = (u: Utledning, dokument: string) =>
  brevene(u).find((b) => b.id === dokument)!.nummer;

describe('datolinja og flaten (#2560)', () => {
  it('resultat 1: det eldre kravet er oppdatert og hvitt, og det nye kravet og svaret har den aktive tonen', async () => {
    const u = await utledning([
      PAABEROPELSE,
      FRISTKRAVET,
      { ...FRISTKRAVET, frister: [{ frist_id: 1, dager: 12 }], navn: 'K-f2' },
      brevet(fristen({ dager: 3 })),
    ]);
    const [k1, k2] = u.spor.frist.krav.map((k) => k.dokument) as [string, string];
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    const deler = brevtraaden(u);
    expect(datolinja(u, k1, 'frist')).toEqual([`oppdatert i brev ${nummer(u, k2)}`]);
    expect(flaten(deler.get(k1)!, 'frist')).toBeNull();
    expect(datolinja(u, k2, 'frist')).toEqual([`gjeldende krav, besvart i brev ${nummer(u, s)}`]);
    expect(flaten(deler.get(k2)!, 'frist')).toBe('gjeldende');
    expect(datolinja(u, s, 'frist')).toEqual([`gjeldende svar på brev ${nummer(u, k2)}`]);
    expect(flaten(deler.get(s)!, 'frist')).toBe('gjeldende');
  });

  it('resultat 2: et svar som godkjenner hele kravet, gir grønt på begge radene, og datolinja sier hva svaret gjør', async () => {
    const u = await utledning([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet(forholdet('godkjent'), fristen()),
    ]);
    const k = u.spor.frist.gjeldendeKrav!.dokument;
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    expect(datolinja(u, k, 'frist')).toEqual([`godkjent i brev ${nummer(u, s)}`]);
    expect(datolinja(u, s, 'frist')).toEqual([`godkjenner kravet i brev ${nummer(u, k)}`]);
    expect(flaten(brevtraaden(u).get(k)!, 'frist')).toBe('enige');
    expect(flaten(brevtraaden(u).get(s)!, 'frist')).toBe('enige');
    // Forholdet har ordene for forholdet (språkfila, «Datolinja i brevtråden»), og delene står
    // uten navnet på sporet (oppdragsgiver 30.11 i #2560).
    const p = u.spor.forhold.gjeldendeKrav!.dokument;
    expect(datolinja(u, p, 'vederlag')).toEqual([]);
    expect(datolinja(u, s, 'forhold')).toEqual([
      `enig i påberopelsen i brev ${nummer(u, p)}`,
      `godkjenner kravet i brev ${nummer(u, k)}`,
    ]);
  });

  it('resultat 2: er enigheten betinget, har paret den aktive tonen, ikke grønt', async () => {
    const u = await utledning([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet(forholdet('avslaatt'), fristen()),
    ]);
    const k = u.spor.frist.gjeldendeKrav!.dokument;
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    expect(flaten(brevtraaden(u).get(k)!, 'frist')).toBe('gjeldende');
    expect(flaten(brevtraaden(u).get(s)!, 'frist')).toBe('gjeldende');
    expect(datolinja(u, s, 'frist')).toEqual([
      `gjeldende svar, godkjenner kravet i brev ${nummer(u, k)}`,
    ]);
  });

  it('resultat 3: et varsel uten krav har den aktive tonen og «gjeldende varsel»', async () => {
    const u = await utledning([PAABEROPELSE, { handling: 'varsel', spor: 'frist', navn: 'V-f1' }]);
    const v = u.spor.frist.varsler['33.4']!.dokument;
    expect(datolinja(u, v, 'frist')).toEqual(['gjeldende varsel']);
    expect(flaten(brevtraaden(u).get(v)!, 'frist')).toBe('gjeldende');
  });

  it('resultat 8: et brev med sammenfall i forholdet og et gjeldende svar på fristen har den aktive tonen i tråden for hele saken og den aktive tonen på siden for fristen', async () => {
    const u = await utledning([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet(forholdet('godkjent'), fristen({ dager: 3 })),
    ]);
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    const deler = brevtraaden(u).get(s)!;
    // Tråden på siden for forholdet er tråden for hele saken (oppdragsgiver 30.11).
    expect(flaten(deler, 'forhold')).toBe('gjeldende');
    expect(flaten(deler, 'frist')).toBe('gjeldende');
    expect(flaten(deler, 'vederlag')).toBeNull();
    expect(datolinja(u, s, 'forhold')).toEqual([
      `enig i påberopelsen i brev ${nummer(u, u.spor.forhold.gjeldendeKrav!.dokument)}`,
      `gjeldende svar på brev ${nummer(u, u.spor.frist.gjeldendeKrav!.dokument)}`,
    ]);
    // På siden for fristen står bare fristens del.
    expect(datolinja(u, s, 'frist')).toEqual([
      `gjeldende svar på brev ${nummer(u, u.spor.frist.gjeldendeKrav!.dokument)}`,
    ]);
  });

  it('BF-01 ved te-har-godtatt-svaret: svaret og aksepten er grønne og sier det i datolinja, og kravet er hvitt (KA-U1, #2582)', async () => {
    const { k } = await kjoerBrukerforloep(finn('BF-01'), { til: 'te-har-godtatt-svaret' });
    const u = await k.utledning();
    const s = u.spor.vederlag;
    const [krav, svar, aksept] = [
      s.gjeldendeKrav!.dokument,
      s.gjeldendeSvar!.dokument,
      s.enighet!.holder,
    ];
    expect([krav, svar, aksept].map((d) => nummer(u, d))).toEqual([3, 4, 5]);
    const deler = brevtraaden(u);
    expect(flaten(deler.get(krav)!, 'vederlag')).toBeNull();
    expect(flaten(deler.get(svar)!, 'vederlag')).toBe('enige');
    expect(flaten(deler.get(aksept)!, 'vederlag')).toBe('enige');
    expect(datolinja(u, krav, 'vederlag')).toEqual(['besvart i brev 4']);
    expect(datolinja(u, svar, 'vederlag')).toEqual(['svar på brev 3', 'godtatt i brev 5']);
    expect(datolinja(u, aksept, 'vederlag')).toEqual(['godtar svaret i brev 4']);
    // Tråden for hele saken: brevene har bare en del i vederlaget, så flaten er den samme (MM-U10).
    expect([krav, svar, aksept].map((d) => flaten(deler.get(d)!, 'forhold'))).toEqual([
      null,
      'enige',
      'enige',
    ]);
  });

  it('grønt i tråden for hele saken bare når alt i brevet som har en tilstand, faller sammen', () => {
    const del = (spor: Spor, tilstand: 'enige' | 'gjeldende_svar' | null) => ({
      spor,
      art: 'svar' as const,
      tilstand,
      svarPaa: null,
      besvartI: null,
      oppdatertI: null,
      godtar: null,
      godtattI: null,
      sammenfall: false,
    });
    expect(flaten([del('forhold', 'enige'), del('frist', 'enige')], 'forhold')).toBe('enige');
    expect(flaten([del('forhold', 'enige'), del('frist', null)], 'forhold')).toBe('enige');
    expect(flaten([del('forhold', 'enige'), del('frist', 'gjeldende_svar')], 'forhold')).toBe(
      'gjeldende'
    );
    expect(flaten([del('forhold', null), del('frist', null)], 'forhold')).toBeNull();
  });
});

describe('raden i tråden (#2560)', () => {
  async function traaden(
    vist: (u: Utledning, alle: Brevet[]) => string | null,
    vedleggslevering?: ReadonlyMap<string, Leveringen>,
    ogsaaLagtTil: Brevet['ogsaaLagtTil'] = []
  ) {
    const u = await utledning([PAABEROPELSE, FRISTKRAVET]);
    const alle = brevene(u);
    const krav = alle.find((b) => b.id === u.spor.frist.gjeldendeKrav!.dokument)!;
    const brev = alle.map((b) =>
      b === krav
        ? {
            ...b,
            vedlegg: ['a', 'b', 'c', 'd'].map((x) => ({ vedlegg_id: x, filnavn: `${x}.pdf` })),
            ogsaaLagtTil,
          }
        : b
    );
    render(Brevtraad, {
      brev,
      spor: 'frist' as Spor,
      deler: brevtraaden(u),
      dokumentasjon: [],
      venterPaaSvar: false,
      onles: () => {},
      vist: vist(u, alle),
      ...(vedleggslevering ? { vedleggslevering } : {}),
    });
    return within(screen.getByRole('list', { name: 'Brevene, nyeste først' }));
  }

  // Kilde: U-5 i BF-44 og prototypen `vederlagsoversikt.html` v3, brev 6: et vedlegg som ikke er
  // levert, sier det ved filen; et levert vedlegg har ingen tekst. LV-U16 for stansen, og ordet
  // «Catenda» etter språkfila.
  it('et vedlegg som ikke er levert til Catenda, sier det ved filen, og et stanset vedlegg sier at leveringen er stanset (#2028)', async () => {
    const traad = await traaden(
      (u) => u.spor.frist.gjeldendeKrav!.dokument,
      new Map([
        ['a', { levert: '2026-10-08T08:05:00Z', stanset: false }],
        ['b', { levert: null, stanset: false }],
        ['c', { levert: null, stanset: true }],
      ])
    );
    const filer = traad.getByRole('list', { name: /^Vedlegg til brev/ });
    expect(
      within(filer)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.replace(/\s+/g, ' ').trim())
    ).toEqual([
      'a.pdf',
      'b.pdf Ikke bekreftet levert til Catenda ennå.',
      'c.pdf Leveringen til Catenda er stanset.',
      'd.pdf',
    ]);
  });

  // Kilde: designvalget i #2922 («Alle, gruppert»), OV-U132 og U-5 i BF-44: vedleggene fra begge
  // registreringene, i én gruppe per side, med leveringsteksten ved hver fil.
  it('en rad begge sider har lagt til, viser motpartens vedlegg i en egen gruppe, med leveringsteksten ved filen (#2922)', async () => {
    const traad = await traaden(
      (u) => u.spor.frist.gjeldendeKrav!.dokument,
      new Map([['e', { levert: null, stanset: true }]]),
      [
        {
          id: 'bh',
          lagtTilAv: 'BH',
          registrert: '2026-10-09T08:00:00Z',
          sendt: null,
          vedlegg: [{ vedlegg_id: 'e', filnavn: 'e.pdf' }],
        },
      ]
    );
    const filer = (navn: string) =>
      within(traad.getByRole('list', { name: navn }))
        .getAllByRole('listitem')
        .map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
    expect(filer('Vedlegg lagt til av totalentreprenøren')).toEqual([
      'a.pdf',
      'b.pdf',
      'c.pdf',
      'd.pdf',
    ]);
    expect(filer('Vedlegg lagt til av byggherren')).toEqual([
      'e.pdf Leveringen til Catenda er stanset.',
    ]);
    expect(traad.getByText('Lagt til av byggherren')).toBeInTheDocument();
  });

  it('kontrollsak: en lukket rad begge sider har lagt til, viser høyst to vedlegg og «+ N vedlegg» for resten av begge gruppene (#2922)', async () => {
    const lukket = await traaden(() => null, undefined, [
      {
        id: 'bh',
        lagtTilAv: 'BH',
        registrert: '2026-10-09T08:00:00Z',
        sendt: null,
        vedlegg: [{ vedlegg_id: 'e', filnavn: 'e.pdf' }],
      },
    ]);
    const filer = lukket.getByRole('list', { name: 'Vedlegg lagt til av totalentreprenøren' });
    expect(
      within(filer)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.trim())
    ).toEqual(['a.pdf', 'b.pdf', '+ 3 vedlegg']);
    expect(lukket.queryByRole('list', { name: 'Vedlegg lagt til av byggherren' })).toBeNull();
  });

  it('resultat 6: en lukket rad viser høyst to vedlegg og «+ N vedlegg» for resten, og det åpne brevet viser alle', async () => {
    const lukket = await traaden(() => null);
    const filer = lukket.getByRole('list', { name: /^Vedlegg til brev/ });
    expect(
      within(filer)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.trim())
    ).toEqual(['a.pdf', 'b.pdf', '+ 2 vedlegg']);
    cleanup();
    const aapen = await traaden((u) => u.spor.frist.gjeldendeKrav!.dokument);
    const alle = aapen.getByRole('list', { name: /^Vedlegg til brev/ });
    expect(within(alle).getAllByRole('listitem')).toHaveLength(4);
  });

  it('resultat 5: flaten har teksten i datolinja, og datolinja begynner med brevnummeret og datoen, med årstallet bare for skjermleseren', async () => {
    const rader = (await traaden(() => null)).getAllByRole('listitem');
    const rad = rader.find((li) => li.classList.contains('gjeldende'))!;
    expect(rad.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim()).toMatch(
      /^brev 2 \d+\. \p{L}+\.? \d{4} · gjeldende krav, venter på svar$/u
    );
    expect(rad.querySelector('.gjelder')?.textContent).toBe('gjeldende krav');
  });

  it('brevet som vises, står uten lenke i datolinja, fordi «Les brevet» lukker det i raden under 1181 px (funn fra /code-review i #2563)', async () => {
    const u = await utledning([PAABEROPELSE, FRISTKRAVET, brevet(fristen({ dager: 3 }))]);
    const svaret = u.spor.frist.gjeldendeSvar!.dokument;
    const vis = (vist: string | null) =>
      render(Brevtraad, {
        brev: brevene(u),
        spor: 'frist' as Spor,
        deler: brevtraaden(u),
        dokumentasjon: [],
        venterPaaSvar: false,
        onles: () => {},
        vist,
        smal: true,
      });
    // Kravet er «besvart i» svaret, så lenken i datolinja til kravet går til svaret.
    const tilSvaret = () =>
      [...document.querySelectorAll('.dato .brevlenke')].filter(
        (b) => b.textContent === `brev ${nummer(u, svaret)}`
      );
    vis(null);
    expect(tilSvaret()).toHaveLength(1);
    cleanup();
    vis(svaret);
    expect(tilSvaret()).toHaveLength(0);
  });

  it('viser årstallet ved hvert brev uten egne månedsrader', async () => {
    await traaden(() => null);
    expect(document.querySelector('.maaned')).toBeNull();
    const datoer = document.querySelectorAll('.dato .linja');
    expect(datoer.length).toBeGreaterThan(0);
    for (const dato of datoer) expect(dato.textContent).toMatch(/^\d{1,2}\. \p{L}+\.? \d{4}/u);
  });
});

describe('akseptfristen (#2560)', () => {
  it('resultat 7: dagene som er igjen fram til fristen, og bare datoen etter den (språkfila, «Navigasjonen i brevtråden»)', () => {
    expect(TRAADEN.akseptfrist('2026-11-03', '2026-10-30')).toBe(
      'Akseptfrist 3. november 2026, om 4 dager'
    );
    expect(dagerIgjen('2026-11-03', '2026-11-02')).toBe(', om 1 dag');
    expect(dagerIgjen('2026-11-03', '2026-11-03')).toBe(', i dag');
    expect(TRAADEN.akseptfrist('2026-11-03', '2026-11-04')).toBe('Akseptfrist 3. november 2026');
  });
});

describe('søk og navigasjon i brevtråden (#2561)', () => {
  async function visTraaden() {
    const u = await utledning([PAABEROPELSE, FRISTKRAVET, brevet(fristen({ dager: 3 }))]);
    const [foerste, krav, svar] = brevene(u);
    const brev = [
      foerste!,
      {
        ...krav!,
        avsnitt: [{ gjelder: 'frist', laast: 'Den frosne fristteksten nevner pelingen.' }],
      },
      { ...svar!, vedlegg: [{ vedlegg_id: 'p', filnavn: 'Pelingsrapport.pdf' }] },
    ];
    const props = {
      brev,
      spor: 'forhold' as const,
      deler: brevtraaden(u),
      dokumentasjon: [],
      venterPaaSvar: false,
      vist: svar!.id,
    };
    const visning = render(Brevtraad, {
      ...props,
      onles: (vist) => void visning.rerender({ ...props, vist }),
    });
    function rad(id: string) {
      return document.querySelector<HTMLLIElement>(`[data-brev-id="${id}"]`)!;
    }
    const velger = (id: string) => rad(id).querySelector<HTMLButtonElement>('button.tittel')!;
    return { krav: krav!, svar: svar!, foerste: foerste!, velger, rad };
  }

  it('søker i frossen tekst og vedlegg, og blar mellom treff uten å åpne brevet', async () => {
    const { krav, svar, rad } = await visTraaden();
    const lupe = screen.getByRole('button', { name: 'Finn i brevene' });
    await fireEvent.click(lupe);
    const felt = screen.getByRole('searchbox', { name: 'Finn i brevene' });
    expect(felt).toHaveFocus();
    await fireEvent.input(felt, { target: { value: 'peling' } });
    expect(screen.getByRole('status')).toHaveTextContent('1 av 2');
    expect(rad(krav.id).querySelector('mark')).toHaveTextContent('peling');
    await fireEvent.keyDown(felt, { key: 'Enter' });
    expect(screen.getByRole('status')).toHaveTextContent('2 av 2');
    expect(rad(svar.id)).toHaveAttribute('aria-current', 'true');
    await fireEvent.keyDown(felt, { key: 'Enter', shiftKey: true });
    expect(screen.getByRole('status')).toHaveTextContent('1 av 2');
    await fireEvent.keyDown(felt, { key: 'Escape' });
    expect(lupe).toHaveFocus();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('har én tabstopp blant brevvelgerne og lar tastaturet åpne brevet som har fokus', async () => {
    const { krav, svar, foerste, rad, velger } = await visTraaden();
    const tastatur = userEvent.setup();
    expect(velger(svar.id)).toHaveAttribute('tabindex', '0');
    expect(velger(krav.id)).toHaveAttribute('tabindex', '-1');
    velger(svar.id).focus();
    await tastatur.keyboard('{End}');
    expect(velger(foerste.id)).toHaveFocus();
    await tastatur.keyboard('{ArrowUp}');
    expect(velger(krav.id)).toHaveFocus();
    await tastatur.keyboard('{Home}{ArrowDown}{Enter}');
    expect(rad(krav.id)).toHaveAttribute('aria-current', 'true');
    expect(velger(krav.id)).toHaveAttribute('tabindex', '0');
    expect(velger(svar.id)).toHaveAttribute('tabindex', '-1');
  });

  it('kan rulle til det eneste søketreffet med museknappen (#2561)', async () => {
    const { krav, rad } = await visTraaden();
    const scrollIntoView = vi.fn();
    Object.assign(rad(krav.id), { scrollIntoView });
    await fireEvent.click(screen.getByRole('button', { name: 'Finn i brevene' }));
    const felt = screen.getByRole('searchbox');
    await fireEvent.input(felt, { target: { value: 'frosne' } });
    const neste = screen.getByRole('button', { name: 'Neste treff' });
    expect(neste).toBeEnabled();
    await fireEvent.click(neste);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
  });

  it('Tab går først til vist brev og deretter til relasjonslenken i raden (#2561)', async () => {
    const { svar, foerste, rad, velger } = await visTraaden();
    const tastatur = userEvent.setup();
    screen.getByRole('button', { name: 'Finn i brevene' }).focus();
    await tastatur.tab();
    expect(velger(svar.id)).toHaveFocus();
    await tastatur.tab();
    expect(within(rad(svar.id)).getByRole('button', { name: 'brev 2' })).toHaveFocus();

    velger(svar.id).focus();
    await tastatur.keyboard('{End}{Enter}{Home}');
    expect(rad(foerste.id)).toHaveAttribute('aria-current', 'true');
    expect(velger(svar.id)).toHaveFocus();
    await tastatur.tab();
    expect(within(rad(svar.id)).getByRole('button', { name: 'brev 2' })).toHaveFocus();
  });

  it('hopper tilbake til brevet før en relasjonslenke og setter fokus på raden', async () => {
    const { krav, svar, rad, velger } = await visTraaden();
    await fireEvent.click(within(rad(svar.id)).getByRole('button', { name: 'brev 2' }));
    const tilbake = screen.getByRole('button', { name: 'Tilbake til brev 3' });
    expect(rad(krav.id)).toHaveAttribute('aria-current', 'true');
    await fireEvent.click(tilbake);
    await waitFor(() => expect(velger(svar.id)).toHaveFocus());
    expect(rad(svar.id)).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByRole('button', { name: 'Tilbake til brev 3' })).toBeNull();
  });
});
