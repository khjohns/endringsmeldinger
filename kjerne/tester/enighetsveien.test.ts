/**
 * Partene er enige om byggherrens forrige svar etter at totalentreprenøren har sendt en ny
 * kravversjon (KA-U92, #1651). ID-ene GT og DT er radene i tegningen og beslutningstabellen i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-22.md`.
 */

import { describe, expect, it } from 'vitest';
import { enighetsveien, handlinger } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { innholdIVederlaget, kravposterI } from '../spor/vederlag/format.ts';
import type { Kravspor, Spor } from '../typer.ts';
import { avsluttetAvTe, enighetensVirkning, venterPaaSvar } from '../utledning/predikater.ts';
import { enighetenVises } from '../utledning/slikdenvises.ts';
import { forholdetIRapporten } from '../spor/forhold/visning.ts';
import { betegnelse, saksbetegnelse } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';

import {
  type Data,
  fastSum,
  FRISTKRAV,
  inngaarIEndringsordre,
  INNLEGGET,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tilbud,
  TREKKET,
  utenFelt,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const siste = (s: Sak, spor: Spor) => s.u().spor[spor].sisteSvar!.id;

const aksepten = (s: Sak, spor: Spor, svaret = siste(s, spor)) => ({
  type: 'aksept',
  spor,
  svar: svaret,
  regelversjon: KJERNE.regler.versjon,
});

/** Innlegget viser til det første brevet i saken. */
const innlegget = (s: Sak) => ({ ...INNLEGGET, gjelder: s.u().spor.forhold.krav[0]!.dokument });

const brev = (...svarene: Data[]) => ({ type: 'brev', svar: svarene });

/** Fristen «Sluttfristen», registrert i kontrakten med ID 1. */
const REGISTRERT = [{ fristId: 1, nummer: null, navn: 'Sluttfristen' }];

const paaForholdet = (s: Sak, resultat: string, iTide = true) =>
  svar('forhold', s.krav('forhold'), { resultat, grunnlag_varslet_i_tide: iTide });

/** Svaret på gjeldende krav i sporet, med resultatet fra regelen. */
function paaKravet(s: Sak, spor: Kravspor, vurderinger: Data): Data {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const r = regnUtSvar(
    spor,
    vurderinger,
    { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
    KJERNE.regler
  );
  return svar(spor, krav.id, vurderinger, r as Data);
}

/** Svaret på fristkravet med dagene for hver frist, begrunnet i punktet om fristen. */
const fristen = (s: Sak, dager: number[], resten: Data = {}) => ({
  ...utenFelt(
    paaKravet(s, 'frist', {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      frister: dager.map((d) => ({ dager: d })),
      ...resten,
    }),
    'utdypning'
  ),
  utdypninger: Object.fromEntries(dager.map((_, i) => [id(s, i), 'Dagene er vurdert.'])),
});

const fristkravet = (frister: Data[], rest: Data = {}) => ({
  type: 'krav',
  spor: 'frist',
  innhold: { frister, ...rest },
  utdypning: 'Pelingen tar lengre tid.',
});

/** Forslaget, sendt som et krav. Skjemaet sender ikke navnet på en registrert frist (KA-U79). */
function kravetEtter(s: Sak): Data {
  const vei = enighetsveien(s.u(), 'frist', () => null);
  if (vei?.art !== 'nytt_krav') return expect.fail(`Forutsetning: veien er ${vei?.art}`);
  const { frister, ...resten } = vei.innhold;
  return fristkravet(
    (frister as Data[]).map((f) => (f.frist_id === undefined ? f : utenFelt(f, 'navn'))),
    resten
  );
}

const id = (s: Sak, plass = 0): string =>
  innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[plass]!.id;

describe('forholdet: totalentreprenøren godtar byggherrens siste avslag etter en ny versjon av påberopelsen (KA-U92)', () => {
  /** GT-20 til GT-22: påberopelsen 2. oktober, svaret 3. oktober og den nye versjonen 4. oktober. */
  function etterNyVersjon(resultat = 'avslaatt', iTide = true) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', brev(paaForholdet(s, resultat, iTide)));
    s.send('TE', PAABEROPELSE);
    return s;
  }

  it('GT-23 og GT-24: avslaget kan godtas uten at byggherren gjør noe, og byggherren kan fortsatt svare', () => {
    const s = etterNyVersjon();
    expect(s.u().spor.forhold.gjeldendeSvar, 'den nye versjonen er ikke besvart').toBeNull();
    expect(handlinger(s.u(), 'TE')).toContain('godta:forhold');
    expect(handlinger(s.u(), 'BH')).toContain('svare:forhold');
    expect(s.avvist('TE', aksepten(s, 'forhold'))).toBeNull();
  });

  it.each([
    ['avslår forholdet', true],
    ['prinsipalt sier at varselet kom for sent, og subsidiært avslår (HF-U37)', false],
  ])('GT-25: aksepten av et svar som %s, avslutter saken (VS-U146 punkt 20)', (_navn, iTide) => {
    const s = etterNyVersjon('avslaatt', iTide);
    s.send('TE', aksepten(s, 'forhold'));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.forholdAvvist).toBe(true);
    expect(saksbetegnelse(u)).toBe('avslaget_paa_forholdet_godtatt');
    expect(betegnelse(u, 'forhold'), 'betegnelsen i sporet (MM-U30)').toBe('enige');
    expect(forholdetIRapporten(u).svar).toEqual({
      resultat: 'avslaatt',
      subsidiaert: !iTide,
      ...(iTide ? {} : { mener_om_varselet: 'for_sent' }),
    });
    expect(avsluttetAvTe(u)).toBe(true);
    expect(venterPaaSvar(u, 'forhold')).toBe(false);
    expect(handlinger(u, 'BH')).not.toContain('svare:forhold');
    for (const kommando of [PAABEROPELSE, TREKKET])
      expect(s.avvist('TE', kommando)).toBe('SAK_AVSLUTTET');
    expect(s.avvist('TE', innlegget(s))).toBeNull();
  });

  it('GT-25: enigheten om vederlaget får ingen virkning når avslaget er godtatt', () => {
    const s = sakMedKrav();
    s.send(
      'BH',
      brev(
        paaForholdet(s, 'avslaatt'),
        vederlagssvar(s, {
          P1: { vurdering: 'godkjent', godkjent_beloep: 125000, aksepterer: true },
        })
      )
    );
    s.send('TE', PAABEROPELSE);
    expect(enighetensVirkning(s.u(), 'vederlag'), 'kontrollsak').toBe('betinget');
    s.send('TE', aksepten(s, 'forhold'));
    expect(s.u().spor.vederlag.enighet, 'kravet er falt bort').toBeNull();
    expect(enighetenVises(s.u(), 'vederlag')).toBe('uten_virkning');
  });

  it('GT-26: har byggherren avslått på nytt, er det det nye avslaget som kan godtas', () => {
    const s = etterNyVersjon();
    const foerste = siste(s, 'forhold');
    s.send('BH', brev(paaForholdet(s, 'avslaatt')));
    expect(s.avvist('TE', aksepten(s, 'forhold', foerste))).toBe('IKKE_GJELDENDE_SVAR');
    s.send('TE', aksepten(s, 'forhold'));
    expect(s.u().forholdAvvist).toBe(true);
  });

  it('GT-26: er byggherren enig i den nye versjonen, er det ikke noe avslag å godta', () => {
    const s = etterNyVersjon();
    const foerste = siste(s, 'forhold');
    s.send('BH', brev(paaForholdet(s, 'godkjent')));
    expect(handlinger(s.u(), 'TE')).not.toContain('godta:forhold');
    expect(s.avvist('TE', aksepten(s, 'forhold', foerste))).toBe('ENIGHET_I_SPORET');
  });

  it('GT-28: aksepten avvises når saken inngår i en endringsordre', () => {
    const s = etterNyVersjon();
    inngaarIEndringsordre(s);
    expect(handlinger(s.u(), 'TE')).not.toContain('godta:forhold');
    expect(s.avvist('TE', aksepten(s, 'forhold'))).toBe('INNGAAR_I_ENDRINGSORDRE');
  });

  it.each([
    ['varselet kom for sent, men er subsidiært enig i forholdet (GT-29)', 'godkjent', false],
    ['pålegget er frafalt (GR-U9)', 'paalegg_frafalt', true],
  ])('et svar der %s, kan ikke godtas etter en ny versjon', (_navn, resultat, iTide) => {
    const s = etterNyVersjon(resultat, iTide);
    expect(handlinger(s.u(), 'TE')).not.toContain('godta:forhold');
    expect(s.avvist('TE', aksepten(s, 'forhold'))).toBe('IKKE_GJELDENDE_SVAR');
  });
});

describe('vederlag og frist: det forrige svaret kan ikke godtas etter en ny kravversjon (KA-U52 punkt 3)', () => {
  it.each(['vederlag', 'frist'] as const)('GT-04: %s', (spor) => {
    const s = sakMedKrav();
    const svaret = () =>
      spor === 'vederlag'
        ? vederlagssvar(s, {
            P1: { vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true },
          })
        : fristen(s, [12]);
    const kravet =
      spor === 'vederlag'
        ? { type: 'krav', spor, innhold: tilbud(120000) }
        : fristkravet([{ id: id(s), navn: 'Sluttfristen', dager: 18 }]);
    s.send('BH', brev(svaret()));
    expect(s.avvist('TE', aksepten(s, spor)), 'kontrollsak').toBeNull();
    s.send('TE', kravet);
    expect(handlinger(s.u(), 'TE')).not.toContain(`godta:${spor}`);
    expect(s.avvist('TE', aksepten(s, spor))).toBe('IKKE_GJELDENDE_SVAR');
  });
});

describe('fristen: totalentreprenøren krever dagene byggherren godkjente (KA-U92)', () => {
  /** Kravet på to frister, svaret, og et nytt krav på dem og en ny frist (GT-01 til GT-03). */
  function fristsak(svaret: (s: Sak) => Data, registrerte?: Parameters<typeof sak>[4]) {
    const s = sak(undefined, undefined, undefined, undefined, registrerte);
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      ...FRISTKRAV,
      innhold: {
        frister: [
          { navn: 'Sluttfristen', dager: 20 },
          { navn: 'Tett bygg', dager: 10 },
        ],
      },
    });
    s.send('BH', brev(svaret(s)));
    const [f1, f2] = [id(s), id(s, 1)];
    s.send(
      'TE',
      fristkravet([
        { id: f1, navn: 'Sluttfristen', dager: 18 },
        { id: f2, navn: 'Tett bygg', dager: 10 },
        { navn: 'Overtakelsen', dager: 5 },
      ])
    );
    return { s, f1, f2, f3: id(s, 2) };
  }
  /** Saken etter at totalentreprenøren har sendt forslaget på 12 dager (GT-05). */
  function medForslaget() {
    const x = fristsak((s) => fristen(s, [12, 0]));
    x.s.send('TE', kravetEtter(x.s));
    return x;
  }

  it('GT-05: dagene kreves, og fristen på 0 dager og den nye fristen trekkes', () => {
    const { s, f1, f2, f3 } = fristsak((x) => fristen(x, [12, 0]));
    expect(enighetsveien(s.u(), 'frist', () => null)).toEqual({
      art: 'nytt_krav',
      svar: siste(s, 'frist'),
      innhold: { frister: [{ id: f1, navn: 'Sluttfristen', dager: 12 }], trekker: [f2, f3] },
    });
  });

  it('GT-05: en godkjent frist totalentreprenøren har trukket, tas med igjen (KA-U76)', () => {
    const { s, f1, f2, f3 } = fristsak((x) => fristen(x, [12, 6]));
    s.send('TE', fristkravet([{ id: f1, navn: 'Sluttfristen', dager: 18 }], { trekker: [f2, f3] }));
    s.send('TE', kravetEtter(s));
    expect(innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister).toEqual([
      { id: f1, navn: 'Sluttfristen', dager: 12 },
      { id: f2, navn: 'Tett bygg', dager: 6 },
    ]);
  });

  it('GT-08 og GT-09: enigheten registreres først når byggherren godkjenner, og er betinget av forholdet', () => {
    const { s } = medForslaget();
    expect(s.u().spor.frist.enighet, 'byggherren har ikke svart').toBeNull();
    expect(
      enighetsveien(s.u(), 'frist', () => null),
      'kravet er alt det byggherren godkjente'
    ).toBeNull();
    s.send('BH', brev(fristen(s, [12])));
    expect(s.u().spor.frist.enighet?.grunnlag.kilde).toBe('sammenfall');
    expect(enighetensVirkning(s.u(), 'frist')).toBe('betinget');
    s.send('BH', brev(paaForholdet(s, 'godkjent')));
    expect(enighetensVirkning(s.u(), 'frist')).toBe('virksom');
  });

  it('GT-10: svarer byggherren noe annet, er det ingen enighet, og kravet står på dagene i forslaget', () => {
    const { s } = medForslaget();
    s.send('BH', brev(fristen(s, [8])));
    expect(s.u().spor.frist.enighet).toBeNull();
    expect(innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!.dager).toBe(12);
    expect(handlinger(s.u(), 'TE')).toEqual(expect.arrayContaining(['godta:frist', 'krav:frist']));
    expect(
      enighetsveien(s.u(), 'frist', () => null),
      'svaret godtas direkte'
    ).toBeNull();
  });

  it.each([
    ['GT-11: før byggherren har svart', false],
    ['GT-12: etter enigheten, som bevares', true],
  ])('%s, kan totalentreprenøren angre og sende et høyere krav', (_navn, enige) => {
    const { s, f1 } = medForslaget();
    if (enige) s.send('BH', brev(fristen(s, [12])));
    s.send('TE', fristkravet([{ id: f1, navn: 'Sluttfristen', dager: 19 }]));
    expect(s.u().spor.frist.enighet).toBeNull();
    expect(s.u().spor.frist.enigheterOmEldreSvar).toHaveLength(enige ? 1 : 0);
    expect(enighetsveien(s.u(), 'frist', () => null)).toMatchObject({ art: 'nytt_krav' });
  });

  it.each([
    ['alle dagene er avslått', {}],
    ['varselet kom for sent, og dagene er også avslått', { frist_varsel_ok: false }],
  ])('GT-06: %s, så kravet trekkes, og et nytt kan sendes (OV-U144 punkt 3)', (_navn, resten) => {
    const { s } = fristsak((x) => fristen(x, [0, 0], resten));
    expect(enighetsveien(s.u(), 'frist', () => null)).toEqual({
      art: 'trekk',
      svar: siste(s, 'frist'),
    });
    s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(enighetsveien(s.u(), 'frist', () => null)).toBeNull();
    expect(s.avvist('TE', fristkravet([{ navn: 'Sluttfristen', dager: 5 }]))).toBeNull();
  });

  it.each([
    ['varselet kom for sent, og dagene er godkjent subsidiært', { frist_varsel_ok: false }],
    ['fremdriften ble ikke hindret, og dagene er godkjent subsidiært', { vilkar_oppfylt: false }],
  ])('GT-07: %s, så byggherren sender et nytt svar først', (_navn, resten) => {
    const { s } = fristsak((x) => fristen(x, [12, 0], resten));
    expect(enighetsveien(s.u(), 'frist', () => null)).toEqual({
      art: 'nytt_svar',
      grunn: 'innsigelse',
      svar: siste(s, 'frist'),
    });
  });

  it('GT-07: svaret har tekst under «Forbehold», så byggherren sender et nytt svar først', () => {
    const { s } = fristsak((x) => ({
      ...fristen(x, [12, 0]),
      utdypning: 'Forutsatt at dokumentasjonen leveres.',
    }));
    expect(enighetsveien(s.u(), 'frist', () => null)).toMatchObject({
      art: 'nytt_svar',
      grunn: 'forbehold',
    });
  });

  it('GT-05: tekst under «Forbehold» i svaret på vederlaget er ikke et vilkår for fristen (KA-U87 punkt 1)', () => {
    const s = sakMedKrav();
    s.send(
      'BH',
      brev(
        paaForholdet(s, 'godkjent'),
        vederlagssvar(s, {
          P1: { vurdering: 'godkjent', godkjent_beloep: 125000, aksepterer: true },
        }),
        fristen(s, [12])
      )
    );
    expect(JSON.stringify(s.journal.at(-1)), 'kontrollsak').toContain('"punkt":"forbehold"');
    s.send(
      'TE',
      fristkravet([{ ...innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0], dager: 18 }])
    );
    expect(enighetsveien(s.u(), 'frist', () => null)).toMatchObject({ art: 'nytt_krav' });
  });

  it.each([
    ['er byttet med en registrert frist', { frist_id: 1 }],
    ['har fått navnet rettet', { navn: 'Sluttfristen for kontrakten' }],
  ])(
    'GT-05: fristen som %s i den nye versjonen, står slik i forslaget (VS-U88 punkt 13)',
    (_navn, rad) => {
      const { s, f1, f2, f3 } = fristsak((x) => fristen(x, [12, 0]), REGISTRERT);
      s.send('TE', fristkravet([{ id: f1, ...rad, dager: 17 }], { trekker: [f2, f3] }));
      const raden = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!;
      expect(enighetsveien(s.u(), 'frist', () => null)).toMatchObject({
        art: 'nytt_krav',
        innhold: { frister: [{ ...raden, dager: 12 }] },
      });
      s.send('TE', kravetEtter(s));
      expect(innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister).toEqual([
        { ...raden, dager: 12 },
      ]);
    }
  );

  it('det er ingen vei uten et svar, mens svaret er gjeldende, eller i en lukket sak', () => {
    const s = sakMedKrav();
    expect(
      enighetsveien(s.u(), 'frist', () => null),
      'uten svar'
    ).toBeNull();
    s.send('BH', brev(paaForholdet(s, 'avslaatt'), fristen(s, [12])));
    expect(
      enighetsveien(s.u(), 'frist', () => null),
      'svaret er gjeldende'
    ).toBeNull();
    s.send('TE', fristkravet([{ id: id(s), navn: 'Sluttfristen', dager: 18 }]));
    expect(
      enighetsveien(s.u(), 'frist', () => null),
      'kontrollsak'
    ).toMatchObject({ art: 'nytt_krav' });
    s.send('TE', aksepten(s, 'forhold'));
    expect(enighetsveien(s.u(), 'frist', () => null)).toBeNull();
  });
});

describe('vederlaget: totalentreprenøren krever beløpene byggherren godkjente (KA-U92)', () => {
  const godkjent = (beloep: number) => ({
    vurdering: 'delvis',
    godkjent_beloep: beloep,
    aksepterer: true,
  });
  const avslag = { vurdering: 'avslaatt', aksepterer: true };
  const regning = (beskrivelse: string, rest: Data = {}) => ({
    beskrivelse,
    oppgjoersform: 'regningsarbeid',
    ...rest,
  });
  /** Den særskilte vederlagsjusteringen i kravet, og byggherrens svar på den. */
  const saerskilt = (beloep: number, rest: Data = {}) => ({
    ...fastSum('Nedsatt produktivitet eller forstyrrelser på annet arbeid', beloep),
    saerskilt: 'produktivitet',
    varsler: [{ hjemmel: '34.1.3', kravet: true, ...rest }],
  });
  const paaSaerskilt = (rest: Data) => ({
    saerskilt_varslet_i_tide: true,
    aksepterer: true,
    ...rest,
  });
  /** Svaret på vederlagskravet, uten tekst under «Forbehold». */
  const beloepene = (s: Sak, kravposter: Record<string, Data>, resten: Data = {}) =>
    utenFelt(vederlagssvar(s, kravposter, resten, null), 'utdypning');
  const postene = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  const veien = (s: Sak) => enighetsveien(s.u(), 'vederlag', () => null);

  /** GT-01 til GT-03: kravet på to kravposter, svaret, og et nytt krav på dem og en ny kravpost. */
  function vederlagssak(svaret: (s: Sak) => Data, ekstra?: Data) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send(
      'TE',
      vederlagskrav([
        fastSum('Peling', 300000),
        fastSum('Rigg', 50000),
        ...(ekstra ? [ekstra] : []),
      ])
    );
    s.send('BH', brev(svaret(s)));
    const [p1, p2, produktivitet] = postene(s);
    const ekstraMedId =
      ekstra && produktivitet
        ? [
            {
              ...ekstra,
              id: produktivitet.id,
              varsler: [{ hjemmel: '34.1.3', varsel: produktivitet.varsler![0]!.id }],
            },
          ]
        : [];
    s.send(
      'TE',
      vederlagskrav([
        { id: p1!.id, ...fastSum('Peling', 280000) },
        { id: p2!.id, ...fastSum('Rigg', 50000) },
        ...ekstraMedId,
        fastSum('Spunt', 40000),
      ])
    );
    return { s, p1: p1!.id, p2: p2!.id, p3: postene(s).at(-1)!.id };
  }
  /** Forslaget, sendt som et krav. Skjemaet sender ikke betegnelsen (KA-U53). */
  function sendForslaget(s: Sak) {
    const vei = veien(s);
    if (vei?.art !== 'nytt_krav') return expect.fail(`Forutsetning: veien er ${vei?.art}`);
    const { kravposter, ...rest } = vei.innhold;
    const krav = vederlagskrav([], rest);
    s.send('TE', {
      ...krav,
      innhold: {
        ...rest,
        ...(kravposter
          ? { kravposter: (kravposter as Data[]).map((p) => utenFelt(p, 'betegnelse')) }
          : {}),
      },
    });
  }
  /** Saken etter at totalentreprenøren har sendt forslaget på 200 000 kr (GT-05). */
  function medForslaget() {
    const x = vederlagssak((s) => beloepene(s, { P1: godkjent(200000), P2: avslag }));
    sendForslaget(x.s);
    return x;
  }

  it('GT-05: beløpet kreves, og kravposten på 0 kr og den nye kravposten trekkes (OV-U115 punkt 21)', () => {
    const { s, p1, p2, p3 } = vederlagssak((x) =>
      beloepene(x, { P1: godkjent(200000), P2: avslag })
    );
    expect(veien(s)).toEqual({
      art: 'nytt_krav',
      svar: siste(s, 'vederlag'),
      innhold: {
        kravposter: [{ id: p1, betegnelse: 'P1', ...fastSum('Peling', 200000) }],
        trekker: [p2, p3],
      },
    });
    sendForslaget(s);
    expect(postene(s)).toEqual([{ id: p1, betegnelse: 'P1', ...fastSum('Peling', 200000) }]);
  });

  it('GT-05: en godkjent kravpost totalentreprenøren har trukket, tas med igjen (KA-U75)', () => {
    const { s, p1, p2, p3 } = vederlagssak((x) =>
      beloepene(x, { P1: godkjent(200000), P2: godkjent(20000) })
    );
    s.send('TE', vederlagskrav([{ id: p1, ...fastSum('Peling', 280000) }], { trekker: [p2, p3] }));
    sendForslaget(s);
    expect(postene(s).map((p) => [p.betegnelse, p.beloep])).toEqual([
      ['P1', 200000],
      ['P2', 20000],
    ]);
  });

  it('GT-05: kravposten som er sendt som regningsarbeid i den nye versjonen, kreves med den faste summen byggherren godkjente', () => {
    const { s, p1, p2, p3 } = vederlagssak((x) =>
      beloepene(x, { P1: godkjent(200000), P2: avslag })
    );
    s.send(
      'TE',
      vederlagskrav(
        [
          {
            id: p1,
            ...regning('Peling', {
              kostnadsoverslag: 250000,
              varsler: [{ hjemmel: '34.4', kravet: true }],
            }),
          },
        ],
        { trekker: [p2, p3] }
      )
    );
    sendForslaget(s);
    expect(postene(s)).toEqual([{ id: p1, betegnelse: 'P1', ...fastSum('Peling', 200000) }]);
  });

  it('GT-05: kravposten har beskrivelsen byggherren svarte på, ikke den i den nye versjonen (KA-U16)', () => {
    const { s, p1, p2, p3 } = vederlagssak((x) =>
      beloepene(x, { P1: godkjent(200000), P2: avslag })
    );
    s.send(
      'TE',
      vederlagskrav([{ id: p1, ...fastSum('Peling og spunt', 200000) }], { trekker: [p2, p3] })
    );
    expect(veien(s)).toMatchObject({
      art: 'nytt_krav',
      innhold: { kravposter: [{ beskrivelse: 'Peling', beloep: 200000 }] },
    });
  });

  describe('den særskilte vederlagsjusteringen (OV-U115 punkt 19 og 21)', () => {
    const godkjentSaerskilt = paaSaerskilt({
      vurdering: 'delvis',
      godkjent_beloep: 60000,
    });

    it('GT-05: beløpet kreves, uten datoen fra den første versjonen (VS-U86 punkt 12)', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const dato = { klar_over_utgiftene: '2026-09-28' };
      s.send('TE', vederlagskrav([fastSum('Peling', 300000), saerskilt(100000, dato)]));
      s.send('BH', brev(beloepene(s, { P1: avslag, P2: godkjentSaerskilt })));
      const [ordinaer, saerskiltPost] = postene(s);
      const p1 = ordinaer!.id;
      s.send(
        'TE',
        vederlagskrav([
          { id: p1, ...fastSum('Peling', 280000) },
          {
            ...saerskilt(90000),
            id: saerskiltPost!.id,
            varsler: [{ hjemmel: '34.1.3', varsel: saerskiltPost!.varsler![0]!.id }],
          },
        ])
      );
      expect(veien(s)).toEqual({
        art: 'nytt_krav',
        svar: siste(s, 'vederlag'),
        innhold: {
          kravposter: [
            {
              betegnelse: 'P2',
              id: saerskiltPost!.id,
              ...saerskilt(60000),
              varsler: [{ hjemmel: '34.1.3', varsel: saerskiltPost!.varsler![0]!.id }],
            },
          ],
          trekker: [p1],
        },
      });
      expect(JSON.stringify(veien(s))).not.toContain(dato.klar_over_utgiftene);
      sendForslaget(s);
      expect(innholdIVederlaget(s.u().spor.vederlag.gjeldendeKrav!)).toMatchObject({
        kravposter: [
          expect.objectContaining({
            id: saerskiltPost!.id,
            beloep: 60000,
            saerskilt: 'produktivitet',
          }),
        ],
      });
      expect(veien(s), 'kravet er alt det byggherren godkjente').toBeNull();
    });

    it('GT-05: er den avslått, trekkes den', () => {
      const avslaatt = paaSaerskilt({ vurdering: 'avslaatt' });
      const { s, p2, p3 } = vederlagssak(
        (x) => beloepene(x, { P1: godkjent(200000), P2: avslag, P3: avslaatt }),
        saerskilt(100000)
      );
      expect(veien(s)).toMatchObject({
        innhold: { trekker: [p2, postene(s).find((p) => p.saerskilt)!.id, p3] },
      });
      sendForslaget(s);
      expect(postene(s).filter((p) => p.saerskilt)).toEqual([]);
    });

    it('GT-05: er bare beløpet for den endret, er det en vei til enighet', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('TE', vederlagskrav([fastSum('Peling', 300000), saerskilt(100000)]));
      s.send('BH', brev(beloepene(s, { P1: godkjent(200000), P2: godkjentSaerskilt })));
      const p1 = { id: postene(s)[0]!.id, ...fastSum('Peling', 200000) };
      const p2 = postene(s)[1]!;
      s.send(
        'TE',
        vederlagskrav([
          p1,
          {
            ...saerskilt(90000),
            id: p2.id,
            varsler: [{ hjemmel: '34.1.3', varsel: p2.varsler![0]!.id }],
          },
        ])
      );
      expect(veien(s)).toEqual({
        art: 'nytt_krav',
        svar: siste(s, 'vederlag'),
        innhold: {
          kravposter: [
            { betegnelse: 'P1', ...p1 },
            {
              betegnelse: 'P2',
              id: p2.id,
              ...saerskilt(60000),
              varsler: [{ hjemmel: '34.1.3', varsel: p2.varsler![0]!.id }],
            },
          ],
        },
      });
    });

    it('GT-07: varselet for den kom for sent, så byggherren sender et nytt svar først', () => {
      const { s } = vederlagssak(
        (x) =>
          beloepene(x, {
            P1: godkjent(200000),
            P2: avslag,
            P3: { ...godkjentSaerskilt, saerskilt_varslet_i_tide: false, begrenset_beloep: 10000 },
          }),
        saerskilt(100000)
      );
      expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn: 'innsigelse' });
    });
  });

  it('GT-08 og GT-09: enigheten registreres først når byggherren godkjenner, og er betinget av forholdet', () => {
    const { s } = medForslaget();
    expect(s.u().spor.vederlag.enighet, 'byggherren har ikke svart').toBeNull();
    expect(veien(s), 'kravet er alt det byggherren godkjente').toBeNull();
    s.send(
      'BH',
      brev(
        beloepene(s, { P1: { vurdering: 'godkjent', godkjent_beloep: 200000, aksepterer: true } })
      )
    );
    expect(s.u().spor.vederlag.enighet?.grunnlag.kilde).toBe('sammenfall');
    expect(enighetensVirkning(s.u(), 'vederlag')).toBe('betinget');
    s.send('BH', brev(paaForholdet(s, 'godkjent')));
    expect(enighetensVirkning(s.u(), 'vederlag')).toBe('virksom');
  });

  it('GT-10: svarer byggherren noe annet, er det ingen enighet, og kravet står på 200 000 kr', () => {
    const { s } = medForslaget();
    s.send('BH', brev(beloepene(s, { P1: godkjent(150000) })));
    expect(s.u().spor.vederlag.enighet).toBeNull();
    expect(postene(s)[0]!.beloep).toBe(200000);
    expect(handlinger(s.u(), 'TE')).toEqual(
      expect.arrayContaining(['godta:vederlag', 'krav:vederlag'])
    );
    expect(veien(s), 'svaret godtas direkte').toBeNull();
  });

  it.each([
    ['GT-11: før byggherren har svart', false],
    ['GT-12: etter enigheten, som bevares', true],
  ])('%s, kan totalentreprenøren angre og sende et høyere krav', (_navn, enige) => {
    const { s, p1 } = medForslaget();
    if (enige)
      s.send(
        'BH',
        brev(
          beloepene(s, { P1: { vurdering: 'godkjent', godkjent_beloep: 200000, aksepterer: true } })
        )
      );
    s.send('TE', vederlagskrav([{ id: p1, ...fastSum('Peling', 290000) }]));
    expect(s.u().spor.vederlag.enighet).toBeNull();
    expect(s.u().spor.vederlag.enigheterOmEldreSvar).toHaveLength(enige ? 1 : 0);
    expect(veien(s)).toMatchObject({ art: 'nytt_krav' });
  });

  it('GT-06: alle beløpene er avslått, så kravet trekkes, og et nytt kan sendes (OV-U144 punkt 3)', () => {
    const { s } = vederlagssak((x) => beloepene(x, { P1: avslag, P2: avslag }));
    expect(veien(s)).toEqual({ art: 'trekk', svar: siste(s, 'vederlag') });
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(veien(s)).toBeNull();
    expect(s.avvist('TE', vederlagskrav([fastSum('Peling', 1000)]))).toBeNull();
  });

  /** Saken gjelder svikt, som har varslingsplikten etter punkt 34.1.2. */
  function forSentEtter3412(beloep: number) {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', vederlagskrav([fastSum('Peling', 300000)]));
    s.send(
      'BH',
      brev(
        beloepene(
          s,
          { P1: beloep ? godkjent(beloep) : avslag },
          { hovedkrav_varslet_i_tide: false }
        )
      )
    );
    s.send('TE', vederlagskrav([{ id: postene(s)[0]!.id, ...fastSum('Peling', 280000) }]));
    return s;
  }

  it('GT-06: varselet kom for sent, og beløpet er også avslått, så kravet trekkes', () => {
    expect(veien(forSentEtter3412(0))).toMatchObject({ art: 'trekk' });
  });

  it('GT-07: varselet kom for sent, og beløpet er godkjent subsidiært, så byggherren sender et nytt svar først', () => {
    expect(veien(forSentEtter3412(200000))).toMatchObject({
      art: 'nytt_svar',
      grunn: 'innsigelse',
    });
  });

  it('GT-07: byggherren aksepterer ikke tilbudet for en kravpost, så byggherren sender et nytt svar først', () => {
    const { s } = vederlagssak((x) =>
      beloepene(x, {
        P1: godkjent(200000),
        P2: { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
      })
    );
    expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn: 'innsigelse' });
  });

  it.each([
    ['har ikke noe beløp', { varslet_i_tide: true }, 'uten_tall'],
    [
      // VS-U146 V8: innsigelsen etter punkt 34.4 er en merknad, og den hindrer ikke veien.
      'har ikke noe beløp, og varselet etter punkt 34.4 kom for sent',
      { varslet_i_tide: false },
      'uten_tall',
    ],
  ])(
    'GT-07: kravposten på regningsarbeid %s, så byggherren sender et nytt svar først',
    (_navn, varselet, grunn) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('TE', vederlagskrav([fastSum('Peling', 300000), regning('Rigg')]));
      s.send(
        'BH',
        brev(
          beloepene(s, {
            P1: godkjent(200000),
            P2: { aksepterer: true, ...varselet },
          })
        )
      );
      const [p1, p2] = postene(s).map((p) => p.id);
      s.send(
        'TE',
        vederlagskrav([
          { id: p1, ...fastSum('Peling', 280000) },
          {
            id: p2,
            ...regning('Rigg'),
            varsler: [{ hjemmel: '34.4', varsel: postene(s)[1]!.varsler![0]!.id }],
          },
        ])
      );
      expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn });
    }
  );

  it('GT-07: den eneste kravposten er regningsarbeid med merknaden etter punkt 34.4, så grunnen er at den ikke har noe beløp (VS-U146 V8)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav([regning('Rigg')]));
    s.send('BH', brev(beloepene(s, { P1: { aksepterer: true, varslet_i_tide: false } })));
    expect(s.u().spor.vederlag.enighet?.grunnlag.kilde).toBe('sammenfall');
    const [p1] = postene(s);
    s.send(
      'TE',
      vederlagskrav([
        {
          id: p1!.id,
          ...regning('Rigg og drift'),
          varsler: [{ hjemmel: '34.4', varsel: p1!.varsler![0]!.id }],
        },
      ])
    );
    expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn: 'uten_tall' });
  });

  it.each([
    ['kom i tide', true],
    ['kom for sent', false],
  ])(
    'GT-07: innsigelsen etter punkt 34.1.3 mot en kravpost på regningsarbeid hindrer, også når varselet etter punkt 34.4 %s (VS-U146 V6 og V8)',
    (_navn, iTide) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send(
        'TE',
        vederlagskrav([
          fastSum('Peling', 300000),
          {
            ...regning('Nedsatt produktivitet'),
            saerskilt: 'produktivitet',
            varsler: [
              { hjemmel: '34.1.3', kravet: true },
              { hjemmel: '34.4', kravet: true },
            ],
          },
        ])
      );
      s.send(
        'BH',
        brev(
          beloepene(s, {
            P1: godkjent(200000),
            P2: { aksepterer: true, varslet_i_tide: iTide, saerskilt_varslet_i_tide: false },
          })
        )
      );
      s.send(
        'TE',
        vederlagskrav([{ id: postene(s)[0]!.id, ...fastSum('Peling', 280000) }], {
          trekker: [postene(s)[1]!.id],
        })
      );
      expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn: 'innsigelse' });
    }
  );

  it('GT-07: svaret har tekst under «Forbehold», så byggherren sender et nytt svar først', () => {
    const { s } = vederlagssak((x) => ({
      ...beloepene(x, { P1: godkjent(200000), P2: avslag }),
      utdypning: 'Forutsatt at dokumentasjonen leveres.',
    }));
    expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn: 'forbehold' });
  });
});
