import { liste, PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { kalenderdag } from '#kjerne/format/leser.ts';
import { dager, KORRESPONDANSETYPEN } from '#kjerne/frosset/tekst.ts';
import type { Part, Sendemaate, Spor, Vederlagsvarselhjemmel } from '#kjerne/typer.ts';
import type { Brevet, Brevref, Registreringen, Rettingen } from '../lesing';
import { avsendereI } from '../avsendere';
import { FORHOLDET } from './forholdet';
import { KORRESPONDANSEN, LEGG_TIL, PUNKTART } from './korrespondansen';
import { brevref, detGodtatte, partene } from './felles';
import { SKJEMA, VARSELTITLENE_I_TRAADEN } from './svaret';
import type { Traaddel } from '../dokumentlista';
import {
  dagensDato,
  dagerIgjen,
  dato,
  kalenderdager,
  kl,
  kortDato,
  kortDatoMedAar,
  haerdet,
} from './format';

/** Ett ledd i datolinja: tekst, «gjeldende …» med vekt, eller en lenke til et brev eller endringsordren. */
export type Ledd =
  | { tekst: string; sterk?: boolean }
  | { brev: Brevref }
  | { endringsordren: true };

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
      ? `${stor(PARTEN[b.lagtTilAv])} la til et dokument ${dato(b.registrert)}.`
      : b.art === 'innlegg'
        ? `${stor(PARTEN[b.avsender])} har sendt et innlegg ${dato(b.registrert)}.`
        : `${stor(PARTEN[b.avsender])} sendte siste brev ${dato(b.registrert)}.`,
  /** Avsenderen for skjermleseren, som ser ringen uten tekst (oppdragsgiver 13.11). */
  fra: (parter: readonly Part[]) => ` fra ${partene(parter)}`,
  /**
   * Etter avsenderen for skjermleseren når raden har dobbel ring, med ordene i datolinja: «godkjent»,
   * «svaret godtatt», og «enig» for forholdet (språkfila, «Datolinja i brevtråden», #3086).
   */
  enighet: (ord: readonly string[]) => `, ${ord.join(' og ')}`,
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
  /** Vedleggene i en lukket rad (system.md, «Brevtråden, versjon 3»). */
  antallVedlegg: (n: number) => `${n} vedlegg`,
  /** Stanset levering står i den lukkede raden, der filnavnene ikke står (LV-U16). */
  vedleggStanset: (n: number, antall: number) =>
    `Leveringen av ${n} av ${antall} vedlegg til Catenda er stanset`,
  /** Et vedlegg som ikke er bekreftet levert, sier det også i den lukkede raden (U-5 i BF-44). */
  vedleggIkkeBekreftet: (n: number, antall: number) =>
    `${n} av ${antall} vedlegg er ikke bekreftet levert til Catenda ennå`,
  /** Foran filnavnet når søket treffer et vedlegg i en lukket rad. */
  vedleggstreff: 'Vedlegg: ',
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
  knappenavn: (tekst: string, b: Pick<Brevet, 'nummer'>, hva: string) =>
    `${tekst}: ${b.nummer === null ? hva : `brev ${b.nummer}, ${hva}`}`,
  dokumentasjon: 'Dokumentasjon',
  /** Navnet på lista over vedleggene som ikke er levert, i det åpne brevet (U-5 i BF-44). */
  vedleggIkkeLevert: 'Vedlegg som ikke er levert til Catenda',
  /** Brevet slik det ble sendt, i høyre kolonne og i raden under 1181 px (U-16). */
  brevet: 'Brevet',
  paaberopelsen: 'Totalentreprenørens påberopelse',
  lastNed: 'Last ned brevet som PDF',
  utenPdf: 'PDF er ikke tilgjengelig i demonstrasjonen.',
  feilPdf: 'Kunne ikke laste ned brevet. Prøv igjen.',
  fullskjerm: 'Vis i fullskjerm',
  avslutt: 'Avslutt fullskjerm',
  feilSkjerm: 'Kunne ikke endre fullskjermvisningen.',
  brevetSomSendt: (b: Pick<Brevet, 'nummer'>) =>
    b.nummer === null ? 'Brevet slik det ble sendt' : `Brev ${b.nummer} slik det ble sendt`,
});

/**
 * Datolinja for brevets del i ett spor, med ordene i språkfila («Datolinja i brevtråden»):
 * tilstanden kjernen gir (`brevtraaden`), og hvordan brevet henger sammen med de andre. Ved
 * sammenfall sier linja hva svaret gjør, også etter at enigheten har mistet virkningen, fordi
 * brevet betyr det det sa da (MM-U50). Ved en aksept sier den «godtar svaret i» og «svaret
 * godtatt i», og «avslaget» når svaret avslår (KA-U1, #2582, #3622). «Venter på svar» står når kjernen sier at kravet venter på svar etter sporets
 * betegnelse (MM-U30, #3084).
 */
function relasjonene(d: Traaddel, ref: (id: string) => Brevref | undefined): Ledd[][] {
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
    const iEndringsordren: Ledd[] = d.besvartIEndringsordren
      ? [{ tekst: 'besvart i ' }, { endringsordren: true }]
      : [];
    // Endringsordren er det siste svaret. Det partene ble enige om før den, står foran (MM-U50).
    const iBrevet: Ledd[] =
      svaret.length && (d.sammenfall || !iEndringsordren.length)
        ? [{ tekst: d.sammenfall ? godkjentI : 'besvart i ' }, ...svaret]
        : [];
    const hva: Ledd[] = [
      ...iBrevet,
      ...(iBrevet.length && iEndringsordren.length ? [{ tekst: ', ' }] : []),
      ...iEndringsordren,
    ];
    if (d.tilstand === 'gjeldende_krav')
      ut.push([
        { tekst: gjeldende, sterk: true },
        ...(hva.length
          ? [{ tekst: ', ' }, ...hva]
          : d.venterPaaSvar
            ? [{ tekst: ', venter på svar' }]
            : []),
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
  if (godtatt.length) ut.push([{ tekst: `${detGodtatte(!!d.avslag)} godtatt i ` }, ...godtatt]);
  const svaret = til(d.godtar);
  if (svaret.length) ut.push([{ tekst: `godtar ${detGodtatte(!!d.avslag)} i ` }, ...svaret]);
  const nyere = til(d.oppdatertI);
  if (nyere.length) ut.push([{ tekst: 'oppdatert i ' }, ...nyere]);
  return ut;
}

const sendedagen = (sendt: string | null) => (sendt === null ? null : kalenderdag(sendt));

const hva = (b: Pick<Brevet, 'art' | 'avsender' | 'beskrivelse' | 'brevtittel' | 'traadtittel'>) =>
  b.art === 'registrert'
    ? b.beskrivelse || FORHOLDET.registrertTittel(b.avsender)
    : (b.traadtittel ?? b.brevtittel ?? 'Brev');

/**
 * Tittelen i tråden. En ny kravversjon med samme tittel som kravet den følger opp, heter
 * «Oppdatert krav om …» (#3088), og en ny påberopelse «Oppdatert påberopelse» (#3096). Brevet selv
 * beholder tittelen det ble sendt med (MM-U50).
 */
const traadtittel = (
  b: Pick<Brevet, 'art' | 'avsender' | 'beskrivelse' | 'brevtittel' | 'traadtittel' | 'forhold'>,
  eldre: readonly (
    | Pick<Brevet, 'art' | 'avsender' | 'beskrivelse' | 'brevtittel' | 'traadtittel'>
    | undefined
  )[] = []
) => {
  const tittel = hva(b);
  if (b.art !== 'krav' || !eldre.some((e) => e && hva(e) === tittel)) return tittel;
  return b.forhold === null
    ? `Oppdatert ${tittel.charAt(0).toLowerCase()}${tittel.slice(1)}`
    : 'Oppdatert påberopelse';
};

export const TRAADEN = {
  ...TEKSTENE,
  /**
   * Leddene i datolinja etter datoen. På siden for et spor står bare sporets del. I tråden for hele
   * saken står delene for hvert spor etter hverandre, uten navnet på sporet (MM-U10, oppdragsgiver
   * 30.11 i #2560).
   */
  datolinja: (
    deler: readonly Traaddel[],
    spor: Spor,
    ref: (id: string) => Brevref | undefined
  ): Ledd[][] =>
    (spor === 'forhold' ? deler : deler.filter((d) => d.spor === spor)).flatMap((d) =>
      relasjonene(d, ref)
    ),

  /**
   * Leddet for varslene et brev med krav også gir, med navnene fra titlene i tråden: «med varsel om
   * regningsarbeid» (#3109).
   */
  medVarsel: (hjemler: readonly Vederlagsvarselhjemmel[]): Ledd[][] =>
    hjemler.length
      ? [
          [
            {
              tekst: `med ${liste(
                [...new Set(hjemler)].map(
                  (h) =>
                    VARSELTITLENE_I_TRAADEN[h].charAt(0).toLowerCase() +
                    VARSELTITLENE_I_TRAADEN[h].slice(1)
                )
              )}`,
            },
          ],
        ]
      : [],

  /** Leddet for et innlegg, med brevet det viser til (MM-U47 punkt 2). */
  innlegget: (til: Brevref | undefined): Ledd[] =>
    til ? [{ tekst: 'innlegg, viser til ' }, { brev: til }] : [{ tekst: 'innlegg' }],

  hva,
  traadtittel,

  /**
   * Henvisningen til et brev i datolinja. Korrespondanse uten nummer står med typen og dagen den
   * ble sendt, og med tittelen når en annen som ikke er erstattet, har samme type og dag (system.md,
   * «Brevtråden, versjon 3»). Brevteksten omtaler den etter LV-U42.
   */
  kortref: (b: Brevref, alle: readonly Brevet[]) => {
    const r = b.nummer === null ? alle.find((x) => x.id === b.id) : undefined;
    if (!r?.korrespondansetype) return brevref(b);
    // «brev av 11. okt.», så dagen ikke leses som et brevnummer (oppdragsgiver 13.12 i #2932).
    const type =
      KORRESPONDANSETYPEN[r.korrespondansetype].ubestemt +
      (r.korrespondansetype === 'brev' ? ' av' : '');
    const dag = sendedagen(r.sendt);
    if (!dag) return `${type} lagt til ${kortDato(r.registrert)}`;
    const flere = alle.some(
      (x) =>
        x.id !== r.id &&
        x.nummer === null &&
        !x.rettetAv &&
        !x.ikkeISaken &&
        x.korrespondansetype === r.korrespondansetype &&
        kortDato(sendedagen(x.sendt) ?? x.registrert) === kortDato(dag)
    );
    return `${type} ${kortDato(dag)}${flere ? ` «${hva(r)}»` : ''}`;
  },
};

/**
 * Leveringen av et brev sendt herfra til Catenda, i kvitteringen og ved et stanset brev i tråden (U-4 og D-3 i
 * BF-01, LV-U16). Veiledningen står ved hvert stanset brev (LV-U94). I kvitteringen leser avsenderen
 * den og får «du»; i tråden leser begge parter den og får avsenderen.
 */
export const LEVERINGEN = haerdet({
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

const DAG = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', timeZone: 'Europe/Oslo' });
const MAANED = new Intl.DateTimeFormat('nb-NO', {
  month: 'numeric',
  year: 'numeric',
  timeZone: 'Europe/Oslo',
});

/** Sendemåten med ordene i skjemaet (OV-U79), med liten forbokstav. */
const sendemaaten = (s: Sendemaate) => {
  const tekst = KORRESPONDANSEN.sendemaater.find((x) => x.verdi === s)!.tekst;
  return tekst.charAt(0).toLowerCase() + tekst.slice(1);
};

/** Sidene som har lagt til, totalentreprenøren først. */
const sidene = (r: readonly Registreringen[]) =>
  (['TE', 'BH'] as const).filter((side) => r.some((x) => x.lagtTilAv === side));
const hvem = (r: readonly Registreringen[]) =>
  sidene(r).length > 1 ? 'begge sider' : PARTEN[sidene(r)[0]!];
const unike = <T>(verdier: T[]) => [...new Set(verdier)];
const og = (ledd: string[]) =>
  ledd.length > 1 ? `${ledd.slice(0, -1).join(', ')} og ${ledd.at(-1)}` : (ledd[0] ?? '');

/** Det registreringen oppga om sendingen: dagen og sendemåten, eller `null` uten sendedato. */
const oppgitt = (x: Registreringen) =>
  x.sendt ? `${dato(x.sendt)}${x.sendemaate ? ` ${sendemaaten(x.sendemaate)}` : ''}` : null;

/**
 * Registrert korrespondanse som lukket rad i tråden, og registreringene i høyre kolonne (U-16 i
 * BF-49, prototypen `brevtraaden-registrert.html` versjon 5).
 */
export const REGISTRERT = haerdet({
  /** Dagen korrespondansen ble lagt til, eller spennet når registreringene har flere dager. */
  dagene: (r: readonly Registreringen[]) => {
    const tidene = r.map((x) => x.registrert).sort();
    const [foerst, sist] = [tidene[0]!, tidene.at(-1)!];
    if (kortDatoMedAar(foerst) === kortDatoMedAar(sist)) return kortDatoMedAar(sist);
    const sammeMaaned = MAANED.format(new Date(foerst)) === MAANED.format(new Date(sist));
    return `${sammeMaaned ? DAG.format(new Date(foerst)) : kortDato(foerst)}–${kortDatoMedAar(sist)}`;
  },
  /** Hvem som la til, eller antallet når en side har flere registreringer. */
  lagtTilAv: (r: readonly Registreringen[]) =>
    r.length > sidene(r).length ? `${r.length} registreringer fra ${hvem(r)}` : `av ${hvem(r)}`,
  /**
   * Hva partene har sagt i dokumentet: «Varsel og svar» (OV-U150 punkt 2), og «Dokumentasjon» når det
   * ikke er noe av det kontrakten nevner.
   */
  merket: (r: readonly Registreringen[]) => {
    const arter = unike(r.flatMap((x) => x.punkter.map((p) => p.art))).filter((a) => a !== 'annet');
    const navn = og(arter.map((a) => PUNKTART[a].toLowerCase()));
    return navn ? stor(navn) : TEKSTENE.dokumentasjon;
  },
  /** Typen og avsenderen i linja under tittelen: «møtereferat fra totalentreprenøren». */
  typen: (b: Pick<Brevet, 'korrespondansetype' | 'avsender' | 'punkter'>) =>
    `${b.korrespondansetype ? KORRESPONDANSETYPEN[b.korrespondansetype].ubestemt : 'dokument'} fra ${partene(avsendereI(b))}`,
  /**
   * Sendingen i raden: `felles` når hver registrering oppga samme dag, og `avvik` når de oppga ulikt
   * eller ikke alle oppga datoen. Da står hver dato med siden som oppga den (OV-U132, OV-U123
   * punkt 11).
   */
  sendt: (r: readonly Registreringen[]): { felles: string; avvik: string } => {
    const med = r.filter((x) => x.sendt);
    const dagene = unike(med.map((x) => x.sendt!));
    // Sendemåten oppgis bare for et brev (OV-U79), så en registrering uten er ikke et avvik.
    const maatene = unike(med.flatMap((x) => x.sendemaate ?? []));
    const alleMedMaate = med.every((x) => x.sendemaate);
    if (!med.length) return { felles: '', avvik: '' };
    if (med.length < r.length || dagene.length > 1)
      return {
        felles: '',
        avvik: `Sendt ${sidene(med)
          .map(
            (side) =>
              `${og(
                unike(med.filter((x) => x.lagtTilAv === side).map((x) => x.sendt!))
                  .sort()
                  .map(dato)
              )} ifølge ${PARTEN[side]}`
          )
          .join(', ')}`,
      };
    if (maatene.length > 1)
      return { felles: `sendt ${dato(dagene[0]!)}`, avvik: 'Ulik sendemåte oppgitt' };
    return {
      felles: `sendt ${dato(dagene[0]!)}${maatene[0] && alleMedMaate ? ` ${sendemaaten(maatene[0])}` : ''}`,
      avvik: '',
    };
  },
  retter: (r: Rettingen) => `Retter registreringen fra ${kortDatoMedAar(r.registrert)}`,
  retterLang: (r: Rettingen) => `Retter registreringen fra ${dato(r.registrert)}`,
  erstattet: (r: Rettingen) => `Erstattet av registreringen fra ${kortDatoMedAar(r.registrert)}`,

  /** Dokumentet er rettet bort av siden som la det til (OV-U150 punkt 2). */
  ikkeISaken: (r: NonNullable<Brevet['ikkeISaken']>) =>
    `Dokumentet hører ikke til saken, ifølge ${PARTEN[r.lagtTilAv]} ${kortDatoMedAar(r.registrert)}`,

  // Høyre kolonne.
  /**
   * Arkhodet: brevnummeret, og telleren, som over 1180 px bare står for skjermleseren
   * (oppdragsgiver 13.12 og 15.12 i #2971, endret i #3088).
   */
  plass: (b: Pick<Brevet, 'nummer'>, n: number, antall: number) => ({
    nummer: b.nummer === null ? 'Dokument lagt til' : `Brev ${b.nummer}`,
    teller: `· ${n} av ${antall}`,
  }),
  forrige: 'Forrige oppføring',
  neste: 'Neste oppføring',
  arket: (tittel: string) => `Registreringene av ${tittel}`,
  /** Navnet på høyre kolonne når den viser korrespondanse lagt til, ikke et brev. */
  kolonnen: 'Dokument lagt til',
  stempel: 'Registrert',
  /** Ved tittelen når registreringene står åpne i raden under 1181 px, som «Lukk brevet» ved et brev. */
  lukk: 'Lukk',
  /** Hvem som la til, og hvem som oppga at det er samme korrespondanse (OV-U134). */
  lagtTil: (r: readonly Registreringen[], sammeOppgittAv: readonly Part[]) =>
    `Lagt til av ${hvem(r)}.` +
    (sammeOppgittAv.length
      ? ` ${sammeOppgittAv.length > 1 ? 'Begge sider' : stor(PARTEN[sammeOppgittAv[0]!])} har oppgitt at det er samme korrespondanse.`
      : ''),
  sendtTittel: 'Sendt',
  /**
   * Radene i «Sendt»: én når hver registrering oppga det samme, ellers én per registrering, med
   * dagen den ble lagt til når siden har flere.
   */
  sendtRadene: (
    r: readonly Registreringen[]
  ): { om: string; rader: { id: string | null; navn: string; verdi: string | null }[] } => {
    const verdiene = unike(r.map(oppgitt));
    if (verdiene.length === 1)
      return {
        om: '',
        rader: [
          {
            id: null,
            navn: verdiene[0] ? `Oppgitt av ${hvem(r)}` : 'Sendedato',
            verdi: verdiene[0]!,
          },
        ],
      };
    const ulikt =
      unike(r.map((x) => x.sendt)).length > 1 ||
      unike(r.flatMap((x) => x.sendemaate ?? [])).length > 1;
    const flere = (side: Part) => r.filter((x) => x.lagtTilAv === side).length > 1;
    return {
      om: !ulikt
        ? ''
        : r.every((x) => x.sendt)
          ? sidene(r).length > 1
            ? 'Sidene har oppgitt ulikt.'
            : 'Registreringene har oppgitt ulikt.'
          : r.length === 2 && sidene(r).length === 2
            ? 'Bare én side har oppgitt datoen.'
            : 'Ikke alle registreringene har sendedato.',
      rader: r.map((x) => ({
        id: x.id,
        navn:
          stor(PARTEN[x.lagtTilAv]) +
          (flere(x.lagtTilAv) ? `, lagt til ${kortDato(x.registrert)}` : ''),
        verdi: oppgitt(x),
      })),
    };
  },
  ikkeOppgitt: 'Ikke oppgitt',
  vedlegg: 'Vedlegg',
  registreringene: 'Registreringene',
  siden: (p: Part) => stor(PARTEN[p]),
  lagtTilDag: (d: string) => `Lagt til ${dato(d)}`,
  ingenVedlegg: 'Ingen vedlegg',
  vedleggeneLagtTilAv: (p: Part) => `Vedlegg lagt til av ${PARTEN[p]}`,
  sagt: 'Hva dokumentet sier',
  rett: 'Rett registreringen',
  rettNavn: (hva: string) => `Rett registreringen: ${hva}`,
  /** Rettingen når dokumentet hører til en annen sak (OV-U150 punkt 2). */
  boert: {
    knapp: 'Hører ikke til saken',
    navn: (hva: string) => `Hører ikke til saken: ${hva}`,
    tittel: 'Hører ikke dokumentet til saken?',
    tekst:
      'Dokumentet blir stående, og begge parter ser at det ikke hører til saken. Du kan ikke angre. Gjelder dokumentet en annen sak, legger du det til der.',
    avbryt: 'Avbryt',
    kvittering: 'Dokumentet er merket. Det hører ikke til saken.',
    feil: 'Dokumentet ble ikke merket.',
  },
  stanset: (n: number, antall: number) =>
    `${n} av ${antall} vedlegg er lagt til her, men ikke levert til Catenda.`,
  utenTekst: 'Løsningen har ikke teksten i dokumentet. Den står i vedleggene.',
});

/** Veiledningen ved kravet og svaret i brevtråden, lik for sporene (#3417). */
export const VEILEDNINGEN = haerdet({
  utsagn: (hva: 'krav' | 'svar', d: string, oppgittAv?: Part) => {
    const n = kalenderdager(d, dagensDato());
    const siden = n < 0 ? '' : n === 0 ? ' (i dag)' : ` (for ${dager(n)} siden)`;
    const navn = hva === 'krav' ? 'Kravet' : 'Svaret';
    return oppgittAv
      ? `${navn} er fra ${dato(d)}${siden} ifølge ${PARTEN[oppgittAv]}.`
      : `${navn} ble sendt ${dato(d)}${siden}.`;
  },
  sentSvar:
    'Mener totalentreprenøren at byggherren svarte for sent, må totalentreprenøren si fra skriftlig uten ugrunnet opphold etter å ha mottatt svaret. Ellers regnes svaret som gitt i tide (punkt 5).',
  innleggOmSvaret: 'Skriv innlegg om svaret',
  innleggOmKravet: 'Svar på kravet i et innlegg',
});
