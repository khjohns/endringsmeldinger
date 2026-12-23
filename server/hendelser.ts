/**
 * Behandlingen av hendelsene i innboksen fra webhooken (W-1b.1, #819). Jobbløkka
 * (`server/jobber.ts`) tar den eldste hendelsen uten utfall og lagrer utfallet i
 * `koe.innkommende_behandling`.
 *
 * Bare en topic laget av TE gir en sak, med topicens tittel, og topicen er ikke et
 * varsel eller krav i appen (KT-U6). En topic fra BH gir ingen sak (KT-U7). Det gjør
 * heller ikke en topic av typen endringsordre, forsering eller ukjent type
 * (arbeidsvalget i #819), en topic som alt hører til en sak eller er laget av
 * integrasjonen (#741 punkt 17), eller en forfatter uten entydig identitet eller side
 * (INT-04). Hendelsen blir da liggende i innboksen med utfallet.
 *
 * En topic fra TE med et tegn i tittelen som PDF-en av brevet ikke kan vise, gir heller ingen
 * sak. Når TE har rettet tittelen, er endringen av topicen et nytt forsøk på opprettelsen;
 * andre endringer av en topic behandles ikke (arbeidsvalgene 22.10 i #1138).
 *
 * Etter at utfallet er lagret, skriver løkka en kommentar på topicen for fem av utfallene:
 * lenken til saken når saken er opprettet, og hvorfor ingen sak er opprettet for en
 * topic fra BH (KT-U7), en type appen ikke behandler (arbeidsvalget under OV-U127 i #819),
 * en tittel med tegn som må endres (#1138) og en uventet feil (#3407).
 * Teksten er fast for utfallet og saken, så et nytt forsøk finner kommentaren på topicen
 * og skriver ingen til (W-1b.2).
 *
 * ID-en og typen leses fra kolonnene dedupen brukte, ikke fra kroppen (#819). Catenda
 * signerer ikke kroppen, så av den brukes bare topic-ID-en, boardet og Catenda-prosjektet,
 * og prosjektet tas fra koblingen mellom de to. Forfatteren, typen og tittelen leses fra
 * topicen i Catenda, og navnet og e-posten fra medlemslisten. Identiteten løses først når
 * forfatteren er et medlem, så ingen brukerrad lages eller endres for andre.
 */

import { kjenteLoggfelter } from './logg.ts';
import { lenke, PRODUKTNAVN, somTekst } from './catendatekst.ts';
import { erObjekt, tegnSomIkkeKanVises } from '../kjerne/format/skjema.ts';
import { opprettelse } from '../kjerne/kommandoer/opprettelse.ts';
import { kontraktssideUtenSesjon, sesjonskontekst, uuidMedBindestreker } from './autorisasjon.ts';
import { TOPICTYPE, type Innboksoppslag, type Kommentar } from './catenda.ts';
import { sql, utenKontekst, type Pool } from './datalag.ts';
import { catendaIdentitet } from './innlogging.ts';
import {
  IngenTopicBoard,
  KontraktInaktiv,
  kommandosum,
  kvittertSak,
  opprettSak,
  SkrivingAvvist,
  TopicHarSak,
  UgyldigKommando,
} from './kommandoer.ts';
import { hentemerke } from './medlemskap.ts';
import { sha256 } from './sjekksum.ts';
import { WEBHOOKHENDELSER } from './webhook.ts';

export type Behandlingsutfall =
  | 'sak_opprettet'
  | 'topic_fra_bh'
  | 'sakstype_ikke_stoettet'
  | 'topic_har_sak'
  | 'laget_av_integrasjonen'
  | 'ukjent_prosjekt'
  | 'ukjent_forfatter'
  | 'ukjent_side'
  | 'prosjekt_ikke_aktivt'
  | 'avvist'
  | 'tittel_kan_ikke_vises'
  | 'ugyldig_hendelse'
  | 'ikke_behandlet_type'
  | 'feilet';

export interface Behandling {
  utfall: Behandlingsutfall;
  prosjektId?: string;
  sakId?: string;
  /** I formen 8-4-4-4-12, som `koe.sak_catenda_topic`. */
  topicId?: string;
  /** Boardet topicen ble slått opp på, i samme form; kommentaren skrives der. */
  boardId?: string;
  melding?: string;
}

/**
 * Catenda finner ikke topicen på boardet. Det kan være forbigående, eller lesetilgangen
 * mangler en stund, så løkka prøver igjen før `behandling` lagres (#963).
 */
export class TopicenFinnesIkke extends Error {
  readonly behandling: Behandling;

  constructor(behandling: Behandling) {
    super(behandling.melding);
    this.behandling = behandling;
  }
}

export interface Innkommende {
  korrelasjons_id?: string | null;
  /** `bigint`, som tekst fra mssql. */
  id: string;
  /** Raden Catenda sendte; en annen enn `id` når driften har startet behandlingen på nytt. */
  opprinnelig_id: string;
  hendelse_id: string;
  hendelsestype: string;
  kropp: string;
  /** Forsøkene der Catenda ikke fant topicen; teller mot `FORSOEK_UTEN_TOPIC`. */
  forsoek_uten_topic: number;
}

export interface Behandlingsavhengigheter {
  datalag: Pool;
  catenda: Innboksoppslag;
}

/** Typene for en ny topic; de andre typene behandles ikke i W-1b.1. */
const NY_TOPIC = new Set<string>([WEBHOOKHENDELSER.ny, 'bcf.issue.created']);
/** En endret topic, som bare behandles når tittelen er avvist før (#1138). */
const ENDRET_TOPIC = new Set<string>([WEBHOOKHENDELSER.endret, 'bcf.issue.modified']);
/** Tegnene kommentaren nevner; resten telles, så meldingen holder seg under 400 tegn. */
const NEVNTE_TEGN = 10;

/**
 * Navnet på et tegn som ikke skal stå ordrett i kommentaren, eller null for et tegn som kan.
 * Bare en bokstav, et siffer, et skilletegn eller et symbol som NFKC ikke endrer, står ordrett.
 * Catenda kan normalisere eller avvise de andre, og da finner `appensKommentar` ikke teksten
 * igjen (#1162 punkt 2).
 */
function tegnetsNavn(t: string): string | null {
  if (/\p{Default_Ignorable_Code_Point}/u.test(t)) return 'et usynlig tegn';
  if (/\p{Cc}/u.test(t)) return 'et kontrolltegn';
  if (/\p{Cs}/u.test(t)) return 'en enslig surrogat';
  if (/\p{Noncharacter_Code_Point}/u.test(t)) return 'et ikke-tegn';
  if (/\p{Co}/u.test(t)) return 'et privat tegn';
  if (/\p{Cn}/u.test(t)) return 'et ikke-tildelt tegn';
  if (/\p{Zs}/u.test(t)) return 'et mellomrom';
  if (/\p{Zl}/u.test(t)) return 'et linjeskift';
  if (/\p{Zp}/u.test(t)) return 'et avsnittsskift';
  if (/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(t) && t.normalize('NFKC') === t) return null;
  return 'et spesialtegn';
}

/**
 * Tegnene i tittelen som PDF-en av brevet ikke kan vise, som en setning til kommentaren,
 * eller null når tittelen kan vises. Hvert tegn nevnes én gang.
 */
export function tegnITittelen(tittel: string): string | null {
  const tegn = [...new Set(tittel)].filter((t) => tegnSomIkkeKanVises(t, 'tittel'));
  if (!tegn.length) return null;
  const nevnt = tegn.slice(0, NEVNTE_TEGN).map((t) => {
    const kode = `U+${t.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
    return `${tegnetsNavn(t) ?? `«${t}»`} (${kode})`;
  });
  const til = tegn.length - nevnt.length;
  const liste = til
    ? `${nevnt.join(', ')} og ${til} til`
    : nevnt.length > 1
      ? `${nevnt.slice(0, -1).join(', ')} og ${nevnt.at(-1)}`
      : nevnt[0];
  return `Tittelen har tegn som PDF-en av brevet ikke kan vise: ${liste}.`;
}

/**
 * Om en tidligere hendelse for topicen i prosjektet fikk `tittel_kan_ikke_vises`, og topicen
 * ikke er koblet til en sak i prosjektet.
 */
async function tittelAvvistFoer(datalag: Pool, prosjektId: string, topicId: string) {
  const svar = await utenKontekst(datalag)
    .input('prosjekt_id', sql.NVarChar(100), prosjektId)
    .input('catenda_topic_id', sql.NVarChar(100), topicId)
    .execute<{ avvist: boolean }>('koe_api.tittel_avvist_for_topic');
  return svar.recordset[0]?.avvist === true;
}

/**
 * Prosjektet og saken i kvitteringen for kommandoen til hendelsen i innboksen, også når
 * koblingen til Catenda er deaktivert eller forfatteren ikke lenger er medlem (#1210).
 */
async function innboksensSak(
  datalag: Pool,
  catendaProsjekt: string,
  kommando: { id: string; sha256: string }
): Promise<{ prosjekt_id: string; sak_id: string } | null> {
  const svar = await utenKontekst(datalag)
    .input('catenda_prosjekt', sql.UniqueIdentifier, catendaProsjekt)
    .input('kommando_id', sql.NVarChar(4000), kommando.id)
    .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
    .execute<{ prosjekt_id: string; sak_id: string }>('koe_api.innboksens_sak');
  return svar.recordset[0] ?? null;
}

/** `naa` er tiden ventetiden etter et forsøk regnes fra; basens klokke når den mangler. */
export async function nesteInnkommende(datalag: Pool, naa?: Date): Promise<Innkommende | null> {
  const svar = await utenKontekst(datalag)
    .input('naa', sql.DateTime2(3), naa ?? null)
    .execute<Innkommende>('koe_api.neste_innkommende');
  const rad = svar.recordset[0];
  return rad ? { ...rad, id: String(rad.id), opprinnelig_id: String(rad.opprinnelig_id) } : null;
}

/**
 * Utfallet hendelsen har etterpå, eller null når den prøves igjen: basen lagrer `feilet` som et
 * forsøk til forsøkene er brukt opp (#3407).
 */
export async function registrerBehandling(
  datalag: Pool,
  rad: Innkommende,
  { utfall, prosjektId, sakId, topicId, boardId, melding }: Behandling
): Promise<Behandlingsutfall | null> {
  const svar = await utenKontekst(datalag)
    .input('innkommende_hendelse_id', sql.BigInt, rad.id)
    .input('utfall', sql.NVarChar(40), utfall)
    .input('prosjekt_id', sql.NVarChar(100), prosjektId ?? null)
    .input('sak_id', sql.NVarChar(36), sakId ?? null)
    .input('catenda_topic_id', sql.NVarChar(100), topicId ?? null)
    .input('catenda_board_id', sql.NVarChar(100), boardId ?? null)
    .input('melding', sql.NVarChar(400), melding?.slice(0, 400) ?? null)
    .execute<{ utfall: Behandlingsutfall | null }>('koe_api.registrer_behandling');
  return svar.recordset[0].utfall;
}

/** Et forsøk uten utfall. Hendelsen venter da før neste forsøk, og løkka går videre. */
export async function registrerForsoek(
  datalag: Pool,
  id: string,
  steg: 'behandling' | 'kommentar',
  melding: string,
  topicIkkeFunnet: boolean
): Promise<void> {
  await utenKontekst(datalag)
    .input('innkommende_hendelse_id', sql.BigInt, id)
    .input('steg', sql.NVarChar(20), steg)
    .input('melding', sql.NVarChar(400), melding.slice(0, 400))
    .input('topic_ikke_funnet', sql.Bit, topicIkkeFunnet)
    .execute('koe_api.registrer_innkommende_forsoek');
}

export interface Kommentarrad {
  korrelasjons_id?: string | null;
  /** Hendelsen i innboksen, `bigint` som tekst. */
  id: string;
  utfall: Behandlingsutfall;
  prosjekt_id: string | null;
  sak_id: string | null;
  catenda_board_id: string;
  catenda_topic_id: string;
  melding: string | null;
  /** Leasen på topicen. Bare den som har den, skriver kommentarer der (#3409). */
  lease: string;
}

export async function nesteKommentar(
  datalag: Pool,
  leasetidSekunder: number,
  naa?: Date
): Promise<Kommentarrad | null> {
  const svar = await utenKontekst(datalag)
    .input('leasetid_sekunder', sql.Int, leasetidSekunder)
    .input('naa', sql.DateTime2(3), naa ?? null)
    .execute<Kommentarrad>('koe_api.neste_kommentar');
  const rad = svar.recordset[0];
  return rad ? { ...rad, id: String(rad.id) } : null;
}

export async function kvitterKommentar(
  datalag: Pool,
  id: string,
  kommentarId: string
): Promise<void> {
  await utenKontekst(datalag)
    .input('innkommende_hendelse_id', sql.BigInt, id)
    .input('kommentar_id', sql.NVarChar(100), kommentarId)
    .execute('koe_api.kvitter_kommentar');
}

/**
 * Kommentaren for utfallet, eller null når utfallet ikke skal ha en. `saksadresse` gir
 * lenken til saken i løsningen. Ordene følger `docs/sprak.md` (#1444).
 */
export function kommentartekst(
  rad: Pick<Kommentarrad, 'utfall' | 'prosjekt_id' | 'sak_id' | 'melding'>,
  saksadresse: (prosjektId: string, sakId: string) => string
): string | null {
  const ikkeOpprettet = (linje: string) => `**Saken er ikke opprettet i ${PRODUKTNAVN}**\n${linje}`;
  switch (rad.utfall) {
    case 'sak_opprettet':
      if (!rad.prosjekt_id || !rad.sak_id) return null;
      // KT-U12 punkt 4.
      return (
        `**${lenke(`Saken i ${PRODUKTNAVN}`, saksadresse(rad.prosjekt_id, rad.sak_id))} er opprettet**\n` +
        `Denne saken i Catenda er ikke et varsel eller krav i ${PRODUKTNAVN}. Varsler og krav sendes fra saken i ${PRODUKTNAVN}.`
      );
    case 'topic_fra_bh':
      // KT-U12.
      return ikkeOpprettet('Bare totalentreprenøren kan opprette en KOE-sak.');
    case 'sakstype_ikke_stoettet':
      return ikkeOpprettet(`${PRODUKTNAVN} kan ikke behandle saker av denne typen ennå.`);
    case 'tittel_kan_ikke_vises':
      if (!rad.melding) return null;
      return ikkeOpprettet(
        `${somTekst(rad.melding)} Endre tittelen, så opprettes saken i ${PRODUKTNAVN}.`
      );
    case 'feilet':
      return ikkeOpprettet(
        `Det skyldes en teknisk feil. Totalentreprenøren kan opprette saken i ${PRODUKTNAVN}. ` +
          `Denne saken i Catenda er ikke et varsel eller krav i ${PRODUKTNAVN}.`
      );
    default:
      return null;
  }
}

/**
 * Kommentaren er skrevet av integrasjonen og har teksten, uten hensyn til mellomrom og
 * linjeskift, som Catenda kan endre. Forfatteren må være integrasjonens e-post, så en annen som kan
 * kommentere på topicen, ikke hindrer appens kommentar ved å skrive teksten først (#972).
 * Uten e-post er ingen kommentar integrasjonens.
 */
export const appensKommentar = (kommentar: Kommentar, tekst: string, epost: string | null) =>
  epost !== null &&
  kommentar.forfatter === epost &&
  kommentar.tekst.replace(/\s+/g, '') === tekst.replace(/\s+/g, '');

/**
 * Kommando-ID-en for opprettelsen er avledet av den opprinnelige raden i innboksen, så et nytt
 * forsøk etter et avbrudd eller en ny start får saken fra kvitteringen i stedet for en sak til.
 */
function kommandoId(rad: Innkommende): string {
  const hex = sha256(`catenda-innboks:${rad.opprinnelig_id}`);
  return uuidMedBindestreker(hex.slice(0, 32))!;
}

/**
 * Utfallet for hendelsen. Kaster når utfallet ikke kan avgjøres nå, som når Catenda eller
 * basen ikke svarer; da prøver løkka igjen. `sted` fylles ut når hendelsen kan gi en sak, så
 * topicen er kjent også når behandlingen kaster.
 */
export async function behandle(
  avh: Behandlingsavhengigheter,
  rad: Innkommende,
  sted: Pick<Behandling, 'prosjektId' | 'topicId' | 'boardId'> = {}
): Promise<Behandling> {
  const endret = ENDRET_TOPIC.has(rad.hendelsestype);
  if (!NY_TOPIC.has(rad.hendelsestype) && !endret) return { utfall: 'ikke_behandlet_type' };
  let kropp: unknown;
  try {
    kropp = JSON.parse(rad.kropp);
  } catch {
    return { utfall: 'ugyldig_hendelse', melding: 'Kroppen er ikke gyldig JSON.' };
  }
  const issue = erObjekt(kropp) ? (kropp.issue ?? kropp.topic) : undefined;
  const prosjekt = erObjekt(kropp) ? kropp.project : undefined;
  if (!erObjekt(kropp) || !erObjekt(issue) || !erObjekt(prosjekt))
    return { utfall: 'ugyldig_hendelse', melding: 'Kroppen mangler issue eller project.' };
  const topicId = uuidMedBindestreker(issue.id ?? issue.guid);
  const board = uuidMedBindestreker(issue.boardId);
  const catendaProsjekt = uuidMedBindestreker(prosjekt.id);
  if (!topicId || !board || !catendaProsjekt)
    return {
      utfall: 'ugyldig_hendelse',
      melding: 'Topicen, boardet eller prosjektet er ikke en UUID.',
    };

  const kommando = {
    id: kommandoId(rad),
    // Uten tittelen: den leses fra Catenda og kan endres mellom to forsøk.
    sha256: kommandosum({ rute: 'innboks', hendelse: rad.hendelse_id, topic: topicId }),
  };
  // Et nytt forsøk etter en lagret sak gir saken fra kvitteringen, også uten en aktiv kobling,
  // et medlemskap eller en tittelavvisning (#963, #1210). Uten prosjekt eller tittelavvisning
  // leses den igjen: en sak et samtidig forsøk lagrer, endrer svaret fra de to oppslagene.
  const fraKvitteringen = async (): Promise<Behandling | null> => {
    const lagret = await innboksensSak(avh.datalag, catendaProsjekt, kommando);
    if (!lagret) return null;
    kjenteLoggfelter({ prosjekt_id: lagret.prosjekt_id });
    return {
      utfall: 'sak_opprettet',
      prosjektId: lagret.prosjekt_id,
      sakId: lagret.sak_id,
      topicId,
      boardId: board,
    };
  };

  const lagret = await fraKvitteringen();
  if (lagret) return lagret;

  // Topickoblingen først, så et nytt forsøk etter en opprettet sak når saken også når
  // topicboardet er byttet (#1210).
  const oppslag = await utenKontekst(avh.datalag)
    .input('catenda_prosjekt', sql.UniqueIdentifier, catendaProsjekt)
    .input('board', sql.UniqueIdentifier, board)
    .input('topic', sql.UniqueIdentifier, topicId)
    .execute<{
      prosjekt_id: string;
      fra_topickoblingen: boolean;
      prosjekt_aktivt: boolean;
    }>('koe_api.topicens_prosjekt');
  const prosjektId = oppslag.recordset[0]?.prosjekt_id;
  const sakenFinnes = oppslag.recordset[0]?.fra_topickoblingen === true;
  if (!prosjektId)
    return (
      (await fraKvitteringen()) ?? {
        utfall: endret ? 'ikke_behandlet_type' : 'ukjent_prosjekt',
        topicId,
      }
    );
  kjenteLoggfelter({ prosjekt_id: prosjektId });
  if (endret && !(await tittelAvvistFoer(avh.datalag, prosjektId, topicId)))
    return (await fraKvitteringen()) ?? { utfall: 'ikke_behandlet_type' };
  // Finnes saken alt, er et annet utfall enn saken uten boardet: `registrer_behandling` godtar
  // det gamle boardet bare med saken, og topicen skal ikke få en kommentar om at saken ikke er
  // opprettet (#1210).
  const ut = (utfall: Behandlingsutfall, melding?: string): Behandling => ({
    utfall,
    prosjektId,
    topicId,
    ...(utfall === 'sak_opprettet' || !sakenFinnes ? { boardId: board } : {}),
    ...(melding ? { melding } : {}),
  });

  // Før Catenda spørres og siden avgjøres (#2858, del B).
  if (oppslag.recordset[0].prosjekt_aktivt !== true) return ut('prosjekt_ikke_aktivt');

  if (!sakenFinnes) Object.assign(sted, { prosjektId, topicId, boardId: board });
  const topic = await avh.catenda.topic(board, topicId);
  if (!topic)
    throw new TopicenFinnesIkke(ut('ugyldig_hendelse', 'Catenda finner ikke topicen på boardet.'));
  if (topic.forfatter && topic.forfatter === (await avh.catenda.integrasjonensBruker()))
    return ut('laget_av_integrasjonen');
  if (topic.type !== TOPICTYPE) return ut('sakstype_ikke_stoettet');
  if (!topic.forfatter) return ut('ukjent_forfatter');
  const foer = await hentemerke(avh.datalag);
  const medlemmer = await avh.catenda.medlemmer(catendaProsjekt);
  const etter = await hentemerke(avh.datalag);
  const medlem = medlemmer.find((m) => m.subjekt === topic.forfatter);
  if (!medlem) return ut('ukjent_side');

  const aktor = await catendaIdentitet(avh.datalag, medlem);
  kjenteLoggfelter({ aktor_id: aktor });
  // Før siden: et nytt forsøk etter en lagret sak får saken, også om siden er endret (#963, #1106).
  const kvittert = await kvittertSak(avh.datalag, { aktor, prosjekt: prosjektId }, kommando);
  if (kvittert) return { ...ut('sak_opprettet'), sakId: kvittert };
  const side = await kontraktssideUtenSesjon(avh.datalag, avh.catenda, prosjektId, aktor, {
    catendaProsjekt,
    hentet: foer.hentet,
    merker: { foer: foer.merke, etter: etter.merke },
    medlemmer,
  });
  if (!side) return ut('ukjent_side');
  if (side.rolle === 'BH') return ut('topic_fra_bh');

  const tegn = tegnITittelen(topic.tittel);
  if (tegn) return ut('tittel_kan_ikke_vises', tegn);

  const opprett = { type: 'opprett_sak', sakstittel: topic.tittel };
  try {
    const utfall = await opprettSak(
      avh.datalag,
      { ...sesjonskontekst(aktor, prosjektId, side), kontraktsteam: side.kontraktsteam },
      kommando,
      () => {
        const vurdert = opprettelse(opprett, side.rolle);
        if (!vurdert.godtatt) return { skriv: false as const, avvisning: vurdert.avvisning };
        return { format: vurdert.format, data: vurdert.data };
      },
      { topic: { catendaProsjekt, board, topic: topicId, nummer: topic.nummer } }
    );
    if ('avvisning' in utfall) return ut('avvist', utfall.avvisning.melding);
    return { ...ut('sak_opprettet'), sakId: utfall.sak_id };
  } catch (feil) {
    if (feil instanceof TopicHarSak) return ut('topic_har_sak');
    if (feil instanceof KontraktInaktiv) return ut('prosjekt_ikke_aktivt');
    if (feil instanceof IngenTopicBoard) return ut('ukjent_prosjekt', feil.message);
    if (feil instanceof SkrivingAvvist) return ut('ukjent_side', feil.message);
    if (feil instanceof UgyldigKommando) return ut('avvist', feil.message);
    throw feil;
  }
}
