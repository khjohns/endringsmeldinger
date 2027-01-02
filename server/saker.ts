/**
 * Kjerneinngangene for saken: lesingen, kommandoene, opprettelsen og sakskoden (#1702).
 * Tilgangen hver inngang krever, står i rutene her, og ruteren i `app.ts` kontrollerer
 * den før behandleren kalles.
 */

import { loggFeil } from './logg.ts';
import { maaGodkjennes } from '../kjerne/kommandoer/godkjenning.ts';
import { opprettelse } from '../kjerne/kommandoer/opprettelse.ts';
import { utstedelse } from '../kjerne/kommandoer/endringsordre.ts';
import { henvisningForBestridelsen } from '../kjerne/kommandoer/bestridelse.ts';
import { sakensKode } from '../kjerne/format/brevet.ts';
import { lesJournal, sakstittelen, sakstypenTil } from '../kjerne/format/leser.ts';
import {
  utledJournal,
  vurder,
  type Kontekst as Brevkontekst,
  type Utfall,
} from '../kjerne/kommandoer/skriving.ts';
import {
  ENDRINGSORDRE,
  KRAV_OM_ENDRINGSORDRE,
  type Avvisning,
  type Journalrad,
  type Part,
  type Sakskode as Kjernesakskode,
} from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import {
  type Leveringskvittering,
  saksavslutningen,
  visning,
} from '../kjerne/utledning/visning.ts';
import { sesjonskontekst, type Kontraktstilgang } from './autorisasjon.ts';
import { UsikkertUtfall, UUID, type Kontekst, type Pool } from './datalag.ts';
import { fast, kontraktInaktiv, lagret, ugyldig, feilsvar, ukjenteFelt } from './inngang.ts';
import { lesSaken, lesSakensMaal, type Brevgrunnlag, type KnyttetSak } from './lager.ts';
import type { Sakslenke } from './catenda.ts';
import { sakenErAapen } from '../kjerne/utledning/predikater.ts';
import {
  IngenTopicBoard,
  InngaarAlleredeIEndringsordre,
  KommandoIdBrukt,
  KontraktInaktiv,
  kommandosum,
  LaasIkkeGitt,
  lesNesteSakskode,
  LoepenummerTatt,
  MidlertidigOpptatt,
  opprettSak,
  opprettSakMedPaaberopelse,
  SakFinnesIkke,
  SakIdBrukt,
  SkrivingAvvist,
  skrivHendelse,
  UgyldigKommando,
  utstedEndringsordre,
  Versjonskonflikt,
  type Avvist,
  type Godtatt,
  type Sakskode,
  type Skrivegrunnlag,
  type Skriveutfall,
} from './kommandoer.ts';
import { dageneStaar } from './forlengelser.ts';
import { filnavn, KontraktsforkortelseMangler, lagOppdrag } from './levering.ts';
import {
  brevfeltINySak,
  dokumentetINySak,
  feilINySak,
  medVarseletI,
  vedleggIder,
} from '../src/lib/kontroll/nysak.ts';
import {
  finnesIkke,
  medSide,
  type Avhengigheter,
  type Forespoersel,
  type Opprettelsesforespoersel,
  type Opprettelsesrute,
  type Saksrute,
  type Svar,
} from './rutetyper.ts';

/** Kjernens avvisning av kommandoen, i samme form fra hver inngang (#743). */
export const regelavvisning = ({
  feil,
  avvisning,
}: {
  feil: string;
  avvisning: Avvisning;
}): Svar => [
  400,
  { success: false, error: feil, rule: avvisning.regel, message: avvisning.melding },
];

/** Kommandoen kan være lagret. Klienten sender på nytt med samme kommando-ID og får kvitteringen (#418). */
export const utfallUsikkert = () =>
  feilsvar(
    503,
    'UTFALL_USIKKERT',
    'Det er usikkert om kommandoen ble lagret. Send den på nytt med samme kommando-ID.'
  );

/**
 * Svaret på en feil fra skrivelaget, felles for inngangene (#743). Skrivingen går i
 * én `transaksjon()`, som ruller tilbake når arbeidet kaster eller COMMIT ikke
 * sendes. Bare `UsikkertUtfall` (COMMIT uten svar) og `LaasIkkeGitt` (et annet
 * forsøk med samme ID kan committe) lar utfallet være uvisst. Hver annen feil er
 * kjent, med ingenting lagret, og gir 500 med en feilkode, ikke «Prøv igjen»
 * (oppdragsgiver 19.10, svar 3 i #764; #877 #893-1 og #893-2).
 */
function skriveavvisning(feil: unknown): Svar {
  if (feil instanceof SkrivingAvvist) return feilsvar(403, 'FORBIDDEN', 'Du har ikke tilgang.');
  if (feil instanceof KontraktInaktiv) return kontraktInaktiv();
  if (feil instanceof KontraktsforkortelseMangler)
    return feilsvar(
      409,
      'KONTRAKTSFORKORTELSE_MANGLER',
      'Prosjektet mangler kontraktsforkortelsen, så brevet kan ikke merkes. Brevet er ikke sendt.'
    );
  if (feil instanceof LoepenummerTatt)
    return feilsvar(
      409,
      'LOEPENUMMER_TATT',
      'En annen sak har fått nummeret i brevet. Brevet er ikke sendt. Se over brevet med det nye nummeret, og godkjenn det på nytt.'
    );
  if (feil instanceof UgyldigKommando) return ugyldig('Basen avviste kommandoen.');
  if (feil instanceof KommandoIdBrukt)
    return feilsvar(422, 'KOMMANDO_ID_BRUKT', 'Kommando-ID-en er brukt for en annen kommando.');
  if (feil instanceof UsikkertUtfall || feil instanceof LaasIkkeGitt) return utfallUsikkert();
  // Totalentreprenøren får også meldingen, så den sier ikke hva brevet ventet på (#3635).
  if (feil instanceof MidlertidigOpptatt)
    return feilsvar(503, 'MIDLERTIDIG_OPPTATT', 'Brevet ble ikke sendt. Prøv igjen om litt.');
  loggFeil('Kommandoen ble ikke lagret', feil);
  return feilsvar(500, 'INTERNAL_ERROR', 'Kommandoen ble ikke lagret på grunn av en feil.');
}

/** Kommando-ID-en fra kroppen når den er en UUID med små bokstaver, som basen krever (51422). */
export const kommandoId = (kropp: Record<string, unknown>): string | null =>
  typeof kropp.kommando_id === 'string' && UUID.test(kropp.kommando_id) ? kropp.kommando_id : null;
export const erHeltall = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Starter leveringen straks. Kommandoen er lagret, så en feil her gir ikke et annet svar (#3380). */
export function vekk(avh: Required<Avhengigheter>): void {
  try {
    avh.vekkJobbkjoereren();
  } catch (feil) {
    loggFeil('Jobbkjøreren ble ikke vekket; jobben tas i neste runde', feil);
  }
}

/** Visningen av journalen, med versjonen den er regnet fra. */
function sakenSomVises(
  journal: Journalrad[],
  kjerne: Kjerne,
  oppdrag: readonly Leveringskvittering[]
) {
  const u = utledJournal(journal, kjerne);
  return { versjon: u.versjon, visning: visning(u, kjerne.regler, oppdrag) };
}

/**
 * En knyttet sak til «Knyttet til» (GR-U40 punkt 9, VS-U146 punkt 20), regnet når saken leses. Er
 * `forstaatt` usann, sier ikke `avslutning: null` at saken er åpen.
 */
function knyttetSomVises({ sakId, sakskode, journal }: KnyttetSak, kjerne: Kjerne) {
  const u = utledJournal(journal, kjerne);
  return {
    sak_id: sakId,
    sakskode,
    sakstittel: sakstittelen(u.journal),
    forstaatt: u.forstaatt,
    avslutning: saksavslutningen(u),
  };
}

/** Statusen brevet leveres med, og om saken er åpen, etter den siste raden i `journal`. */
function etterRaden(journal: Journalrad[], kjerne: Kjerne) {
  const u = utledJournal(journal, kjerne);
  return { status: visning(u, kjerne.regler).status, aapen: sakenErAapen(u) };
}

const visSaken = ({ bruker, prosjekt, side, sakId }: Forespoersel, avh: Required<Avhengigheter>) =>
  sakssvar(
    avh,
    sesjonskontekst(bruker.id, prosjekt.prosjektId, side),
    sakId,
    side?.rolle ?? null,
    prosjekt.oppsett.kontraktAktiv,
    side !== null && prosjekt.rolle !== 'viewer'
  );

/** Saken slik aktøren i konteksten når den, med `part` som leserens side. */
export async function sakssvar(
  avh: Required<Avhengigheter>,
  kontekst: Kontekst,
  sakId: string,
  part: Kontraktstilgang['rolle'] | null,
  kontraktAktiv: boolean,
  kanForeslaaSakskode = false
): Promise<Svar> {
  let saken;
  try {
    saken = await lesSaken(avh.datalag, kontekst, sakId, {
      navn: true,
      merking: true,
      brevlesing: part !== null,
      knyttede: true,
    });
  } catch (feil) {
    if (feil instanceof SakFinnesIkke) return finnesIkke();
    throw feil;
  }
  const {
    journal,
    oppdrag,
    navn,
    navnefeil,
    sakskode,
    kontraktsforkortelse,
    brevhode,
    klokkaIBasen,
    knyttede,
  } = saken;
  // Et navneoppslag som feiler, gir identiteten (CLAUDE.md). Loggen har feilen, ingen navn.
  if ('navnefeil' in saken) loggFeil('Navneoppslaget i saken feilet', navnefeil, 'warn');
  return [
    200,
    {
      success: true,
      part,
      kontrakt_aktiv: kontraktAktiv,
      leste_brev: saken.lesteBrev,
      sakskode,
      kontraktsforkortelse,
      brevhode,
      klokka_i_basen: klokkaIBasen,
      kan_foreslaa_sakskode: sakskode === null && kanForeslaaSakskode,
      opprettet_fra: knyttede?.opprettetFra
        ? knyttetSomVises(knyttede.opprettetFra, avh.kjerne)
        : null,
      nye_saker: (knyttede?.nyeSaker ?? []).map((s) => knyttetSomVises(s, avh.kjerne)),
      ...sakenSomVises(journal, avh.kjerne, oppdrag),
      journal: journal.map((r) => ({
        event_id: r.event_id,
        versjon: r.versjon,
        event_type: r.event_type,
        tidsstempel: r.tidsstempel,
        aktor_rolle: r.aktor_rolle,
        // Navnet vises for alle som kan lese saken (oppdragsgiver 18.10, #820).
        aktor_navn: navn.get(r.aktor_id) ?? r.aktor_id,
        format: r.format,
        data: r.data,
      })),
      leveringsoppdrag: oppdrag.map((o) => ({
        id: o.id,
        event_id: o.event_id,
        dokumentnoekkel: o.dokumentnoekkel,
        filnavn: filnavn(o.innhold),
        innhold_sha256: o.innhold_sha256,
        opprettet: o.opprettet,
        levert: o.levert,
        vedlegg: o.vedlegg,
        stanset: o.stanset,
      })),
      catenda_lenke: avh.sakslenke
        ? await catendaLenke(avh.datalag, kontekst, sakId, avh.sakslenke)
        : null,
    },
  ];
}

/**
 * Lenken til saken i Catenda. Den er en visningsdetalj: et oppslag som feiler, gir
 * ingen lenke og velter ikke lesingen, som navnet (CLAUDE.md).
 */
async function catendaLenke(
  datalag: Pool,
  kontekst: Kontekst,
  sakId: string,
  sakslenke: Sakslenke
): Promise<string | null> {
  try {
    const maal = await lesSakensMaal(datalag, kontekst, sakId);
    return maal && sakslenke(maal);
  } catch (feil) {
    loggFeil('Oppslaget av lenken til Catenda i saken feilet', feil, 'warn');
    return null;
  }
}

/** Sakens kode til kjernen, som setter den i tittelen (LV-U27, LV-U44). */
const tilKjernen = ({ kode, loepenummer }: Sakskode): Kjernesakskode => ({ kode, loepenummer });

/** `skriveavvisning`, og svaret når saken er endret eller ikke finnes. */
export function saksavvisning(feil: unknown): Svar {
  if (feil instanceof Versjonskonflikt)
    return [
      409,
      {
        success: false,
        error: 'VERSJONSKONFLIKT',
        expected_version: feil.forventet,
        current_version: feil.faktisk,
        message: 'Saken er endret. Last den inn på nytt.',
      },
    ];
  if (feil instanceof SakFinnesIkke) return finnesIkke();
  return skriveavvisning(feil);
}

/**
 * Konteksten kjernen lager et brev i saken med: aktøren, siden og teamet fra konteksten basen
 * stempler, og resten fra det skrivingen har lest.
 */
export const kjernekontekst = (
  {
    tidspunkt,
    sakskode,
    kontraktsforkortelse,
    brevhode,
    kontraktsfrister,
    endringsordren,
  }: Pick<
    Skrivegrunnlag,
    | 'tidspunkt'
    | 'sakskode'
    | 'kontraktsforkortelse'
    | 'brevhode'
    | 'kontraktsfrister'
    | 'endringsordren'
  >,
  kontekst: Kontekst & { side: Part },
  sakId: string,
  nyId: () => string
): Brevkontekst => ({
  sakId,
  aktoerId: kontekst.aktor,
  part: kontekst.side,
  teamId: kontekst.team ?? null,
  tidspunkt: () => tidspunkt,
  nyId,
  sakskode: tilKjernen(sakskode),
  kontraktsforkortelse,
  brevhode,
  kontraktsfrister,
  endringsordren,
});

/** EO-saken påberopelsen i kommandoen bestrider utsagn i (EO-U55), eller `null`. */
function endringsordrenSomBestrides(kommando: unknown): string | null {
  const { type, bestrider } = (kommando ?? {}) as {
    type?: unknown;
    bestrider?: { endringsordre?: unknown } | null;
  };
  const eo = type === 'krav' ? bestrider?.endringsordre : undefined;
  return typeof eo === 'string' ? eo : null;
}

/**
 * Om totalentreprenøren krever noe, godtar et svar eller trekker bestridelsen av en post (EO-U95), så kjernen
 * trenger sakene om posten (#3325).
 */
function gjelderPosten(kommando: unknown): boolean {
  const { type, trekker_bestridelsen: trekker } = (kommando ?? {}) as {
    type?: unknown;
    trekker_bestridelsen?: unknown;
  };
  if (type === 'krav' || type === 'aksept') return true;
  return type === 'trekk_av_bestridelse' || (type === 'trekk' && trekker !== undefined);
}

type AvvistAvKjernen = Extract<Utfall, { godtatt: false }>;

/** Raden kjernen lager for `kommando`, med oppdraget for den. */
export function skriveutfall(
  konteksten: Brevkontekst,
  { journal, vedlegg }: Skrivegrunnlag,
  kommando: unknown,
  { kjerne, nyId }: Pick<Required<Avhengigheter>, 'kjerne' | 'nyId'>
): Skriveutfall<AvvistAvKjernen> {
  return somGodtatt(vurder(kommando, konteksten, journal, kjerne, vedlegg), journal, {
    kjerne,
    nyId,
  });
}

/** Raden etter `journal` i utfallet fra kjernen, med oppdraget for den, eller avvisningen. */
function somGodtatt(
  vurdert: Utfall,
  journal: Journalrad[],
  { kjerne, nyId }: Pick<Required<Avhengigheter>, 'kjerne' | 'nyId'>
): Godtatt | Avvist<AvvistAvKjernen> {
  if (!vurdert.godtatt) return { skriv: false, avvisning: vurdert };
  const [rad] = vurdert.hendelser;
  const { status, aapen } = etterRaden([...journal, rad], kjerne);
  const bestridelsen = henvisningForBestridelsen(rad);
  return {
    skriv: true,
    rad,
    aapen,
    oppdrag: (maal) => lagOppdrag(rad, maal, status, kjerne, nyId),
    ...(bestridelsen
      ? {
          henvisninger: [
            {
              sakId: bestridelsen.sakId,
              art: bestridelsen.henvisning.art,
              utsagn: bestridelsen.henvisning.utsagn,
            },
          ],
        }
      : {}),
  };
}

const KOMMANDOKROPP = new Set(['expected_version', 'kommando', 'kommando_id']);
const OPPRETTELSESKROPP = new Set(['kommando', 'kommando_id']);

/** Avbryter skrivingen av et svar som ikke har gått gjennom godkjenningen (GFK-U34 punkt 1). */
class MaaGodkjennes extends Error {}

async function sendKommando(f: Forespoersel, avh: Required<Avhengigheter>): Promise<Svar> {
  const { bruker, prosjekt, side, sakId, kropp } = f;
  const forventet = kropp.expected_version;
  if (!erHeltall(forventet)) return ugyldig('expected_version må være et heltall ≥ 0.');
  if (kropp.kommando === undefined) return ugyldig('kommando er påkrevd.');
  const id = kommandoId(kropp);
  if (id === null) return ugyldig('kommando_id mangler eller er ikke en UUID med små bokstaver.');
  const kommando = {
    id,
    sha256: kommandosum({
      rute: 'kommando',
      sak_id: sakId,
      expected_version: forventet,
      kommando: kropp.kommando,
    }),
  };
  // Kjernen får aktøren, siden og teamet fra samme kontekst som basen (#739 punkt 4).
  const kontekst = sesjonskontekst(bruker.id, prosjekt.prosjektId, medSide(side));
  const eo = endringsordrenSomBestrides(kropp.kommando);
  let utfall;
  try {
    utfall = await skrivHendelse(
      avh.datalag,
      kontekst,
      sakId,
      forventet,
      kommando,
      (grunnlag) => {
        const vurdert = skriveutfall(
          kjernekontekst(grunnlag, kontekst, sakId, avh.nyId),
          grunnlag,
          kropp.kommando,
          avh
        );
        // Etter kjernens vurdering, så en kommando kjernen avviser, beholder regelen sin.
        if (vurdert.skriv && maaGodkjennes(vurdert.rad)) throw new MaaGodkjennes();
        return vurdert;
      },
      {
        dageneStaar: dageneStaar(kropp.kommando),
        // Viser saken til seg selv, avviser kjernen den som en sak uten endringsordre.
        bestrider: eo === null || eo === sakId ? undefined : eo,
        kravEllerAksept: gjelderPosten(kropp.kommando),
      }
    );
  } catch (feil) {
    if (feil instanceof MaaGodkjennes)
      return feilsvar(
        409,
        'SVARET_MAA_GODKJENNES',
        'Svaret må godkjennes før det sendes. Last inn siden på nytt, og legg fram svaret til godkjenning.'
      );
    return saksavvisning(feil);
  }
  if (!utfall.skriv) return regelavvisning(utfall.avvisning);
  vekk(avh);
  // Saken leses ikke på nytt her: et lagret brev skal ikke få en feil som svar (#3380).
  // Klienten henter den for seg, med tilgangskontrollen for lesingen.
  const { event_id, versjon } = utfall.rad;
  return lagret([201, { success: true, event_id, versjon }], utfallUsikkert);
}

/**
 * Oppretter saken og den første påberopelsen i én handling (KT-U11, #1487). Saks-ID-en er
 * klientens, fordi brevteksten har saksnummeret (LV-U4). Feltet heter `ny_sak_id`, ikke
 * `sak_id`, som tilgangskontrollen leser som en sak kroppen viser til og krever i prosjektet. Tittelen er én verdi, skrevet som
 * `sakstittel` i `sak_opprettet`, og brevteksten bruker den som navnet på forholdet (LV-U43). Kjernen prøver
 * påberopelsen mot `sak_opprettet` i minnet, med basens klokke, før noe skrives.
 *
 * Vedleggene i `paaberopelse.dokumentasjon` er lastet opp før saken fantes (#1037). Har TE
 * alt varslet etter punkt 32.2 utenfor løsningen, står det i `varsel` med datoen og filen, som
 * også ligger ved påberopelsen. Dokumentet legges til som versjon 2, og påberopelsen er versjon 3 og
 * bygger på varselet i det (VS-U146 punkt 10).
 *
 * `opprettet_fra_sak` er saken den nye kommer fra, når totalentreprenøren oppgir den (GR-U40 punkt 9).
 * Tilgangskontrollen krever den i prosjektet før behandleren kalles (RV-07).
 */
async function opprettMedPaaberopelse(
  { bruker, prosjekt, side, kropp }: Opprettelsesforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const feil = feilINySak(kropp);
  if (feil) return ugyldig(feil);
  // `feilINySak` har prøvd formen på feltene.
  const {
    kommando_id: id,
    ny_sak_id: sakId,
    tittel,
    paaberopelse,
    varsel,
    opprettet_fra_sak: fraSakId = null,
  } = kropp as {
    kommando_id: string;
    ny_sak_id: string;
    tittel: string;
    paaberopelse: Record<string, unknown> & { innhold: Record<string, unknown> };
    varsel?: Record<string, unknown>;
    opprettet_fra_sak?: string;
  };
  const vedleggider = vedleggIder(paaberopelse);
  const brev = brevfeltINySak(kropp);
  const krav = {
    ...paaberopelse,
    // LV-U43: tittelen er sakstittelen og navnet på forholdet; kravet har ingen egen.
    innhold: paaberopelse.innhold,
    ...brev,
  };
  const kommando = {
    id,
    sha256: kommandosum({
      rute: 'ny_sak',
      ny_sak_id: sakId,
      tittel,
      paaberopelse,
      opprettet_fra_sak: fraSakId ?? undefined,
      ...brev,
      varsel,
    }),
  };
  const kontekst = {
    ...sesjonskontekst(bruker.id, prosjekt.prosjektId, side),
    kontraktsteam: side.kontraktsteam,
  };
  let utfall;
  try {
    utfall = await opprettSakMedPaaberopelse(
      avh.datalag,
      kontekst,
      sakId,
      kommando,
      vedleggider,
      (grunnlag) => {
        const { tidspunkt, vedlegg, fraJournalen } = grunnlag;
        const nySak = opprettelse(
          { type: 'opprett_sak', sakstittel: tittel },
          side.rolle,
          fraSakId !== null && fraJournalen
            ? {
                sakId: fraSakId,
                sakstype: sakstypenTil(lesJournal(fraJournalen, avh.kjerne.leserformat)),
              }
            : null
        );
        if (!nySak.godtatt) return { skriv: false, avvisning: nySak };
        const opprettet: Journalrad = {
          event_id: avh.nyId(),
          sak_id: sakId,
          event_type: 'sak_opprettet',
          versjon: 1,
          tidsstempel: tidspunkt.toISOString(),
          aktor_id: kontekst.aktor.toLowerCase(),
          aktor_rolle: kontekst.side,
          aktor_team_id: kontekst.team ?? null,
          refererer_til_event_id: null,
          format: nySak.format,
          data: nySak.data,
        };
        const skriv = (kommandoen: unknown, t: Date, journal: Journalrad[]) =>
          somGodtatt(
            vurder(
              kommandoen,
              kjernekontekst({ ...grunnlag, tidspunkt: t }, kontekst, sakId, avh.nyId),
              journal,
              avh.kjerne,
              vedlegg
            ),
            journal,
            avh
          );
        if (varsel === undefined) {
          const paaberopelsen = skriv(krav, tidspunkt, [opprettet]);
          return paaberopelsen.skriv ? { ...paaberopelsen, opprettet } : paaberopelsen;
        }
        const dokumentet = skriv(dokumentetINySak(varsel), tidspunkt, [opprettet]);
        if (!dokumentet.skriv) return dokumentet;
        const { rad } = dokumentet;
        return {
          ...dokumentet,
          opprettet,
          paaberopelse: (t) => skriv(medVarseletI(krav, rad), t, [opprettet, rad]),
        };
      },
      { fraSakId, bestrider: endringsordrenSomBestrides(paaberopelse) }
    );
  } catch (feil) {
    if (feil instanceof IngenTopicBoard)
      return feilsvar(
        409,
        'INGEN_TOPIC_BOARD',
        'Prosjektet har ikke noe topic-board i Catenda for nye saker. Saken er ikke opprettet.'
      );
    if (feil instanceof SakIdBrukt)
      return feilsvar(409, 'SAK_ID_BRUKT', 'Saks-ID-en er brukt. Saken er ikke opprettet.');
    return saksavvisning(feil);
  }
  if (utfall.skriv === false) return regelavvisning(utfall.avvisning);
  vekk(avh);
  // Påberopelsen er den siste raden, så `versjon` er sakens (#1507).
  const { rad } = utfall;
  return lagret(
    [201, { success: true, sak_id: rad.sak_id, event_id: rad.event_id, versjon: rad.versjon }],
    utfallUsikkert
  );
}

/**
 * Oppretter saken med `sak_opprettet` som versjon 1. Kjernen avgjør om kommandoen
 * godtas, med parten fra kontraktsteamet; basen lager saks-ID-en. En kropp med `ny_sak_id`
 * oppretter saken med den første påberopelsen (#1487). Formen uten påberopelse brukes av
 * skjemaet og `saksrute.ts` til de går over (#1499).
 */
async function opprettNySak(
  forespoersel: Opprettelsesforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  if ('ny_sak_id' in forespoersel.kropp) return opprettMedPaaberopelse(forespoersel, avh);
  const { bruker, prosjekt, side, kropp } = forespoersel;
  const ukjent = ukjenteFelt(kropp, OPPRETTELSESKROPP);
  if (ukjent) return ukjent;
  if (kropp.kommando === undefined) return ugyldig('kommando er påkrevd.');
  const id = kommandoId(kropp);
  if (id === null) return ugyldig('kommando_id mangler eller er ikke en UUID med små bokstaver.');
  let utfall;
  try {
    const kommando = { id, sha256: kommandosum({ rute: 'opprettelse', kommando: kropp.kommando }) };
    // Kjernen vurderer etter at kvitteringen er lest, så et gjentak får saken (#792 punkt 2).
    utfall = await opprettSak(
      avh.datalag,
      {
        ...sesjonskontekst(bruker.id, prosjekt.prosjektId, side),
        kontraktsteam: side.kontraktsteam,
      },
      kommando,
      () => {
        const vurdert = opprettelse(kropp.kommando, side.rolle);
        if (!vurdert.godtatt) return { skriv: false as const, avvisning: vurdert };
        return { format: vurdert.format, data: vurdert.data };
      }
    );
  } catch (feil) {
    if (feil instanceof IngenTopicBoard)
      return feilsvar(
        409,
        'INGEN_TOPIC_BOARD',
        'Prosjektet har ikke noe topic-board i Catenda for nye saker. Saken er ikke opprettet.'
      );
    return skriveavvisning(feil);
  }
  if ('avvisning' in utfall) return regelavvisning(utfall.avvisning);
  vekk(avh);
  return lagret(
    [201, { success: true, sak_id: utfall.sak_id, versjon: utfall.versjon }],
    utfallUsikkert
  );
}

const UTSTEDELSESKROPP = new Set(['kommando', 'kommando_id', 'ny_sak_id', 'versjoner']);

/** Versjonene klienten har lest av KOE-sakene, når formen er `[{ sak_id, versjon }]`. */
function versjonene(v: unknown): { sakId: string; forventet: number }[] | null {
  if (!Array.isArray(v)) return null;
  const lest = v.map((x: unknown) =>
    typeof x === 'object' &&
    x !== null &&
    Object.keys(x).length === 2 &&
    typeof (x as Record<string, unknown>).sak_id === 'string' &&
    erHeltall((x as Record<string, unknown>).versjon)
      ? {
          sakId: (x as { sak_id: string }).sak_id,
          forventet: (x as { versjon: number }).versjon,
        }
      : null
  );
  return lest.every((x) => x !== null) ? (lest as { sakId: string; forventet: number }[]) : null;
}

/**
 * Meldingen når skranken `sakrelasjon_hoeyst_en_endringsordre` avviste henvisningen, fordi en
 * annen endringsordre med en av sakene ble sendt samtidig (EO-U49 punkt 7). Saken og
 * endringsordren leses etter at transaksjonen er rullet tilbake.
 */
async function sakenSomAltInngaar(
  avh: Required<Avhengigheter>,
  kontekst: Kontekst,
  berorte: readonly { sakId: string }[]
): Promise<string> {
  try {
    for (const { sakId } of berorte) {
      const saken = await lesSaken(avh.datalag, kontekst, sakId, { merking: true });
      const eo = utledJournal(saken.journal, avh.kjerne).inngaarIEndringsordre?.sak;
      if (!eo) continue;
      const { sakskode } = await lesSaken(avh.datalag, kontekst, eo, { merking: true });
      if (!saken.sakskode || !sakskode) break;
      return `Sak ${sakensKode(saken.sakskode)} inngår alt i endringsordre ${sakensKode(sakskode)}, som ble sendt samtidig.`;
    }
  } catch (feil) {
    loggFeil('Endringsordren saken alt inngår i, ble ikke lest', feil, 'warn');
  }
  return 'En av sakene inngår alt i en endringsordre som ble sendt samtidig.';
}

/**
 * Byggherren utsteder en endringsordre i en ny EO-sak (EO-U49 punkt 1, 5–8 og 20, #2999 del 1).
 * `ny_sak_id` er klientens ID for EO-saken, som brevet har saksnummeret til. `kommando` er
 * kjernens `utstede_endringsordre`, og `kommando.omfatter` er KOE-sakene, som
 * tilgangskontrollen krever i prosjektet før behandleren kalles (RV-07). `versjoner` har
 * versjonen klienten har lest av hver av dem, så en sak endret etterpå avvises (EO-U25).
 */
async function utstedEndringsordren(
  { bruker, prosjekt, side, kropp }: Opprettelsesforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const id = kommandoId(kropp);
  if (id === null) return ugyldig('kommando_id mangler eller er ikke en UUID med små bokstaver.');
  const sakId = kropp.ny_sak_id;
  if (typeof sakId !== 'string' || !UUID.test(sakId))
    return ugyldig('ny_sak_id mangler eller er ikke en UUID med små bokstaver.');
  const k = kropp.kommando as Record<string, unknown> | undefined;
  const omfatter = k?.omfatter;
  const berorte = versjonene(kropp.versjoner);
  if (
    !berorte ||
    !Array.isArray(omfatter) ||
    berorte.length !== omfatter.length ||
    berorte.some((b) => !omfatter.includes(b.sakId))
  )
    return ugyldig('versjoner må ha sak_id og versjon for hver sak i kommando.omfatter.');
  const kommando = {
    id,
    sha256: kommandosum({
      rute: 'endringsordre',
      ny_sak_id: sakId,
      kommando: kropp.kommando,
      versjoner: kropp.versjoner,
    }),
  };
  const kontekst = {
    ...sesjonskontekst(bruker.id, prosjekt.prosjektId, side),
    kontraktsteam: side.kontraktsteam,
  };
  let utfall;
  try {
    utfall = await utstedEndringsordre(
      avh.datalag,
      kontekst,
      sakId,
      kommando,
      berorte,
      ({
        tidspunkt,
        sakskode,
        omfattet,
        inngaarI,
        endringsordrene,
        kontraktsforkortelse,
        brevhode,
        kontraktsfrister,
      }) => {
        const vurdert = utstedelse(
          kropp.kommando,
          {
            sakId,
            aktoerId: kontekst.aktor,
            part: kontekst.side,
            teamId: kontekst.team ?? null,
            tidspunkt: () => tidspunkt,
            nyId: avh.nyId,
            sakskode: tilKjernen(sakskode),
            kontraktsforkortelse,
            brevhode,
            kontraktsfrister,
            endringsordren: undefined,
          },
          omfattet,
          avh.kjerne,
          { inngaarI: (eo) => inngaarI.get(eo) ?? null, endringsordrene }
        );
        if (!vurdert.godtatt) return { skriv: false, avvisning: vurdert };
        const { opprettet, brev } = vurdert;
        const { status, aapen } = etterRaden([opprettet, brev], avh.kjerne);
        return {
          skriv: true,
          opprettet,
          rad: brev,
          aapen,
          oppdrag: (maal) => lagOppdrag(brev, maal, status, avh.kjerne, avh.nyId),
          henvisninger: vurdert.omfatter.map((sak) => ({
            sakId: sak,
            art: 'inngaar_i_endringsordre' as const,
          })),
        };
      }
    );
  } catch (feil) {
    if (feil instanceof InngaarAlleredeIEndringsordre)
      return feilsvar(
        409,
        'INNGAAR_ALLEREDE_I_ENDRINGSORDRE',
        `${await sakenSomAltInngaar(avh, kontekst, berorte)} Endringsordren er ikke sendt.`
      );
    if (feil instanceof Versjonskonflikt)
      return feilsvar(409, 'VERSJONSKONFLIKT', 'En av sakene er endret. Last den inn på nytt.');
    if (feil instanceof SakFinnesIkke) return finnesIkke();
    if (feil instanceof IngenTopicBoard)
      return feilsvar(
        409,
        'INGEN_TOPIC_BOARD',
        'Prosjektet har ikke noe topic-board i Catenda for nye saker. Endringsordren er ikke sendt.'
      );
    if (feil instanceof SakIdBrukt)
      return feilsvar(409, 'SAK_ID_BRUKT', 'Saks-ID-en er brukt. Endringsordren er ikke sendt.');
    return skriveavvisning(feil);
  }
  if ('avvisning' in utfall) return regelavvisning(utfall.avvisning);
  vekk(avh);
  return lagret(
    [201, { success: true, sak_id: utfall.rad.sak_id, event_id: utfall.rad.event_id }],
    utfallUsikkert
  );
}

/**
 * Koden og løpenummeret brevkontrollen viser (LV-U46), i formen kjernen tar, og
 * kontraktsforkortelsen henvisningene i brevteksten bruker (LV-U44), og tidspunktet i basen
 * (U-5 i BF-46).
 */
const sakskodesvar = ({
  kode,
  loepenummer,
  tildelt,
  klokkaIBasen,
  ...brevgrunnlag
}: Sakskode & Brevgrunnlag & { klokkaIBasen: string }): Svar => [
  200,
  { success: true, kode, loepenummer, tildelt, ...brevgrunnlag, klokka_i_basen: klokkaIBasen },
];

async function visSakskode(f: Forespoersel, avh: Required<Avhengigheter>): Promise<Svar> {
  const kontekst = sesjonskontekst(f.bruker.id, f.prosjekt.prosjektId, medSide(f.side));
  try {
    return sakskodesvar(await lesNesteSakskode(avh.datalag, kontekst, f.sakId, null));
  } catch (feil) {
    return skriveavvisning(feil);
  }
}

/**
 * For en ny sak: en ID uten kode, så svaret er det neste nummeret for koden. Totalentreprenøren
 * oppretter en KOE-sak (KT-U10), og byggherren en EO-sak med endringsordren (EO-U49 punkt 1).
 */
async function visSakskodeForNySak(
  f: Opprettelsesforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const kontekst = sesjonskontekst(f.bruker.id, f.prosjekt.prosjektId, f.side);
  const sakstype = f.side.rolle === 'BH' ? ENDRINGSORDRE : KRAV_OM_ENDRINGSORDRE;
  try {
    return sakskodesvar(await lesNesteSakskode(avh.datalag, kontekst, avh.nyId(), sakstype));
  } catch (feil) {
    return skriveavvisning(feil);
  }
}

const SAK = '([^/]+)';

export const KJERNERUTER: readonly Saksrute[] = [
  {
    metode: 'GET',
    sti: new RegExp(`^/api/kjerne/saker/${SAK}$`),
    eksempel: (s) => `/api/kjerne/saker/${s}`,
    tilgang: {
      prosjektrolle: 'viewer',
      kontraktsrolle: 'lesing',
    },
    behandle: visSaken,
  },
  {
    metode: 'POST',
    sti: new RegExp(`^/api/kjerne/saker/${SAK}/kommandoer$`),
    eksempel: (s) => `/api/kjerne/saker/${s}/kommandoer`,
    tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves' },
    kroppsfelt: KOMMANDOKROPP,
    behandle: sendKommando,
  },
  {
    metode: 'GET',
    sti: new RegExp(`^/api/kjerne/saker/${SAK}/sakskode$`),
    eksempel: (s) => `/api/kjerne/saker/${s}/sakskode`,
    // Nummeret avhenger av siden, så det krever kontraktsrollen, som skrivingen.
    tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves' },
    behandle: visSakskode,
  },
];

export const OPPRETTELSE: Opprettelsesrute = {
  metode: 'POST',
  ...fast('/api/kjerne/saker'),
  tilgang: {
    prosjektrolle: 'member',
    kontraktsrolle: 'kreves',
    nySak:
      'Opprettelsen: saken finnes ikke før kommandoen er lagret, så stien har ingen sak. Prosjektet er det i `X-Project-ID`, og bare TE oppretter (KT-U12 punkt 2, #696).',
  },
  kroppsfelt: {
    behandleren:
      'To former: kommandoen, og saken med påberopelsen når kroppen har `ny_sak_id`. `opprettNySak` prøver feltene med `OPPRETTELSESKROPP`, og `feilINySak` med sine.',
  },
  behandle: opprettNySak,
};

export const SAKSKODE_FOR_NY_SAK: Opprettelsesrute = {
  metode: 'GET',
  ...fast('/api/kjerne/sakskode'),
  tilgang: {
    prosjektrolle: 'member',
    kontraktsrolle: 'kreves',
    nySak:
      'Brevkontrollen for en ny sak viser nummeret saken vil få (LV-U46), før saken finnes, så stien har ingen sak. Prosjektet er det i `X-Project-ID`. Siden avgjør koden: KOE for totalentreprenøren og EO for byggherren.',
  },
  behandle: visSakskodeForNySak,
};

export const UTSTEDELSE: Opprettelsesrute = {
  metode: 'POST',
  ...fast('/api/kjerne/endringsordrer'),
  tilgang: {
    prosjektrolle: 'member',
    kontraktsrolle: 'kreves',
    nySak:
      'Utstedelsen av en endringsordre: EO-saken finnes ikke før kommandoen er lagret, så stien har ingen sak. Prosjektet er det i `X-Project-ID`, KOE-sakene i `kommando.omfatter` og `versjoner` må være i prosjektet, og bare BH utsteder (EO-U49 punkt 1).',
  },
  kroppsfelt: UTSTEDELSESKROPP,
  behandle: utstedEndringsordren,
};
