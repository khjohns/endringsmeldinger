/**
 * Hvilket eldre krav utenfor rekken som er varselet for en kravpost når totalentreprenøren har
 * rettet datoen for et av dem (#2509). Kildene er OV-U120 (vilkår 4 og 5), MM-U63 (datoen som
 * gjelder er premiss for hvilket varsel som er det første), OV-U123 punkt 17 og punkt 18 i
 * samlevedtaket for retting av sendt brev (MM-U59): hva som var gjeldende, leser datoen TE oppga.
 * Datoen i visningen er arbeidsvalget A4 i #2509 (D-15 og U-15 i BF-49).
 *
 * Saken: påberopelsen fra løsningen 2. oktober, vederlagskravet K1 lagt til, sendt 30. september,
 * med P1 til fast sum, og to eldre krav lagt til med P1 som regningsarbeid: K2 sendt 26. september
 * og K3 sendt 28. september. Begge står utenfor rekken.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import type { Utledning } from '../utledning/typer.ts';
import { varslerIEldreKrav } from '../spor/vederlag/utledning.ts';
import { standpunkteneTilVarslene, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { kjoer } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { dagklokke } from './testmiljoe.ts';
import { varseleneIEldreKrav } from '../spor/vederlag/visning.ts';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, laast, PAABEROPELSE, sak } from './brevsak.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';

type Sak = ReturnType<typeof sak>;

const P1 = (oppgjoersform: string, beloep?: number) => ({
  betegnelse: 'P1',
  beskrivelse: 'Riving',
  oppgjoersform,
  ...(beloep === undefined ? {} : { beloep }),
});
const lagtTil = (sendt: string, post: Data) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [post] },
  sendt,
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
});
const kravet = (rad: { data: Data }) => (rad.data.krav as Data[])[0].id as string;
const rett = (s: Sak, gjelder: string, dato: string) =>
  s.send('TE', { type: 'retting', gjelder, dato });
const dokumentet = (u: Utledning, krav: string) =>
  u.spor.vederlag.kravUtenforRekken.find((k) => k.id === krav)!.dokument;

/** K1 i rekken med P1 til fast sum, og de eldre kravene K2 og K3 med P1 som regningsarbeid. */
function medEldreKrav() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', lagtTil('2026-09-30', P1('tilbud', 50000)));
  const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
  const k3 = kravet(s.send('TE', lagtTil('2026-09-28', P1('regningsarbeid'))));
  expect(
    s.u().spor.vederlag.kravUtenforRekken.map((k) => k.id),
    'Forutsetning: K2 og K3 står utenfor rekken'
  ).toEqual([k2, k3]);
  return { s, k2, k3 };
}

/** Setningen når varselet for P1 er gitt i totalentreprenørens brev sendt `dato` (VS-U51). */
const varsletI = (dato: string) =>
  `Totalentreprenøren varslet i totalentreprenørens brev av ${dato} at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4).`;
/** Kravversjonen fra løsningen med P1 som regningsarbeid, og brevteksten den får. */
const nyVersjon = (s: Sak) =>
  laast(
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [P1('regningsarbeid')] },
    })
  ).join(' ');

describe('K2 rettes til en dag etter K3 (MM-U63, OV-U120, #2509)', () => {
  it('lesningen av varslene i vederlaget har K3 som varselet for P1, ikke K2 (G-1 i BF-52)', () => {
    const { s, k2, k3 } = medEldreKrav();
    rett(s, k2, '2026-09-29');
    nyVersjon(s);
    const forPosten = varsleneIVederlaget(s.u()).filter((v) => v.kravpost !== undefined);
    expect(forPosten.map((v) => [v.id, v.hjemmel, v.gitt])).toEqual([[k3, '34.4', 'kravet']]);
  });

  it('er K3 varselet for P1 i visningen, med datoen som gjelder', () => {
    const { s, k2, k3 } = medEldreKrav();
    rett(s, k2, '2026-09-29');
    nyVersjon(s);
    const etter = s.u();
    expect(varseleneIEldreKrav(sakenNaa(etter))).toEqual([
      expect.objectContaining({
        dokument: dokumentet(etter, k3),
        sendt: '2026-09-28',
      }),
    ]);
  });

  it('er K3 varselet for P1 i brevet med den neste versjonen', () => {
    const { s, k2, k3 } = medEldreKrav();
    rett(s, k2, '2026-09-29');
    const u = s.u();
    expect(nyVersjon(s)).toContain(varsletI('28. september 2026'));
    expect(varseleneIEldreKrav(sakenNaa(s.u())).map((v) => v.dokument)).toEqual([
      dokumentet(u, k3),
    ]);
  });

  it('kontrollsak: uten rettingen er K2 varselet', () => {
    const { s, k2 } = medEldreKrav();
    const u = s.u();
    expect(nyVersjon(s)).toContain(varsletI('26. september 2026'));
    expect(varseleneIEldreKrav(sakenNaa(s.u())).map((v) => v.dokument)).toEqual([
      dokumentet(u, k2),
    ]);
  });

  it('kontrollsak: rettes K3 i stedet til en dag etter K2, er K2 fortsatt varselet', () => {
    const { s, k2, k3 } = medEldreKrav();
    rett(s, k3, '2026-09-29');
    expect(nyVersjon(s)).toContain(varsletI('26. september 2026'));
    const u = s.u();
    expect(varseleneIEldreKrav(sakenNaa(u)).map((v) => v.dokument)).toEqual([dokumentet(u, k2)]);
  });
});

describe('visningen viser datoen som gjelder for det eldre kravet (A4 i #2509, D-15 og U-15 i BF-49)', () => {
  it('rettes det eldre kravet selv, vises den nye datoen', () => {
    const { s, k2 } = medEldreKrav();
    const retting = rett(s, k2, '2026-09-27');
    nyVersjon(s);
    const u = s.u();
    expect(varseleneIEldreKrav(sakenNaa(u))).toEqual([
      expect.objectContaining({
        dokument: dokumentet(u, k2),
        sendt: '2026-09-27',
        rettetIDokument: retting.event_id,
      }),
    ]);
  });
});

describe('et eldre krav rettet til en dag etter kravversjonen som ellers er varselet (A1 og A2 i #2509)', () => {
  /** K1 i rekken til fast sum, K2 utenfor rekken som regningsarbeid, og K4 lagt til 1. oktober. */
  function medK4() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud', 50000)));
    const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    const k4 = kravet(s.send('TE', lagtTil('2026-10-01', P1('regningsarbeid'))));
    expect(s.u().spor.vederlag.gjeldendeKrav?.id, 'Forutsetning: K4 er gjeldende').toBe(k4);
    return { s, k2 };
  }

  it('står K2 fortsatt utenfor rekken, saken er forstått, og K2 er ikke varselet (OV-U120 vilkår 5)', () => {
    const { s, k2 } = medK4();
    rett(s, k2, '2026-10-02');
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.vederlag.kravUtenforRekken.map((k) => k.id)).toEqual([k2]);
    expect(varseleneIEldreKrav(sakenNaa(u))).toEqual([]);
  });

  it('kontrollsak: uten rettingen er K2 varselet for P1 i K4', () => {
    const { s, k2 } = medK4();
    const u = s.u();
    expect(varseleneIEldreKrav(sakenNaa(u)).map((v) => v.dokument)).toEqual([dokumentet(u, k2)]);
  });
});

describe('vilkår 4 i OV-U120 leser datoen som gjelder for kravversjonene i rekken (MM-U63, A2 i #2509)', () => {
  /** K1 26.09, K2 28.09 og K4 30.09 i rekken og K3 29.09 utenfor, alle med P1 som regningsarbeid. */
  function medRekken(k2 = P1('regningsarbeid')) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const k1 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    s.send('TE', lagtTil('2026-09-28', k2));
    s.send('TE', lagtTil('2026-09-30', P1('regningsarbeid')));
    s.send('TE', lagtTil('2026-09-29', P1('regningsarbeid')));
    expect(
      s.u().spor.vederlag.kravUtenforRekken,
      'Forutsetning: K3 står utenfor rekken'
    ).toHaveLength(1);
    return { s, k1 };
  }
  const k3 = (s: Sak) => s.u().spor.vederlag.kravUtenforRekken[0]!.dokument;

  it('rettes K1 til en dag etter K3, er K3 ikke varselet, for K2 hadde P1 før K3 ble sendt', () => {
    const { s, k1 } = medRekken();
    rett(s, k1, '2026-09-30');
    expect(s.u().begrensninger).toEqual([]);
    expect(varseleneIEldreKrav(sakenNaa(s.u()))).toEqual([]);
  });

  it('kontrollsak: har K2 P1 til fast sum, er K3 varselet for P1 i K1 etter rettingen', () => {
    const { s, k1 } = medRekken(P1('tilbud', 50000));
    rett(s, k1, '2026-09-30');
    expect(varseleneIEldreKrav(sakenNaa(s.u())).map((v) => v.dokument)).toEqual([k3(s)]);
  });

  it('rettes K3 til en dag før K1, er K3 varselet for P1, og K1 står ikke også som varselet (G-1 i BF-52)', () => {
    const { s } = medRekken();
    const k3krav = s.u().spor.vederlag.kravUtenforRekken[0]!.id;
    rett(s, k3krav, '2026-09-25');
    const varslene = varsleneIVederlaget(s.u()).filter((v) => v.kravpost !== undefined);
    expect(varslene.map((v) => [v.id, v.sendt])).toEqual([[k3krav, '2026-09-25']]);
  });

  it('kontrollsak: uten rettingen er K3 heller ikke varselet', () => {
    const { s } = medRekken();
    expect(varseleneIEldreKrav(sakenNaa(s.u()))).toEqual([]);
  });
});

describe('hva som var gjeldende, leser datoen som gjaldt den dagen kravet ble sendt (A1 i #2509, OV-U123 punkt 17, OV-U98, OV-U104)', () => {
  /** P1 som regningsarbeid, der TE sier at kravet er varselet. */
  const medValg = { ...P1('regningsarbeid'), varsel: { art: 'kravet' } };
  /** K1 lagt til 30.09 til fast sum og K2 26.09 som regningsarbeid; rettingen sendes 5. oktober. */
  function medRettingen(dato: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud', 50000)));
    const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    rett(s, k2, dato);
    return s;
  }

  it('rettes K2 samme dag som K4 sendes, til den dagen, er K2 ikke sendt før K4, og K4 kan si at kravet er varselet', () => {
    const s = medRettingen('2026-10-05');
    expect(s.avvisning('TE', lagtTil('2026-10-05', medValg))).toBeNull();
    s.send('TE', lagtTil('2026-10-05', medValg));
    expect(s.u().begrensninger).toEqual([]);
  });

  it('kontrollsak: rettes K2 til dagen før, er K2 sendt før K4, og varselvalget avvises', () => {
    const s = medRettingen('2026-10-04');
    expect(s.avvisning('TE', lagtTil('2026-10-05', medValg))).toMatchObject({
      regel: 'KRAVPOSTVARSELET',
      melding: expect.stringContaining('hadde oppgjørsformen i en tidligere kravversjon'),
    });
  });

  it('kontrollsak fra #2517: en retting sendt etter dagen K4 ble sendt, regnes ikke med, og varselvalget avvises', () => {
    const s = medRettingen('2026-10-02');
    expect(s.avvisning('TE', lagtTil('2026-10-01', medValg))).toMatchObject({
      regel: 'KRAVPOSTVARSELET',
      melding: expect.stringContaining('hadde oppgjørsformen i en tidligere kravversjon'),
    });
  });
});

/**
 * Byggherrens påberopelse av at varselet for P1 kom for sent, når en retting gjør et annet eldre
 * krav til varselet (MM-U64, VS-U96 punkt 37). Forløpet bruker prefikset `krav_irreg`:
 * kravet fra løsningen 24.09 (steg 1) har P1 som regningsarbeid, og steg n skrives 23.09 + n dager.
 */
describe('byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6)', () => {
  const regningsarbeid = (h: Data = {}): Handling => ({
    handling: 'krav',
    spor: 'vederlag',
    kravposter: [{ post: 'P1', oppgjoersform: 'regningsarbeid' }],
    ...h,
  });
  const k2 = regningsarbeid({ sendt: '2026-09-20', navn: 'K2' });
  const k3 = regningsarbeid({ sendt: '2026-09-21', navn: 'K3' });
  const forSent = (h: Data = {}): Handling => ({
    handling: 'brev',
    svar: [{ spor: 'vederlag', kravposter: [{ post: 'P1', varslet_i_tide: false }] }],
    ...h,
  });
  const retting = (gjelder: string, dato: string): Handling => ({
    handling: 'retting',
    gjelder,
    dato,
  });

  /** Byggherrens nye svar, som igjen sier at varselet for P1 kom for sent. */
  const nyttSvar: Handling = {
    handling: 'revisjon',
    spor: 'vederlag',
    kravposter: [{ post: 'P1', varslet_i_tide: false }],
  };

  let sisteTekst = '';
  /** Saken etter stegene. Hvert steg må godtas. Teksten i det nye svaret står i `sisteTekst`. */
  async function saken(steg: Handling[]): Promise<Utledning> {
    const bane = minnebane();
    const k = await kjoer(
      { id: 'eldre-krav-retting', rader: [], start: 'krav_irreg', steg: [], kontroller: [] },
      bane,
      { valg: { klokke: dagklokke() } }
    );
    for (const [i, h] of steg.entries()) {
      const utfall = await k.send(h);
      expect(utfall?.godtatt ? null : utfall?.avvisning, `steg ${i + 1} godtas`).toBeNull();
      if (utfall?.godtatt && h === nyttSvar) sisteTekst = laast(utfall.hendelser.at(-1)!).join(' ');
    }
    const u = utledJournal(await bane.journal(), KJERNE);
    expect(u.begrensninger, 'saken er forstått').toEqual([]);
    return u;
  }
  const staar = (u: Utledning) =>
    standpunkteneTilVarslene(sakenNaa(u)).filter((x) => x.hjemmel === '34.4' && !x.iTide);
  const uavklarte = (u: Utledning, dag: string | null = null) =>
    uavklarteInnsigelser(sakenPaaDagen(u, dag), 'vederlag');
  const maaTaStilling = (u: Utledning) => {
    expect(staar(u)).toEqual([]);
    expect(uavklarte(u)).toHaveLength(1);
  };
  const varselet = (u: Utledning) => varslerIEldreKrav(sakenNaa(u)).map((v) => v.dokument);
  const brevetMed = (u: Utledning, i: number) => u.spor.vederlag.kravUtenforRekken[i]!.dokument;

  it('innsigelsen etter K2 må byggherren ta stilling til når K2 rettes til en dag etter K3', async () => {
    const u = await saken([regningsarbeid(), k2, forSent(), k3, retting('K2', '2026-09-22')]);
    expect(varselet(u), 'Forutsetning: K3 er varselet etter rettingen').toEqual([brevetMed(u, 1)]);
    maaTaStilling(u);
  });

  it('sier byggherren at innsigelsen etter K2 gjelder K3, viser svaret til den (VS-U137 punkt 11)', async () => {
    await saken([regningsarbeid(), k2, forSent(), k3, retting('K2', '2026-09-22'), nyttSvar]);
    expect(sisteTekst).toContain('jf. innsigelsen');
  });

  it('sier byggherren at innsigelsen før K2 ble lagt til, gjelder K3, viser svaret til den (VS-U137 punkt 11)', async () => {
    await saken([regningsarbeid(), forSent(), k2, k3, retting('K2', '2026-09-22'), nyttSvar]);
    expect(sisteTekst).toContain('jf. innsigelsen');
  });

  it('innsigelsen før K2 ble lagt til, må byggherren ta stilling til når K3 er varselet', async () => {
    const u = await saken([regningsarbeid(), forSent(), k2, k3, retting('K2', '2026-09-22')]);
    maaTaStilling(u);
  });

  it('kontrollsak: rettes K2 og K3 til en dag etter kravet, står påberopelsen før dem igjen mot kravet', async () => {
    const u = await saken([
      regningsarbeid(),
      forSent(),
      k2,
      k3,
      retting('K2', '2026-09-25'),
      retting('K3', '2026-09-25'),
    ]);
    expect(varselet(u)).toEqual([]);
    expect(staar(u)).toHaveLength(1);
  });

  it('et svar som legges til, sendt før rettingene, leser påberopelsen før K2 uten dem (A3 i #2509)', async () => {
    const u = await saken([
      regningsarbeid(),
      forSent(),
      k2,
      k3,
      retting('K2', '2026-09-25'),
      retting('K3', '2026-09-25'),
    ]);
    expect(
      standpunkteneTilVarslene(sakenPaaDagen(u, '2026-09-27')).filter(
        (x) => x.hjemmel === '34.4' && !x.iTide
      )
    ).toEqual([]);
    expect(uavklarte(u, '2026-09-27')).toHaveLength(1);
    expect(
      standpunkteneTilVarslene(sakenPaaDagen(u, '2026-09-29')).filter(
        (x) => x.hjemmel === '34.4' && !x.iTide
      ),
      'kontrollsak: sendt samme dag som den siste rettingen'
    ).toHaveLength(1);
  });

  it('innsigelsen før K2 må byggherren ta stilling til, også når et senere krav viser til et varsel for P1', async () => {
    const v: Handling = {
      handling: 'varsel',
      spor: 'vederlag',
      hjemmel: '34.4',
      sendt: '2026-09-18',
      navn: 'V',
    };
    const k5 = {
      handling: 'krav',
      spor: 'vederlag',
      kravposter: [{ post: 'P1', oppgjoersform: 'regningsarbeid', varsel: 'V' }],
      sendt: '2026-09-19',
    } satisfies Handling;
    const u = await saken([regningsarbeid(), forSent(), k2, k3, v, k5]);
    expect(varselet(u), 'Forutsetning: med K5 er ikke noe eldre krav varselet').toEqual([]);
    maaTaStilling(u);
    maaTaStilling(await saken([regningsarbeid(), forSent(), k2, k3, v]));
  });

  // k2 rettes 26.09. Svaret lagt til står etter rettingen i saken, og k3 legges til etter svaret.
  it('innsigelsen i et svar lagt til, sendt dagen før rettingen, sto mot K2 (OV-U98), og byggherren må ta stilling når K3 er varselet', async () => {
    const u = await saken([
      regningsarbeid(),
      k2,
      retting('K2', '2026-09-22'),
      forSent({ sendt: '2026-09-25' }),
      k3,
    ]);
    maaTaStilling(u);
  });

  it('kontrollsak: et svar lagt til, sendt samme dag som rettingen, regner den med (OV-U104), og byggherren må ta stilling når K3 er varselet', async () => {
    const u = await saken([
      regningsarbeid(),
      k2,
      retting('K2', '2026-09-22'),
      forSent({ sendt: '2026-09-26' }),
      k3,
    ]);
    maaTaStilling(u);
  });

  it('kontrollsak: et svar fra løsningen etter rettingen regner den med etter rekkefølgen i saken', async () => {
    const u = await saken([regningsarbeid(), k2, retting('K2', '2026-09-22'), forSent(), k3]);
    maaTaStilling(u);
  });
});

/**
 * Et krav fra løsningen sendt samme dag som en retting av et eldre krav til den dagen (OV-U104,
 * A1 i #2509). K1 lagt til 30.09 har P1 til fast sum, K2 lagt til 26.09 har P1 som regningsarbeid,
 * og rettingen og den nye kravversjonen sendes 5. oktober.
 */
describe('et krav fra løsningen samme dag som rettingen av et eldre krav til den dagen (OV-U104, A1 i #2509)', () => {
  function kravetSammeDag(dato: string) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', P1('tilbud', 50000)));
    const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
    s.send('TE', { type: 'retting', gjelder: k2, dato }, true);
    const tekst = nyVersjon(s);
    expect(s.u().begrensninger).toEqual([]);
    return { tekst, u: s.u() };
  }

  it('er K2 rettet til dagen kravet sendes, er kravet selv varselet i brevet og i saken', () => {
    const { tekst, u } = kravetSammeDag('2026-10-05');
    expect(tekst).toContain(
      'Totalentreprenøren varsler at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4).'
    );
    expect(varseleneIEldreKrav(sakenNaa(u))).toEqual([]);
  });

  it('kontrollsak: er K2 rettet til dagen før, er varselet gitt i K2', () => {
    const { tekst, u } = kravetSammeDag('2026-10-04');
    // LV-U92: omtalen av K2 har datoen den er rettet til.
    expect(tekst).toContain(varsletI('4. oktober 2026'));
    expect(varseleneIEldreKrav(sakenNaa(u))).toHaveLength(1);
  });

  it('kontrollsak: med et varselvalg for P1 godtas kravet samme dag, og avvises når K2 er rettet til dagen før', () => {
    const medValg = {
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [{ ...P1('regningsarbeid'), varsel: { art: 'kravet' } }] },
    };
    for (const [dato, regel] of [
      ['2026-10-05', null],
      ['2026-10-04', 'KRAVPOSTVARSELET'],
    ] as const) {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('TE', lagtTil('2026-09-30', P1('tilbud', 50000)));
      const k2 = kravet(s.send('TE', lagtTil('2026-09-26', P1('regningsarbeid'))));
      s.send('TE', { type: 'retting', gjelder: k2, dato }, true);
      expect(s.avvist('TE', medValg), dato).toBe(regel);
    }
  });
});
