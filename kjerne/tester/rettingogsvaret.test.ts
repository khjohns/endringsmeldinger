/**
 * Et svar lagt til med en tidligere dato etter at totalentreprenøren har rettet datoen for et varsel
 * eller et krav om fristforlengelse (#2762). Kildene for hva som er riktig, er MM-U59 punkt 8,
 * OV-U123 (som samler OV-U98) og VS-U96 punkt 9, 10 og 38.
 *
 * Testene med #2762 og en bokstav i navnet prøver riktig utfall for A, B og C i issuet. Kontrollsaken
 * skiller seg bare i datoen i rettingen.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { lagForUtkastet } from '../kommandoer/lag.ts';
import { fristvarseletIKravet } from '../spor/frist/kommando.ts';
import { kravetErDetFoersteVarselet } from '../spor/vederlag/kommando.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, medFristen, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { innsigelsenMotFristvarselet } from './innsigelsestilfeller.ts';

type Sak = ReturnType<typeof sak>;

const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });
const utsagnet = (rad: { data: Data }): string => (rad.data.utsagn as Data[])[0].id as string;
const varsel = (hjemmel: string, sendt: string) => ({
  type: 'varsel',
  varsler: [{ hjemmel }],
  ...lagtTil(sendt),
});
const fristkrav = (sendt: string) => ({
  type: 'krav',
  spor: 'frist',
  innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
  ...lagtTil(sendt),
});
const retting = (gjelder: string, dato: string) => ({ type: 'retting', gjelder, dato });

/** Dagen svaret som legges til, oppgir at det ble sendt: etter innsigelsen, før rettingen. */
const SVARET_SENDT = '2026-10-04';

/**
 * Hendelsesrekken i #2762: varselet V etter § 33.4 sendt 28.9 og kravet K1 sendt 30.9, begge lagt
 * til, byggherrens innsigelse mot V i et svar på varselet sendt 2.10, og så totalentreprenørens
 * retting av datoen for K1 til `kravetRettesTil`. Rettingen sendes 6.10.
 */
function medInnsigelsenOgRettingen(kravetRettesTil: string) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varselet = utsagnet(s.send('TE', varsel('33.4', '2026-09-28')));
  s.send('TE', fristkrav('2026-09-30'));
  const kravet = s.u().spor.frist.gjeldendeKrav!.id;
  s.send('BH', {
    type: 'brev',
    ...lagtTil('2026-10-02'),
    svar: [svar('frist', varselet, { varslet_i_tide: false }, {}, null)],
  });
  s.send('TE', retting(kravet, kravetRettesTil));
  rettingenEtter(s, SVARET_SENDT);
  return { s, varselet, kravet };
}

/** Forutsetningen for rekkene: rettingen, siste rad, er sendt etter dagen svaret oppgir. */
function rettingenEtter(s: Sak, svaretSendt: string): void {
  expect(
    s.journal.at(-1)!.tidsstempel.slice(0, 10) > svaretSendt,
    'Forutsetning: rettingen er sendt etter dagen svaret oppgir'
  ).toBe(true);
}

/** Dagen svaret i den omvendte rekkefølgen oppgir, før rettingen. */
const SVARET_FOER_RETTINGEN = '2026-10-03';

/** Rettingen gjør K1 til det første varselet (#2762). */
const FOER_VARSELET = '2026-09-27';
/** Kontrollsaken: rettingen beholder V som det første varselet. */
const ETTER_VARSELET = '2026-09-29';

const utkastet = (s: Sak, vurderinger: Data) =>
  lagForUtkastet(
    svar('frist', s.u().spor.frist.gjeldendeKrav!.id, vurderinger) as Svarutkast & {
      spor: 'frist';
    },
    sakenPaaDagen(s.u(), SVARET_SENDT),
    KJERNE.regler
  );

/** Svaret på kravet K1, lagt til med `SVARET_SENDT`, med resultatet kjernen regner ut. */
function svarPaaKravet(s: Sak, vurderinger: Data) {
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const v = medFristen(vurderinger);
  const r = regnUtSvar(
    'frist',
    v,
    {
      krav,
      paaberopelse: u.spor.forhold.gjeldendeKrav,
      staar: innsigelseneFoer(sakenPaaDagen(u, SVARET_SENDT), 'frist'),
      lagtTil: true,
    },
    KJERNE.regler
  );
  return {
    type: 'brev',
    ...lagtTil(SVARET_SENDT),
    svar: [svar('frist', krav.id, v, r as unknown as Data, null)],
  };
}

describe('varselet et svar lagt til før rettingen leser (MM-U59 punkt 8, OV-U123)', () => {
  it('forutsetningen: rettingen gjør K1 til det første varselet nå, men dagen svaret oppgir var det V', () => {
    const { s, varselet, kravet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    expect(varseletFoerBrevet(sakenNaa(s.u()), '33.4')).toBe(kravet);
    expect(varseletFoerBrevet(sakenPaaDagen(s.u(), SVARET_SENDT), '33.4')).toBe(varselet);
  });

  it('#2762 A: innsigelsen mot V står mot svaret lagt til, selv om K1 er det første varselet nå (VS-U96 punkt 9, MM-U59 punkt 8)', () => {
    const { s, varselet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    const paaDagen = sakenPaaDagen(s.u(), SVARET_SENDT);
    expect(innsigelsenMotFristvarselet(paaDagen)?.gjelder).toBe(varselet);
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u())), 'et svar sendt nå gjelder K1').toBeNull();
  });

  it('#2762 A: utkastet som ikke sier noe om varselet, leses med innsigelsen mot V, og dagene rammes av den (VS-U96 punkt 9 og 12, VS-U119)', () => {
    const { s } = medInnsigelsenOgRettingen(FOER_VARSELET);
    const utkast = utkastet(s, { frister: [{}] });
    expect(utkast.standpunkter.find((l) => l.hjemmel === '33.4')).toBeUndefined();
    expect(utkast.ubesvart).not.toContainEqual({ spoersmaal: 'frist_varsel_ok' });
    expect(utkast.stilt).toContainEqual({ spoersmaal: 'frist_varsel_ok' });
    expect(utkast.standpunkter.find((l) => l.art === 'dager')).toMatchObject({
      virkning: 2,
      forutsetninger: [{ innsigelse: '33.4' }],
    });
  });

  it('#2762 A, kontrollsak: når rettingen beholder V som det første varselet, leses utkastet med innsigelsen (VS-U96 punkt 9 og 12, VS-U119)', () => {
    const { s, varselet } = medInnsigelsenOgRettingen(ETTER_VARSELET);
    expect(innsigelsenMotFristvarselet(sakenPaaDagen(s.u(), SVARET_SENDT))?.gjelder).toBe(varselet);
    const lagene = utkastet(s, { frister: [{}] }).standpunkter;
    expect(lagene.find((l) => l.hjemmel === '33.4')).toBeUndefined();
    expect(lagene.find((l) => l.art === 'dager')).toMatchObject({
      virkning: 2,
      forutsetninger: [{ innsigelse: '33.4' }],
    });
  });

  // Fristen har en ny ID i hver sak, så `gjelder` for dagene sammenlignes ikke. `iBrevet` (#2770)
  // prøves for seg i testene under.
  const lagene = (x: Sak, v: Data) =>
    utkastet(x, v).standpunkter.map((l) => ({ ...l, gjelder: undefined, iBrevet: undefined }));
  const iBrevet = (x: Sak, v: Data) =>
    utkastet(x, v).standpunkter.find((l) => l.hjemmel === '33.4')!.iBrevet;

  it('utkastet gir samme lag og virkning som kontrollsaken, med spørsmålet om varselet ubesvart og besvart', () => {
    for (const iTide of [undefined, false, true]) {
      const v = { ...(iTide === undefined ? {} : { frist_varsel_ok: iTide }), frister: [{}] };
      expect(lagene(medInnsigelsenOgRettingen(FOER_VARSELET).s, v)).toEqual(
        lagene(medInnsigelsenOgRettingen(ETTER_VARSELET).s, v)
      );
    }
  });

  it('#2762 A: med «i tide» står standpunktet i brevet, fordi det gir opp innsigelsen mot V (VS-U96 punkt 10, #2770)', () => {
    const v = { frist_varsel_ok: true, frister: [{}] };
    expect(iBrevet(medInnsigelsenOgRettingen(FOER_VARSELET).s, v)).toBe(true);
  });

  it('#2762 A, kontrollsak: når V er det første varselet, står oppgivelsen av innsigelsen i brevet', () => {
    const v = { frist_varsel_ok: true, frister: [{}] };
    expect(iBrevet(medInnsigelsenOgRettingen(ETTER_VARSELET).s, v)).toBe(true);
  });

  it('med «for sent» står standpunktet i brevet både i saken med rettingen og i kontrollsaken', () => {
    const v = { frist_varsel_ok: false, frister: [{}] };
    expect(iBrevet(medInnsigelsenOgRettingen(FOER_VARSELET).s, v)).toBe(true);
    expect(iBrevet(medInnsigelsenOgRettingen(ETTER_VARSELET).s, v)).toBe(true);
  });

  it('svaret lagt til som ikke sier noe om varselet, lagres lest med innsigelsen mot V, med 0 dager prinsipalt (VS-U96 punkt 9 og 12, VS-U119)', () => {
    const { s, varselet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    s.send('BH', svarPaaKravet(s, { spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 }));
    const g = s.u().spor.frist.gjeldendeSvar!;
    expect(g.standpunkter.some((p) => p.art === 'rettidighet')).toBe(false);
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([
      { gjelder: varselet, hjemmel: '33.4' },
    ]);
    expect(g.utregning).toMatchObject({
      frister: [{ godkjent_dager: 0, subsidiaert_godkjent_dager: 20 }],
    });
    expect(g.beslutningsgrunnlag.linje).toContain('som gjort gjeldende i et tidligere svar');
  });

  it('det lagrede standpunktet gjelder V, varselet som gjaldt dagen svaret oppgir (MM-U59 punkt 8, OV-U123)', () => {
    for (const iTide of [false, true]) {
      const { s, varselet } = medInnsigelsenOgRettingen(FOER_VARSELET);
      s.send(
        'BH',
        svarPaaKravet(s, {
          frist_varsel_ok: iTide,
          spesifisert_krav_ok: true,
          vilkar_oppfylt: true,
          dager: 20,
        })
      );
      const u = s.u();
      expect(u.spor.frist.gjeldendeSvar!.standpunkter.find((p) => p.art === 'rettidighet')).toEqual(
        expect.objectContaining({ hjemmel: '33.4', gjelder: varselet, iTide })
      );
      expect(u.begrensninger).toEqual([]);
    }
  });
});

describe('svaret bare på varselet i kravet, lagt til før rettingen (VS-U96 punkt 38, MM-U59 punkt 8)', () => {
  const bareVarselet = (kravet: string) => ({
    type: 'brev',
    ...lagtTil(SVARET_SENDT),
    svar: [{ ...svar('frist', kravet, { varslet_i_tide: false }, {}, null), bare_varselet: true }],
  });

  it('#2762 B: svaret bare på varselet i K1 avvises, fordi V var det første varselet dagen svaret oppgir', () => {
    const { s, kravet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    expect(fristvarseletIKravet(sakenNaa(s.u()), kravet), 'K1 er varselet nå').toEqual({
      id: kravet,
      hjemmel: '33.4',
    });
    expect(fristvarseletIKravet(sakenPaaDagen(s.u(), SVARET_SENDT), kravet)).toBeNull();
    expect(s.avvisning('BH', bareVarselet(kravet))?.regel).toBe('INGEN_VARSEL');
  });

  it('#2762 B, kontrollsak: når V er det første varselet, avvises svaret bare på varselet i K1', () => {
    const { s, kravet } = medInnsigelsenOgRettingen(ETTER_VARSELET);
    expect(fristvarseletIKravet(sakenNaa(s.u()), kravet)).toBeNull();
    expect(s.avvisning('BH', bareVarselet(kravet))?.regel).toBe('INGEN_VARSEL');
  });

  /**
   * Omvendt rekkefølge: K1 sendt 28.9 er det første varselet dagen svaret oppgir, og rettingen av V
   * fra 30.9 til `varseletRettesTil` sendes etter den dagen.
   */
  function kravetFoerst(varseletRettesTil: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const varselet = utsagnet(s.send('TE', varsel('33.4', '2026-09-30')));
    s.send('TE', fristkrav('2026-09-28'));
    const kravet = s.u().spor.frist.gjeldendeKrav!.id;
    s.send('TE', retting(varselet, varseletRettesTil));
    rettingenEtter(s, SVARET_FOER_RETTINGEN);
    return { s, kravet };
  }
  /** Forutsetningene tilbyr byggherren å legge til et svar på `kravet` sendt før rettingen. */
  const tilbudtLagtTil = (s: Sak, kravet: string) =>
    tilbudteLagtTil(s.u(), 'BH', SVARET_FOER_RETTINGEN, 'BH', KJERNE.regler).some(
      (h) => h.type === 'svare' && h.gjelder === kravet
    );
  const bareVarseletFoerRettingen = (kravet: string) => ({
    ...bareVarselet(kravet),
    ...lagtTil(SVARET_FOER_RETTINGEN),
  });

  it('#2762 C: et svar bare på varselet i K1, som var det første varselet dagen svaret oppgir, godtas', () => {
    const { s, kravet } = kravetFoerst('2026-09-27');
    expect(varseletFoerBrevet(sakenNaa(s.u()), '33.4'), 'V er varselet nå').not.toBe(kravet);
    expect(varseletFoerBrevet(sakenPaaDagen(s.u(), SVARET_FOER_RETTINGEN), '33.4')).toBe(kravet);
    expect(s.avvisning('BH', bareVarseletFoerRettingen(kravet))).toBeNull();
  });

  it('#2762 C: forutsetningene (`henvisning` med `fristvarseletIKravet`) tilbyr svaret lagt til', () => {
    const { s, kravet } = kravetFoerst('2026-09-27');
    expect(tilbudtLagtTil(s, kravet)).toBe(true);
  });

  it('#2762 C: et svar bare på varselet i K1 sendt fra løsningen etter rettingen avvises, fordi V er varselet nå', () => {
    const { s, kravet } = kravetFoerst('2026-09-27');
    const fraLoesningen = {
      type: 'brev',
      svar: [
        { ...svar('frist', kravet, { varslet_i_tide: false }, {}, null), bare_varselet: true },
      ],
    };
    expect(s.avvisning('BH', fraLoesningen)?.regel).toBe('INGEN_VARSEL');
  });

  it('#2762 C, kontrollsak: forutsetningene tilbyr svaret lagt til når rettingen beholder K1 som det første varselet', () => {
    const { s, kravet } = kravetFoerst('2026-09-29');
    expect(tilbudtLagtTil(s, kravet)).toBe(true);
  });

  it('#2762 C, kontrollsak: når rettingen beholder K1 som det første varselet, godtas svaret', () => {
    const { s, kravet } = kravetFoerst('2026-09-29');
    expect(s.avvisning('BH', bareVarseletFoerRettingen(kravet))).toBeNull();
  });
});

describe('vederlagskravet lagt til som det første varselet etter § 34.1.3 (VS-U86 punkt 9)', () => {
  const varsel3413 = (sendt: string) => varsel('34.1.3', sendt);
  const kravMedDatoen = (sendt: string) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      saerskilt: {
        produktivitet: {
          oppgjoersform: 'tilbud',
          beloep: 40000,
          klar_over_utgiftene: '2026-09-26',
        },
      },
    },
    ...lagtTil(sendt),
  });

  /** Varselet sendt 30.9 og rettet til `rettesTil` i et brev sendt etter 29.9. */
  function medRettingen(rettesTil: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const varselet = utsagnet(s.send('TE', varsel3413('2026-09-30')));
    s.send('TE', retting(varselet, rettesTil));
    rettingenEtter(s, '2026-09-29');
    return s;
  }

  /**
   * Punkt 3 i gjennomgangen i #2762: varselet V etter § 34.1.3 sendt 28.9 og kravet K1 med posten
   * etter annet ledd sendt 30.9, byggherrens innsigelse mot V sendt 2.10, og rettingen av K1 til
   * `kravetRettesTil`, sendt etter dagen svaret oppgir.
   */
  function medInnsigelsenMotVarselet(kravetRettesTil: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const varselet = utsagnet(s.send('TE', varsel3413('2026-09-28')));
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } },
      ...lagtTil('2026-09-30'),
    });
    const kravet = s.u().spor.vederlag.gjeldendeKrav!.id;
    s.send('BH', {
      type: 'brev',
      ...lagtTil('2026-10-02'),
      svar: [svar('vederlag', varselet, { varslet_i_tide: false }, {}, null)],
    });
    s.send('TE', retting(kravet, kravetRettesTil));
    rettingenEtter(s, SVARET_SENDT);
    return { s, varselet, kravet };
  }
  const iTideIBrevet = (s: Sak) =>
    lagForUtkastet(
      svar('vederlag', s.u().spor.vederlag.gjeldendeKrav!.id, {
        produktivitet_varslet_i_tide: true,
      }) as Svarutkast & { spor: 'vederlag' },
      sakenPaaDagen(s.u(), SVARET_SENDT),
      KJERNE.regler
    ).standpunkter.find((l) => l.hjemmel === '34.1.3')?.iBrevet;

  it('#2762 punkt 3: i utkastet til et svar lagt til før rettingen står «i tide» etter punkt 34.1.3 i brevet, fordi det gir opp innsigelsen mot V (VS-U96 punkt 10, MM-U59 punkt 8)', () => {
    const { s, varselet, kravet } = medInnsigelsenMotVarselet(FOER_VARSELET);
    expect(varseletFoerBrevet(sakenNaa(s.u()), '34.1.3'), 'K1 er varselet nå').toBe(kravet);
    expect(varseletFoerBrevet(sakenPaaDagen(s.u(), SVARET_SENDT), '34.1.3')).toBe(varselet);
    expect(iTideIBrevet(s)).toBe(true);
  });

  it('#2762 punkt 3, kontrollsak: når V er det første varselet, står oppgivelsen i brevet', () => {
    expect(iTideIBrevet(medInnsigelsenMotVarselet(ETTER_VARSELET).s)).toBe(true);
  });

  it('fastholder dagens atferd, som er et spørsmål til oppdragsgiver: et krav sendt 29.9 leses mot en retting sendt senere, og avvises', () => {
    const s = medRettingen('2026-09-27');
    expect(kravetErDetFoersteVarselet(s.u(), '2026-09-29')).toBe(false);
    expect(s.avvisning('TE', kravMedDatoen('2026-09-29'))?.regel).toBe('KRAVET_ER_IKKE_VARSELET');
  });

  it('kontrollsak: med varselet rettet til en dag etter kravet er kravet det første varselet og godtas', () => {
    const s = medRettingen('2026-10-01');
    expect(kravetErDetFoersteVarselet(s.u(), '2026-09-29')).toBe(true);
    expect(s.avvisning('TE', kravMedDatoen('2026-09-29'))).toBeNull();
  });
});
