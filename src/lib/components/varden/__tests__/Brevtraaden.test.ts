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
import { inngaarIEndringsordre, sakMedKrav } from '#kjerne/tester/brevsak.ts';
import { finn, kjoerBrukerforloep } from '#kjerne/tester/brukerforloep.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Spor } from '#kjerne/typer.ts';
import { brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
import Brevtraad from '#lib/components/varden/Brevtraad.svelte';
import { traaddelene } from '#lib/components/varden/dokumentlista.ts';
import {
  brevene,
  enighetsparet,
  flaten,
  type Brevet,
  type Leveringen,
} from '#lib/components/varden/lesing.ts';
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
function datolinja(u: Utledning, dokument: string, spor: Spor, deler = brevtraaden(u)): string[] {
  const alle = new Map(brevene(u).map((b) => [b.id, b]));
  return TRAADEN.datolinja(deler.get(dokument) ?? [], spor, (id) => alle.get(id)).map((ledd) =>
    ledd
      .map((l) => ('brev' in l ? brevref(l.brev) : 'tekst' in l ? l.tekst : 'endringsordren'))
      .join('')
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
    expect(datolinja(u, svar, 'vederlag')).toEqual(['svar på brev 3', 'svaret godtatt i brev 5']);
    expect(datolinja(u, aksept, 'vederlag')).toEqual(['godtar svaret i brev 4']);
    // Tråden for hele saken: brevene har bare en del i vederlaget, så flaten er den samme (MM-U10).
    expect([krav, svar, aksept].map((d) => flaten(deler.get(d)!, 'forhold'))).toEqual([
      null,
      'enige',
      'enige',
    ]);
  });

  // Oppdragsgiver 01.01 i #3670: teksten sier om et avslag eller et annet svar er godtatt. Et krav som
  // er tapt, er ikke avslått (#3631).
  it.each([
    ['avslaget på forholdet', 'forhold', [forholdet('avslaatt')], 'avslaget'],
    [
      'innsigelsen mot varselet',
      'forhold',
      [{ ...forholdet('godkjent'), varslet_i_tide: false }],
      'svaret',
    ],
    [
      'avslaget på vederlagskravet',
      'vederlag',
      [forholdet('godkjent'), { spor: 'vederlag', navn: 'S-v1', vurdering: 'avslaatt' }],
      'avslaget',
    ],
    [
      'et lavere beløp',
      'vederlag',
      [
        forholdet('godkjent'),
        { spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 200_000 },
      ],
      'svaret',
    ],
    [
      'avslaget på fristkravet',
      'frist',
      [forholdet('godkjent'), fristen({ hindring: false })],
      'avslaget',
    ],
    ['færre dager', 'frist', [forholdet('godkjent'), fristen({ dager: 3 })], 'svaret'],
    [
      'innsigelsen etter punkt 33.4',
      'frist',
      [forholdet('godkjent'), fristen({ dager: 10, varsel_i_tide: false })],
      'svaret',
    ],
  ] as [string, Spor, Record<string, unknown>[], string][])(
    'totalentreprenøren godtar %s: datolinja sier hva som er godtatt',
    async (_, spor, svarene, hva) => {
      const u = await utledning([
        PAABEROPELSE,
        { handling: 'krav', spor: 'vederlag', belop: 300_000, navn: 'K-v1' },
        FRISTKRAVET,
        brevet(...svarene),
        { handling: 'aksept', spor, navn: 'A1' },
      ]);
      const [svar, aksept] = brevene(u)
        .slice(-2)
        .map((b) => b.id) as [string, string];
      const deler = traaddelene(u);
      expect(datolinja(u, svar, spor, deler)).toContain(
        `${hva} godtatt i brev ${nummer(u, aksept)}`
      );
      expect(datolinja(u, aksept, spor, deler)).toEqual([
        `godtar ${hva} i brev ${nummer(u, svar)}`,
      ]);
    }
  );

  it('«venter på svar» står ved det gjeldende kravet i hvert spor bare mens sporets betegnelse sier det, og ikke i en sak som inngår i en endringsordre (MM-U30, EO-U49 punkt 8, #3084)', () => {
    const s = sakMedKrav();
    const linjene = (u: Utledning) =>
      (['forhold', 'vederlag', 'frist'] as const).map((spor) =>
        datolinja(u, u.spor[spor].gjeldendeKrav!.dokument, spor)
      );
    expect(linjene(s.u()), 'kontrollsak: før endringsordren').toEqual([
      ['gjeldende påberopelse, venter på svar'],
      ['gjeldende krav, venter på svar'],
      ['gjeldende krav, venter på svar'],
    ]);
    inngaarIEndringsordre(s);
    expect(linjene(s.u())).toEqual([
      ['gjeldende påberopelse'],
      ['gjeldende krav'],
      ['gjeldende krav'],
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
      venterPaaSvar: false,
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
    vedleggslevering?: ReadonlyMap<string, Leveringen>
  ) {
    const u = await utledning([PAABEROPELSE, FRISTKRAVET]);
    const alle = brevene(u);
    const krav = alle.find((b) => b.id === u.spor.frist.gjeldendeKrav!.dokument)!;
    const brev = alle.map((b) =>
      b === krav
        ? {
            ...b,
            vedlegg: ['a', 'b', 'c', 'd'].map((x) => ({ vedlegg_id: x, filnavn: `${x}.pdf` })),
          }
        : b
    );
    render(Brevtraad, {
      brev,
      spor: 'frist' as Spor,
      deler: brevtraaden(u),
      onles: () => {},
      vist: vist(u, alle),
      ...(vedleggslevering ? { vedleggslevering } : {}),
    });
    return within(screen.getByRole('list', { name: 'Brevene, nyeste først' }));
  }

  // Kilde: U-5 i BF-44 og prototypen `vederlagsoversikt.html` v3, brev 6: et vedlegg som ikke er
  // levert, sier det ved filen; et levert vedlegg har ingen tekst. LV-U16 for stansen, og ordet
  // «Catenda» etter språkfila. Filnavnene ellers står i brevet, ikke i raden (#3106).
  it('et vedlegg som ikke er levert til Catenda, står med navnet i det åpne brevet, og et levert vedlegg står bare i antallet (#2028, #3106)', async () => {
    const traad = await traaden(
      (u) => u.spor.frist.gjeldendeKrav!.dokument,
      new Map([
        ['a', { levert: '2026-10-08T08:05:00Z', stanset: false }],
        ['b', { levert: null, stanset: false }],
        ['c', { levert: null, stanset: true }],
      ])
    );
    expect(traad.getByText('4 vedlegg')).toBeVisible();
    const filer = traad.getByRole('list', { name: TRAADEN.vedleggIkkeLevert });
    expect(
      within(filer)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.replace(/\s+/g, ' ').trim())
    ).toEqual([
      'b.pdf Ikke bekreftet levert til Catenda ennå.',
      'c.pdf Leveringen til Catenda er stanset.',
    ]);
    expect(traad.queryByText(/[ad]\.pdf/)).toBeNull();
  });

  // Kilde: system.md, «Meldingene har tre former»: statusen står øverst og forklaringen under (#3386).
  it('en rad viser antall vedlegg og ikke filnavnene, også når brevet er åpent (#2932, #3106)', async () => {
    const lukket = await traaden(() => null);
    expect(lukket.queryByRole('list', { name: /^Vedlegg/ })).toBeNull();
    expect(lukket.getByText('4 vedlegg')).toBeVisible();
    expect(lukket.queryByText(/\.pdf/)).toBeNull();
    cleanup();
    const aapen = await traaden((u) => u.spor.frist.gjeldendeKrav!.dokument);
    expect(aapen.queryByRole('list', { name: /^Vedlegg/ })).toBeNull();
    expect(aapen.getByText('4 vedlegg')).toBeVisible();
    expect(aapen.queryByText(/\.pdf/)).toBeNull();
  });

  // Kilde: system.md, «Brevtråden, versjon 3»: stanset levering er et avvik som står i raden, og
  // ordene er prototypens (`#stanset` i brevtraaden-registrert.html).
  it('en lukket rad med et vedlegg der leveringen er stanset, sier hvor mange av vedleggene det gjelder (#2932, LV-U16)', async () => {
    const stanset = await traaden(
      () => null,
      new Map([
        ['a', { levert: '2026-10-08T08:05:00Z', stanset: false }],
        ['b', { levert: null, stanset: false }],
        ['c', { levert: null, stanset: true }],
      ])
    );
    expect(stanset.getByText('Leveringen av 1 av 4 vedlegg til Catenda er stanset')).toBeVisible();
    // U-5 i BF-44: et vedlegg som ikke er levert, sier det, også når filnavnet ikke står i raden.
    expect(
      stanset.getByText('1 av 4 vedlegg er ikke bekreftet levert til Catenda ennå')
    ).toBeVisible();
    cleanup();
    const levert = await traaden(() => null, new Map());
    expect(levert.queryByText(/stanset|ikke bekreftet/)).toBeNull();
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

  it('brevet som vises, står som tredje rad uten lenken «Brev 1 vises til høyre», og raden er merket som den som vises (#2971, U-16)', async () => {
    const { foerste, rad, velger } = await visTraaden();
    await fireEvent.click(velger(foerste.id));
    await waitFor(() => expect(rad(foerste.id)).toHaveAttribute('aria-current', 'true'));
    expect(screen.queryByRole('button', { name: /vises til høyre/ })).toBeNull();
  });
});

/**
 * Kilde: «Brevtråden, versjon 3» i system.md (oppdragsgiver 13.12 i #2931) og punkt 1–5 i #2932.
 * Radene er satt sammen for hånd, fordi testene gjelder formen og ikke utledningen.
 */
describe('én radform for alle oppføringene (#2932)', () => {
  const rad = (id: string, nummer: number | null, art: Brevet['art'], mer: Partial<Brevet> = {}) =>
    ({
      id,
      nummer,
      art,
      spor: ['vederlag'],
      viserTil: null,
      avsender: 'TE',
      lagtTilAv: 'TE',
      registrert: '2026-10-12T10:00:00Z',
      sendt: null,
      merking: null,
      deresRef: [],
      omtale: null,
      brevtittel: 'Tittelen',
      avsnitt: art === 'registrert' ? null : [],
      forhold: null,
      beskrivelse: null,
      vedlegg: [],
      varselhjemler: [],
      svarPaaVarselet: {},
      korrespondansetype: null,
      sendemaate: null,
      punkter: [],
      retter: null,
      rettetAv: null,
      ogsaaLagtTil: [],
      sammeOppgittAv: [],
      vistI: null,
      ...mer,
    }) as Brevet;
  const epost = (id: string, sendt: string, beskrivelse: string) =>
    rad(id, null, 'registrert', {
      korrespondansetype: 'e_post',
      sendt,
      beskrivelse,
      punkter: [{ id: `${id}-p`, avsender: 'TE', art: 'varsel', hjemmel: '34.3.3' }],
      omtale: 'totalentreprenørens e-post av 10. oktober 2026',
    });
  const vis = (brev: Brevet[]) =>
    render(Brevtraad, {
      brev,
      spor: 'vederlag' as Spor,
      onles: () => {},
    });
  const datolinja = (id: string) =>
    document
      .querySelector(`[data-brev-id="${id}"] .dato`)
      ?.textContent?.replace(/\s+/g, ' ')
      .trim();

  it('kategorien står først i linja under tittelen, og tittelraden har bare tittelen og datolinja', () => {
    vis([
      epost('r1', '2026-10-10', 'Varsel om justering av enhetsprisene'),
      rad('i2', 2, 'innlegg'),
    ]);
    const registrert = document.querySelector('[data-brev-id="r1"]')!;
    expect(registrert.querySelector('.om b')?.textContent).toBe('Varsel');
    expect(registrert.querySelector('.om')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Varsel · e-post fra totalentreprenøren, sendt 10. oktober 2026'
    );
    // «Les brevet» står ikke som tekst i raden.
    for (const tittelrad of document.querySelectorAll('.rad'))
      expect([...tittelrad.children].map((e) => e.tagName)).toEqual(['H4', 'P']);
  });

  it('et innlegg uten brevet det viser til i tråden, står med «innlegg» i datolinja', () => {
    vis([rad('i2', 2, 'innlegg', { viserTil: 'finnes-ikke' })]);
    expect(datolinja('i2')).toBe('brev 2 12. okt. 2026 · innlegg');
  });

  it('en henvisning til korrespondanse uten nummer har typen og dagen den ble sendt, i kortform', () => {
    const e = epost('r1', '2026-10-10', 'Varsel om justering av enhetsprisene');
    vis([e, rad('i2', 2, 'innlegg', { viserTil: 'r1' })]);
    expect(datolinja('i2')).toBe('brev 2 12. okt. 2026 · innlegg, viser til e-post 10. okt.');
    // Brevteksten og skjemaene omtaler den som før (LV-U42).
    expect(brevref(e)).toBe('totalentreprenørens e-post av 10. oktober 2026');
  });

  it('to uten nummer med samme type og dag får tittelen med i henvisningen', () => {
    const alle = [
      epost('r1', '2026-10-10', 'Varsel om justering av enhetsprisene'),
      epost('r2', '2026-10-10T14:00:00Z', 'Svar om enhetsprisene'),
      epost('r3', '2026-10-11', 'Purring'),
      rad('b4', 4, 'krav'),
    ];
    expect(TRAADEN.kortref(alle[0]!, alle)).toBe(
      'e-post 10. okt. «Varsel om justering av enhetsprisene»'
    );
    expect(TRAADEN.kortref(alle[2]!, alle)).toBe('e-post 11. okt.');
    expect(TRAADEN.kortref(alle[3]!, alle)).toBe('brev 4');
  });

  it('en registrering som er erstattet av en ny, gir ikke tittelen i henvisningen til den nye', () => {
    const ny = epost('r2', '2026-10-10', 'Krav om justerte enhetspriser');
    const erstattet = {
      ...epost('r1', '2026-10-10', 'Dokumentasjon av kravet'),
      rettetAv: { id: 'r2', registrert: ny.registrert, beskrivelse: ny.beskrivelse! },
    };
    expect(TRAADEN.kortref(ny, [erstattet, ny])).toBe('e-post 10. okt.');
  });

  it('samme dag og måned i ulike år gir også tittelen, fordi kortformen ikke har årstallet', () => {
    const alle = [epost('r1', '2026-10-10', 'Første'), epost('r2', '2027-10-10', 'Andre')];
    expect(TRAADEN.kortref(alle[0]!, alle)).toBe('e-post 10. okt. «Første»');
  });

  // Kilde: oppdragsgiver 13.12 i #2932 (#issuecomment-7680034436), alternativ A.
  it('typen brev står med «av», så dagen ikke leses som et brevnummer', () => {
    const b = { ...epost('r1', '2026-10-11', 'Krav'), korrespondansetype: 'brev' as const };
    expect(TRAADEN.kortref(b, [b])).toBe('brev av 11. okt.');
  });

  // Kilde: oppdragsgiver 13.12 i #2932 (#issuecomment-7680272403), alternativ A.
  it('«Lukk brevet» står ved tittelen når brevet står åpent i raden under 1181 px, og ikke ellers', () => {
    const brev = [rad('b1', 1, 'krav'), rad('b2', 2, 'svar')];
    const props = { brev, spor: 'vederlag' as Spor };
    const synlig = () => [...document.querySelectorAll('.meta')].map((e) => e.textContent?.trim());
    render(Brevtraad, { ...props, onles: () => {}, vist: 'b1', smal: true });
    expect(synlig()).toEqual(['Lukk brevet']);
    expect(document.querySelector('[data-brev-id="b1"] .meta')).not.toBeNull();
    cleanup();
    render(Brevtraad, { ...props, onles: () => {}, vist: 'b1' });
    expect(synlig()).toEqual([]);
  });

  it('korrespondanse uten sendedato står med dagen den ble lagt til', () => {
    const e = { ...epost('r1', '2026-10-10', 'Varsel'), sendt: null };
    expect(TRAADEN.kortref(e, [e])).toBe('e-post lagt til 12. okt.');
  });

  it('et søketreff i et filnavn i en lukket rad gir linja med navnet og ordet markert', async () => {
    vis([
      rad('b1', 1, 'krav', {
        vedlegg: [
          { vedlegg_id: 'a', filnavn: 'Deltakerliste.pdf' },
          { vedlegg_id: 'b', filnavn: 'Referat byggemøte 7 signert.pdf' },
        ],
      }),
    ]);
    await fireEvent.click(screen.getByRole('button', { name: 'Finn i brevene' }));
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'signert' } });
    const utdrag = document.querySelector('[data-brev-id="b1"] .soekeutdrag')!;
    expect(utdrag.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Vedlegg: Referat byggemøte 7 signert.pdf'
    );
    expect(utdrag.querySelector('mark')).toHaveTextContent('signert');
  });
});

/**
 * Den doble ringen ved virksom enighet (#3086, oppdragsgiver 17.12): de samme brevene som hadde
 * haken, med ordet fra datolinja for skjermleseren (språkfila, «Datolinja i brevtråden»), og
 * fremhevingen av symbolet på brevet ringen eller henvisningen hører sammen med.
 */
describe('den doble ringen og paret (#3086)', () => {
  async function vis(u: Utledning, spor: Spor) {
    const alle = brevene(u);
    const lest: string[] = [];
    render(Brevtraad, {
      brev: alle,
      spor,
      deler: brevtraaden(u),
      onles: (id: string) => lest.push(id),
      vist: alle.at(-1)!.id,
    });
    const rad = (id: string) => document.querySelector<HTMLLIElement>(`[data-brev-id="${id}"]`)!;
    const symbol = (id: string) => rad(id).querySelector<HTMLElement>('.part')!;
    const fremhevet = () =>
      alle.filter((b) => symbol(b.id)?.classList.contains('peker')).map((b) => b.id);
    return { rad, symbol, fremhevet, lest };
  }

  it('BF-01 etter aksepten: svaret og aksepten har ring og «svaret godtatt», kravet i brev 3 har ingen, og pekeren på ringen fremhever det andre brevet uten å åpne det (KA-U1, #2582)', async () => {
    const { k } = await kjoerBrukerforloep(finn('BF-01'), { til: 'te-har-godtatt-svaret' });
    const u = await k.utledning();
    const s = u.spor.vederlag;
    const [krav, svar, aksept] = [
      s.gjeldendeKrav!.dokument,
      s.gjeldendeSvar!.dokument,
      s.enighet!.holder,
    ];
    const deler = brevtraaden(u);
    expect(enighetsparet(deler.get(krav)!, 'vederlag')).toBeNull();
    expect(enighetsparet(deler.get(svar)!, 'vederlag')).toEqual({
      med: [aksept],
      ord: ['svaret godtatt'],
    });
    expect(enighetsparet(deler.get(aksept)!, 'vederlag')).toEqual({
      med: [svar],
      ord: ['svaret godtatt'],
    });

    const { rad, symbol, fremhevet, lest } = await vis(u, 'vederlag');
    expect([krav, svar, aksept].map((id) => symbol(id).classList.contains('enig'))).toEqual([
      false,
      true,
      true,
    ]);
    expect(rad(svar).querySelector('.enighetsmerke')).toBeNull();
    expect(
      within(rad(aksept)).getByRole('button', { description: /, svaret godtatt$/ })
    ).toBeInTheDocument();

    await fireEvent.mouseEnter(symbol(svar));
    expect(fremhevet()).toEqual([aksept]);
    await fireEvent.mouseLeave(symbol(svar));
    expect(fremhevet()).toEqual([]);

    rad(aksept).querySelector<HTMLButtonElement>('button.tittel')!.focus();
    await waitFor(() => expect(fremhevet()).toEqual([svar]));
    expect(lest).toEqual([]);
  });

  it('pekeren og fokus på en henvisning i datolinja fremhever symbolet på brevet den viser til', async () => {
    const { k } = await kjoerBrukerforloep(finn('BF-01'), { til: 'te-har-godtatt-svaret' });
    const u = await k.utledning();
    const [krav, svar] = [
      u.spor.vederlag.gjeldendeKrav!.dokument,
      u.spor.vederlag.gjeldendeSvar!.dokument,
    ];
    const { rad, fremhevet } = await vis(u, 'vederlag');
    const henvisning = within(rad(krav)).getByRole('button', { name: `brev ${nummer(u, svar)}` });
    await fireEvent.mouseEnter(henvisning);
    expect(fremhevet()).toEqual([svar]);
    await fireEvent.mouseLeave(henvisning);
    await fireEvent.focus(henvisning);
    expect(fremhevet()).toEqual([svar]);
    await fireEvent.blur(henvisning);
    expect(fremhevet()).toEqual([]);
  });

  it('fokus på tittelen holder fremhevingen når pekeren går over en annen ring og ut igjen', async () => {
    const { k } = await kjoerBrukerforloep(finn('BF-01'), { til: 'te-har-godtatt-svaret' });
    const u = await k.utledning();
    const [svar, aksept] = [
      u.spor.vederlag.gjeldendeSvar!.dokument,
      u.spor.vederlag.enighet!.holder,
    ];
    const { rad, symbol, fremhevet } = await vis(u, 'vederlag');
    rad(aksept).querySelector<HTMLButtonElement>('button.tittel')!.focus();
    await waitFor(() => expect(fremhevet()).toEqual([svar]));
    await fireEvent.mouseEnter(symbol(svar));
    expect(new Set(fremhevet())).toEqual(new Set([svar, aksept]));
    await fireEvent.mouseLeave(symbol(svar));
    expect(fremhevet()).toEqual([svar]);
  });

  it('henvisningen til brevet som står åpent, er ikke en lenke, men pekeren på den fremhever likevel symbolet', async () => {
    const { k } = await kjoerBrukerforloep(finn('BF-01'), { til: 'te-har-godtatt-svaret' });
    const u = await k.utledning();
    const [svar, aksept] = [
      u.spor.vederlag.gjeldendeSvar!.dokument,
      u.spor.vederlag.enighet!.holder,
    ];
    expect(brevene(u).at(-1)!.id).toBe(aksept);
    const { rad, fremhevet } = await vis(u, 'vederlag');
    const henvisning = rad(svar).querySelector<HTMLElement>('.vist-henvisning')!;
    expect(henvisning.textContent).toBe(`brev ${nummer(u, aksept)}`);
    await fireEvent.mouseEnter(henvisning);
    expect(fremhevet()).toEqual([aksept]);
    await fireEvent.mouseLeave(henvisning);
    expect(fremhevet()).toEqual([]);
  });

  it('to samtidige par i tråden for hele saken: hver ring fremhever bare brevet i sitt eget par, og ordet følger sporet', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'brev', navn: 'D2', svar: [forholdet('godkjent')] },
      FRISTKRAVET,
      brevet(fristen()),
    ]);
    const p = u.spor.forhold.gjeldendeKrav!.dokument;
    const sg = u.spor.forhold.gjeldendeSvar!.dokument;
    const kf = u.spor.frist.gjeldendeKrav!.dokument;
    const sf = u.spor.frist.gjeldendeSvar!.dokument;
    expect(new Set([p, sg, kf, sf]).size).toBe(4);
    const deler = brevtraaden(u);
    expect(enighetsparet(deler.get(sg)!, 'forhold')).toEqual({ med: [p], ord: ['enig'] });
    expect(enighetsparet(deler.get(sf)!, 'forhold')).toEqual({ med: [kf], ord: ['godkjent'] });

    const { symbol, fremhevet } = await vis(u, 'forhold');
    expect([p, sg, kf, sf].every((id) => symbol(id).classList.contains('enig'))).toBe(true);
    await fireEvent.mouseEnter(symbol(sg));
    expect(fremhevet()).toEqual([p]);
    await fireEvent.mouseLeave(symbol(sg));
    await fireEvent.mouseEnter(symbol(kf));
    expect(fremhevet()).toEqual([sf]);
  });

  it('en betinget enighet gir ingen ring: paret har den aktive tonen og ingen ring (system.md, «Farge som betyr noe»)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet(forholdet('avslaatt'), fristen()),
    ]);
    const k = u.spor.frist.gjeldendeKrav!.dokument;
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    for (const id of [k, s]) expect(enighetsparet(brevtraaden(u).get(id)!, 'frist')).toBeNull();
    const { symbol } = await vis(u, 'frist');
    expect([k, s].some((id) => symbol(id).classList.contains('enig'))).toBe(false);
  });
});

/**
 * Form og lesing i brevtråden (#3088). Forventningene er de forventede resultatene i issuet, med
 * skissen `brevtraaden-v4.html` som referanse.
 */
describe('form og lesing (#3088)', () => {
  async function toKravversjoner() {
    const u = await utledning([
      PAABEROPELSE,
      FRISTKRAVET,
      { ...FRISTKRAVET, frister: [{ frist_id: 1, dager: 12 }], navn: 'K-f2' },
    ]);
    const [k1, k2] = u.spor.frist.krav.map((k) => k.dokument) as [string, string];
    const props = {
      brev: brevene(u),
      deler: brevtraaden(u),
      dokumentasjon: [],
      onles: () => {},
    };
    return { k1, k2, props, u };
  }
  const tittel = (id: string) =>
    document.querySelector(`[data-brev-id="${id}"] button.tittel`)!.textContent;

  it.each(['frist', 'forhold'] as const)(
    'en ny kravversjon heter «Oppdatert krav om fristforlengelse» i tråden på siden for %s, og det første kravet og brevet beholder tittelen',
    async (spor) => {
      const { k1, k2, props, u } = await toKravversjoner();
      render(Brevtraad, { ...props, spor });
      expect(tittel(k2)).toBe('Oppdatert krav om fristforlengelse');
      expect(tittel(k1)).toBe('Krav om fristforlengelse');
      expect(brevene(u).find((b) => b.id === k2)!.brevtittel).toMatch(
        /^Krav om fristforlengelse i sak/
      );
    }
  );

  it('kontrollsak: et krav uten eldre versjon i sporet beholder tittelen', async () => {
    const u = await utledning([PAABEROPELSE, FRISTKRAVET]);
    const [k1] = u.spor.frist.krav.map((k) => k.dokument) as [string];
    render(Brevtraad, {
      brev: brevene(u),
      spor: 'frist',
      deler: brevtraaden(u),
      onles: () => {},
    });
    expect(tittel(k1)).toBe('Krav om fristforlengelse');
  });

  it('kontrollsak: en ny kravversjon med en annen tittel enn kravet den følger opp, beholder tittelen', async () => {
    const { k1, k2, props } = await toKravversjoner();
    const brev = props.brev.map((b) =>
      b.id === k1 ? { ...b, traadtittel: 'Krav om tillegg' } : b
    );
    render(Brevtraad, { ...props, brev, spor: 'frist' });
    expect(tittel(k2)).toBe('Krav om fristforlengelse');
  });

  it('et søketreff i tittelen markeres i tittelen, uten utdragslinje, og søket finner den nye tittelen', async () => {
    const { k1, k2, props } = await toKravversjoner();
    render(Brevtraad, { ...props, spor: 'frist' });
    await fireEvent.click(screen.getByRole('button', { name: 'Finn i brevene' }));
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Finn i brevene' }), {
      target: { value: 'oppdatert' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('1 av 1');
    const rad = document.querySelector<HTMLLIElement>(`[data-brev-id="${k2}"]`)!;
    expect(rad.querySelector('button.tittel mark')).toHaveTextContent('Oppdatert');
    expect(rad.querySelector('.soekeutdrag')).toBeNull();
    // Søket filtrerer ikke: raden uten treff står, så streken binder hele historikken.
    expect(document.querySelector(`[data-brev-id="${k1}"]`)).not.toBeNull();
  });

  it('påberopelsen med kort tittel viser utdraget fra teksten når søket treffer et ord fra den fulle tittelen, og markerer «Påberopelse» i tittelen raden viser (funn fra reviewet i #3097)', async () => {
    const u = await utledning([PAABEROPELSE, FRISTKRAVET]);
    const [p, ...resten] = brevene(u);
    const ord = p!.traadtittel!.split(' ').at(-1)!;
    const props = {
      brev: [
        { ...p!, avsnitt: [{ gjelder: 'forhold', laast: `Teksten nevner ${ord} her.` }] },
        ...resten,
      ],
      spor: 'forhold' as const,
      deler: brevtraaden(u),
      dokumentasjon: [],
      paaberopelse: p!.id,
      onles: () => {},
    };
    render(Brevtraad, props);
    const rad = document.querySelector<HTMLLIElement>(`[data-brev-id="${p!.id}"]`)!;
    await fireEvent.click(screen.getByRole('button', { name: 'Finn i brevene' }));
    const felt = screen.getByRole('searchbox', { name: 'Finn i brevene' });
    await fireEvent.input(felt, { target: { value: ord } });
    expect(rad.querySelector('.soekeutdrag mark')).toHaveTextContent(ord);
    await fireEvent.input(felt, { target: { value: 'påberopelse' } });
    expect(rad.querySelector('button.tittel mark')).toHaveTextContent(/^påberopelse$/i);
  });

  it('hvert ledd i datolinja er ett element med skilletegnet foran seg, så linja brytes mellom hele ledd', async () => {
    const { k1, props } = await toKravversjoner();
    render(Brevtraad, { ...props, spor: 'frist' });
    const linja = document.querySelector(`[data-brev-id="${k1}"] .linja`)!;
    const ledd = [...linja.children];
    expect(ledd[0]!.querySelector('.skille')).toBeNull();
    expect(ledd.slice(1).map((l) => l.firstElementChild?.className)).toEqual([
      expect.stringContaining('skille'),
    ]);
    expect(ledd[1]!.textContent?.trim()).toMatch(/^· oppdatert i brev \d+$/);
  });
});

describe('en ny påberopelse i tråden (#3096)', () => {
  async function trePaaberopelser() {
    const u = await utledning([
      PAABEROPELSE,
      { ...PAABEROPELSE, navn: 'K-g2' },
      { ...PAABEROPELSE, navn: 'K-g3' },
    ]);
    const ider = u.spor.forhold.krav.map((k) => k.dokument) as [string, string, string];
    return { u, ider };
  }
  const tittel = (id: string) =>
    document.querySelector(`[data-brev-id="${id}"] button.tittel`)!.textContent;

  it.each(['vederlag', 'frist'] as const)(
    'heter «Oppdatert påberopelse» på siden for %s, og den første og brevet beholder tittelen',
    async (spor) => {
      const { u, ider } = await trePaaberopelser();
      const [p1, p2, p3] = ider;
      render(Brevtraad, {
        brev: brevene(u),
        deler: brevtraaden(u),
        onles: () => {},
        spor,
      });
      expect(tittel(p1)).toBe('Påberopelse av irregulær endring');
      expect(tittel(p2)).toBe('Oppdatert påberopelse');
      expect(tittel(p3)).toBe('Oppdatert påberopelse');
      expect(brevene(u).find((b) => b.id === p2)!.brevtittel).toMatch(
        /^Påberopelse av irregulær endring i sak/
      );
    }
  );

  it('på siden for forholdet har den gjeldende den korte tittelen, og den eldre nye heter «Oppdatert påberopelse»', async () => {
    const { u, ider } = await trePaaberopelser();
    const [p1, p2, p3] = ider;
    render(Brevtraad, {
      brev: brevene(u),
      deler: brevtraaden(u),
      onles: () => {},
      paaberopelse: u.spor.forhold.gjeldendeKrav?.dokument,
      spor: 'forhold',
    });
    expect(tittel(p1)).toBe('Påberopelse av irregulær endring');
    expect(tittel(p2)).toBe('Oppdatert påberopelse');
    expect(tittel(p3)).toBe('Totalentreprenørens påberopelse');
  });
});
