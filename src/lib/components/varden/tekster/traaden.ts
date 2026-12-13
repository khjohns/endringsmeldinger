import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { kalenderdag } from '#kjerne/format/leser.ts';
import { KORRESPONDANSETYPEN } from '#kjerne/frosset/tekst.ts';
import type { Part, Sendemaate, Spor } from '#kjerne/typer.ts';
import type { Brevet, Brevref, Siden } from '../lesing';
import { FORHOLDET } from './forholdet';
import { KORRESPONDANSEN, LEGG_TIL } from './korrespondansen';
import { brevref } from './felles';
import { SKJEMA } from './svaret';
import type { BrevetISporet } from '#kjerne/utledning/visning.ts';
import { dagerIgjen, dato, kl, haerdet } from './format';

/** Ett ledd i datolinja: tekst, «gjeldende …» med vekt, eller en lenke til et brev. */
export type Ledd = { tekst: string; sterk?: boolean } | { brev: Brevref };

/** Sendemåten for et brev i linja ved korrespondansen, med ordene i skjemaet (OV-U79). */
const sendemaaten = (s: Sendemaate) => {
  const tekst = KORRESPONDANSEN.sendemaater.find((x) => x.verdi === s)!.tekst;
  return tekst.charAt(0).toLowerCase() + tekst.slice(1);
};

/**
 * Brevtråden, felles for sidene for forholdet, vederlaget og fristen (#1898, U-5, U-8 og U-16 i
 * BF-44, prototypen `vederlagsoversikt.html` i oppsett B).
 */
const TEKSTENE = haerdet({
  tittel: (spor: Spor) => (spor === 'forhold' ? 'Brevene i saken' : 'Brevene'),
  rekkefolge: ', nyeste først',
  nummer: (n: number) => `brev ${n}`,
  /** Korrespondanse uten nummer begynner datolinja slik (system.md, «Brevtråden, versjon 2»). */
  lagtTil: 'Lagt til',
  /**
   * Linja under betegnelsen. Et innlegg etter siste brev står med parten og datoen, uten tolkning
   * (D-9 i BF-03, svaret 26.11 i #2435).
   */
  siste: (b: Brevet) =>
    b.art === 'registrert'
      ? `${stor(PARTEN[b.lagtTilAv])} la til korrespondanse ${dato(b.registrert)}.`
      : b.art === 'innlegg'
        ? `${stor(PARTEN[b.avsender])} har sendt et innlegg ${dato(b.registrert)}.`
        : `${stor(PARTEN[b.avsender])} sendte siste brev ${dato(b.registrert)}.`,
  /** Avsenderen for skjermleseren, som ser ringen uten tekst (oppdragsgiver 13.11). */
  fra: (part: Part) => ` fra ${PARTEN[part]}`,
  // Samme tekst som ved brevet i skjemaene, med én kilde (#1909).
  les: SKJEMA.lesBrevetHer,
  lukk: SKJEMA.lukkBrevet,
  ulest: 'ulest',
  antallUleste: (n: number) => `${n} ulest`,
  finn: 'Finn i brevene',
  forrigeTreff: 'Forrige treff',
  nesteTreff: 'Neste treff',
  lukkSoek: 'Lukk søket',
  treff: (n: number, totalt: number) => (totalt ? `${n} av ${totalt}` : 'Ingen treff'),
  tilbake: (n: number) => `Tilbake til brev ${n}`,
  hopp: (n: number) => `Brev ${n} vises til høyre`,
  lesefeil: 'Lesestatusen kunne ikke lagres.',
  proevIgjen: 'Prøv igjen',
  /**
   * Akseptfristen over handlingene ved byggherrens svar, med dagene som er igjen (U-11, U-16,
   * HF-U23 punkt 4, språkfila «Navigasjonen i brevtråden»).
   */
  akseptfrist: (frist: string, iDag?: string) =>
    `Akseptfrist ${dato(frist)}${dagerIgjen(frist, iDag)}`,
  /** Sporet først i datolinja for et brev med flere spor (MM-U10, system.md «Brevtråden, versjon 2»). */
  sporet: { forhold: 'Forholdet', vederlag: 'Vederlaget', frist: 'Fristen' } as Record<
    Spor,
    string
  >,
  /**
   * Ved filen når vedlegget ikke er bekreftet levert til Catenda (U-5 i BF-44), eller når leveringen
   * er stanset (LV-U16). Et levert vedlegg har ingen tekst, som i prototypen `vederlagsoversikt.html`.
   */
  vedleggetIkkeLevert: (stanset: boolean) =>
    stanset ? `${LEVERINGEN.stanset}.` : LEVERINGEN.ikkeBekreftet,
  /** Resten av vedleggene i en lukket rad. */
  flereVedlegg: (n: number) => `+ ${n} vedlegg`,
  /**
   * Når brevet ble sendt og levert til Catenda, under hodet på brevet (G-5 og U-11 i BF-44,
   * HF-U23 punkt 4). Datoen står i raden, så linja har klokkeslettet, og datoen bare når
   * leveringen kom en annen dag.
   */
  levering: (sendt: string, levert: string | null) =>
    `Sendt ${kl(sendt)}. ` +
    (levert === null
      ? LEVERINGEN.ikkeBekreftet
      : `Levert til Catenda ${dato(levert) === dato(sendt) ? '' : `${dato(levert)} `}${kl(levert)}.`),
  /** Datoen TE oppgir, og avstanden til varselet, uten vurdering av fristen (U-8, MM-U50). */
  klarOver: (d: string, brev: Brevref, dager: number) =>
    `Totalentreprenøren ble klar over forholdet ${dato(d)} ifølge ${brevref(brev)}.` +
    (dager < 0
      ? ''
      : dager === 0
        ? ' Varselet i dette brevet kom samme dag.'
        : ` Varselet i dette brevet kom ${dager} ${dager === 1 ? 'kalenderdag' : 'kalenderdager'} etter.`),
  knappenavn: (tekst: string, b: Pick<Brevet, 'nummer'>, hva: string) =>
    `${tekst}: ${b.nummer === null ? hva : `brev ${b.nummer}, ${hva}`}`,
  dokumentasjon: 'Dokumentasjon',
  /**
   * Linja ved korrespondansen lagt til: typen, avsenderen, datoen og sendemåten parten oppga, og
   * hvem som la den til og når (U-10 i BF-49).
   */
  registrert: (
    b: Pick<
      Brevet,
      'korrespondansetype' | 'sendemaate' | 'avsender' | 'lagtTilAv' | 'sendt' | 'registrert'
    >
  ) => {
    const avsender = b.korrespondansetype
      ? `${stor(KORRESPONDANSETYPEN[b.korrespondansetype].ubestemt)} fra ${PARTEN[b.avsender]}`
      : '';
    const dagen = sendedagen(b.sendt);
    const sendt = dagen ? sendedato(dagen, b.sendemaate) : '';
    const omBrevet = sendt ? (avsender ? `${avsender}, ${sendt}` : stor(sendt)) : avsender;
    return `${omBrevet ? `${omBrevet}. ` : ''}Lagt til av ${PARTEN[b.lagtTilAv]} ${dato(b.registrert)}.`;
  },
  /** OV-U134: hvem som oppga at det er samme korrespondanse. */
  sammeOppgittAv: (p: Part) => `${stor(PARTEN[p])} har oppgitt at det er samme korrespondanse.`,
  /**
   * Linja over sidene i en rad begge sider har lagt til (OV-U132, OV-U134, designvalget i #2922):
   * typen og avsenderen, sendedatoen når sidene oppga samme dag, hvem som la den til og hvem som
   * oppga at det er samme korrespondanse.
   */
  fellesraden: (
    b: Pick<Brevet, 'korrespondansetype' | 'avsender' | 'sammeOppgittAv'>,
    sidene: readonly Siden[]
  ) => {
    const dagen = sammeSendedag(sidene);
    const avsender = b.korrespondansetype
      ? `${stor(KORRESPONDANSETYPEN[b.korrespondansetype].ubestemt)} fra ${PARTEN[b.avsender]}`
      : '';
    const sendt = dagen ? sendedato(dagen.dag, dagen.sendemaate) : '';
    const omBrevet = sendt ? (avsender ? `${avsender}, ${sendt}` : stor(sendt)) : avsender;
    const lagtTil = sidene.length > 1 ? 'begge sider' : PARTEN[sidene[0]?.lagtTilAv ?? b.avsender];
    const oppgitt =
      b.sammeOppgittAv.length > 1
        ? 'begge sider'
        : b.sammeOppgittAv[0] && PARTEN[b.sammeOppgittAv[0]];
    return (
      `${omBrevet ? `${omBrevet}. ` : ''}Lagt til av ${lagtTil}` +
      `${oppgitt ? `, og ${oppgitt} har oppgitt at det er samme korrespondanse` : ''}.`
    );
  },
  /** Overskriften over det én side la til, i en rad begge sider har lagt til. */
  siden: (p: Part) => stor(PARTEN[p]),
  /**
   * Det siden oppga om én registrering: sendedatoen når sidene oppga ulike dager (OV-U123 punkt 11),
   * og når den ble lagt til. Siden står i overskriften over, så linjene sier ikke «ifølge».
   */
  sidensDatoer: (r: Siden['registreringer'][number], sidene: readonly Siden[]) => {
    const dagen = sendedagen(r.sendt);
    return [
      ...(dagen && !sammeSendedag(sidene) ? [stor(sendedato(dagen, r.sendemaate))] : []),
      `Lagt til ${dato(r.registrert)}`,
    ];
  },
  vedleggeneLagtTilAv: (p: Part) => `Vedlegg lagt til av ${PARTEN[p]}`,
  vedlegg: (b: Pick<Brevet, 'nummer'>) =>
    b.nummer === null ? 'Vedlegg' : `Vedlegg til brev ${b.nummer}`,
  /** Brevet slik det ble sendt, i høyre kolonne og i raden under 1181 px (U-16). */
  brevet: 'Brevet',
  paaberopelsen: 'Totalentreprenørens påberopelse',
  plass: (n: number, antall: number) => `Brev ${n} av ${antall}`,
  forrigeBrev: 'Forrige brev',
  nesteBrev: 'Neste brev',
  lastNed: 'Last ned brevet som PDF',
  utenPdf: 'PDF er ikke tilgjengelig i demonstrasjonen.',
  feilPdf: 'Kunne ikke laste ned brevet. Prøv igjen.',
  fullskjerm: 'Vis i fullskjerm',
  avslutt: 'Avslutt fullskjerm',
  feilSkjerm: 'Kunne ikke endre fullskjermvisningen.',
  plassISporet: (nr: number, n: number, antall: number) =>
    `Brev ${nr} · ${n} av ${antall} i sporet`,
  brevetSomSendt: (b: Pick<Brevet, 'nummer'>) =>
    b.nummer === null ? 'Brevet slik det ble sendt' : `Brev ${b.nummer} slik det ble sendt`,
});

/**
 * Datolinja for brevets del i ett spor, med ordene i språkfila («Datolinja i brevtråden»):
 * tilstanden kjernen gir (`brevtraaden`), og hvordan brevet henger sammen med de andre. Ved
 * sammenfall sier linja hva svaret gjør, også etter at enigheten har mistet virkningen, fordi
 * brevet betyr det det sa da (MM-U50). Ved en aksept sier den «godtar svaret i» og «godtatt i»
 * (KA-U1, #2582).
 */
function relasjonene(d: BrevetISporet, ref: (id: string) => Brevref | undefined): Ledd[][] {
  const til = (id: string | null): Ledd[] => {
    const b = id === null ? undefined : ref(id);
    return b ? [{ brev: b }] : [];
  };
  const forhold = d.spor === 'forhold';
  const godkjentI = forhold ? 'byggherren er enig i ' : 'godkjent i ';
  const godkjenner = forhold ? 'enig i påberopelsen i ' : 'godkjenner kravet i ';
  const gjeldende = forhold ? 'gjeldende påberopelse' : 'gjeldende krav';
  const ut: Ledd[][] = [];
  if (d.art === 'krav') {
    const svaret = til(d.besvartI);
    const hva = svaret.length
      ? [{ tekst: d.sammenfall ? godkjentI : 'besvart i ' }, ...svaret]
      : [];
    if (d.tilstand === 'gjeldende_krav')
      ut.push([
        { tekst: gjeldende, sterk: true },
        ...(hva.length ? [{ tekst: ', ' }, ...hva] : [{ tekst: ', venter på svar' }]),
      ]);
    else if (hva.length) ut.push(hva);
  } else if (d.art === 'svar') {
    const kravet = til(d.svarPaa);
    if (d.tilstand === 'gjeldende_svar')
      ut.push([
        { tekst: 'gjeldende svar', sterk: true },
        ...(kravet.length ? [{ tekst: d.sammenfall ? `, ${godkjenner}` : ' på ' }, ...kravet] : []),
      ]);
    else if (kravet.length) ut.push([{ tekst: d.sammenfall ? godkjenner : 'svar på ' }, ...kravet]);
  } else if (d.tilstand === 'gjeldende_varsel')
    ut.push([{ tekst: 'gjeldende varsel', sterk: true }]);
  const godtatt = til(d.godtattI);
  if (godtatt.length) ut.push([{ tekst: 'godtatt i ' }, ...godtatt]);
  const svaret = til(d.godtar);
  if (svaret.length) ut.push([{ tekst: 'godtar svaret i ' }, ...svaret]);
  const nyere = til(d.oppdatertI);
  if (nyere.length) ut.push([{ tekst: 'oppdatert i ' }, ...nyere]);
  return ut;
}

const sendedagen = (sendt: string | null) => (sendt === null ? null : kalenderdag(sendt));

/**
 * Sendedagen og sendemåten når hver registrering som har en sendedag, oppga samme dag og samme
 * sendemåte. `null` ellers, så hver side viser det den oppga (OV-U79, OV-U123 punkt 11).
 */
function sammeSendedag(
  sidene: readonly Siden[]
): { dag: string; sendemaate: Sendemaate | null } | null {
  const medDag = sidene.flatMap((s) => s.registreringer).filter((r) => sendedagen(r.sendt));
  const dagene = new Set(medDag.map((r) => sendedagen(r.sendt)));
  const maatene = new Set(medDag.map((r) => r.sendemaate));
  if (dagene.size !== 1 || maatene.size !== 1) return null;
  return { dag: [...dagene][0]!, sendemaate: [...maatene][0]! };
}

const sendedato = (sendt: string, sendemaate: Sendemaate | null) =>
  `sendt ${dato(sendt)}${sendemaate ? ` ${sendemaaten(sendemaate)}` : ''}`;

export const TRAADEN = {
  ...TEKSTENE,
  /**
   * Leddene i datolinja etter datoen. På siden for et spor står bare sporets del. I tråden for hele
   * saken står delene for hvert spor etter hverandre, uten navnet på sporet (MM-U10, oppdragsgiver
   * 30.11 i #2560).
   */
  datolinja: (
    deler: readonly BrevetISporet[],
    spor: Spor,
    ref: (id: string) => Brevref | undefined
  ): Ledd[][] =>
    (spor === 'forhold' ? deler : deler.filter((d) => d.spor === spor)).flatMap((d) =>
      relasjonene(d, ref)
    ),

  hva: (b: Pick<Brevet, 'art' | 'avsender' | 'beskrivelse' | 'brevtittel' | 'traadtittel'>) =>
    b.art === 'registrert'
      ? b.beskrivelse || FORHOLDET.registrertTittel(b.avsender)
      : (b.traadtittel ?? b.brevtittel ?? 'Brev'),
};

/**
 * Leveringen av et brev sendt herfra til Catenda, i kvitteringen og ved et stanset brev i tråden (U-4 og D-3 i
 * BF-01, LV-U16). Veiledningen står ved hvert stanset brev (LV-U94). I kvitteringen leser avsenderen
 * den og får «du»; i tråden leser begge parter den og får avsenderen.
 */
export const LEVERINGEN = haerdet({
  overskrift: 'Levering til Catenda',
  ikkeBekreftet: 'Ikke bekreftet levert til Catenda ennå.',
  levert: (levert: string) => `Levert til Catenda ${dato(levert)} ${kl(levert)}.`,
  stanset: 'Leveringen til Catenda er stanset',
  ikkeLevert: 'Brevet er sendt herfra, men ikke levert til Catenda.',
  ikkeSperret: 'Ingenting er sperret, og du kan sende flere brev i saken.',
  veiledning: (avsender: Part | null) =>
    'Kontrakten kan ha en frist for brevet. ' +
    (avsender === null
      ? `Send det derfor også på annen måte, og legg det til i saken etterpå med «${LEGG_TIL.tittel}».`
      : `${stor(PARTEN[avsender])} bør derfor også sende det på annen måte, og legge det til i saken etterpå med «${LEGG_TIL.tittel}».`),
});
