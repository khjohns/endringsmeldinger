/**
 * Partene er enige om byggherrens forrige svar etter at totalentreprenøren har sendt en ny
 * kravversjon (KA-U92, #1651). ID-ene GT og DT er radene i tegningen og beslutningstabellen i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-22.md`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { enighetsveien, handlinger, tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import type { Kravspor, Spor } from '../typer.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { saksbetegnelse } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  fastSum,
  FRISTKRAV,
  inngaarIEndringsordre,
  INNLEGGET,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  TREKKET,
  utenFelt,
  vederlagskrav,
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

/** Vurderingen av kravpostene med beløpet byggherren godkjenner for hver, i kravets rekkefølge. */
const vederlaget = (s: Sak, beloep: number[], resten: Data = {}) =>
  paaKravet(s, 'vederlag', {
    kravposter: kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p, i) => ({
      gjelder: p.id,
      vurdering: beloep[i] === 0 ? 'avslaatt' : beloep[i] === p.beloep ? 'godkjent' : 'delvis',
      ...(beloep[i] === 0 ? {} : { godkjent_beloep: beloep[i] }),
      aksepterer: true,
    })),
    ...resten,
  });

const fristen = (s: Sak, dager: number[], resten: Data = {}) =>
  paaKravet(s, 'frist', {
    frist_varsel_ok: true,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    frister: dager.map((d) => ({ dager: d })),
    ...resten,
  });

const beloepskravet = (...poster: [string, number, string?][]) =>
  vederlagskrav(
    poster.map(([navn, beloep, id]) => ({ ...(id ? { id } : {}), ...fastSum(navn, beloep) }))
  );

const fristkravet = (frister: Data[], rest: Data = {}) => ({
  type: 'krav',
  spor: 'frist',
  innhold: { frister, ...rest },
  utdypning: 'Pelingen tar lengre tid.',
});

/** Forslaget slik kravskjemaet sender det: serveren setter betegnelsen på kravposten. */
function kravetEtter(s: Sak, spor: Kravspor): Data {
  const vei = enighetsveien(s.u(), spor);
  if (vei?.art !== 'nytt_krav') return expect.fail(`Forutsetning: veien er ${vei?.art}`);
  const { kravposter, ...resten } = vei.innhold as { kravposter?: Data[] };
  return {
    type: 'krav',
    spor,
    innhold: {
      ...resten,
      ...(kravposter ? { kravposter: kravposter.map((p) => utenFelt(p, 'betegnelse')) } : {}),
    },
    utdypning: 'Partene ble enige i møtet.',
  };
}

const id = (s: Sak, spor: Kravspor, plass = 0): string => {
  const krav = s.u().spor[spor].gjeldendeKrav!;
  return (spor === 'frist' ? innholdIFristen(krav).frister : kravposterI(krav))[plass]!.id;
};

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
  ])('GT-25: aksepten av et svar som %s, lukker saken', (_navn, iTide) => {
    const s = etterNyVersjon('avslaatt', iTide);
    s.send('TE', aksepten(s, 'forhold'));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.forholdAvvist).toBe(true);
    expect(saksbetegnelse(u)).toBe('avslaget_paa_forholdet_godtatt');
    expect(handlinger(u, 'BH')).not.toContain('svare:forhold');
    for (const kommando of [
      PAABEROPELSE,
      TREKKET,
      { type: 'krav', spor: 'vederlag', innhold: tilbud(1000) },
    ])
      expect(s.avvist('TE', kommando)).toBe('FORHOLD_AVVIST');
    expect(s.avvist('TE', innlegget(s))).toBeNull();
  });

  it('GT-25: enigheten om vederlaget får ingen virkning når avslaget er godtatt', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', beloepskravet(['Peling', 300000]));
    s.send('BH', brev(paaForholdet(s, 'avslaatt'), vederlaget(s, [300000])));
    s.send('TE', PAABEROPELSE);
    expect(enighetensVirkning(s.u(), 'vederlag'), 'kontrollsak').toBe('betinget');
    s.send('TE', aksepten(s, 'forhold'));
    expect(enighetensVirkning(s.u(), 'vederlag')).toBe('uten_virkning');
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
    expect(s.u().endringsordre, 'forutsetning').toBe('ja');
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
      ['DT-09: sendt etter den nye versjonen lukker den saken', '2026-10-05', true],
      ['sendt samme dag som den nye versjonen lukker den saken (OV-U104)', '2026-10-04', true],
      [
        'DT-10: sendt før den nye versjonen registreres den uten å lukke saken',
        '2026-10-03',
        false,
      ],
    ])('%s', (_navn, sendt, lukker) => {
      const { s, avslaget } = medDager();
      expect(tilbys(s, sendt)).toBe(true);
      s.send('TE', lagtTil(aksepten(s, 'forhold'), sendt));
      const u = s.u();
      expect(u.utenVirkning).toEqual([]);
      expect(u.spor.forhold.enigheterOmEldreSvar.map((e) => e.grunnlag.svar)).toEqual([avslaget]);
      expect(u.forholdAvvist).toBe(lukker);
    });

    it('etter en aksept sendt før den nye versjonen kan avslaget ikke godtas en gang til (DT-10, GR-U8)', () => {
      const { s } = medDager();
      s.send('TE', lagtTil(aksepten(s, 'forhold'), '2026-10-03'));
      expect(handlinger(s.u(), 'TE')).not.toContain('godta:forhold');
      expect(s.avvist('TE', aksepten(s, 'forhold'))).toBe('ENIGHET_I_SPORET');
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

describe('vederlag og frist: totalentreprenøren krever det byggherren godkjente (KA-U92)', () => {
  /** GT-01 til GT-03 for vederlaget, med beløpene i svaret og postene i det nye kravet. */
  function vederlagssak(svaret: (s: Sak) => Data, nytt: (s: Sak) => Data) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', beloepskravet(['Peling', 300000]));
    s.send('BH', brev(svaret(s)));
    s.send('TE', nytt(s));
    return s;
  }
  const nyttPaa = (beloep: number) => (s: Sak) =>
    beloepskravet(['Peling', beloep, id(s, 'vederlag')]);
  const med200 = () => vederlagssak((s) => vederlaget(s, [200000]), nyttPaa(280000));

  it('GT-04: det forrige svaret på vederlaget kan ikke godtas etter den nye versjonen (KA-U52 punkt 3)', () => {
    const s = med200();
    expect(handlinger(s.u(), 'TE')).not.toContain('godta:vederlag');
    expect(s.avvist('TE', aksepten(s, 'vederlag'))).toBe('IKKE_GJELDENDE_SVAR');
  });

  it('GT-05, GT-08 og GT-09: kravet på det godkjente beløpet gir enighet når byggherren godkjenner det, betinget av forholdet', () => {
    const s = med200();
    expect(enighetsveien(s.u(), 'vederlag')).toMatchObject({
      art: 'nytt_krav',
      svar: siste(s, 'vederlag'),
      innhold: { kravposter: [{ id: id(s, 'vederlag'), beloep: 200000 }] },
    });
    s.send('TE', kravetEtter(s, 'vederlag'));
    expect(s.u().spor.vederlag.enighet, 'ingen enighet før byggherren svarer').toBeNull();
    expect(enighetsveien(s.u(), 'vederlag'), 'kravet er alt det byggherren godkjente').toBeNull();
    s.send('BH', brev(vederlaget(s, [200000])));
    expect(s.u().spor.vederlag.enighet?.grunnlag.kilde).toBe('sammenfall');
    expect(enighetensVirkning(s.u(), 'vederlag')).toBe('betinget');
    s.send('BH', brev(paaForholdet(s, 'godkjent')));
    expect(enighetensVirkning(s.u(), 'vederlag')).toBe('virksom');
  });

  it('GT-05: posten på 0 kr og den nye posten trekkes, og en godkjent post totalentreprenøren har trukket, tas med igjen (OV-U115 punkt 21, KA-U75)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', beloepskravet(['Peling', 300000], ['Rigg', 50000], ['Spunt', 80000]));
    const [p1, p2, p3] = [0, 1, 2].map((i) => id(s, 'vederlag', i));
    s.send('BH', brev(vederlaget(s, [200000, 0, 60000])));
    s.send('TE', {
      ...vederlagskrav(
        [
          { id: p1, ...fastSum('Peling', 280000) },
          { id: p2, ...fastSum('Rigg', 50000) },
          fastSum('Grunnvann', 20000),
        ],
        { trekker: [p3] }
      ),
    });
    const p4 = id(s, 'vederlag', 2);
    expect(enighetsveien(s.u(), 'vederlag')).toMatchObject({
      innhold: {
        kravposter: [
          { id: p1, beloep: 200000 },
          { id: p3, beloep: 60000 },
        ],
        trekker: [p2, p4],
      },
    });
    s.send('TE', kravetEtter(s, 'vederlag'));
    s.send('BH', brev(vederlaget(s, [200000, 60000])));
    expect(s.u().spor.vederlag.enighet?.grunnlag.utfall.beloep).toBe(260000);
  });

  it('GT-06: er alt avslått, trekkes kravet, og det kan ikke tas opp igjen', () => {
    const s = vederlagssak((x) => vederlaget(x, [0]), nyttPaa(280000));
    expect(enighetsveien(s.u(), 'vederlag')).toEqual({
      art: 'trekk',
      svar: siste(s, 'vederlag'),
    });
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(enighetsveien(s.u(), 'vederlag')).toBeNull();
    expect(s.avvist('TE', beloepskravet(['Peling', 200000]))).toBe('KRAV_TRUKKET');
  });

  it('GT-07: uten et beløp sender byggherren et nytt svar først', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const regning = (postid?: string) =>
      vederlagskrav([
        {
          ...(postid ? { id: postid } : {}),
          beskrivelse: 'Peling',
          oppgjoersform: 'regningsarbeid',
        },
      ]);
    s.send('TE', regning());
    s.send(
      'BH',
      brev(
        paaKravet(s, 'vederlag', { kravposter: [{ gjelder: id(s, 'vederlag'), aksepterer: true }] })
      )
    );
    s.send('TE', regning(id(s, 'vederlag')));
    expect(enighetsveien(s.u(), 'vederlag')).toMatchObject({ art: 'nytt_svar' });
  });

  it('GT-07: sier byggherren at varselet om vederlaget kom for sent, og godkjenner subsidiært, sender byggherren et nytt svar først', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    });
    s.send('TE', beloepskravet(['Peling', 300000]));
    s.send('BH', brev(vederlaget(s, [200000], { hovedkrav_varslet_i_tide: false })));
    s.send('TE', nyttPaa(280000)(s));
    expect(enighetsveien(s.u(), 'vederlag')).toMatchObject({ art: 'nytt_svar' });
  });

  it('GT-10: svarer byggherren noe annet, er det ingen enighet, og kravet står på det godkjente beløpet', () => {
    const s = med200();
    s.send('TE', kravetEtter(s, 'vederlag'));
    s.send('BH', brev(vederlaget(s, [150000])));
    expect(s.u().spor.vederlag.enighet).toBeNull();
    expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.beloep).toBe(200000);
    expect(handlinger(s.u(), 'TE')).toEqual(
      expect.arrayContaining(['godta:vederlag', 'krav:vederlag'])
    );
    expect(
      enighetsveien(s.u(), 'vederlag'),
      'svaret er det gjeldende og godtas direkte'
    ).toBeNull();
  });

  it.each([
    ['GT-11: før byggherren har svart', false],
    ['GT-12: etter enigheten, som bevares', true],
  ])('%s, kan totalentreprenøren angre og sende et høyere krav', (_navn, enige) => {
    const s = med200();
    s.send('TE', kravetEtter(s, 'vederlag'));
    if (enige) s.send('BH', brev(vederlaget(s, [200000])));
    s.send('TE', nyttPaa(290000)(s));
    const { vederlag } = s.u().spor;
    expect(vederlag.enighet).toBeNull();
    expect(vederlag.enigheterOmEldreSvar).toHaveLength(enige ? 1 : 0);
    expect(enighetsveien(s.u(), 'vederlag')).toMatchObject({ art: 'nytt_krav' });
  });

  it('forslaget står bare mens den nye versjonen venter på svar, og ikke i en lukket sak', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', beloepskravet(['Peling', 300000]));
    expect(enighetsveien(s.u(), 'vederlag'), 'uten svar').toBeNull();
    s.send('BH', brev(paaForholdet(s, 'avslaatt'), vederlaget(s, [200000])));
    expect(enighetsveien(s.u(), 'vederlag'), 'svaret er gjeldende').toBeNull();
    s.send('TE', nyttPaa(280000)(s));
    expect(enighetsveien(s.u(), 'vederlag'), 'kontrollsak').toMatchObject({ art: 'nytt_krav' });
    s.send('TE', aksepten(s, 'forhold'));
    expect(enighetsveien(s.u(), 'vederlag')).toBeNull();
  });

  /** Fristkravet på to frister, svaret og et nytt krav på den første fristen og en ny. */
  function fristsak(svaret: (s: Sak) => Data) {
    const s = sak();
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
    const [f1, f2] = [id(s, 'frist'), id(s, 'frist', 1)];
    s.send(
      'TE',
      fristkravet([
        { id: f1, navn: 'Sluttfristen', dager: 18 },
        { id: f2, navn: 'Tett bygg', dager: 10 },
        { navn: 'Overtakelsen', dager: 5 },
      ])
    );
    return { s, f1, f2, f3: id(s, 'frist', 2) };
  }

  it('GT-05 og GT-09: dagene byggherren godkjente kreves, resten av fristene trekkes, og godkjenningen gir enighet', () => {
    const { s, f1, f2, f3 } = fristsak((x) => fristen(x, [12, 0]));
    expect(enighetsveien(s.u(), 'frist')).toEqual({
      art: 'nytt_krav',
      svar: siste(s, 'frist'),
      innhold: { frister: [{ id: f1, navn: 'Sluttfristen', dager: 12 }], trekker: [f2, f3] },
    });
    s.send('TE', kravetEtter(s, 'frist'));
    s.send('BH', brev(fristen(s, [12])));
    expect(s.u().spor.frist.enighet?.grunnlag.kilde).toBe('sammenfall');
  });

  it.each([
    ['GT-06: alle dagene er avslått', [0, 0], {}, 'trekk'],
    [
      'GT-06: varselet kom for sent, og dagene er også avslått',
      [0, 0],
      { frist_varsel_ok: false },
      'trekk',
    ],
    [
      'GT-07: varselet kom for sent, og dagene er godkjent subsidiært',
      [12, 0],
      { frist_varsel_ok: false },
      'nytt_svar',
    ],
    [
      'GT-07: fremdriften ble ikke hindret, og dagene er godkjent subsidiært',
      [12, 0],
      { vilkar_oppfylt: false },
      'nytt_svar',
    ],
  ])('%s', (_navn, dager, resten, art) => {
    const { s } = fristsak((x) => fristen(x, dager, resten));
    expect(enighetsveien(s.u(), 'frist')).toEqual({ art, svar: siste(s, 'frist') });
  });
});
