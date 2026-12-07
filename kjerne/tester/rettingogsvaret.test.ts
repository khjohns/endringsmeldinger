/**
 * Et svar lagt til med en tidligere dato etter at totalentreprenøren har rettet datoen for et varsel
 * eller et krav om fristforlengelse (#2762). Kildene for hva som er riktig: et svar lagt til står med
 * datoen som gjaldt dagen det oppgir (punkt 8 i samlevedtaket for retting av sendt brev, MM-U59, og
 * OV-U98), et senere svar leses med påberopelsen og gjentar den som utgangspunkt (VS-U96 punkt 9), og
 * byggherren kan svare bare på varselet når kravet selv er varselet (VS-U96 punkt 38).
 *
 * Testene merket #2762 er reproduksjoner etter `.claude/rules/tester.md`: de fastslår dagens
 * feilaktige utfall eksakt, og kontrollsaken skiller seg bare i datoen i rettingen. Når feilen er
 * rettet, gjøres de om til ordinære tester av riktig utfall.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { lagForUtkastet } from '../kommandoer/lag.ts';
import { fristvarseletIKravet, innsigelsenMotFristvarselet } from '../spor/frist/kommando.ts';
import { kravetErDetFoersteVarselet } from '../spor/vederlag/kommando.ts';
import { varseletFoerBrevet } from '../utledning/utled.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, medFristen, PAABEROPELSE, sak, svar } from './brevsak.ts';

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
  return { s, varselet, kravet };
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
    s.u(),
    KJERNE.regler,
    SVARET_SENDT
  );
const varseletIUtkastet = (s: Sak, vurderinger: Data) =>
  utkastet(s, vurderinger).standpunkter.find((l) => l.hjemmel === '33.4')!;

/** Svaret på kravet K1, lagt til med `SVARET_SENDT`, med resultatet kjernen regner ut. */
function svarPaaKravet(s: Sak, vurderinger: Data) {
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const v = medFristen(vurderinger);
  const r = regnUtSvar(
    'frist',
    v,
    { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
    KJERNE.regler
  );
  return {
    type: 'brev',
    ...lagtTil(SVARET_SENDT),
    svar: [svar('frist', krav.id, v, r as unknown as Data, null)],
  };
}

describe('varselet et svar lagt til før rettingen leser (MM-U59 punkt 8, OV-U98)', () => {
  it('forutsetningen: rettingen gjør K1 til det første varselet nå, men dagen svaret oppgir var det V', () => {
    const { s, varselet, kravet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    expect(varseletFoerBrevet(s.u(), '33.4')).toBe(kravet);
    expect(varseletFoerBrevet(s.u(), '33.4', SVARET_SENDT)).toBe(varselet);
  });

  it('#2762 A: innsigelsen mot V står mot svaret, men skjemaet leter etter en innsigelse mot K1 og finner ingen', () => {
    const { s, varselet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    expect(innsigelsenMotFristvarselet(s.u(), SVARET_SENDT)).toBeNull();
    expect(innsigelsenMotFristvarselet(s.u(), SVARET_SENDT, varselet)).not.toBeNull();
  });

  it('#2762 A: utkastet gjentar ikke innsigelsen som utgangspunkt; det ubesvarte spørsmålet står uten virkning', () => {
    const { s } = medInnsigelsenOgRettingen(FOER_VARSELET);
    const lagene = utkastet(s, { frister: [{}] }).standpunkter;
    expect(lagene.find((l) => l.hjemmel === '33.4')).toMatchObject({
      besvart: false,
      virkning: 'uten_virkning',
    });
    expect(lagene.find((l) => l.art === 'dager')).toMatchObject({
      virkning: 1,
      forutsetninger: [],
    });
  });

  it('#2762 A, kontrollsak: når rettingen beholder V som det første varselet, gjentar utkastet innsigelsen (VS-U96 punkt 9)', () => {
    const { s, varselet } = medInnsigelsenOgRettingen(ETTER_VARSELET);
    expect(innsigelsenMotFristvarselet(s.u(), SVARET_SENDT)?.gjelder).toBe(varselet);
    const lagene = utkastet(s, { frister: [{}] }).standpunkter;
    expect(lagene.find((l) => l.hjemmel === '33.4')).toMatchObject({ besvart: false, virkning: 1 });
    expect(lagene.find((l) => l.art === 'dager')).toMatchObject({
      virkning: 2,
      forutsetninger: [{ innsigelse: '33.4' }],
    });
  });

  it('utkastet med spørsmålet besvart gir samme lag som kontrollsaken, så avviket gjelder bare utgangspunktet', () => {
    for (const iTide of [false, true]) {
      const rettet = medInnsigelsenOgRettingen(FOER_VARSELET).s;
      const kontroll = medInnsigelsenOgRettingen(ETTER_VARSELET).s;
      const v = { frist_varsel_ok: iTide, frister: [{}] };
      expect(varseletIUtkastet(rettet, v)).toEqual(varseletIUtkastet(kontroll, v));
    }
  });

  it('svaret kan ikke sendes uten standpunkt til varselet, så det ubesvarte utgangspunktet lagres ikke (punkt 33.4, VS-U96 punkt 34)', () => {
    const { s } = medInnsigelsenOgRettingen(FOER_VARSELET);
    const v = medFristen({ spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 });
    expect(() =>
      regnUtSvar(
        'frist',
        v,
        { krav: s.u().spor.frist.gjeldendeKrav!, paaberopelse: s.u().spor.forhold.gjeldendeKrav },
        KJERNE.regler
      )
    ).toThrow('frist_varsel_ok: mangler (punkt 33.4)');
  });

  it('det lagrede standpunktet gjelder V, varselet som gjaldt dagen svaret oppgir (MM-U59 punkt 8, OV-U98)', () => {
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

  it('#2762 B: skrivingen tar K1 som varselet, lesingen V, og kommandoen gir en skrivefeil i stedet for en avvisning', () => {
    const { s, varselet, kravet } = medInnsigelsenOgRettingen(FOER_VARSELET);
    expect(fristvarseletIKravet(s.u(), kravet)).toEqual({ id: kravet, hjemmel: '33.4' });
    expect(() => s.avvisning('BH', bareVarselet(kravet))).toThrow(
      `Kjernen forstår ikke dokumentet den selv skriver: påberopelsen etter § 33.4 viser til ${kravet}, men varselet før svaret er ${varselet}`
    );
  });

  it('#2762 B, kontrollsak: når V er det første varselet, avvises svaret bare på varselet i K1', () => {
    const { s, kravet } = medInnsigelsenOgRettingen(ETTER_VARSELET);
    expect(fristvarseletIKravet(s.u(), kravet)).toBeNull();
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
    return { s, kravet };
  }
  const bareVarseletFoerRettingen = (kravet: string) => ({
    ...bareVarselet(kravet),
    ...lagtTil(SVARET_FOER_RETTINGEN),
  });

  it('#2762 C: et svar bare på varselet i K1, som var det første varselet dagen svaret oppgir, avvises', () => {
    const { s, kravet } = kravetFoerst('2026-09-27');
    expect(varseletFoerBrevet(s.u(), '33.4', SVARET_FOER_RETTINGEN)).toBe(kravet);
    expect(s.avvisning('BH', bareVarseletFoerRettingen(kravet))?.regel).toBe('INGEN_VARSEL');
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

  it('fastholder dagens atferd: kravet leses mot rettingene sendt etter dagen kravet oppgir, og avvises (spørsmål i #2762)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const varselet = utsagnet(s.send('TE', varsel3413('2026-09-30')));
    s.send('TE', retting(varselet, '2026-09-27'));
    expect(kravetErDetFoersteVarselet(s.u(), '2026-09-29')).toBe(false);
    expect(s.avvisning('TE', kravMedDatoen('2026-09-29'))?.regel).toBe('KRAVET_ER_IKKE_VARSELET');
  });

  it('kontrollsak: uten rettingen er kravet det første varselet og godtas', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varsel3413('2026-09-30'));
    expect(kravetErDetFoersteVarselet(s.u(), '2026-09-29')).toBe(true);
    expect(s.avvisning('TE', kravMedDatoen('2026-09-29'))).toBeNull();
  });
});
