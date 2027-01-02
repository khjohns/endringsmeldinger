/**
 * Siden for vederlaget etter BF-44 (#1906). Sakene kjøres gjennom kjernen i minnet med
 * testklienten, så utledningen og brevene er kjernens. Forventningene har kildene i bestillingen
 * BF-44 (U-2–U-4, U-11–U-14, D-1–D-3) og vedtakene de viser til: MM-U50 og OV-U73 for tallene som
 * i brevet, OV-U155 og #3631 for postene, GR-U34 for forbeholdet og HF-U23 for akseptfristen.
 */

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  DELVIS,
  FAST,
  FULLT,
  REGNING,
  forhold,
  svarVederlag,
  svikt,
} from '#kjerne/tester/omleggingsforloep.ts';
import { betegnelse } from '#kjerne/utledning/visning.ts';
import KravetOgSvaret from '../KravetOgSvaret.svelte';
import TilknyttedeKrav from '../TilknyttedeKrav.svelte';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import Vederlagsoversikt from '#lib/components/varden/Vederlagsoversikt.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  kravetOgSvaret,
  postIRaden,
  varsleneIKravene,
} from '#lib/components/varden/vederlagsoversikt.ts';
import { trinnene } from '#lib/components/varden/Maalrad.svelte';
import {
  brevene,
  leveringene,
  vedleggsleveringene,
  type Brevet,
} from '#lib/components/varden/lesing.ts';
import { FRISTEN, TRAADEN, VEDERLAGET } from '#lib/components/varden/tekster/index.ts';
import type { Blankettledd, Blankettrute } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

const kravetOgSvaretI = (u: Utledning) => kravetOgSvaret(u, brevene(u));

afterEach(cleanup);

/** Stegene i startjournalen for BF-44 (G-14): svaret med to innsigelser, to poster og forbeholdet. */
const BF44 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-44.json', 'utf8')) as {
  steg: Handling[];
};

const PAABEROPELSE = BF44.steg[0]!;
const FORHOLDSSVAR: Handling = {
  handling: 'brev',
  navn: 'D-g',
  svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt' }],
};

async function utledning(steg: Handling[]) {
  const forloep: Forloep = { id: 'vederlagssiden', rader: [], start: null, steg, kontroller: [] };
  // Klokka i brukerforløpene, så e-posten i BF-44 er sendt før den registreres.
  const valg = { klokke: testklokke(START) };
  return (await kjoer(forloep, minnebane({ sakstittel: 'Pelingen' }), { valg })).utledning();
}

/** Siden for vederlaget, med brevet `vist` åpent: bare brevet som vises, står med innholdet (#2560). */
async function vis(steg: Handling[], vist?: (u: Utledning) => string) {
  const u = await utledning(steg);
  const forholdet: string[] = [];
  render(Vederlagsoversikt, {
    u,
    betegnelser: { forhold: null, vederlag: null, frist: null },
    onles: () => {},
    onspor: (s) => forholdet.push(s),
    vist: vist?.(u) ?? null,
  });
  return { u, forholdet };
}

type Tabellen = Extract<Blankettrute, { art: 'tabell' }>;
const ledd = (tekst: string): Blankettledd[] => [{ art: 'tekst', tekst }];
/** Brevet med tabellen over kravpostene i blanketten endret. */
const medTabellen =
  (endret: (t: Tabellen) => Tabellen) =>
  (b: Brevet): Brevet => ({
    ...b,
    avsnitt:
      b.avsnitt?.map((a) =>
        a.oppbygning?.art === 'blankett'
          ? {
              ...a,
              oppbygning: {
                ...a.oppbygning,
                ruter: a.oppbygning.ruter.map((r) =>
                  r.art === 'tabell' && r.gjelder === 'kravpost' ? endret(r) : r
                ),
              },
            }
          : a
      ) ?? null,
  });

describe('Hovedleddet etter punkt 34.1.2 (OV-U155, VS-U164, #3631)', () => {
  function kortene(u: Utledning) {
    const alle = brevene(u);
    const k = kravetOgSvaretI(u)!;
    const kort = render(KravetOgSvaret, { k, u, alle }).container;
    const tilknyttet = render(TilknyttedeKrav, {
      u,
      brev: alle,
      betegnelser: {
        forhold: betegnelse(u, 'forhold'),
        vederlag: betegnelse(u, 'vederlag'),
        frist: betegnelse(u, 'frist'),
      },
    }).container;
    return { k, kort, tilknyttet };
  }

  it('sier ikke at beløpet bare gjelder ved rettidig varsling når det er det samme uansett (VS-U164)', () => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(
      s,
      { P1: { ...DELVIS, hvis_for_sent: 100000 } },
      { hovedkrav_varslet_i_tide: false }
    );
    const { kort, tilknyttet } = kortene(s.u());
    for (const visning of [kort, tilknyttet]) expect(visning).toHaveTextContent('100 000 kr');
    expect(kort).toHaveTextContent('Gjelder hvis det ble varslet i tide etter punkt 34.1.2.');
    expect(tilknyttet).toHaveTextContent('Hvis varselet etter punkt 34.1.2 kom i tide');
  });

  it.each([
    { tap: 20000, ellers: FULLT, beloep: '125 000 kr', delvis: false },
    { tap: 0, ellers: DELVIS, beloep: '100 000 kr', delvis: true },
    { tap: undefined, ellers: DELVIS, beloep: '100 000 kr', delvis: true },
  ])(
    'viser beløp og vurdering for samme ledd når byggherren oppgir $tap ved tap',
    ({ tap, ellers, beloep, delvis }) => {
      const s = svikt();
      forhold(s, { resultat: 'godkjent' });
      s.send('TE', vederlagskrav([FAST]));
      svarVederlag(
        s,
        { P1: { ...ellers, ...(tap === undefined ? {} : { hvis_for_sent: tap }) } },
        { hovedkrav_varslet_i_tide: false }
      );
      const { kort, tilknyttet } = kortene(s.u());
      expect(tilknyttet).toHaveTextContent('Hvis varselet etter punkt 34.1.2 kom i tide ' + beloep);
      const rad = within(kort).getByText('P1 Fundament', { selector: 'dt' }).closest('div');
      expect(rad).toHaveTextContent(beloep);
      if (delvis) expect(rad).toHaveTextContent('Delvis godkjent av 125 000 kr');
      else expect(rad).not.toHaveTextContent('Delvis godkjent');
    }
  );

  it('viser en ubetinget sum når bare posten uten beløp kan gå tapt', () => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([REGNING, FAST]));
    svarVederlag(
      s,
      {
        P1: { aksepterer: true, varslet_i_tide: true },
        P2: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' },
      },
      { hovedkrav_varslet_i_tide: false }
    );
    const { k, kort, tilknyttet } = kortene(s.u());
    expect(k.godkjent).toBe(100000);
    expect(k.vilkaar).toEqual([]);
    expect(kort).toHaveTextContent('Innsigelsen gjelder ikke P2');
    expect(kort).not.toHaveTextContent(/Hvis innsigelsen om at varselet etter punkt 34.1.2/i);
    expect(tilknyttet).toHaveTextContent('100 000 kr');
    expect(tilknyttet).not.toHaveTextContent('Hvis varselet etter punkt 34.1.2 kom i tide');
  });

  it.each([
    ['mangler', 'mangler'],
    ['for_sent_og_mangler', 'mangler og uansett kom for sent'],
  ])('viser «%s» ved summen når ett av to beløp er betinget', (mener, ordlyd) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Vegg' }]));
    svarVederlag(
      s,
      { P1: FULLT, P2: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' } },
      { hovedkrav_varslet_i_tide: false, mener_om_varselet: mener }
    );
    const { k, kort, tilknyttet } = kortene(s.u());
    expect(k.godkjent).toBe(225000);
    for (const visning of [kort, tilknyttet]) expect(visning).toHaveTextContent('225 000 kr');
    expect(kort).toHaveTextContent('Gjelder hvis det ble varslet i tide etter punkt 34.1.2.');
    expect(tilknyttet).toHaveTextContent(
      'innsigelsen om at varselet etter punkt 34.1.2 ' + ordlyd + ' ikke fører frem'
    );
  });
});

describe('Kravet og svaret, lest av kjernen (BF-44)', () => {
  it('34.4 viser bare meddelt fravær av innsigelse, også etter at standpunktet er endret (MM-U60 punkt 7 og VS-U178)', () => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([REGNING]));
    const velg = (iTide: boolean) =>
      svarVederlag(
        s,
        { P1: { aksepterer: true, varslet_i_tide: iTide } },
        { hovedkrav_varslet_i_tide: true }
      );
    const kort = () => {
      const u = s.u();
      return render(KravetOgSvaret, { u, alle: brevene(u), k: kravetOgSvaretI(u)! }).container;
    };
    velg(true);
    expect(kort()).not.toHaveTextContent('Ingen innsigelse');
    velg(false);
    expect(kort()).toHaveTextContent(/ikke varslet før arbeidet|For sent/i);
    velg(true);
    const nytt = kort();
    expect(
      within(nytt).getByText(/^Varselet etter pkt\. 34\.4/).nextElementSibling
    ).toHaveTextContent('Ingen innsigelse');
    expect(nytt).not.toHaveTextContent(/gir opp|kom i tide/);
  });

  it('BF-48 brev 4 har bare innsigelsen etter punkt 34.1.3 for P2 (VS-U146, #3631)', async () => {
    const { steg } = JSON.parse(
      readFileSync('docs/domenetabell/brukerforlop/BF-48.json', 'utf8')
    ) as { steg: Handling[] };
    const { u } = await vis(steg.slice(0, 4));
    const k = kravetOgSvaretI(u)!;
    expect(k.krevd).toBe(190000);
    expect(k.poster.map((p) => p.godkjent)).toEqual([150000, 10000]);
    expect(k.poster.map((p) => p.unntak.map((t) => t.replace(/\s/g, ' ')))).toEqual([
      [],
      ['* 30 000 kr hvis varselet etter punkt 34.1.3 kom i tide.'],
    ]);
    const kort = screen.getByRole('region', { name: 'Kravet og svaret' });
    // MM-U60 punkt 7. Et internt valg er ikke et meddelt standpunkt.
    expect(within(kort).queryByText(/^Varselet etter pkt\. 34\.1\.2/)).toBeNull();
    expect(kort).not.toHaveTextContent('Ingen innsigelse');
    expect(
      within(kort).getByText(/^Varselet etter pkt\. 34\.1\.3 for P2/).nextElementSibling
    ).toHaveTextContent('For sent');
    expect(kort).not.toHaveTextContent('Innsigelsen gjelder ikke');
    expect(k.poster.map((p) => p.utenHovedinnsigelsen)).toEqual([false, false]);
  });

  it('vederlagsoversikten leser kolonnene fra den frosne tabellen (MM-U57, OV-U73)', async () => {
    const u = await utledning(BF44.steg);
    const kontroll = kravetOgSvaretI(u)!;
    expect(kontroll.tabell!.at(-1)![0]).toBe('Sum med fast beløp');
    const brev = brevene(u).map(
      medTabellen((t) => ({
        ...t,
        sum: t.sum?.map((c, i) => (i === 1 ? { ...c, tekst: ledd('Til sammen') } : c)),
      }))
    );
    expect(kravetOgSvaret(u, brev)?.tabell).toEqual([
      ...kontroll.tabell!.slice(0, -1),
      ['Til sammen', ...kontroll.tabell!.at(-1)!.slice(1)],
    ]);
  });

  it('vederlagsoversikten viser ingen tabell fra låst tekst i format 1 (#2547)', async () => {
    const u = await utledning(BF44.steg);
    expect(kravetOgSvaretI(u)?.tabell).not.toBeNull();
    const brev = brevene(u).map(
      (b): Brevet => ({
        ...b,
        avsnitt: b.avsnitt?.map((a) => ({ ...a, oppbygning: undefined })) ?? null,
      })
    );
    expect(kravetOgSvaret(u, brev)).toMatchObject({ tabell: null, postradene: [] });
  });

  it('tabellen viser ett beløp per post og vilkåret ved summen (#3631, OV-U155)', async () => {
    const k = kravetOgSvaretI(await utledning(BF44.steg))!;
    expect(k.krevd).toBe(190000);
    expect(k.godkjent).toBe(110000);
    expect(k.tabell?.[0]).toEqual(['Kravpost', 'Krevd', 'Hvis innsigelsen ikke fører frem']);
    expect(k.tabell?.at(-1)?.map((c) => c.replaceAll('\u00a0', ' '))).toEqual([
      'Sum med fast beløp',
      '190 000 kr',
      '110 000 kr',
    ]);
    expect(k.forbehold).toBe(true);
  });

  it('bare P2 har et annet beløp hvis også innsigelsen etter punkt 34.1.3 faller bort (LV-U107, #3631)', async () => {
    const k = kravetOgSvaretI(await utledning(BF44.steg))!;
    expect(k.poster.map((p) => p.godkjent)).toEqual([100000, 10000]);
    expect(k.poster.map((p) => p.unntak.map((t) => t.replaceAll('\u00a0', ' ')))).toEqual([
      [],
      ['* 30 000 kr hvis varselet etter punkt 34.1.3 kom i tide.'],
    ]);
    expect(k.poster.map((p) => p.besvart?.svar.tapt)).toEqual([true, true]);
  });

  it('postene i kravet heter som i tabellen i brevet, med oppgjørsformen (U-4)', async () => {
    const k = kravetOgSvaretI(await utledning(BF44.steg))!;
    expect(k.poster.map((p) => [p.navn, p.oppgjoersform, p.krevd])).toEqual([
      // LV-U97 og V7 i brevform C: raden er kravposten med betegnelse og beskrivelse.
      ['P1 Kravposten i bevis-saken', 'tilbud', 150000],
      // OV-U106: den særskilte posten har oppgjørsform.
      ['P2 Den særskilte kravposten i bevis-saken', 'tilbud', 40000],
    ]);
    // MM-U57: raden har navnet i brevet. Den særskilte posten er en kravpost med betegnelse (OV-U152).
    expect(k.tabell?.slice(1, -1).map((r) => r[0])).toEqual([
      'P1 Kravposten i bevis-saken',
      'P2 Den særskilte kravposten i bevis-saken',
    ]);
  });

  // Svaret 16.11 i #1997 og MM-U50: raden i et sendt brev gjelder posten med nøkkelen i `poster`,
  // også når navnet i brevet ikke er navnet kjernen gir raden i dag.
  it('raden i tabellen finner posten på nøkkelen i brevet, også med et annet navn enn i dag (MM-U50)', async () => {
    const u = await utledning(BF44.steg);
    const omdoept = (noekkelen: (noekkel: string) => string) =>
      medTabellen((t) => ({
        ...t,
        rader: t.rader.map((r) => ({
          ...r,
          noekkel: noekkelen(r.noekkel),
          celler: r.celler.map((c, i) => (i === 1 ? { ...c, tekst: ledd('Et annet navn') } : c)),
        })),
      }));
    const k = kravetOgSvaret(u, brevene(u).map(omdoept((n) => n)))!;
    expect(k.tabell?.slice(1, -1).map((r) => r[0])).toEqual([
      'P1 Et annet navn',
      'P2 Et annet navn',
    ]);
    expect(k.tabell?.slice(1).map((_, r) => postIRaden(k, r)?.post)).toEqual([
      'P1',
      'P2',
      // Summen gjelder ingen post.
      undefined,
    ]);
    // Navnet kjernen gir raden i dag, står ved siden av.
    expect(k.poster.map((p) => p.navn)).toEqual([
      'P1 Kravposten i bevis-saken',
      'P2 Den særskilte kravposten i bevis-saken',
    ]);
    // OV-U106: den særskilte posten har oppgjørsformen fra kravet, som en kravpost.
    expect(k.poster.map((p) => VEDERLAGET.oppgjoersform(p.oppgjoersform, p.kravpost))).toEqual([
      'Tilbud om fast sum (pkt.\u00a034.2.1)',
      'Nedsatt produktivitet · tilbud om fast sum',
    ]);
    expect(
      VEDERLAGET.oppgjoersform('regningsarbeid', { saerskilt: 'produktivitet' }),
      'etter en beregningsregel'
    ).toBe('Nedsatt produktivitet · regningsarbeid');
    // Kontrollsaken: med en nøkkel ingen post har, gjelder raden ingen post.
    const uten = kravetOgSvaret(u, brevene(u).map(omdoept(() => 'ukjent')))!;
    expect(postIRaden(uten, 0)).toBeUndefined();
  });

  it('et svar gitt etter svaret på forholdet har ikke forbeholdet (GR-U34, D-3)', async () => {
    const k = kravetOgSvaretI(
      await utledning([PAABEROPELSE, FORHOLDSSVAR, ...BF44.steg.slice(1, 4)])
    )!;
    expect(k.forbehold).toBe(false);
  });

  it('avslaget på forholdet gjelder hele svaret, uten eget beløp (#3631)', async () => {
    const { u } = await vis([PAABEROPELSE, FORHOLDSSVAR, ...BF44.steg.slice(1, 4)]);
    const k = kravetOgSvaretI(u)!;
    expect(k.godkjent).toBe(110000);
    expect(k.poster.map((p) => p.godkjent)).toEqual([100000, 10000]);
    const kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    expect(kort.getByText('Forholdet, brev 2').nextElementSibling).toHaveTextContent('Avslått');
  });

  it('før byggherren har svart, står postene ubesvart (U-4)', async () => {
    const k = kravetOgSvaretI(await utledning(BF44.steg.slice(0, 3)))!;
    expect(k.svarbrev).toBeNull();
    expect(k.poster.map((p) => p.tilstand)).toEqual(['ubesvart', 'ubesvart']);
    expect(k.krevd).toBe(190000);
  });

  it('målestokken har runde trinn: 0, 50 000, 100 000 og 150 000 for 190 000 kr (U-2)', () => {
    expect(trinnene(190000)).toEqual([0, 50000, 100000, 150000]);
    // Trinnet ved enden står ikke, så tallet ikke går ut over målestokken.
    expect(trinnene(100000)).toEqual([0, 25000, 50000, 75000]);
  });
});

describe('Siden for vederlaget (BF-44, oppsett B)', () => {
  it('overskriften er «Vederlagsjustering» uten hjemmel, og hodet sier ikke hvem som skal handle (U-1, U-16, MM-U40)', async () => {
    await vis(BF44.steg);
    const h = screen.getByRole('heading', { level: 2, name: 'Vederlagsjustering' });
    expect(h.nextElementSibling?.textContent).toMatch(
      /^Byggherren la til et dokument \d+\. \p{L}+ 2026\.$/u
    );
  });

  it('den åpne raden har ikke beløpet, og datolinja sier hvilket varsel kravet også gir (U-12, #3106, #3109)', async () => {
    const aapnet = async (krav: (u: Utledning) => string) => {
      cleanup();
      await vis(BF44.steg, krav);
      return document.querySelector<HTMLElement>('[aria-current="true"]')!;
    };
    // Brev 2 er det første kravet og varsler etter punkt 34.1.2, og brev 3 har den særskilte
    // posten og varsler etter punkt 34.1.3 (OV-U5, U-12). Navnene er titlene i tråden (#3092).
    const nyest = await aapnet((u) => u.spor.vederlag.krav.at(-1)!.dokument);
    expect(nyest.textContent).not.toMatch(/190\s000\skr/);
    expect(nyest.querySelector('.dato')?.textContent).toContain(
      'med varsel om særskilt vederlagsjustering'
    );
    const eldst = await aapnet((u) => u.spor.vederlag.krav[0]!.dokument);
    expect(eldst.textContent).not.toMatch(/125\s000\skr/);
    expect(eldst.querySelector('.dato')?.textContent).toContain('oppdatert i brev 3');
    expect(eldst.querySelector('.dato')?.textContent).toContain('med varsel om vederlagsjustering');
  });

  it('datolinja nevner hvert varsel én gang, med navnene fra titlene i tråden (#3109)', () => {
    expect(TRAADEN.medVarsel([])).toEqual([]);
    expect(TRAADEN.medVarsel(['34.1.2', '34.4', '34.4'])).toEqual([
      [{ tekst: 'med varsel om vederlagsjustering og varsel om regningsarbeid' }],
    ]);
  });

  it('navngir innsigelsen og brevet om varselet i begge lesekortene (#2210, BF-44 U-2)', async () => {
    const u = await utledning(BF44.steg);
    const brev = brevene(u).find((b) => b.nummer === 1)!;
    const innsigelse = { art: 'grunn', grunn: 'prekludert', brev } as const;
    for (const vilkaar of [VEDERLAGET.lagetVilkaar, FRISTEN.vilkaar])
      expect(vilkaar([innsigelse])).toBe(
        'Hvis innsigelsen mot varselet etter punkt\u00a032.2 (brev 1) ikke fører frem'
      );
  });

  it('et krav uten punktet for varselet i brevet står uten hjemmelen (U-12, VS-U3)', async () => {
    const u = await utledning(BF44.steg);
    const alle = brevene(u);
    expect([...varsleneIKravene(u, alle).values()]).toEqual([['34.1.2'], ['34.1.3']]);
    // Kontrollsaken: samme sak, men brevet med det første kravet har ikke punktet etter 34.1.2.
    const uten = alle.map((b) => ({
      ...b,
      avsnitt: b.avsnitt?.filter((a) => a.punkt !== '34.1.2') ?? null,
    }));
    expect([...varsleneIKravene(u, uten).values()]).toEqual([['34.1.3']]);
  });

  it('et krav som er varselet etter begge hjemlene, sier «punktene» (U-12)', () => {
    expect(VEDERLAGET.kravbeloep(190000, ['34.1.2', '34.1.3'])).toBe(
      '190\u00a0000\u00a0kr, med varsel etter punktene\u00a034.1.2 og 34.1.3.'
    );
  });

  it('leveringen til Catenda står ved svaret med akseptfristen, og ved et brev som ikke er levert ennå (G-5, U-11, HF-U23 punkt 4)', async () => {
    const u = await utledning(BF44.steg);
    const alle = brevene(u);
    const svaret = alle.find((b) => b.art === 'svar' && b.spor.includes('vederlag'))!;
    const [eldst, nyest] = alle.filter((b) => b.art === 'krav' && b.spor.includes('vederlag'));
    const enDagSenere = new Date(Date.parse(svaret.registrert) + 86_400_000).toISOString();
    render(Vederlagsoversikt, {
      u,
      betegnelser: { forhold: null, vederlag: null, frist: null },
      onles: () => {},
      vist: svaret.id,
      levering: new Map([
        [svaret.id, { levert: enDagSenere, stanset: false }],
        [nyest!.id, { levert: null, stanset: false }],
        [eldst!.id, { levert: eldst!.registrert, stanset: false }],
      ]),
    });
    const linjer = [...document.querySelectorAll('.levering')];
    expect(linjer).toHaveLength(2);
    const [vedSvaret, ikkeLevert] = linjer;
    expect(vedSvaret!.closest('li')?.textContent).toContain('Akseptfrist');
    expect(vedSvaret!.textContent).toMatch(
      /^Sendt kl\.\u00a0\d{2}\.\d{2}\. Levert til Catenda \d{1,2}\. \p{L}+ \d{4} kl\.\u00a0\d{2}\.\d{2}\.$/u
    );
    expect(ikkeLevert!.textContent).toMatch(
      /^Sendt kl\.\u00a0\d{2}\.\d{2}\. Ikke bekreftet levert til Catenda ennå\.$/
    );
  });

  // Kilde: LV-U87 punkt 9 og designdelen: korrespondanse sendt utenfor løsningen blir ikke et eget
  // dokument, og visningen sier ikke at levering av brevet mangler. Vedleggene leveres (#2028).
  it('et registrert brev uten dokument har ingen levering av brevet, men vedleggene står i vedleggsleveringene (#2026)', () => {
    const oppdrag = [
      {
        event_id: 'a',
        filnavn: 'K201-KOE-001-01.pdf',
        levert: null,
        stanset: false,
        vedlegg: [{ vedlegg_id: 'v-1', levert: null }],
      },
      {
        event_id: 'b',
        filnavn: null,
        levert: null,
        stanset: false,
        vedlegg: [{ vedlegg_id: 'v-2', levert: '2026-10-08T08:05:00Z' }],
      },
    ];
    expect([...leveringene(oppdrag)]).toEqual([['a', { levert: null, stanset: false }]]);
    expect([...vedleggsleveringene(oppdrag)]).toEqual([
      ['v-1', { levert: null, stanset: false }],
      ['v-2', { levert: '2026-10-08T08:05:00Z', stanset: false }],
    ]);
  });

  // Kilde: kvitteringen gjelder vedlegget, ikke oppdraget (`20261020020000_vedleggslevering.sql`):
  // vedlegget leveres med det første brevet som har det, og LV-U16 for stansen.
  it('et vedlegg i to brev er levert når ett av dem leverte det, og stanset bare når begge oppdragene er stanset', () => {
    const med = (stanset: boolean, levert: string | null = null) => ({
      stanset,
      vedlegg: [{ vedlegg_id: 'v', levert }],
    });
    expect(vedleggsleveringene([med(true), med(false)]).get('v')).toEqual({
      levert: null,
      stanset: false,
    });
    expect(vedleggsleveringene([med(false), med(true)]).get('v')).toEqual({
      levert: null,
      stanset: false,
    });
    expect(vedleggsleveringene([med(true), med(true)]).get('v')).toEqual({
      levert: null,
      stanset: true,
    });
    expect(vedleggsleveringene([med(true, '2026-10-08T08:05:00Z'), med(true)]).get('v')).toEqual({
      levert: '2026-10-08T08:05:00Z',
      stanset: false,
    });
  });

  it('en levert levering er ikke stanset, også når jobben for topicen er parkert (LV-U16)', () => {
    expect([
      ...leveringene([
        { event_id: 'a', filnavn: 'a.pdf', levert: null, stanset: true },
        { event_id: 'b', filnavn: 'b.pdf', levert: '2026-10-08T08:05:00Z', stanset: true },
      ]),
    ]).toEqual([
      ['a', { levert: null, stanset: true }],
      ['b', { levert: '2026-10-08T08:05:00Z', stanset: false }],
    ]);
  });

  const raden = (id: string) => document.querySelector<HTMLElement>(`li[data-brev-id="${id}"]`)!;

  it('et stanset brev sier det med veiledningen i tråden, også lukket, og ikke «ikke levert ennå» (LV-U16, LV-U94)', async () => {
    const u = await utledning(BF44.steg);
    const alle = brevene(u);
    const [eldst, nyest] = alle.filter((b) => b.art === 'krav' && b.spor.includes('vederlag'));
    render(Vederlagsoversikt, {
      u,
      betegnelser: { forhold: null, vederlag: null, frist: null },
      onles: () => {},
      levering: new Map([
        [nyest!.id, { levert: null, stanset: true }],
        [eldst!.id, { levert: null, stanset: false }],
      ]),
    });
    const stansede = [...document.querySelectorAll('[data-stanset]')];
    expect(stansede).toHaveLength(1);
    const [stanset] = stansede;
    expect(stanset!.closest('li')).toBe(raden(nyest!.id));
    expect(stanset!.textContent).toContain('Leveringen til Catenda er stanset');
    expect(stanset!.textContent).toContain(
      'Kontrakten kan ha en frist for brevet. Totalentreprenøren bør derfor også sende det på annen måte, og legge det til i saken etterpå med «Legg til dokument».'
    );
    // Veiledningen gjelder begge parter som leser tråden, så «du» står bare i kvitteringen.
    expect(stanset!.textContent).not.toContain('du kan sende');
    expect(raden(nyest!.id).textContent).not.toContain('Ikke bekreftet levert til Catenda ennå');
    expect(raden(eldst!.id).textContent).toContain('Ikke bekreftet levert til Catenda ennå');
  });

  it('datoen TE oppgir og avstanden i kalenderdager står ikke under brevet med varselet etter punkt 34.1.2 (oppdragsgiver 18.12 i #3108)', async () => {
    await vis(BF44.steg, (u) => brevene(u).find((b) => b.nummer === 2)!.id);
    expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('brev 2');
    expect(screen.queryByText(/ble klar over forholdet|kalenderdager etter/)).toBeNull();
  });

  it('akseptfristen står ved byggherrens svar (U-11, HF-U23 punkt 4)', async () => {
    await vis(BF44.steg);
    // Fristen er passert, så bare datoen står (språkfila, «Navigasjonen i brevtråden»).
    const frist = screen.getByText(/^Akseptfrist \d/);
    expect(frist.textContent).toBe('Akseptfrist 15. oktober 2026');
    expect(frist.closest('li')?.textContent).toContain('Svar på krav om vederlagsjustering');
  });

  it('kortet har overskrifter, standpunktlister, beløp per post og en dekorativ målestokk (BF-44 U-2, U-3, U-14)', async () => {
    const { forholdet } = await vis(BF44.steg);
    const region = screen.getByRole('region', { name: 'Kravet og svaret' });
    const kort = within(region);
    const hode = kort.getByRole('heading', { name: 'Kravet og svaret' }).parentElement!;
    expect(within(hode).getByText('Kravet i brev 3 og svaret i brev 4 · eks. mva.')).toBeVisible();
    expect(kort.queryByText(/Svaret er .* lavere enn kravet/)).toBeNull();
    expect(kort.getByRole('heading', { level: 3, name: 'Byggherrens standpunkt' })).toBeVisible();
    const liste = within(region.querySelector('dl')!);
    expect(liste.getByText('Varselet etter pkt. 34.1.2, brev 2').tagName).toBe('DT');
    expect(
      liste.getByText('Varselet etter pkt. 34.1.2, brev 2').nextElementSibling
    ).toHaveTextContent('For sent');
    expect(
      liste.getByText('Oppgjørsform for P1 Kravposten i bevis-saken').nextElementSibling
    ).toHaveTextContent('Godkjent');
    const saerskilt = liste.getByText(
      'Varselet etter pkt. 34.1.3 for P2 Den særskilte kravposten i bevis-saken, brev 3'
    );
    // Begrensningen etter 34.1.3 er en del av hovedleddet (VS-U165).
    const rad = liste
      .getByText('P2 Den særskilte kravposten i bevis-saken', { selector: 'dt' })
      .closest('div');
    expect(rad).toHaveTextContent('10 000 kr Delvis godkjent av 40 000 kr');
    expect(saerskilt.nextElementSibling).toHaveTextContent('For sent');
    expect(saerskilt.nextElementSibling?.nextElementSibling).toHaveTextContent(
      'Begrenset til 10 000 kr'
    );
    expect(
      kort.getByText('* 30 000 kr hvis varselet etter punkt 34.1.3 kom i tide.')
    ).toBeVisible();
    expect(region.querySelector('dl svg')).toBeNull();
    expect(
      [...region.querySelectorAll('.poster')].map((l) => l.textContent.replaceAll('\u00a0', ' '))
    ).toEqual([
      'P1 Kravposten i bevis-saken 150 000 kr + P2 Den særskilte kravposten i bevis-saken 40 000 kr',
      'P1 Kravposten i bevis-saken 100 000 kr + P2 Den særskilte kravposten i bevis-saken 10 000 kr',
    ]);
    expect(kort.queryByText('0 kr')).toBeNull();
    const sum = kort.getAllByText('110 000 kr');
    expect(sum).toHaveLength(2);
    for (const verdi of sum) {
      expect(verdi).toBeVisible();
      expect(verdi.closest('[aria-hidden="true"]')).toBeNull();
    }
    const maal = [...region.querySelectorAll('.maal, .trinn')];
    expect(maal.length).toBeGreaterThan(0);
    expect(maal.every((m) => m.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(
      [...screen.getByRole('region', { name: 'Kravet og svaret' }).querySelectorAll('.lagrad')].map(
        (r) => r.classList.contains('dempet')
      )
    ).toEqual([false, false]);
    // Skalaen slutter på trinnet over kravet på 190 000 kr, som i fristen (#2180 R2-3).
    expect(
      kort
        .getAllByText((_, e) => e?.classList.contains('trinn') ?? false)
        .map((t) => [...t.children].map((c) => c.textContent))
    ).toEqual([['0', '50\u00a0000', '100\u00a0000', '150\u00a0000', '200\u00a0000']]);
    const tabell = kort.getByRole('table', { name: 'Per post' });
    expect(
      [...tabell.querySelectorAll('tbody tr')]
        .slice(0, -1)
        .map((r) =>
          [...r.querySelectorAll('td')].map((c) => c.textContent?.replaceAll('\u00a0', ' '))
        )
    ).toEqual([
      ['150 000 kr', '100 000 kr'],
      ['40 000 kr', '10 000 kr*'],
    ]);
    expect(within(tabell).getAllByRole('row').at(-1)?.textContent?.replaceAll(' ', ' ')).toBe(
      'Sum med fast beløp190 000 kr110 000 kr'
    );
    expect(kort.getAllByText(/gis under forutsetning av at forholdet gir grunnlag/)).toHaveLength(
      1
    );
    expect(kort.getByText(/Svar på forholdet er ikke registrert\./)).toBeTruthy();
    await fireEvent.click(kort.getByRole('button', { name: 'Gå til forholdet' }));
    expect(forholdet).toEqual(['forhold']);
  });

  it('forbeholdet skiller brevet fra stillingen nå, når byggherren senere har svart på forholdet (D-3)', async () => {
    await vis([...BF44.steg.slice(0, 4), FORHOLDSSVAR]);
    expect(
      screen.getByText(
        /^Svaret i brev 4 gis under forutsetning av at forholdet gir grunnlag for kravet\. Byggherren har senere svart på forholdet i brev 5\./
      )
    ).toBeTruthy();
  });

  it('regningsarbeid står som liste, uten målestokk og tabell (U-13)', async () => {
    await vis([
      PAABEROPELSE,
      { handling: 'krav', spor: 'vederlag', kravposter: [{ oppgjoersform: 'regningsarbeid' }] },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: true,
            kravposter: [{ post: 'P1', metode_akseptert: true }],
          },
        ],
      },
    ]);
    const kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    expect(kort.queryByRole('table')).toBeNull();
    expect(kort.queryByText('Totalentreprenøren krever')).toBeNull();
    expect(kort.getByText('Oppgjørsform').nextElementSibling?.textContent?.trim()).toBe(
      'Regningsarbeid etter punkt\u00a034.4. Byggherren godtar regningsarbeid i brev 3.'
    );
  });

  it('posten med regningsarbeid står med navnet sitt i lista, også når kravet har en post med fast sum (U-4, U-13)', async () => {
    const krav: Handling = {
      handling: 'krav',
      spor: 'vederlag',
      kravposter: [{ oppgjoersform: 'regningsarbeid' }, { oppgjoersform: 'tilbud', belop: 50_000 }],
    };
    // Begge postene heter «Kravposten i bevis-saken» i klienten, så bare betegnelsen skiller dem.
    const p1 = 'P1 Kravposten i bevis-saken';
    const p2 = 'P2 Kravposten i bevis-saken';
    // Tabellen «Per post» har én rad per post i tabellen, uten sumraden.
    const rader = (kort: ReturnType<typeof within>) =>
      [...kort.getByRole('table', { name: 'Per post' }).querySelectorAll('tbody th')].filter(
        (c) => !c.closest('tr')?.classList.contains('sum')
      );

    // Før byggherren har svart: lista har P1, og tabellen har bare P2 (U-13).
    await vis([PAABEROPELSE, krav]);
    let kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    expect(kort.getByText('Post', { selector: 'dt' }).nextElementSibling?.textContent).toBe(p1);
    expect(rader(kort).map((c) => c.textContent)).toEqual([expect.stringContaining(p2)]);
    expect(kort.getByRole('table', { name: 'Per post' }).textContent).not.toContain(p1);

    // Etter svaret: tabellen slik brevet har den, med begge radene og «Regningsarbeid» i raden for P1
    // (U-14). Lista har fortsatt P1.
    cleanup();
    await vis([
      PAABEROPELSE,
      krav,
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: true,
            kravposter: [
              { post: 'P1', metode_akseptert: true },
              { post: 'P2', vurdering: 'godkjent', godkjent_belop: 50_000 },
            ],
          },
        ],
      },
    ]);
    kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    expect(kort.getByText('Post', { selector: 'dt' }).nextElementSibling?.textContent).toBe(p1);
    expect(rader(kort).map((c) => c.textContent)).toEqual([
      expect.stringContaining(p1),
      expect.stringContaining(p2),
    ]);
    expect(rader(kort)[0]!.textContent).toContain('Regningsarbeid');
  });

  it('«Delvis godkjent» står ved posten byggherren godkjenner delvis, ikke ved posten som er godkjent fullt (MM-U50)', async () => {
    await vis([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ belop: 150_000 }],
        produktivitet: 40_000,
      },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: true,
            kravposter: [{ post: 'P1', vurdering: 'godkjent', godkjent_belop: 150_000 }],
            produktivitet: { vurdering: 'delvis', godkjent_belop: 30_000, varslet_i_tide: true },
          },
        ],
      } as Handling,
    ]);
    const kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    const rad = (navn: string) =>
      kort
        .getByText(navn, { selector: 'dt' })
        .closest('div')!
        .textContent!.replaceAll('\u00a0', ' ');
    expect(rad('P1 Kravposten i bevis-saken')).not.toContain('Delvis godkjent');
    expect(rad('P2 Den særskilte kravposten i bevis-saken')).toContain(
      'Delvis godkjent av 40 000 kr'
    );
  });

  it('postene under kravet er postene i kravet, også når svaret ikke har beløp for en post (BF-44 U-2, MM-U50)', async () => {
    await vis([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ belop: 150_000 }, { belop: 50_000 }],
        produktivitet: 40_000,
      },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: false,
            kravposter: [
              { post: 'P1', metode_akseptert: false, oensket_metode: 'enhetspriser' },
              { post: 'P2', vurdering: 'godkjent', godkjent_belop: 50_000 },
            ],
            produktivitet: { vurdering: 'delvis', godkjent_belop: 30_000, varslet_i_tide: true },
          },
        ],
      } as Handling,
    ]);
    const region = screen.getByRole('region', { name: 'Kravet og svaret' });
    const kravet = region.querySelector('.poster')!.textContent!.replaceAll('\u00a0', ' ');
    expect(kravet).toContain('150 000 kr');
    expect(kravet).toContain('50 000 kr');
    expect(kravet).toContain('P3 Den særskilte kravposten i bevis-saken 40 000 kr');
  });

  it('en post etter enhetspriser har ikke beløp i svaret, heller ikke 0 kr (KA-U72, OV-U115 punkt 5)', async () => {
    await vis([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ oppgjoersform: 'enhetspriser' }],
        produktivitet: 40_000,
      },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: false,
            kravposter: [{ post: 'P1', metode_akseptert: true }],
            produktivitet: { vurdering: 'delvis', godkjent_belop: 30_000, varslet_i_tide: true },
          },
        ],
      } as Handling,
    ]);
    const region = screen.getByRole('region', { name: 'Kravet og svaret' });
    const postene = [...region.querySelectorAll('.poster')].map((e) =>
      e.textContent!.replaceAll('\u00a0', ' ')
    );
    expect(postene.length).toBeGreaterThan(0);
    for (const linje of postene) expect(linje).not.toMatch(/^Vederlagsjustering/);
  });

  it('et tilbud byggherren ikke godkjenner, står med oppgjørsformen byggherren mener, uten eget lag (#2584, oppdragsgiver 03.12)', async () => {
    await vis([
      PAABEROPELSE,
      { handling: 'krav', spor: 'vederlag', kravposter: [{ belop: 150_000 }] },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: true,
            kravposter: [{ post: 'P1', metode_akseptert: false, oensket_metode: 'regningsarbeid' }],
          },
        ],
      } as Handling,
    ]);
    const kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    const rad = kort.getByText('Oppgjørsform').closest('div')!;
    expect(within(rad).getByRole('definition').textContent?.trim()).toBe('Regningsarbeid');
    expect(kort.getAllByText('Byggherrens standpunkt')).toHaveLength(1);
    expect(kort.queryByText(/^Hvis /)).toBeNull();
    // Laget viser brevets tekst om oppgjørsformen, ikke 0 kr (oppdragsgiver 03.12, MM-U50).
    expect(kort.queryByText('0\u00a0kr')).toBeNull();
    expect(kort.getByText(/^Byggherren aksepterer ikke/).textContent).toBe(
      'Byggherren aksepterer ikke tilbudet og mener at P1 skal gjøres opp som regningsarbeid.'
    );
  });

  it('et tilbud byggherren ikke aksepterer, står med oppgjørsformen og ikke 0 kr etter innsigelsen etter punkt 34.1.2 (#2823, #2584, MM-U50)', async () => {
    await vis([
      PAABEROPELSE,
      { handling: 'krav', spor: 'vederlag', kravposter: [{ belop: 150_000 }] },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'vederlag',
            varslet_i_tide: false,
            kravposter: [{ post: 'P1', metode_akseptert: false, oensket_metode: 'regningsarbeid' }],
          },
        ],
      } as Handling,
    ]);
    const kort = within(screen.getByRole('region', { name: 'Kravet og svaret' }));
    expect(kort.getByText('For sent')).toBeVisible();
    expect(kort.queryByText('0 kr')).toBeNull();
    expect(kort.getByText(/^Byggherren aksepterer ikke/).textContent).toBe(
      'Byggherren aksepterer ikke tilbudet og mener at P1 skal gjøres opp som regningsarbeid.'
    );
  });
});

describe('Saken med vederlaget i Varden (BF-44)', () => {
  async function saken(catendaLenke: string | null) {
    const demosak = lagDemosak(finnForloep('BF-44')!, 'te-har-mottatt-svaret', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: async (sak, prosjekt) => ({
        ...(await demosak.hent(sak, prosjekt)),
        catenda_lenke: catendaLenke,
      }),
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await screen.findByRole('list', { name: 'Brevene, nyeste først' });
  }

  it('omslaget har lenken «Åpne saken i Catenda» når serveren gir lenken, i en ny fane (U-15, #1985, #2994)', async () => {
    await saken('https://catenda.example/topic/1');
    const lenke = screen.getByRole('link', { name: /^Åpne saken i Catenda/ });
    expect(lenke.getAttribute('href')).toBe('https://catenda.example/topic/1');
    expect(lenke.getAttribute('target')).toBe('_blank');
  });

  it('uten lenken fra serveren står ingen lenke til Catenda (#1906, kommentaren om catenda_lenke)', async () => {
    await saken(null);
    expect(screen.queryByRole('link', { name: /Catenda/ })).toBeNull();
  });

  it('panelet viser akseptfristen under vederlaget, og «Godta svaret» står ved svaret som sekundær knapp (U-11, U-16)', async () => {
    await saken(null);
    expect(screen.getAllByText('Akseptfrist 15. oktober 2026').length).toBeGreaterThan(0);
    const godta = screen.getByRole('button', { name: 'Godta svaret' });
    expect(godta.className).not.toContain('knapp-primaer');
    expect(godta.closest('li')?.textContent).toContain('Svar på krav om vederlagsjustering');
  });
});
