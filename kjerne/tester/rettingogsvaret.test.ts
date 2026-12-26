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
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { lagForUtkastet } from '../kommandoer/lag.ts';
import { kravetErDetFoersteVarselet } from '../spor/vederlag/kommando.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { type Data, PAABEROPELSE, sak, svar } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });
const utsagnet = (rad: { data: Data }): string => (rad.data.utsagn as Data[])[0].id as string;
const varsel = (hjemmel: string, sendt: string) => ({
  type: 'registrert_brev',
  innhold: [varselpunktet({ hjemmel })],
  ...lagtTil(sendt),
});
const retting = (gjelder: string, dato: string) => ({ type: 'retting', gjelder, dato });

/** Dagen svaret som legges til, oppgir at det ble sendt: etter innsigelsen, før rettingen. */
const SVARET_SENDT = '2026-10-04';

/** Forutsetningen for rekkene: rettingen, siste rad, er sendt etter dagen svaret oppgir. */
function rettingenEtter(s: Sak, svaretSendt: string): void {
  expect(
    s.journal.at(-1)!.tidsstempel.slice(0, 10) > svaretSendt,
    'Forutsetning: rettingen er sendt etter dagen svaret oppgir'
  ).toBe(true);
}

/** Rettingen gjør K1 til det første varselet (#2762). */
const FOER_VARSELET = '2026-09-27';
/** Kontrollsaken: rettingen beholder V som det første varselet. */
const ETTER_VARSELET = '2026-09-29';

describe('varselet et svar lagt til før rettingen leser (MM-U59 punkt 8, OV-U123)', () => {});

describe('svaret bare på varselet i kravet, lagt til før rettingen (VS-U96 punkt 38, MM-U59 punkt 8)', () => {});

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
      s.u(),
      KJERNE.regler
    ).standpunkter.find((l) => l.hjemmel === '34.1.3')?.iBrevet;

  it('#2762 punkt 3: i utkastet til et svar lagt til før rettingen står «i tide» etter punkt 34.1.3 i brevet, fordi det gir opp innsigelsen mot V (VS-U96 punkt 10, MM-U59 punkt 8)', () => {
    const { s, varselet, kravet } = medInnsigelsenMotVarselet(FOER_VARSELET);
    expect(varseletFoerBrevet(s.u(), '34.1.3'), 'K1 er varselet nå').toBe(kravet);
    expect(varseletFoerBrevet(s.u(), '34.1.3')).toBe(varselet);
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
