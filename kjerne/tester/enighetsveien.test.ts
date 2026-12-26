/**
 * Partene er enige om byggherrens forrige svar etter at totalentreprenøren har sendt en ny
 * kravversjon (KA-U92, #1651). ID-ene GT og DT er radene i tegningen og beslutningstabellen i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-22.md`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { enighetsveien, handlinger, tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { innholdIVederlaget, kravposterI } from '../spor/vederlag/format.ts';
import type { Kravspor, Spor } from '../typer.ts';
import { enighetenOm } from '../utledning/aksepten.ts';
import { avsluttetAvTe, enighetensVirkning, venterPaaSvar } from '../utledning/predikater.ts';
import { enighetenVises } from '../utledning/slikdenvises.ts';
import { forholdetIRapporten } from '../spor/forhold/visning.ts';
import { betegnelse, saksbetegnelse } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { vederlagssak as taustSak, vederlagssvaret as taustSvar } from './taustsaerskilt.ts';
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

const lagtTil = (kommando: Data, sendt: string) => ({
  ...kommando,
  ...SOM_BREV,
  sendt,
  dokumentasjon: [randomUUID()],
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
  const vei = enighetsveien(s.u(), 'frist');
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
    expect(forholdetIRapporten(u).svar).toEqual({ resultat: 'avslaatt', subsidiaert: !iTide });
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

  it('GT-27: etter en endringsordre fra løsningen og et senere avslag er trekket sperret, men avslaget kan godtas', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', brev(paaForholdet(s, 'godkjent')));
    s.send('BH', {
      type: 'revisjon',
      erstatter: siste(s, 'forhold'),
      svar: paaForholdet(s, 'avslaatt'),
    });
    s.send('TE', PAABEROPELSE);
    expect(s.u().endringsordre, 'forutsetning').not.toBeNull();
    expect(handlinger(s.u(), 'TE')).not.toContain('trekke:forhold');
    s.send('TE', aksepten(s, 'forhold'));
    expect(s.u().forholdAvvist).toBe(true);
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

  it('et svar på en eldre versjon som legges til senere, er ikke byggherrens siste svar', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const foerste = s.krav('forhold');
    s.send('TE', PAABEROPELSE);
    s.send('BH', brev(paaForholdet(s, 'avslaatt')));
    const avslaget = siste(s, 'forhold');
    s.send('TE', PAABEROPELSE);
    const eldre = svar('forhold', foerste, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    s.send('BH', lagtTil(brev(utenFelt(eldre, 'utdypninger')), '2026-10-02'));
    expect(s.u().spor.forhold.svar, 'forutsetning').toHaveLength(2);
    expect(siste(s, 'forhold')).toBe(avslaget);
    expect(s.avvist('TE', aksepten(s, 'forhold'))).toBeNull();
  });

  describe('aksepten er lagt til', () => {
    /** Avslaget 3. oktober og den nye versjonen 4. oktober, og et innlegg hver av de neste dagene. */
    function medDager() {
      const s = etterNyVersjon();
      const avslaget = siste(s, 'forhold');
      for (let i = 0; i < 3; i++) s.send('TE', innlegget(s));
      return { s, avslaget };
    }
    const tilbys = (s: Sak, sendt: string) =>
      tilbudteLagtTil(s.u(), 'TE', sendt, 'TE', KJERNE.regler).some(
        (h) => h.noekkel === 'godta:forhold'
      );

    it.each([
      ['DT-09: sendt etter den nye versjonen avslutter den saken', '2026-10-05', true],
      ['sendt samme dag som den nye versjonen avslutter den saken (OV-U104)', '2026-10-04', true],
      [
        'DT-10: sendt før den nye versjonen registreres den, og den nye versjonen står (OV-U144 punkt 4)',
        '2026-10-03',
        false,
      ],
    ])('%s', (_navn, sendt, avslutter) => {
      const { s, avslaget } = medDager();
      expect(tilbys(s, sendt)).toBe(true);
      s.send('TE', lagtTil(aksepten(s, 'forhold'), sendt));
      const u = s.u();
      expect(u.utenVirkning).toEqual([]);
      const del = avslutter ? u.spor : u.bortfalt;
      expect(enighetenOm(del.forhold, u.svar[avslaget].svar)?.grunnlag.svar).toBe(avslaget);
      expect(avsluttetAvTe(u)).toBe(avslutter);
      expect(venterPaaSvar(u, 'forhold')).toBe(!avslutter);
    });

    it('DT-10: en påberopelse sendt før aksepten og lagt til etter den, er falt bort (OV-U143, OV-U144 punkt 4)', () => {
      const { s } = medDager();
      const ny = s.krav('forhold');
      s.send('TE', lagtTil(aksepten(s, 'forhold'), '2026-10-03'));
      s.send('TE', lagtTil(utenFelt(PAABEROPELSE, 'utdypning'), '2026-10-02'));
      const u = s.u();
      expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
      expect(
        [...u.spor.forhold.krav, ...u.spor.forhold.kravUtenforRekken].map((k) => k.id)
      ).toEqual([ny]);
    });

    it('etter en aksept sendt før den nye versjonen kan avslaget ikke godtas en gang til (DT-10)', () => {
      const { s, avslaget } = medDager();
      s.send('TE', lagtTil(aksepten(s, 'forhold'), '2026-10-03'));
      expect(handlinger(s.u(), 'TE')).not.toContain('godta:forhold');
      expect(s.avvist('TE', aksepten(s, 'forhold', avslaget))).toBe('IKKE_GJELDENDE_SVAR');
    });

    it('DT-11: sendt før byggherrens nye svar registreres den, og det nye svaret står', () => {
      const { s, avslaget } = medDager();
      s.send('BH', brev(paaForholdet(s, 'godkjent')));
      s.send('TE', lagtTil(aksepten(s, 'forhold', avslaget), '2026-10-05'));
      const u = s.u();
      expect(u.utenVirkning).toEqual([]);
      expect(u.spor.forhold.enigheterOmEldreSvar).toHaveLength(1);
      expect(u.forholdAvvist).toBe(false);
      expect(u.forholdAvklart).toBe(true);
    });

    it('DT-12: sendt etter byggherrens svar på den nye versjonen får den ingen virkning', () => {
      const { s, avslaget } = medDager();
      s.send('BH', brev(paaForholdet(s, 'avslaatt')));
      s.send('TE', innlegget(s));
      expect(s.avvist('TE', lagtTil(aksepten(s, 'forhold', avslaget), '2026-10-09'))).toBe(
        'IKKE_GJELDENDE_PAA_SENDEDATOEN'
      );
    });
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
    expect(enighetsveien(s.u(), 'frist')).toEqual({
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
    expect(enighetsveien(s.u(), 'frist'), 'kravet er alt det byggherren godkjente').toBeNull();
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
    expect(enighetsveien(s.u(), 'frist'), 'svaret godtas direkte').toBeNull();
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
    expect(enighetsveien(s.u(), 'frist')).toMatchObject({ art: 'nytt_krav' });
  });

  it.each([
    ['alle dagene er avslått', {}],
    ['varselet kom for sent, og dagene er også avslått', { frist_varsel_ok: false }],
  ])('GT-06: %s, så kravet trekkes, og et nytt kan sendes (OV-U144 punkt 3)', (_navn, resten) => {
    const { s } = fristsak((x) => fristen(x, [0, 0], resten));
    expect(enighetsveien(s.u(), 'frist')).toEqual({ art: 'trekk', svar: siste(s, 'frist') });
    s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(enighetsveien(s.u(), 'frist')).toBeNull();
    expect(s.avvist('TE', fristkravet([{ navn: 'Sluttfristen', dager: 5 }]))).toBeNull();
  });

  it.each([
    ['varselet kom for sent, og dagene er godkjent subsidiært', { frist_varsel_ok: false }],
    ['fremdriften ble ikke hindret, og dagene er godkjent subsidiært', { vilkar_oppfylt: false }],
  ])('GT-07: %s, så byggherren sender et nytt svar først', (_navn, resten) => {
    const { s } = fristsak((x) => fristen(x, [12, 0], resten));
    expect(enighetsveien(s.u(), 'frist')).toEqual({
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
    expect(enighetsveien(s.u(), 'frist')).toMatchObject({ art: 'nytt_svar', grunn: 'forbehold' });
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
    expect(enighetsveien(s.u(), 'frist')).toMatchObject({ art: 'nytt_krav' });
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
      expect(enighetsveien(s.u(), 'frist')).toMatchObject({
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
    expect(enighetsveien(s.u(), 'frist'), 'uten svar').toBeNull();
    s.send('BH', brev(paaForholdet(s, 'avslaatt'), fristen(s, [12])));
    expect(enighetsveien(s.u(), 'frist'), 'svaret er gjeldende').toBeNull();
    s.send('TE', fristkravet([{ id: id(s), navn: 'Sluttfristen', dager: 18 }]));
    expect(enighetsveien(s.u(), 'frist'), 'kontrollsak').toMatchObject({ art: 'nytt_krav' });
    s.send('TE', aksepten(s, 'forhold'));
    expect(enighetsveien(s.u(), 'frist')).toBeNull();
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
    saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep, ...rest } },
  });
  const paaSaerskilt = (rest: Data) => ({
    produktivitet_varslet_i_tide: true,
    produktivitet_aksepterer: true,
    ...rest,
  });
  /** Svaret på vederlagskravet, uten tekst under «Forbehold». */
  const beloepene = (s: Sak, kravposter: Record<string, Data>, resten: Data = {}) =>
    utenFelt(vederlagssvar(s, kravposter, resten, null), 'utdypning');
  const postene = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  const veien = (s: Sak) => enighetsveien(s.u(), 'vederlag');

  /** GT-01 til GT-03: kravet på to kravposter, svaret, og et nytt krav på dem og en ny kravpost. */
  function vederlagssak(svaret: (s: Sak) => Data, rest: Data = {}) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav([fastSum('Peling', 300000), fastSum('Rigg', 50000)], rest));
    s.send('BH', brev(svaret(s)));
    const [p1, p2] = postene(s).map((p) => p.id) as [string, string];
    s.send(
      'TE',
      vederlagskrav(
        [
          { id: p1, ...fastSum('Peling', 280000) },
          { id: p2, ...fastSum('Rigg', 50000) },
          fastSum('Spunt', 40000),
        ],
        rest
      )
    );
    return { s, p1, p2, p3: postene(s)[2]!.id };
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
        [{ id: p1, ...regning('Peling', { kostnadsoverslag: 250000, varsel: { art: 'kravet' } }) }],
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
      produktivitet_vurdering: 'delvis',
      produktivitet_godkjent_beloep: 60000,
    });

    it('GT-05: beløpet kreves, uten datoen fra den første versjonen (VS-U86 punkt 12)', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const dato = { klar_over_utgiftene: '2026-09-28' };
      s.send('TE', vederlagskrav([fastSum('Peling', 300000)], saerskilt(100000, dato)));
      s.send('BH', brev(beloepene(s, { P1: avslag }, godkjentSaerskilt)));
      const p1 = postene(s)[0]!.id;
      s.send('TE', vederlagskrav([{ id: p1, ...fastSum('Peling', 280000) }], saerskilt(90000)));
      expect(veien(s)).toEqual({
        art: 'nytt_krav',
        svar: siste(s, 'vederlag'),
        innhold: { ...saerskilt(60000), trekker: [p1] },
      });
      sendForslaget(s);
      expect(innholdIVederlaget(s.u().spor.vederlag.gjeldendeKrav!)).toMatchObject({
        kravposter: [],
        ...saerskilt(60000),
      });
      expect(veien(s), 'kravet er alt det byggherren godkjente').toBeNull();
    });

    it('GT-05: er den avslått, trekkes den', () => {
      const avslaatt = paaSaerskilt({ produktivitet_vurdering: 'avslaatt' });
      const { s, p2, p3 } = vederlagssak(
        (x) => beloepene(x, { P1: godkjent(200000), P2: avslag }, avslaatt),
        saerskilt(100000)
      );
      expect(veien(s)).toMatchObject({
        innhold: { trekker: [p2, p3], trekker_saerskilt: ['produktivitet'] },
      });
      sendForslaget(s);
      expect(innholdIVederlaget(s.u().spor.vederlag.gjeldendeKrav!).saerskilt).toEqual({});
    });

    it('GT-05: er bare beløpet for den endret, er det en vei til enighet', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('TE', vederlagskrav([fastSum('Peling', 300000)], saerskilt(100000)));
      s.send('BH', brev(beloepene(s, { P1: godkjent(200000) }, godkjentSaerskilt)));
      const p1 = { id: postene(s)[0]!.id, ...fastSum('Peling', 200000) };
      s.send('TE', vederlagskrav([p1], saerskilt(90000)));
      expect(veien(s)).toMatchObject({ art: 'nytt_krav', innhold: saerskilt(60000) });
    });

    it('GT-07: varselet for den kom for sent, så byggherren sender et nytt svar først', () => {
      const { s } = vederlagssak(
        (x) =>
          beloepene(
            x,
            { P1: godkjent(200000), P2: avslag },
            {
              ...godkjentSaerskilt,
              produktivitet_varslet_i_tide: false,
              produktivitet_begrenset_beloep: 10000,
            }
          ),
        saerskilt(100000)
      );
      expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn: 'innsigelse' });
    });
  });

  describe('svaret lagt til sier ikke noe om det særskilte varselet, og leses med innsigelsen fra svaret før (VS-U120)', () => {
    function lestMedInnsigelsen(saerskilteSvar: Data, kravposten: Data) {
      const s = taustSak(true);
      s.send('BH', taustSvar(s, saerskilteSvar, '2026-10-04', kravposten));
      expect(
        s.u().spor.vederlag.sisteSvar!.beslutningsgrunnlag.innsigelser_lest_med.length,
        'forutsetning'
      ).toBe(1);
      s.send(
        'TE',
        vederlagskrav([{ id: postene(s)[0]!.id, ...fastSum('Peling', 110000) }], saerskilt(30000))
      );
      return veien(s);
    }

    it('GT-06: alt i svaret er avslått, så kravet trekkes', () => {
      const avslaatt = {
        produktivitet_vurdering: 'avslaatt',
        produktivitet_godkjent_beloep: undefined,
      };
      expect(lestMedInnsigelsen(avslaatt, avslag)).toMatchObject({ art: 'trekk' });
    });

    it('GT-07: beløpene er godkjent, så innsigelsen er grunnen til at byggherren sender et nytt svar først', () => {
      expect(lestMedInnsigelsen({}, godkjent(100000))).toMatchObject({
        art: 'nytt_svar',
        grunn: 'innsigelse',
      });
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
    ['har ikke noe beløp', {}, 'uten_tall'],
    [
      'har ikke noe beløp, og varselet etter punkt 34.4 kom for sent',
      { varslet_i_tide: false },
      'innsigelse',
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
          { id: p2, ...regning('Rigg') },
        ])
      );
      expect(veien(s)).toMatchObject({ art: 'nytt_svar', grunn });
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
