/**
 * Leveringsoppdraget for et brev (LV-U1, B-03, dokumentet): det som skal
 * leveres til Catenda, frosset i samme transaksjon som hendelsen. Python
 * leverer oppdraget uten å lese journalen (B-17); det som trengs, står her.
 *
 * Ett brev er ett dokument i Catenda. Dokumentnøkkelen er hendelsens
 * `event_id` foreløpig: B-03 lar #310 velge den, og den kan endres med en
 * migrasjon før den første reelle hendelsen. Et nytt leveringsforsøk sender
 * samme oppdrag. Oppdraget beviser ikke at brevet er sendt eller mottatt.
 * Dokumentet heter bare merkingen, og dokumentnøkkelen står i metadataene i PDF-en, så
 * leveringen skiller brevet fra en annen fil med samme navn (#3437).
 *
 * `brevtekst` er teksten kjernen frøs i brevet (LV-U2, LV-U3, #369): avsnittene
 * med den låste delen og utdypningen hver for seg. Dokumentet som leveres, gjengir
 * den tro (`gjengirTro` i `kjerne/frosset/brevtekst.ts`), og lages av oppdraget
 * alene, uten journalen. Et registrert brev har ingen tekst fra appen (MM-U17 (opphevet av MM-U50)):
 * `brevtekst` er `null`, og `dokument` er `null`, fordi brevet alt er sendt utenfor
 * appen og ikke blir et eget dokument i Catenda (LV-U11).
 *
 * Hvert brev med tekst fra løsningen merkes med kontraktsforkortelsen, sakens kode og
 * brevets nummer i saken, `K201-KOE-005-03` (LV-U44, LV-U48). Kjernen fryser den i brevet
 * (`merking`, LV-U44), og oppdraget leser den der. Merkingen er Vår ref. i
 * hodet (LV-U27) og navnet på dokumentet. Uten
 * kontraktsforkortelsen lages ingen merking, og sendingen avvises
 * (`KontraktsforkortelseMangler`, arbeidsvalget S2 A i #1497).
 *
 * `brevprofil` er skriften og summene av skrift- og logofilene brevet settes med
 * (`brevprofil` i `brevpdf.ts`). PDF-en lages med skriften i profilen, og bare når serveren har
 * de samme filene, så den nedlastede PDF-en blir lik den leverte (LV-U26, oppdragsgiver 07.11 i
 * #1177). Et brev
 * uten dokument har ingen profil.
 *
 * Vedleggene brevet binder, står bare i brevet, i `dokumentasjon` med ID-en, filnavnet
 * og summen (LV-U14), og leveringen leser dem der (#827 punkt 6). Et oppdrag med
 * vedlegg får leveringsjobben også uten dokument (LV-U11, triggeren
 * `koe.leveringsoppdrag_levering`).
 */

import type { Brevdokument } from './catenda.ts';
import { norskDato } from '../kjerne/frosset/brevdeler.ts';
import { erBlankett, visteDeler } from '../kjerne/format/blanketten.ts';
import { brevmerking } from '../kjerne/format/brevet.ts';
import { deleneTilGjengivelse, gjengi, gjengirTro } from '../kjerne/frosset/brevtekst.ts';
import { blankettrammeI, brevhodeI, brevtekstI, rammetekstI } from '../kjerne/format/leser.ts';
import { FORMAT_MED_BREVHODE, FORMAT_MED_RAMMETEKST } from '../kjerne/format/format.ts';
import { postadresselinjer, rammetekst } from '../kjerne/frosset/brevhode.ts';
import { medLedeteksten } from '../kjerne/frosset/tekst.ts';
import type { Blanketthode } from './blankettpdf.ts';
import {
  type Brevdel,
  type Brevform,
  type BrevhodePdf,
  hodelinjene,
  sluttlinjene,
  brevprofil,
  type Brevprofil,
  lesBrevPdf,
  settingForProfil,
  skrivBrevPdf,
  TegnUtenforSkriften,
} from './brevpdf.ts';
import { sjekksum } from './sjekksum.ts';
import type { Avsnitt, Brevhode, Journalrad, Rammetekst, Sakskode } from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import type { Visning } from '../kjerne/utledning/visning.ts';
import type { Leveringsmaal, Oppdragsrad } from './lager.ts';

/** Formen på `leveringsoppdrag.innhold`. Økes når formen endres. */
export const OPPDRAGSFORMAT = 11;

/**
 * Navnene på mappen for sakstypen og mappen for saken i biblioteket, frosset i målet (#3027,
 * arbeidsvalget 18.12). `sak` er sakens kode og løpenummer, eller `null` når saken ikke har kode
 * ennå (LV-U88, beslutningsdelen); da velger leveringen mappen (arbeidsvalget 21.12).
 */
export interface Saksmapper {
  sakstype: string;
  sak: string | null;
}

/** Målet i oppdraget: målet for saken og mappene for den. */
export type Oppdragsmaal = Leveringsmaal & { mapper: Saksmapper };

/** Mappen for hver sakstype, etter koden (arbeidsvalget 18.12 i #3027). */
const TYPEMAPPENE: Record<Sakskode['kode'], string> = {
  koe: 'Krav om endringsordre',
  eo: 'Endringsordre',
};

/**
 * Mappene for saken: sakstypens mappe etter koden, og saken med koden og løpenummeret slik
 * merkingen skriver dem (`KOE-005` i `K201-KOE-005-03`, LV-U88), når saken har kode.
 */
export function saksmapper(sakskode: Sakskode, harKode: boolean): Saksmapper {
  return {
    sakstype: TYPEMAPPENE[sakskode.kode],
    sak: harKode ? brevmerking('K', sakskode, 1).split('-').slice(1, 3).join('-') : null,
  };
}

/**
 * Navnet på mappen for saken, og reservenavnet med topicens nummer. En sak uten kode ved første
 * levering får mappen med topicens nummer og beholder den (arbeidsvalget 21.12 i #3027), så
 * leveringen bruker reservemappen når den finnes. `kode` er koden fra et annet oppdrag i saken,
 * fordi jobbene i en sak ikke leveres i rekkefølge.
 */
export function saksmappenavn(
  mapper: Saksmapper,
  kode: string | null,
  topicNummer: number | null
): { reserve: string | null; navn: string | null } {
  const reserve = topicNummer === null ? null : `Topic ${topicNummer}`;
  return { reserve, navn: mapper.sak ?? kode ?? reserve };
}

/** Prosjektet har ingen kontraktsforkortelse, så brevet kan ikke merkes (S2 A i #1497). */
export class KontraktsforkortelseMangler extends Error {}

/**
 * Merkingen kjernen frøs i brevet, `K201-KOE-005-03` (LV-U44, LV-U48, oppdragsgiver
 * 04.11 i #1570). Kjernen merker ikke brevet når prosjektet mangler kontraktsforkortelsen.
 *
 * @throws KontraktsforkortelseMangler
 */
export function merkingI(rad: Pick<Journalrad, 'data'>): string {
  const merking = rad.data.merking;
  if (typeof merking !== 'string' || !merking)
    throw new KontraktsforkortelseMangler(
      'Prosjektet har ingen kontraktsforkortelse, så brevet kan ikke merkes.'
    );
  return merking;
}

/** Filnavnet dokumentet får i Catenda, fra innholdet i et lagret oppdrag. */
export const filnavn = (innhold: Record<string, unknown>): string | null =>
  (innhold.dokument as { filnavn?: string } | undefined)?.filnavn ?? null;

/**
 * @throws UgjengivbartBrev når raden har en brevtekst uten formen i formatet, så brevet ikke
 *   leveres uten dokument (#926)
 */
export function lagOppdrag(
  rad: Journalrad,
  maal: Oppdragsmaal,
  status: Visning['status'],
  kjerne: Kjerne,
  nyId: () => string
): Oppdragsrad {
  const brevtekst = brevtekstI(rad);
  if (brevtekst === null && rad.data.brevtekst !== undefined)
    throw new UgjengivbartBrev('Brevteksten i hendelsen har ikke formen i formatet');
  const merket = brevtekst ? merkingI(rad) : null;
  // Bare feltene i `Leveringsmaal` (#1991).
  const { catenda_project_id, library_id, folder_id, board_id, topic_id, mapper } = maal;
  const innhold = {
    oppdragsformat: OPPDRAGSFORMAT,
    brev: {
      event_id: rad.event_id,
      sak_id: rad.sak_id,
      saksversjon: rad.versjon,
      tidsstempel: rad.tidsstempel,
      avsender: { part: rad.aktor_rolle, aktor_id: rad.aktor_id, team_id: rad.aktor_team_id },
      hendelsesformat: rad.format,
      dokument: rad.data,
      brevtekst,
      merking: merket,
      brevprofil: merket ? brevprofil(rad.aktor_rolle, brevformen(rad.data)) : null,
    },
    dokument: merket ? { noekkel: rad.event_id, filnavn: `${merket}.pdf` } : null,
    maal: {
      catenda_project_id,
      library_id,
      folder_id,
      board_id,
      topic_id,
      mapper,
    } satisfies Oppdragsmaal,
    status,
    kjerne: {
      projeksjonsversjon: kjerne.projeksjonsversjon,
      regelversjon: kjerne.regler.versjon,
      format: kjerne.format,
    },
  };
  return {
    id: nyId(),
    event_id: rad.event_id,
    dokumentnoekkel: rad.event_id,
    innhold,
    innhold_sha256: sjekksum(innhold),
  };
}

/**
 * Brevet i et lagret oppdrag som ren tekst, av oppdraget alene (LV-U1, B-17):
 * hodet og brevteksten slik den ble frosset. PDF-en gjengir den samme teksten.
 * `null` når brevet er registrert og ikke har tekst fra appen (MM-U17 (opphevet av MM-U50)).
 */
export function gjengiOppdrag(innhold: Record<string, unknown>): string | null {
  const brev = innhold.brev as Oppdragsbrev;
  if (!brev.brevtekst) return null;
  const hode = gjengiBrevhodet(brev);
  return [
    hodelinjer(hode).join('\n'),
    gjengi(brevteksten({ ...brev, brevtekst: brev.brevtekst })),
    sluttlinjer(hode).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Et brev med ordene rundt en blankett er en blankett. Andre brev har den ordinære formen. */
const brevformen = (dokument: Record<string, unknown> | undefined): Brevform =>
  dokument?.blankettramme === undefined ? 'ordinaer' : 'blankett';

/**
 * Hodet og avslutningen i et brev i blankettform, slik de ble frosset (BL-14–BL-16).
 *
 * @throws UgjengivbartBrev når ordene ikke har formen i formatet
 */
function blanketthodet({ dokument, hendelsesformat }: Oppdragsbrev): Blanketthode {
  const ramme = blankettrammeI({ data: dokument, format: hendelsesformat } as Journalrad);
  if (!ramme) throw new UgjengivbartBrev('Ordene rundt blanketten har ikke formen i formatet');
  return { tittel: dokument?.brevtittel ?? null, ramme };
}

/** LV-U88 og #1173, føringen 07.11. */
function gjengiBrevhodet(brev: Oppdragsbrev): BrevhodePdf | Blanketthode | string {
  if (!brev.merking) throw new UgjengivbartBrev('Oppdraget har brevtekst, men ingen merking');
  if (brevformen(brev.dokument) === 'blankett') return blanketthodet(brev);
  const dokument = brev.dokument;
  const tittel = dokument?.brevtittel;
  const deresRef = dokument?.deres_ref ?? [];
  const byggherren = brev.avsender.part === 'BH';
  const fra = byggherren ? 'Byggherren' : 'Totalentreprenøren';
  const vaarRef = `Vår ref.: ${brev.merking}`;
  const dato = `Dato: ${norskDato(brev.tidsstempel)}`;
  // MM-U2: formatet avgjør om hodet skal finnes, ikke om feltet er der. Uten format er
  // raden eldre enn formatene, som i `brevhodeI`.
  if (!dokument || (brev.hendelsesformat ?? 0) < FORMAT_MED_BREVHODE) {
    return [
      ...(tittel ? [tittel, ''] : []),
      ...deresRef.map((kode, i) => `${i === 0 ? 'Deres ref.:' : '           '} ${kode}`),
      vaarRef,
      `Fra: ${fra} (${brev.avsender.part})`,
      dato,
    ].join('\n');
  }
  const rad = { data: dokument, format: brev.hendelsesformat } as Journalrad;
  const hode = brevhodeI(rad);
  if (!hode)
    throw new UgjengivbartBrev(
      'Oppdraget mangler brevhodet, eller hodet har ikke formen i formatet'
    );
  const ord = ordeneRundtTeksten(brev, rad, hode, deresRef);
  const organisasjon = hode.mottaker.organisasjon;
  return {
    avsender: ord.avsender,
    // LV-U102: mottakerens organisasjon er lett fremhevet.
    mottaker: ord.mottaker.map((l, i) =>
      i === 0 && !l.dempet && organisasjon && l.tekst === organisasjon ? { ...l, fet: true } : l
    ),
    referanser: [ord.deres, ord.vaar, ord.dato],
    emne: ord.prosjekt ? [{ tekst: ord.prosjekt, dempet: true }] : [],
    tittel: tittel ?? null,
    hilsen: ord.hilsen,
    underskrift: ord.underskrift.map((tekst) => ({ tekst })),
    kopi: ord.kopi ? [ord.kopi.etikett, ...ord.kopi.verdier] : [],
    bunntekst: {
      avsender: (ord.avsender.find((l) => !l.dempet) ?? ord.avsender[0]).tekst,
      adresse: postadresselinjer(hode),
      referanse: brev.merking,
    },
  };
}

/**
 * Ordene rundt brevteksten slik de ble frosset med brevet (LV-U100). Et brev i format 2 har dem
 * ikke, og de settes sammen av det frosne hodet med ordene i dag.
 */
function ordeneRundtTeksten(
  brev: Oppdragsbrev,
  rad: Journalrad,
  hode: Brevhode,
  deresRef: string[]
): Rammetekst {
  if ((brev.hendelsesformat ?? 0) < FORMAT_MED_RAMMETEKST)
    return rammetekst(
      hode,
      brev.avsender.part,
      brev.merking,
      deresRef,
      norskDato(brev.tidsstempel)
    );
  const frosset = rammetekstI(rad);
  if (!frosset)
    throw new UgjengivbartBrev(
      'Oppdraget mangler ordene rundt brevteksten, eller de har ikke formen i formatet'
    );
  return frosset;
}

/**
 * Om den gjengitte teksten har ledeteksten foran partens tekst i hvert punkt, i rekkefølgen i
 * brevet (LV-U100, LV-U87 punkt 4). `gjengirTro` prøver bare den låste teksten og partens tekst.
 */
export const gjengirLedetekstene = (gjengitt: string, brevtekst: Avsnitt[]): boolean =>
  gjengirTro(
    gjengitt,
    brevtekst.map((a) =>
      a.ledetekst && a.utdypning ? { ...a, utdypning: `${a.ledetekst}\n${a.utdypning}` } : a
    )
  );

/** Brevteksten med ledetekstene: frosset i format 3, og etter regelen i dag i et eldre brev. */
const brevteksten = (brev: Oppdragsbrev & { brevtekst: Avsnitt[] }): Avsnitt[] =>
  (brev.hendelsesformat ?? 0) < FORMAT_MED_RAMMETEKST
    ? brev.brevtekst.map(medLedeteksten)
    : brev.brevtekst;

/** Delene i PDF-en: rutene i en blankett, og ellers teksten, tabellene og partens tekst. */
export const deleneIPdf = (brevtekst: Avsnitt[]): Brevdel[] =>
  erBlankett(brevtekst)
    ? visteDeler(brevtekst).map(({ overskrift, blankett: { del, ruter } }) => ({
        ...(overskrift === undefined ? {} : { overskrift }),
        ...(del === undefined ? {} : { nummer: del }),
        ruter,
      }))
    : deleneTilGjengivelse(brevtekst);

function hodelinjer(hode: BrevhodePdf | Blanketthode | string): string[] {
  return typeof hode === 'string' ? hode.split('\n') : hodelinjene(hode);
}

const sluttlinjer = (hode: BrevhodePdf | Blanketthode | string) =>
  typeof hode === 'string' ? [] : sluttlinjene(hode);

interface Oppdragsbrev {
  tidsstempel: string;
  merking: string | null;
  avsender: { part: 'TE' | 'BH' };
  brevtekst: Avsnitt[] | null;
  brevprofil?: Brevprofil | null;
  hendelsesformat?: Journalrad['format'];
  dokument?: Record<string, unknown> & {
    brevtittel?: string;
    deres_ref?: string[];
  };
}

/** Oppdraget har et dokument, men brevteksten mangler, eller PDF-en gjengir den ikke tro. */
export class UgjengivbartBrev extends Error {}

/**
 * Navnet på PDF-en i Catenda og ved nedlasting: merkingen (#3437). Endres navnet eller
 * `harIdentifikator`, kjenner ikke versjonene igjen brevene til hverandre etter et tapt svar.
 *
 * @throws UgjengivbartBrev når oppdraget ikke har noe brev, som for et dokument lagt til i saken (LV-U11)
 */
export function dokumentnavn(innhold: Record<string, unknown>): string {
  const navn = filnavn(innhold);
  if (navn === null)
    throw new UgjengivbartBrev('Oppdraget har ikke noe dokument med tekst fra appen');
  return navn;
}

/**
 * PDF-en av brevet (L-1c1, #371 del 2). PDF-en leses tilbake og kontrolleres mot den
 * frosne hodet og brevteksten før den gis fra seg (LV-U2). Lesingen er
 * deterministisk for samme oppdrag, så en feil i den er en avvisning, som et tegn
 * skriften ikke har (#795 punkt 2 og 3).
 */
export async function brevdokument(
  innhold: Record<string, unknown>,
  dokumentnoekkel: string
): Promise<Brevdokument> {
  const navn = dokumentnavn(innhold);
  const brev = innhold.brev as Oppdragsbrev;
  if (!brev.brevtekst) throw new UgjengivbartBrev('Oppdraget har et dokument, men ingen brevtekst');
  const setting = settingForProfil(brev.brevprofil, brev.avsender.part, brevformen(brev.dokument));
  if (!setting)
    throw new UgjengivbartBrev(
      brev.brevprofil
        ? 'Skriften eller logoen er endret siden brevet ble sendt'
        : 'Oppdraget har ingen brevprofil med skriften og logoen brevet ble sendt med'
    );
  // Skjermleseren og visningsprogrammet viser tittelen på dokumentet (#3332).
  const tittel = brev.dokument?.brevtittel || navn;
  const hode = gjengiBrevhodet(brev);
  const frosne = brevteksten({ ...brev, brevtekst: brev.brevtekst });
  const deler = deleneIPdf(frosne);
  let pdf: Uint8Array;
  try {
    pdf = await skrivBrevPdf(
      typeof hode === 'string' ? [hode, ...deler] : deler,
      tittel,
      new Date(brev.tidsstempel),
      brev.avsender.part,
      typeof hode === 'string' ? undefined : hode,
      setting,
      dokumentnoekkel
    );
  } catch (feil) {
    if (feil instanceof TegnUtenforSkriften)
      throw new UgjengivbartBrev(feil.message, { cause: feil });
    throw feil;
  }
  let lest: string;
  try {
    lest = lesBrevPdf(pdf);
  } catch (feil) {
    throw new UgjengivbartBrev(`PDF-en kan ikke leses tilbake: ${(feil as Error).message}`, {
      cause: feil,
    });
  }
  const normaliser = (tekst: string) => tekst.replace(/\s+/g, ' ').trim();
  const tekst = normaliser(lest);
  const start = `${normaliser(hodelinjer(hode).join(' '))} `;
  const kopi = normaliser(sluttlinjer(hode).join(' '));
  const slutt = kopi ? ` ${kopi}` : '';
  if (!tekst.startsWith(start) || !tekst.endsWith(slutt))
    throw new UgjengivbartBrev('PDF-en gjengir ikke brevhodet og kopilisten tro');
  if (!gjengirTro(tekst.slice(start.length, tekst.length - slutt.length), brev.brevtekst))
    throw new UgjengivbartBrev('PDF-en gjengir ikke brevteksten tro');
  if (!gjengirLedetekstene(tekst.slice(start.length, tekst.length - slutt.length), frosne))
    throw new UgjengivbartBrev('PDF-en gjengir ikke ledetekstene over partens tekst tro');
  // Et tall i feil celle og en fotnote for mye endrer det parten sier, så en blankett har
  // nøyaktig de frosne ordene i leserekkefølgen.
  if (
    frosne.some((a) => a.oppbygning?.art === 'blankett') &&
    tekst !== `${start}${normaliser(gjengi(frosne))}${slutt}`
  )
    throw new UgjengivbartBrev('PDF-en har andre ord enn blanketten, eller i en annen rekkefølge');
  return { navn, innhold: pdf };
}

/**
 * Navnet vedlegget får i Catenda: filnavnet med vedleggets ID foran endelsen, så et
 * forsøk etter et tapt svar finner det igjen, og to vedlegg med samme filnavn ikke
 * kolliderer i mappen.
 */
export function vedleggsnavn(filnavn: string, vedleggId: string): string {
  const punktum = filnavn.lastIndexOf('.');
  return punktum >= 0
    ? `${filnavn.slice(0, punktum)}-${vedleggId}${filnavn.slice(punktum)}`
    : `${filnavn}-${vedleggId}`;
}

/** SHA-256 av PDF-en, som basen kontrollerer mot det den lagrer. */
