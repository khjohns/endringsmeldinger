/**
 * Leseren: radene i `hendelse` i kjernens form, etter formatet i `format.ts`
 * (B-10, #273). Hver rad leses for seg: formen, artene og hvem som kan si hva.
 * Om referansene finnes og peker bakover i samme sak, avgjør utledningen, som
 * ser hele journalen (4.2 i designnotatet).
 *
 * Det er ingen kompatibilitetsleser for Python-radene (B-17): en rad uten
 * `format` er ikke forstått. Det kjernen leser, må være lagret (DM-06). Leseren
 * gjetter ikke på en referanse og går ikke etter plassen i journalen. En rad den
 * ikke forstår, blir `ukjent`, ikke hoppet over (MM-U2).
 */

import {
  IKKE_I_SAKEN,
  LAGT_TIL,
  BREVHODE,
  BREVTEKST,
  HJEMMEL,
  DOKUMENT,
  FORMAT_MED_BREVHODE,
  FORMAT_MED_BREVOPPBYGNING,
  FORMAT_MED_PARTSOPPLYSNINGER,
  FORMAT_MED_BLANKETT,
  FORMAT_MED_RAMMETEKST,
  RAMMETEKST,
  BLANKETTRAMME,
  KRAV,
  SAK_OPPRETTET,
  HENVISNING_FRA_SAK,
  STANDPUNKT,
  TILLATTE_STANDPUNKTER,
  SVAR,
  NYTT_SVAR_I_VEDERLAGET,
  SVAR_PAA_VEDERLAGSVARSEL,
  UTSAGN,
} from './format.ts';
import {
  innholdIForholdet,
  godkjennerForholdet,
  varselkilder,
  NYTT_SVAR_PAA_FORHOLDET,
  standpunktenePaaForholdet,
} from '../spor/forhold/format.ts';
import { LESING_I_FRISTEN, svaretGjelderFristvarselet } from '../spor/frist/format.ts';
import {
  LESING_I_VEDERLAGET,
  MERKNAD_I_VEDERLAGET,
  svaretGjelderEtVarsel,
} from '../spor/vederlag/format.ts';
import {
  avvikIMerkingen,
  avvikITittelen,
  erInnlegg,
  FORBEHOLDET,
  ENDRINGSORDREPUNKTENE,
  etterEndringsordren,
  iEndringsordren,
  laastMedOppbygning,
  OVERSIKTEN,
  ulikSakIMerkingenOgTittelen,
  VARSELPUNKTET,
} from './brevet.ts';
import {
  avvikIBlankettdelen,
  avvikMellomDelene,
  SAMMENDRAGET,
  vedleggslinje,
} from './blanketten.ts';
import {
  erKalenderdato,
  lesVarselIder,
  erObjekt,
  feilI,
  Uforstaatt,
  type Skjema,
  type Svarlesing,
} from './skjema.ts';
import { type FoerstGitt, type Dokumentpunkt, type LagtTil, erKravspor } from '../typer.ts';
import type {
  SvarPaaForholdet,
  Avsnitt,
  Brevhode,
  Rammetekst,
  Blankettramme,
  Dokument,
  Domenehendelse,
  Hjemmel,
  MenerOmVarselet,
  Foresporselshenvisning,
  Journalrad,
  Krav,
  Kravspor,
  Utsagn,
  Part,
  Relasjonsart,
  Sakstype,
  Spor,
  Standpunkt,
  Standpunktsart,
  Svar,
  Utsagnsart,
  Varselhjemmel,
  VarselIPaaberopelsen,
  Vedlegg,
  Korrespondansetype,
  Sendemaate,
  Tittelopplysninger,
} from '../typer.ts';

const OSLO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Oslo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Et tidspunkt med tidssone, så dagen ikke avhenger av vertens tidssone (T1 i #770). */
const TIDSPUNKT =
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Kalenderdagen for en lagret dato, eller `null` når den ikke kan tolkes: en dato på
 * formen ÅÅÅÅ-MM-DD som finnes i kalenderen, som den står, og et tidspunkt med tidssone
 * i norsk tid (#474, KA-U37). Et tidspunkt uten tidssone kan ikke tolkes (#766). Leseren
 * krever ikke kalenderdato (MM-U2), så datoer sammenliknes som dager, ikke som tekst.
 * Brevteksten viser datoen herfra (`norskDato`, #472).
 */
export function kalenderdag(dato: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dato)) return erKalenderdato(dato) ? dato : null;
  // `Date` ruller 2026-02-30T10:00Z og T24:00 over til en annen dag, så dag og klokkeslett må finnes.
  if (!TIDSPUNKT.test(dato) || !erKalenderdato(dato.slice(0, 10))) return null;
  const tidspunkt = new Date(dato);
  return Number.isNaN(tidspunkt.getTime()) ? null : OSLO.format(tidspunkt);
}

// Det samme dokumentet leses i flere prefikser av journalen.
const REGISTRERINGSDAGER = new WeakMap<
  Pick<Dokument, 'registrert'>,
  [tidspunkt: string, dag: string]
>();

/**
 * Datoen et dokument fra appen ble registrert, i norsk tid, som i brevet (KA-U37).
 * Serveren setter tidspunktet med tidssone (VS-U8), og et annet tidspunkt er en feil i
 * kalleren, ikke en dato kontrollene kan hoppe over (#787).
 */
export function registrertDato(d: Pick<Dokument, 'registrert'>): string {
  const kjent = REGISTRERINGSDAGER.get(d);
  if (kjent && kjent[0] === d.registrert) return kjent[1];
  if (!TIDSPUNKT.test(d.registrert))
    throw new Error(`Registreringstidspunktet ${d.registrert} er ikke et tidspunkt med tidssone.`);
  const dag = kalenderdag(d.registrert);
  if (dag === null)
    throw new Error(`Registreringstidspunktet ${d.registrert} finnes ikke i kalenderen.`);
  REGISTRERINGSDAGER.set(d, [d.registrert, dag]);
  return dag;
}

/** Dagen `a` er før dagen `b`. En dag som ikke kan leses, er ikke før. */
export const foerDagen = (a: string | null, b: string | null): boolean =>
  a !== null && b !== null && a < b;

type Data = Record<string, unknown>;

function kontroller(verdi: unknown, skjema: Skjema, sti: string): void {
  const feil = feilI(verdi, skjema, sti);
  if (feil.length) throw new Uforstaatt(feil.join('; '));
}

/** Et element kontrollert mot skjemaet for sporet eller arten det oppgir. */
function element(
  verdi: unknown,
  skjemaer: Record<string, Skjema>,
  noekkel: 'spor' | 'art' | 'hva',
  sti: string
): Data {
  if (!erObjekt(verdi)) throw new Uforstaatt(`${sti}: er ikke et objekt`);
  const n = verdi[noekkel];
  if (typeof n !== 'string' || !Object.hasOwn(skjemaer, n))
    throw new Uforstaatt(`${sti}: ukjent ${noekkel} ${JSON.stringify(n)}`);
  kontroller(verdi, skjemaer[n], sti);
  return verdi;
}

const SVARLESING: Record<Kravspor, Svarlesing> = {
  vederlag: LESING_I_VEDERLAGET,
  frist: LESING_I_FRISTEN,
};

/** VS-U146 punkt 16. Standpunktene skiller varselet fra kravet når de har samme ID. */
export const erVarselsvar = (s: Pick<Svar, 'spor' | 'standpunkter'>): boolean =>
  (s.spor === 'frist' && svaretGjelderFristvarselet(s)) ||
  (s.spor === 'vederlag' && svaretGjelderEtVarsel(s));

/** Samme skille ved lesing av saken og i brevet, også etter trekk. */
export function gjelderBareVarselet(
  s: Partial<Pick<Svar, 'spor' | 'standpunkter'>>,
  egetVarsel: boolean
): boolean {
  return (
    egetVarsel ||
    (!!s.spor && !!s.standpunkter && erVarselsvar({ spor: s.spor, standpunkter: s.standpunkter }))
  );
}

/** Utpekte varsler omtales særskilt i godtakelsen, også når posten bare har ett (FM-77). */
function varsleneIInnsigelsen(e: Data, sti: string) {
  const mot = 'mot_varslene' in e ? lesVarselIder(e.mot_varslene) : undefined;
  if (e.utpekt) {
    if (!mot?.length || e.hjemmel === '33.4' || e.hjemmel === '34.1.2' || e.hjemmel === '32.2')
      throw new Uforstaatt(`${sti}: bare en kravpost kan ha utpekte varsler`);
    return { motVarslene: mot };
  }
  return mot ? { alleVarslene: mot } : {};
}

const harBeloep = (liste: unknown) =>
  Array.isArray(liste) && liste.some((v) => erObjekt(v) && v.art === 'beloep');

/**
 * Standpunktene i et lagret svar, med partens egne tall. Arten og
 * rekkefølgen må være de sporet tillater (`TILLATTE_STANDPUNKTER`). Kaster
 * `Uforstaatt`. Skrivingen bruker den samme funksjonen når brevet fryses.
 */
export function standpunkterISvaret(spor: Kravspor, svar: Data, sti = '$.svar'): Standpunkt[] {
  const liste = svar.standpunkter;
  if (!Array.isArray(liste) || !liste.length)
    throw new Uforstaatt(`${sti}: har ingen standpunkter`);
  const tillatt = TILLATTE_STANDPUNKTER[spor];
  const utregning = (svar.utregning ?? {}) as Data;
  const lesing = SVARLESING[spor];
  let neste = 0;
  const fulltFristsvar = spor === 'frist' && liste.some((v) => erObjekt(v) && v.art === 'dager');
  const fulltVederlagssvar = spor === 'vederlag' && harBeloep(liste);
  const ut = liste.map((v, i): Standpunkt => {
    const stedet = `${sti}.standpunkter[${i}]`;
    if (erObjekt(v) && v.art === 'merknad') {
      if (!fulltVederlagssvar)
        throw new Uforstaatt(`${stedet}: merknaden gjelder bare et fullt vederlagssvar`);
      kontroller(v, MERKNAD_I_VEDERLAGET, stedet);
      if ('mener' in v !== 'mot_varslene' in v)
        throw new Uforstaatt(`${stedet}: merknaden må angi både varslene og hva byggherren mener`);
      return {
        id: v.id as string,
        art: 'rettidighet',
        hjemmel: '34.4',
        gjelder: v.gjelder as string,
        iTide: !('mener' in v),
        ...('mener' in v ? { mener: v.mener as MenerOmVarselet } : {}),
        ...varsleneIInnsigelsen(v, stedet),
        ...('foerst_gitt' in v ? { foerstGitt: v.foerst_gitt as FoerstGitt[] } : {}),
      };
    }
    const e = element(v, STANDPUNKT, 'art', stedet);
    if (fulltVederlagssvar && e.art === 'rettidighet' && e.hjemmel === '34.4')
      throw new Uforstaatt(`${stedet}: vurderingen etter punkt 34.4 skal stå som merknad`);
    const art = e.art as Standpunktsart;
    const plass = lesing.gjentas
      ? tillatt.findIndex((t) => t.art === art)
      : tillatt.findIndex((t, j) => j >= neste && t.art === art);
    if (plass < 0)
      throw new Uforstaatt(
        `${sti}: standpunktet ${art} hører ikke til ${spor} eller står i feil rekkefølge`
      );
    neste = plass + 1;
    const egen = lesing.standpunkt?.(e, utregning, sti);
    if (egen) return egen;
    const id = e.id as string;
    switch (art) {
      case 'rettidighet': {
        if ('foerst_gitt' in e && (spor === 'frist' || e.i_tide))
          throw new Uforstaatt(`${stedet}: henvisningen gjelder ingen innsigelse`);
        if (e.hjemmel !== HJEMMEL[spor] && !lesing.rettidighet.includes(e.hjemmel as string))
          throw new Uforstaatt(`${sti}: rettidighet etter § ${String(e.hjemmel)} i ${spor}`);
        if (e.hjemmel === '33.6.2' && !('foresporsler' in e))
          throw new Uforstaatt(`${sti}: standpunktet mangler forespørslene`);
        if ('foresporsler' in e && !(spor === 'frist' && e.hjemmel === '33.6.2'))
          throw new Uforstaatt(`${sti}: forespørslene gjelder bare punkt 33.6.2`);
        // VS-U5: beløpet etter begrensningen står bare når varselet etter § 34.1.3 kom for sent. Svaret
        // på kravet har det da (`kontrollerSvaretPaaKravet` i vederlaget), og svaret på varselet som
        // står alene ikke (VS-U87 punkt 32).
        if ('begrenset_beloep' in e && !(e.hjemmel === '34.1.3' && e.i_tide === false))
          throw new Uforstaatt(
            `${sti}: beløpet etter begrensningen står bare når varselet etter § 34.1.3 kom for sent`
          );
        if (
          'mener' in e &&
          (e.i_tide !== false ||
            !(
              (spor === 'frist' && e.hjemmel === '33.6.2') ||
              spor === 'vederlag' ||
              e.hjemmel === '33.4'
            ))
        )
          throw new Uforstaatt(`${sti}: standpunktet kan ikke si hva byggherren mener om varselet`);
        if (spor === 'vederlag' && (e.i_tide === false) !== 'mener' in e)
          throw new Uforstaatt(`${stedet}: innsigelsen må si hva byggherren mener om varselet`);
        const skalAngiVarslene =
          e.i_tide === false && (fulltVederlagssvar || (fulltFristsvar && e.hjemmel === '33.4'));
        if (skalAngiVarslene !== 'mot_varslene' in e)
          throw new Uforstaatt(
            skalAngiVarslene
              ? `${stedet}.mot_varslene: mangler`
              : `${stedet}: standpunktet kan ikke angi varslene innsigelsen gjelder`
          );
        return {
          id,
          art,
          gjelder: e.gjelder as string,
          hjemmel: e.hjemmel as Hjemmel,
          iTide: e.i_tide as boolean,
          ...('foresporsler' in e
            ? { foresporsler: e.foresporsler as Foresporselshenvisning[] }
            : {}),
          ...('mener' in e ? { mener: e.mener as MenerOmVarselet } : {}),
          ...varsleneIInnsigelsen(e, stedet),
          ...('foerst_gitt' in e ? { foerstGitt: e.foerst_gitt as FoerstGitt[] } : {}),
          ...('begrenset_beloep' in e ? { begrenset: e.begrenset_beloep as number } : {}),
        };
      }
      default:
        throw new Uforstaatt(`${sti}: standpunktet ${art} hører ikke til ${spor}`);
    }
  });
  lesing.kontrollerHjemlene?.(
    ut.flatMap((s) => (s.art === 'rettidighet' ? [s.hjemmel] : [])),
    sti
  );
  for (const t of tillatt)
    if (t.paakrevd && !ut.some((s) => s.art === t.art))
      throw new Uforstaatt(`${sti}: svaret på ${spor} mangler standpunktet ${t.art}`);
  lesing.kontrollerStandpunktene?.(ut, utregning, sti);
  const subsidiaertVerdi = lesing.subsidiaertVerdi;
  if (
    'subsidiaert_resultat' in utregning !==
    (subsidiaertVerdi !== null && subsidiaertVerdi in utregning)
  )
    throw new Uforstaatt(`${sti}: utregningen har bare halvparten av det subsidiære standpunktet`);
  return lesing.iRekkefolgen?.(ut) ?? ut;
}

export function lesValgeneIForholdet(v: Data, sti: string): SvarPaaForholdet {
  kontroller(v, NYTT_SVAR_PAA_FORHOLDET, sti);
  const { godkjenner, innsigelser } = v as unknown as SvarPaaForholdet;
  if (innsigelser && innsigelser.length > 1)
    throw new Uforstaatt(
      `${sti}: byggherren har én innsigelse etter punkt 32.2 for alle varslene (VS-U146)`
    );
  return { godkjenner, ...(innsigelser && { innsigelser }) };
}

function lesForholdssvar(v: Data, dokument: string, sti: string, brev: readonly Dokument[]): Svar {
  const valg = lesValgeneIForholdet(v, sti);
  const krav = brev.flatMap((d) => d.krav).find((k) => k.id === v.gjelder);
  const id = v.id as string;
  const gjelder = v.gjelder as string;
  const varslingsplikt = v.varslingsplikt === true;
  const [varsel] = varselkilder(brev, krav);
  return {
    id,
    spor: 'forhold',
    dokument,
    gjelder,
    ...valg,
    erstatter: (v.erstatter as string | undefined) ?? null,
    paaberopelse: null,
    akseptfrist: null,
    standpunkter: standpunktenePaaForholdet(valg, id, varsel ?? gjelder, varslingsplikt),
    utregning: {},
    beslutningsgrunnlag: {
      regelversjon: v.regelversjon as number,
      sammenfall: godkjennerForholdet(valg.godkjenner.resultat, !!valg.innsigelser),
      varslingsplikt,
    },
  };
}

function lesSvar(v: unknown, dokument: string, sti: string, brev: readonly Dokument[]): Svar {
  if (erObjekt(v) && v.spor === 'forhold') return lesForholdssvar(v, dokument, sti, brev);
  const vederlag = erObjekt(v) && v.spor === 'vederlag';
  // Et standpunkt til beløpet krever også plikten og godkjenningen (VS-U165).
  const muligVarselsvar = vederlag && !harBeloep(v.standpunkter);
  const e = muligVarselsvar ? v : element(v, SVAR, 'spor', sti);
  const spor = e.spor as Kravspor;
  const standpunkter = standpunkterISvaret(spor, e, sti);
  const varsel = erVarselsvar({ spor, standpunkter });
  if (muligVarselsvar)
    kontroller(e, varsel ? SVAR_PAA_VEDERLAGSVARSEL : NYTT_SVAR_I_VEDERLAGET, sti);
  if (e.akseptfrist !== undefined && !erKalenderdato(e.akseptfrist as string))
    throw new Uforstaatt(`${sti}.akseptfrist: finnes ikke i kalenderen`);
  if (varsel) {
    if (
      'godkjenner_hele_kravet' in e ||
      'maa_godtas_paa_nytt' in e ||
      'uten_virkning' in e ||
      'akseptfrist' in e
    )
      throw new Uforstaatt(`${sti}: svaret på varselet kan ikke avgjøre kravet`);
  } else if (spor === 'frist' && typeof e.godkjenner_hele_kravet !== 'boolean')
    throw new Uforstaatt(`${sti}: fristsvaret skal lagre om hele kravet godkjennes`);
  return {
    id: e.id as string,
    spor,
    dokument,
    gjelder: e.gjelder as string,
    erstatter: (e.erstatter as string | undefined) ?? null,
    paaberopelse: e.paaberopelse as string,
    akseptfrist: (e.akseptfrist as string | undefined) ?? null,
    standpunkter,
    utregning: {},
    beslutningsgrunnlag: {
      regelversjon: e.regelversjon as number,
      sammenfall: e.godkjenner_hele_kravet === true && !e.maa_godtas_paa_nytt,
      ...(!varsel && { godkjenner_hele_kravet: e.godkjenner_hele_kravet as boolean }),
      ...(e.maa_godtas_paa_nytt === true && { maa_godtas_paa_nytt: true as const }),
      ...(e.uten_virkning !== undefined && { uten_virkning: e.uten_virkning as string[] }),
      ...(vederlag && !varsel && { svarplikt_3412: e.svarplikt_3412 as boolean }),
    },
  };
}

/**
 * Hvem som kan si hva: TE krever, varsler, godtar, trekker og svarer på forespørselen etter
 * § 33.6.2; BH svarer og sender forespørselen. Innlegget kan komme fra begge.
 */
const PART_FOR_UTSAGN: Record<Utsagnsart, Part | null> = {
  varsel: 'TE',
  trekk: 'TE',
  aksept: 'TE',
  foresporsel: 'BH',
  foresporselssvar: 'TE',
  korrigering: 'TE',
  bytte_av_varsel: 'TE',
  retting_av_varseldato: 'TE',
  viser_til_varsel: 'TE',
  kunnskapsdato: 'TE',
  // MM-U47 punkt 1, MM-U56: begge parter sender innlegg.
  innlegg: null,
  henvisning_til_svar: 'BH',
  // EO-U49 punkt 1: byggherren utsteder endringsordren, med postene og avslagene.
  endringsordre: 'BH',
  post: 'BH',
  avslag: 'BH',
  // EO-U54: totalentreprenøren bestrider utsagn i endringsordren i en ny KOE.
  bestridelse_av_utsagn: 'TE',
};

/**
 * Brevteksten i en lagret rad, eller `null` når raden ikke har en eller teksten ikke har
 * formen i formatet. Skrivingen og saksbildet leser feltet her (#864).
 */
export function brevtekstI(rad: Journalrad): Avsnitt[] | null {
  const t = rad.data.brevtekst;
  if (t === undefined || feilI(t, BREVTEKST).length) return null;
  const avsnitt = t as Avsnitt[];
  return avsnitt.every((a) => avvikIOppbygningen(a, rad.format) === null) &&
    avvikMellomDelene(avsnitt) === null
    ? avsnitt
    : null;
}

/**
 * LV-U88, LV-U90: et brev med tekst fra løsningen i format 2 eller senere har brevhodet frosset
 * med teksten. Mangler det, er saken ikke forstått (MM-U2).
 */
export const manglerBrevhode = (rad: Journalrad): boolean =>
  (rad.format ?? 0) >= FORMAT_MED_BREVHODE &&
  rad.data.brevtekst !== undefined &&
  rad.data.brevhode === undefined;

/** De frosne opplysningene til brevhodet, når raden har dem. */
export function brevhodeI(rad: Journalrad): Brevhode | null {
  const hode = rad.data.brevhode;
  if ((rad.format ?? 0) < FORMAT_MED_BREVHODE || hode === undefined || feilI(hode, BREVHODE).length)
    return null;
  return hode as Brevhode;
}

/**
 * LV-U100: ordene rundt brevteksten, frosset med et brev fra løsningen i format 3 eller senere.
 * `null` for et eldre brev, og når feltet ikke har formen.
 */
export function rammetekstI(rad: Journalrad): Rammetekst | null {
  const r = rad.data.rammetekst;
  if ((rad.format ?? 0) < FORMAT_MED_RAMMETEKST || r === undefined || feilI(r, RAMMETEKST).length)
    return null;
  return r as Rammetekst;
}

/** Ordene rundt brevteksten i et brev i blankettform (#3160), når raden har dem og de har formen. */
export function blankettrammeI(rad: Journalrad): Blankettramme | null {
  const r = rad.data.blankettramme;
  if ((rad.format ?? 0) < FORMAT_MED_BLANKETT || r === undefined || feilI(r, BLANKETTRAMME).length)
    return null;
  return r as Blankettramme;
}

/**
 * Radene under overskriften er én per post, og raden «Sum» sist når tabellen har den (LV-U97, V7 i
 * brevform C). Hvilken rad som er summen, avgjør teksten, som leseren ikke tolker.
 */
const medEllerUtenSum = (poster: number, rader: number) =>
  poster > 0 && (rader === poster || rader === poster + 1);

function avvikIOppbygningen(a: Avsnitt, format: Journalrad['format']): string | null {
  if (a.ledetekst !== undefined && (format ?? 0) < FORMAT_MED_RAMMETEKST)
    return 'ledeteksten i punktet krever format 3 (B-10)';
  if (a.oppbygning === undefined) return null;
  if ((format ?? 0) < FORMAT_MED_BREVOPPBYGNING)
    return 'brevtekstens oppbygning krever format 2 (B-10)';
  if (a.oppbygning.art === 'tabell') {
    if (a.punkt !== OVERSIKTEN) return 'tabellen i brevteksten står utenfor oversiktspunktet';
    const [kolonner, ...rader] = a.oppbygning.rader;
    if (rader.some((rad) => rad.length !== kolonner.length))
      return 'radene i tabellen har ulikt antall kolonner';
  }
  if (a.oppbygning.art === 'blankett') {
    if ((format ?? 0) < FORMAT_MED_BLANKETT)
      return 'blanketten i brevteksten krever format 5 (B-10)';
    const avvik = avvikIBlankettdelen(a);
    if (avvik) return avvik;
  }
  if (laastMedOppbygning(a) !== a.laast)
    return 'oppbygningen i brevteksten gjengir ikke den låste teksten (MM-U57, LV-U2)';
  return null;
}

type Dokumentdata = {
  krav?: unknown[];
  svar?: unknown[];
  utsagn?: unknown[];
  dokumentasjon?: Vedlegg[];
  brevtekst?: Avsnitt[];
  brevtittel?: string;
  brevhode?: Brevhode;
  rammetekst?: Rammetekst;
  blankettramme?: Blankettramme;
  tittelopplysninger?: Tittelopplysninger;
  traadtittel?: string;
  brevnummer?: number;
  merking?: string;
  deres_ref?: string[];
};

function lesDokument(h: Journalrad, brev: readonly Dokument[]): Dokument {
  kontroller(h.data, DOKUMENT, '$');
  const data = h.data as Dokumentdata;
  kontrollerTittelopplysningene(h, data);
  kontrollerInnholdet(data);
  const dokument = lesInnholdet(h, data, brev);
  kontrollerUtsagnene(dokument);
  kontrollerBrevfeltene(h, data, dokument);
  if (data.brevtekst) kontrollerBrevteksten(h, data.brevtekst, dokument);
  return dokument;
}

function kontrollerTittelopplysningene(h: Journalrad, data: Dokumentdata): void {
  if (data.tittelopplysninger !== undefined || data.traadtittel !== undefined) {
    if ((h.format ?? 0) < FORMAT_MED_BREVOPPBYGNING)
      throw new Uforstaatt('tittelopplysningene krever format 2 (B-10)');
    if (!data.brevtekst || (data.tittelopplysninger !== undefined && !data.brevtittel))
      throw new Uforstaatt('tittelopplysningene står uten den frosne teksten eller tittelen');
  }
}

function kontrollerInnholdet(data: Dokumentdata): void {
  if (!data.krav && !data.svar && !data.utsagn)
    throw new Uforstaatt('brevet har verken krav, svar eller utsagn');
}

function kreverPart(lagtTilAv: Part, part: Part | null, hva: string): void {
  if (part !== null && lagtTilAv !== part)
    throw new Uforstaatt(`${hva} er skrevet av ${lagtTilAv}, ikke ${part}`);
}

function lesInnholdet(h: Journalrad, data: Dokumentdata, brev: readonly Dokument[]): Dokument {
  const id = h.event_id;
  const avsender: Part = h.aktor_rolle;
  if (data.krav) kreverPart(avsender, 'TE', 'et krav');
  if (data.svar) kreverPart(avsender, 'BH', 'et svar');
  return {
    id,
    avsender,
    registrert: h.tidsstempel,
    dokumentasjon: data.dokumentasjon ?? [],
    krav: (data.krav ?? []).map((v, i) => lesKravet(v, `$.krav[${i}]`, id)),
    svar: (data.svar ?? []).map((v, i) => lesSvar(v, id, `$.svar[${i}]`, brev)),
    brevtekst: data.brevtekst ?? null,
    brevtittel: data.brevtittel ?? null,
    brevhode: data.brevhode ?? null,
    rammetekst: data.rammetekst ?? null,
    ...(data.blankettramme ? { blankettramme: data.blankettramme } : {}),
    ...(data.traadtittel === undefined ? {} : { traadtittel: data.traadtittel }),
    brevnummer: data.brevnummer ?? null,
    merking: data.merking ?? null,
    deresRef: data.deres_ref ?? [],
    utsagn: (data.utsagn ?? []).map((v, i) => lesUtsagnet(v, `$.utsagn[${i}]`, id, avsender)),
  };
}

function lesKravet(v: unknown, sti: string, id: string): Krav {
  const e = element(v, KRAV, 'spor', sti);
  const { id: kravId, spor, erstatter, varsler, ...innhold } = e;
  return {
    id: kravId as string,
    spor: spor as Spor,
    dokument: id,
    erstatter: (erstatter as string | undefined) ?? null,
    ...(varsler === undefined ? {} : { varsler: varsler as VarselIPaaberopelsen[] }),
    innhold,
  };
}

function lesUtsagnet(v: unknown, sti: string, id: string, lagtTilAv: Part): Utsagn {
  const e = element(v, UTSAGN, 'art', sti);
  const art = e.art as Utsagnsart;
  kreverPart(lagtTilAv, PART_FOR_UTSAGN[art], `et utsagn med art ${art}`);
  if (art === 'varsel')
    return {
      id: e.id as string,
      art,
      hjemmel: e.hjemmel as Varselhjemmel,
      dokument: id,
      ...(e.klar_over_utgiftene === undefined
        ? {}
        : { klar_over_utgiftene: e.klar_over_utgiftene as string }),
      ...(e.arbeid === undefined ? {} : { arbeid: e.arbeid as string }),
      ...(e.gjelder === undefined ? {} : { gjelder: e.gjelder as string }),
      ...(e.utgifter === undefined
        ? {}
        : { utgifter: e.utgifter as 'produktivitet' | 'rigg_og_drift' }),
    };
  if (art === 'korrigering') {
    // Formatet krever nøyaktig ett av feltene.
    const felt = e.paalegg_mottatt !== undefined ? 'paalegg_mottatt' : 'klar_over_forholdet';
    return {
      id: e.id as string,
      art,
      gjelder: e.gjelder as string,
      felt,
      dato: e[felt] as string,
    };
  }
  return e as unknown as Utsagn;
}

const VARSELENDRING = new Set<Utsagnsart>([
  'bytte_av_varsel',
  'retting_av_varseldato',
  'viser_til_varsel',
]);

function kontrollerUtsagnene(dokument: Dokument): void {
  // EO-U54, EO-U55: bestridelsen står i brevet fra løsningen med den første påberopelsen, med
  // forholdet endringsordre (EO-U49 punkt 35 og 36), og ett utsagn bestrides én gang.
  const bestridelser = dokument.utsagn.filter((u) => u.art === 'bestridelse_av_utsagn');
  if (bestridelser.length) {
    const krav = dokument.krav.find((k) => k.spor === 'forhold');
    if (
      bestridelser.length > 1 ||
      !krav ||
      krav.erstatter !== null ||
      innholdIForholdet(krav).underkategori !== 'endringsordre'
    )
      throw new Uforstaatt(
        'bestridelsen står ikke alene i et brev fra løsningen med den første påberopelsen av forholdet endringsordre'
      );
    const ider = bestridelser[0].utsagn.map((x) => x.id);
    if (new Set(ider).size !== ider.length)
      throw new Uforstaatt('bestridelsen har samme utsagn to ganger');
  }
  // Historiske brev (MM-U60 punkt 1, GR-U47).
  const henvisninger = dokument.utsagn.filter((u) => u.art === 'henvisning_til_svar');
  if (
    henvisninger.length &&
    (henvisninger.length > 1 ||
      !dokument.svar.some((s) => erKravspor(s.spor)) ||
      dokument.svar.some((s) => s.spor === 'forhold'))
  )
    throw new Uforstaatt(
      'henvisningen til et svar utenfor løsningen står ikke alene i et brev fra løsningen med svar på vederlag eller frist'
    );
  // EO-U49 punkt 1, 20, 21 og 69: endringsordren står først i et brev fra løsningen, bare med
  // postene og avslagene, og de står bare med den.
  if (
    dokument.utsagn.some((u) => iEndringsordren(u.art)) &&
    (dokument.utsagn[0].art !== 'endringsordre' ||
      !dokument.utsagn.slice(1).every((u) => etterEndringsordren(u.art)) ||
      dokument.krav.length ||
      dokument.svar.length)
  )
    throw new Uforstaatt('endringsordren står ikke alene i et brev fra løsningen');
  // VS-U163 punkt 2 og VS-U146 punkt 11 og 17. Hver varselendring står i et eget brev.
  if (
    dokument.utsagn.some((u) => VARSELENDRING.has(u.art)) &&
    (dokument.utsagn.length > 1 || dokument.krav.length || dokument.svar.length)
  )
    throw new Uforstaatt(
      'henvisningen, byttet av varselet eller rettingen av datoen står ikke alene i brevet'
    );
  const innlegg = erInnlegg(dokument);
  // MM-U47 punkt 1–2: innlegget er et eget brev med én henvisning.
  if (innlegg && (dokument.utsagn.length > 1 || dokument.krav.length || dokument.svar.length))
    throw new Uforstaatt('innlegget står ikke alene i brevet');
}

function kontrollerBrevfeltene(h: Journalrad, data: Dokumentdata, dokument: Dokument): void {
  if (data.brevhode !== undefined) {
    if ((h.format ?? 0) < FORMAT_MED_BREVHODE)
      throw new Uforstaatt('brevhodet krever format 2 (B-10)');
    // LV-U103: fra format 4 fryses opplysningene om avsenderen med hodet, og bare da.
    const { opplysninger } = data.brevhode.avsender;
    if (opplysninger !== undefined && (h.format ?? 0) < FORMAT_MED_PARTSOPPLYSNINGER)
      throw new Uforstaatt('opplysningene om avsenderen i brevhodet krever format 4 (B-10)');
    if (opplysninger === undefined && (h.format ?? 0) >= FORMAT_MED_PARTSOPPLYSNINGER)
      throw new Uforstaatt('brevhodet i format 4 mangler opplysningene om avsenderen (LV-U103)');
    if (!data.brevtekst)
      throw new Uforstaatt('brevhodet står bare i et sendt brev med tekst fra løsningen (LV-U88)');
  }
  // LV-U100: ordene rundt brevteksten fryses med et brev fra løsningen.
  if (data.rammetekst !== undefined) {
    if ((h.format ?? 0) < FORMAT_MED_RAMMETEKST)
      throw new Uforstaatt('ordene rundt brevteksten krever format 3 (B-10)');
    if (!data.brevtekst)
      throw new Uforstaatt(
        'ordene rundt brevteksten står bare i et sendt brev med tekst fra løsningen (LV-U100)'
      );
  }
  if (data.blankettramme !== undefined) {
    if ((h.format ?? 0) < FORMAT_MED_BLANKETT)
      throw new Uforstaatt('ordene rundt blanketten krever format 5 (B-10)');
    const listen = data.blankettramme.vedlegg?.verdier ?? [];
    if (listen.length !== dokument.dokumentasjon.length)
      throw new Uforstaatt('antallet vedlegg stemmer ikke med den sendte blanketten (BL-16)');
    if (dokument.dokumentasjon.some((v, i) => listen[i] !== vedleggslinje(v.filnavn, i)))
      throw new Uforstaatt('vedleggslisten avviker fra den sendte blanketten (BL-16)');
    if (
      data.rammetekst !== undefined ||
      data.brevtekst?.some((a) => a.oppbygning?.art !== 'blankett')
    )
      throw new Uforstaatt('brevet har både blankettform og den ordinære formen (#3160)');
    if (!data.brevtekst)
      throw new Uforstaatt(
        'ordene rundt blanketten står bare i et sendt brev med tekst fra løsningen'
      );
  }
  if (data.brevtittel !== undefined && !data.brevtekst)
    throw new Uforstaatt('brevtittelen står bare i et brev med tekst fra appen (MM-U50)');
  // MM-U47, designdelen: innlegget fra løsningen har tittelen parten skrev.
  if (erInnlegg(dokument) && data.brevtekst && data.brevtittel === undefined)
    throw new Uforstaatt('innlegget har ingen tittel');
  if (data.tittelopplysninger !== undefined) {
    const avvik = avvikITittelen(
      dokument,
      data.tittelopplysninger,
      data.blankettramme !== undefined
    );
    if (avvik) throw new Uforstaatt(avvik);
  }
  if (data.merking !== undefined) {
    const avvik = avvikIMerkingen(data.merking, data.brevnummer);
    if (avvik) throw new Uforstaatt(avvik);
    const sakenITittelen = data.tittelopplysninger?.sak;
    if (sakenITittelen !== undefined && ulikSakIMerkingenOgTittelen(data.merking, sakenITittelen))
      throw new Uforstaatt('merkingen og brevtittelen nevner ulike saker (LV-U27, LV-U48)');
  }
  // LV-U27, LV-U23: Deres ref. står i hodet på et brev fra løsningen, som har merkingen.
  if (data.deres_ref !== undefined && data.merking === undefined)
    throw new Uforstaatt('Deres ref. står bare i hodet på et brev fra løsningen, med merkingen');
}

function kontrollerBrevteksten(h: Journalrad, brevtekst: Avsnitt[], dokument: Dokument): void {
  const id = h.event_id;
  if (manglerBrevhode(h))
    throw new Uforstaatt('et brev med tekst fra løsningen i format 2 mangler brevhodet (LV-U88)');
  const ramme = h.data.rammetekst ?? h.data.blankettramme;
  if ((h.format ?? 0) >= FORMAT_MED_RAMMETEKST && ramme === undefined)
    throw new Uforstaatt(
      'et brev med tekst fra løsningen i format 3 mangler ordene rundt brevteksten (LV-U100)'
    );
  // HF-U1: hvert avsnitt uttrykker ett element i samme brev, eller vedleggene i det (A4).
  const elementer = new Set<string>([
    ...(dokument.dokumentasjon.length ? [id] : []),
    ...dokument.krav.map((k) => k.id),
    ...dokument.svar.map((x) => x.id),
    ...dokument.utsagn.map((u) => u.id),
  ]);
  // LV-U70: et element har ett avsnitt, eller ett avsnitt per punkt etter hverandre.
  // Overskriften står først i den låste delen og har et punkt. LV-U81: avsnittet for punktet
  // «Forbehold» i et svar kan stå i punktet «Forbehold» sist i brevet, etter de andre
  // elementene, og er da det siste avsnittet for svaret.
  const sett = new Set<string>();
  const forbeholdetSist = new Set<string>();
  const svarene = new Set(dokument.svar.map((s) => s.id));
  const vederlagskravene = new Set(
    dokument.krav.filter((k) => k.spor === 'vederlag').map((k) => k.id)
  );
  let forrige: Avsnitt | undefined;
  const mellomDelene = avvikMellomDelene(brevtekst);
  if (mellomDelene) throw new Uforstaatt(mellomDelene);
  for (const a of brevtekst) {
    if (a.oppbygning?.art === 'blankett') {
      kontrollerBlankettdelen(a, h, dokument, sett);
      sett.add(a.gjelder);
      forrige = a;
      continue;
    }
    const fortsetter = forrige?.gjelder === a.gjelder;
    const forbeholdet = a.punkt === FORBEHOLDET && svarene.has(a.gjelder);
    if (
      !elementer.has(a.gjelder) ||
      forbeholdetSist.has(a.gjelder) ||
      (sett.has(a.gjelder) && !fortsetter && !forbeholdet) ||
      (fortsetter && (a.punkt === undefined || forrige!.punkt === undefined))
    )
      throw new Uforstaatt('et avsnitt i brevteksten gjelder ikke ett element i brevet');
    kontrollerPunktet(a, dokument, sett);
    kontrollerOppbygningen(a, h.format, svarene, vederlagskravene);
    sett.add(a.gjelder);
    if (forbeholdet && !fortsetter) forbeholdetSist.add(a.gjelder);
    forrige = a;
  }
}

/**
 * Delen i blankettform gjelder et krav, et svar eller et utsagn i brevet, eller brevet selv i
 * sammendraget (BL-11). Delene følger blankettens rekkefølge, så delene for ett element kan stå
 * hver for seg.
 */
function kontrollerBlankettdelen(
  a: Avsnitt,
  h: Journalrad,
  dokument: Dokument,
  sett: Set<string>
): void {
  const avvik = avvikIOppbygningen(a, h.format);
  if (avvik) throw new Uforstaatt(avvik);
  const elementet =
    a.punkt === SAMMENDRAGET
      ? a.gjelder === h.event_id
      : [...dokument.krav, ...dokument.svar, ...dokument.utsagn].some((e) => e.id === a.gjelder);
  if (!elementet) throw new Uforstaatt('en del av blanketten gjelder ikke et element i brevet');
  kontrollerPunktetEnGang(a, sett);
}

function kontrollerPunktetEnGang(a: Avsnitt, sett: Set<string>): void {
  if (a.punkt === undefined) return;
  if (sett.has(`${a.gjelder}\u0000${a.punkt}`))
    throw new Uforstaatt('to avsnitt i brevteksten gjelder samme punkt i et element');
  sett.add(`${a.gjelder}\u0000${a.punkt}`);
}

function kontrollerPunktet(a: Avsnitt, dokument: Dokument, sett: Set<string>): void {
  // Bare et krav, et svar, et varsel i et brev med flere varsler (U-6 i BF-37) og henvisningen har
  // punkter i den ordinære formen (MM-U2, LV-U72).
  if (
    a.punkt !== undefined &&
    !dokument.krav.some((k) => k.id === a.gjelder) &&
    !dokument.svar.some((s) => s.id === a.gjelder) &&
    !(
      a.punkt === VARSELPUNKTET &&
      !dokument.krav.length &&
      !dokument.svar.length &&
      dokument.utsagn.length > 1 &&
      dokument.utsagn.every((u) => u.art === 'varsel') &&
      dokument.utsagn.some((u) => u.id === a.gjelder)
    ) &&
    // Historiske brev med henvisning i «Forbehold» (MM-U60 punkt 1).
    !(
      a.punkt === FORBEHOLDET &&
      dokument.utsagn.some((u) => u.id === a.gjelder && u.art === 'henvisning_til_svar')
    ) &&
    // EO-U49 punkt 20: punktene i brevet med endringsordren.
    !(
      (ENDRINGSORDREPUNKTENE as readonly string[]).includes(a.punkt) &&
      dokument.utsagn.some((u) => u.id === a.gjelder && u.art === 'endringsordre')
    )
  )
    throw new Uforstaatt(
      'et avsnitt i brevteksten har et punkt, men gjelder ikke et krav, et svar, et varsel eller henvisningen'
    );
  kontrollerPunktetEnGang(a, sett);
  if (
    a.overskrift !== undefined &&
    (a.punkt === undefined ||
      (a.oppbygning === undefined &&
        a.laast !== a.overskrift &&
        !a.laast.startsWith(`${a.overskrift}\n\n`)))
  )
    throw new Uforstaatt('overskriften i et avsnitt i brevteksten står ikke først i punktet');
}

function kontrollerOppbygningen(
  a: Avsnitt,
  format: Journalrad['format'],
  svarene: Set<string>,
  vederlagskravene: Set<string>
): void {
  const avvik = avvikIOppbygningen(a, format);
  if (avvik) throw new Uforstaatt(avvik);
  // Svaret 16.11 i #1997 (`Avsnitt.poster`), og i vederlagskravet LV-U97 punkt 6.
  const oversikten =
    a.punkt === OVERSIKTEN && (svarene.has(a.gjelder) || vederlagskravene.has(a.gjelder));
  if (a.oppbygning !== undefined && (a.oppbygning.art === 'tabell') !== oversikten)
    throw new Uforstaatt('tabellen må stå i oversiktspunktet i svaret eller vederlagskravet');
  const tabell = a.oppbygning?.art === 'tabell' ? a.oppbygning.rader : undefined;
  if (
    (a.poster !== undefined && !oversikten) ||
    (tabell !== undefined &&
      (a.poster === undefined ||
        !medEllerUtenSum(a.poster.length, tabell.length - 1) ||
        new Set(a.poster).size !== a.poster.length))
  )
    throw new Uforstaatt('nøklene til postene i brevteksten svarer ikke til radene i tabellen');
}

/** OV-U150 punkt 2, OV-U153: dokumentet slik parten la det til. Uten en fil er raden ikke forstått. */
function lesLagtTil(h: Journalrad): LagtTil {
  kontroller(h.data, LAGT_TIL, '$');
  const data = h.data as {
    innhold: Dokumentpunkt[];
    dokumentasjon: Vedlegg[];
    sendt: string;
    beskrivelse: string;
    korrespondansetype: Korrespondansetype;
    sendemaate?: Sendemaate;
    samme_korrespondanse?: string;
    retter?: string;
  };
  if (data.sendemaate !== undefined && data.korrespondansetype !== 'brev')
    throw new Uforstaatt('sendemåten står i et dokument som ikke er et brev (OV-U79)');
  if (data.innhold.some((p) => (p.art === 'varsel') !== (p.varsel_id !== undefined)))
    throw new Uforstaatt('et varsel i et dokument har en varsel-ID, og bare et varsel har den');
  const varsler = data.innhold.flatMap((p) => p.varsel_id ?? []);
  if (new Set(varsler).size !== varsler.length)
    throw new Uforstaatt('to punkter i dokumentet har samme varsel-ID');
  if (new Set(data.innhold.map((p) => p.id)).size !== data.innhold.length)
    throw new Uforstaatt('to punkter i dokumentet har samme ID');
  return {
    id: h.event_id,
    lagtTilAv: h.aktor_rolle,
    registrert: h.tidsstempel,
    sendt: data.sendt,
    beskrivelse: data.beskrivelse,
    korrespondansetype: data.korrespondansetype,
    sendemaate: data.sendemaate ?? null,
    dokumentasjon: data.dokumentasjon,
    innhold: data.innhold,
    retter: data.retter ?? null,
    sammeKorrespondanse: data.samme_korrespondanse ?? null,
  };
}

/**
 * Tittelen fra opprettelsen slik leseren har lest den, eller `null` når den ikke er forstått
 * (MM-U2, #896, #2079). Sakslisten og saksbildet viser den samme.
 */
export function sakstittelen(lest: readonly Domenehendelse[]): string | null {
  const opprettet = lest.find((h) => h.art === 'sak');
  return opprettet?.art === 'sak' ? opprettet.tittel : null;
}

/** Journalen i kjernens form. En rad leseren ikke forstår, blir `ukjent`, ikke hoppet over. */
export function lesJournal(
  journal: Journalrad[],
  format: number,
  foer: readonly Domenehendelse[] = []
): Domenehendelse[] {
  const brev = [...dokumenterI(foer)];
  return journal.map((h): Domenehendelse => {
    const felles = { id: h.event_id, versjon: h.versjon, type: h.event_type };
    const ukjent = (grunn: string): Domenehendelse => ({ ...felles, art: 'ukjent', grunn });
    if (!Number.isInteger(h.format) || (h.format as number) < 1)
      return ukjent(`raden har ikke et format kjernen kjenner (${String(h.format)})`);
    if ((h.format as number) > format) return ukjent(`format ${String(h.format)}`);
    if (h.refererer_til_event_id !== null)
      return ukjent('formatet viser til andre hendelser i data, ikke i referstoid');
    try {
      if (h.event_type === 'sak_opprettet') {
        kontroller(h.data, SAK_OPPRETTET, '$');
        return {
          ...felles,
          art: 'sak',
          tittel: h.data.sakstittel as string,
          sakstype: h.data.sakstype as Sakstype,
        };
      }
      if (h.event_type === 'dokument_registrert') {
        const dokument = lesDokument(h, brev);
        brev.push(dokument);
        return { ...felles, art: 'dokument', dokument };
      }
      if (h.event_type === 'dokument_lagt_til') {
        if (h.data.ikke_i_saken === undefined)
          return { ...felles, art: 'lagt_til', lagtTil: lesLagtTil(h) };
        kontroller(h.data, IKKE_I_SAKEN, '$');
        return {
          ...felles,
          art: 'ikke_i_saken',
          lagtTilAv: h.aktor_rolle,
          registrert: h.tidsstempel,
          retter: h.data.retter as string,
        };
      }
      if (h.event_type === 'henvisning_fra_sak') {
        kontroller(h.data, HENVISNING_FRA_SAK, '$');
        if (h.data.fra_sak === h.sak_id)
          throw new Uforstaatt('henvisningen viser til saken den står i');
        return {
          ...felles,
          art: 'henvisning',
          henvisning: {
            art: h.data.art as Relasjonsart,
            fraSak: h.data.fra_sak as string,
            fraHendelse: h.data.fra_hendelse as string,
            ...(h.data.utsagn === undefined ? {} : { utsagn: h.data.utsagn as string[] }),
          },
        };
      }
      return ukjent(`ukjent hendelsestype ${h.event_type}`);
    } catch (feil) {
      if (feil instanceof Uforstaatt) return ukjent(feil.message);
      throw feil;
    }
  });
}

/** Brevene i journalen, i rekkefølge, uten å kopiere dem til en liste (#787). */
export function* dokumenterI(journal: readonly Domenehendelse[]): Generator<Dokument> {
  for (const h of journal) if (h.art === 'dokument') yield h.dokument;
}
