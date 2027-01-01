/**
 * Kommandoene som skriver saksregisteret og journalen i SQL Server (#53, del 3a):
 * `koe_api.opprett_sak` og `koe_api.skriv_hendelse`, hver i én `transaksjon()`
 * (`server/datalag.ts`). Aktøren, siden, teamet og prosjektet er konteksten, og
 * basen stempler dem i raden. Tidspunktet er basens klokke (DL-U3): saken får det
 * av `opprett_sak`, og et brev regnes med tidspunktet `koe_api.skrivetidspunkt`
 * gir, som `skriv_hendelse` krever.
 *
 * Leveringsmålet leses i skrivetransaksjonen og gis til `lag`. Kjernebufferen
 * skrives ikke her (B-10). `opprett_sak` legger jobben for topicen i Catenda inn i
 * samme transaksjon som saken (KT-U3, #741).
 *
 * Hver kommando har en ID fra klienten og en kvittering i samme transaksjon som
 * brevet (invariant 4, #418). Samme ID med samme innhold gir brevet fra
 * kvitteringen uten å skrive, og samme ID med et annet innhold avvises.
 *
 * Vedleggene kommandoen kan binde, leses i skrivetransaksjonen og gis til `lag`, og
 * `koe_api.bind_vedlegg` binder dem brevet viser til, etter at brevet er skrevet
 * (arbeidsvalg 3 og 4 i #790). Et gjentak med kvittering binder ikke på nytt (KT-U5).
 */

import { randomUUID } from 'node:crypto';
import { loggFeil } from './logg.ts';
import type { Kontraktsteam } from './autorisasjon.ts';
import type { Registrertfrist } from '../kjerne/spor/frist/format.ts';
import { lesKontraktsfrister } from './kontraktsfrister.ts';
import type { Vedleggsoppslag } from '../kjerne/kommandoer/skriving.ts';
import { henvisningsrad } from '../kjerne/kommandoer/henvisning.ts';
import type { LestKoeSak } from '../kjerne/kommandoer/endringsordre.ts';
import type { LestAnnenSak, LestEndringsordre } from '../kjerne/kommandoer/bestridelse.ts';
import { lesJournal as tolkJournal } from '../kjerne/format/leser.ts';
import {
  bestridelseneIEndringsordren,
  endringsordrebrevet,
} from '../kjerne/utledning/endringsordre.ts';
import { KJERNE } from '../kjerne/versjon.ts';
import { utledJournal } from '../kjerne/sakstyper/register.ts';
import {
  ENDRINGSORDRE,
  KRAV_OM_ENDRINGSORDRE,
  type Journalrad,
  type Relasjonsart,
  type Sakskode as Kjernesakskode,
  type Sakstype,
  type Vedlegg,
} from '../kjerne/typer.ts';
import {
  BLOKKERT,
  feilnummer,
  FOR_GAMMELT,
  ID_BRUKT,
  INGEN_BOARD,
  KONFLIKT,
  KONTRAKT_INAKTIV,
  LAAS_FEILET,
  OPPTATT,
  LAAS_IKKE_GITT,
  LOEPENUMMER_TATT,
  NEKTET,
  sql,
  Tilbakerulling,
  transaksjon,
  UGYLDIG,
  UNIK_INDEKS,
  UNIK_NOEKKEL,
  UUID,
  type Foresp,
  type Kontekst,
  type Pool,
} from './datalag.ts';
import { sha256, sjekksum } from './sjekksum.ts';
import {
  IngenLeveringsmaal,
  lesJournal,
  lesKlokkaIBasen,
  lesBrevgrunnlag,
  type Brevgrunnlag,
  lesLeveringsmaal,
  lesTildeltSakskode,
  SakFinnesIkke,
  skrevetAvKjernen,
  Versjonskonflikt,
  type Leveringsmaal,
  type Oppdragsrad,
} from './lager.ts';
import { sakenErAapen } from '../kjerne/utledning/predikater.ts';
import { saksmapper, type Oppdragsmaal } from './levering.ts';

export { SakFinnesIkke, Versjonskonflikt };

/**
 * Basen avviste et argument (51422): feil form, eller et tidspunkt som ikke er
 * basens. Formene prøves i prosedyrene (#629), og basens feil står i `cause`.
 */
export class UgyldigKommando extends Error {}

/**
 * Konteksten gir ikke rett til å skrive: radsikkerheten blokkerte raden (33504),
 * `opprett_sak` nektet med 51403 (konteksten mangler aktør, side eller prosjekt,
 * aktøren er ikke lenger aktivt medlem av prosjektet, eller teamet er ikke lenger
 * kontraktsteam på siden), saken har ikke noe leveringsmål (`IngenLeveringsmaal` i `cause`),
 * eller konteksten har ingen kontraktsside, som `skrivHendelse` prøver før basen,
 * eller en annen side enn TE, som `opprettSak` og `opprettSakMedPaaberopelse` prøver
 * etter kjernen og før basen. De to siste har ingen `cause`.
 */
export class SkrivingAvvist extends Error {}

/** Kommando-ID-en har en kvittering for et annet innhold (51410). */
export class KommandoIdBrukt extends Error {}

/** Kontrakten er inaktiv, og kommandoen er ikke et innlegg (DL-U17 punkt 10, 51413). Ingenting er lagret. */
export class KontraktInaktiv extends Error {}

/** Prosjektet har ikke noe topic-board for nye saker, så saken lagres ikke (KT-U4, 51412). */
export class IngenTopicBoard extends Error {}

/** Topicen saken skulle opprettes fra, hører alt til en sak (#741 punkt 17). */
export class TopicHarSak extends Error {}

/** Saks-ID-en klienten ga, er brukt, også om saken er i et annet prosjekt (#1487). */
export class SakIdBrukt extends Error {}

/**
 * Løpenummeret sakens første brev fra løsningen skulle få, er ikke det neste for koden i
 * prosjektet (51411, LV-U46). Ingenting er skrevet; meldingen fra basen har det neste.
 */
export class LoepenummerTatt extends Error {}

/**
 * Saken inngår alt i en endringsordre (EO-U49 punkt 7). Den unike skranken
 * `sakrelasjon_hoeyst_en_endringsordre` avviste henvisningen (#2998).
 */
export class InngaarAlleredeIEndringsordre extends Error {}

/**
 * Låsen på kommando-ID-en ble ikke gitt: tidsgrensen gikk ut, kallet ble avbrutt
 * eller valgt som vranglåsoffer (51408). Denne
 * transaksjonen er rullet tilbake, men et forsøk med samme ID holder låsen og kan
 * ennå committe (#792 punkt 1), så utfallet er usikkert for klienten, som ved
 * `UsikkertUtfall`. En egen klasse, så `UsikkertUtfall` i datalaget bare gjelder
 * COMMIT og en forkastet forbindelse (#816).
 */
export class LaasIkkeGitt extends Error {}

/**
 * `sp_getapplock` avviste kallet (-999), eller låsen på løpenumrene ble ikke gitt (#3359),
 * begge 51407. Transaksjonen er rullet tilbake, så utfallet er sikkert: ingenting er lagret (#816).
 */
export class LaasFeilet extends Error {}

/**
 * Et annet brev i prosjektet holdt `koe_api.laas_godkjenningene` til tidsgrensen gikk ut (51414).
 * Ingenting er lagret, og avsenderen kan prøve igjen (#3635).
 */
export class MidlertidigOpptatt extends Error {}

/** Meldingen `koe_api.skriv_hendelse` gir med 51409; formen er en kontrakt (`20261016230000_skranker.sql`). */
const KONFLIKTMELDING = /^Versjonskonflikt: journalen har versjon (\d+)$/;

/** Feilen fra basen som en av feilene over, med basens feil i `cause`. */
function oversett(feil: unknown, forventet: number | null): unknown {
  const melding = (feil as Error)?.message ?? '';
  // Koblingen er slått av etter tilgangskontrollen, som ellers ville nektet (#739
  // punkt 1). Et tomt mål av en annen grunn ville sett likt ut, så årsaken logges (#763).
  if (feil instanceof IngenLeveringsmaal) {
    loggFeil('Skrivingen ble avvist', feil, 'warn');
    return new SkrivingAvvist(melding, { cause: feil });
  }
  switch (feilnummer(feil)) {
    // 51403: uten sak (`forventet` er null) er kontekst, medlemskap eller kontraktsteam
    // ikke lenger gyldig; med sak er saken ukjent i prosjektet (`skriv_hendelse`).
    case NEKTET:
      return forventet === null
        ? new SkrivingAvvist(melding, { cause: feil })
        : new SakFinnesIkke(melding, { cause: feil });
    // 51409 med meldingen om versjonen: journalen har en annen versjon enn forventet.
    case KONFLIKT: {
      const faktisk = KONFLIKTMELDING.exec(melding)?.[1];
      return faktisk === undefined
        ? feil
        : new Versjonskonflikt(forventet ?? 0, Number(faktisk), { cause: feil });
    }
    case UGYLDIG:
      return new UgyldigKommando(melding, { cause: feil });
    case ID_BRUKT:
      return new KommandoIdBrukt(melding, { cause: feil });
    case LOEPENUMMER_TATT:
      return new LoepenummerTatt(melding, { cause: feil });
    case KONTRAKT_INAKTIV:
      return new KontraktInaktiv(melding, { cause: feil });
    case INGEN_BOARD:
      return new IngenTopicBoard(melding, { cause: feil });
    case UNIK_INDEKS:
      return melding.includes('sakrelasjon_hoeyst_en_endringsordre')
        ? new InngaarAlleredeIEndringsordre(melding, { cause: feil })
        : feil;
    case UNIK_NOEKKEL:
      if (melding.includes('sak_catenda_topic_topic_unik'))
        return new TopicHarSak(melding, { cause: feil });
      return melding.includes('sak_metadata_pk') ? new SakIdBrukt(melding, { cause: feil }) : feil;
    case BLOKKERT:
      return new SkrivingAvvist(melding, { cause: feil });
    // Et forsøk med samme nøkkel holder låsen og kan ennå committe (#792 punkt 1).
    case LAAS_IKKE_GITT:
      return new LaasIkkeGitt(melding, { cause: feil });
    case LAAS_FEILET:
      return new LaasFeilet(melding, { cause: feil });
    case OPPTATT:
      return new MidlertidigOpptatt(melding, { cause: feil });
    default:
      return feil;
  }
}

/** Kommando-ID-en fra klienten og summen av innholdet, regnet ut av serveren. */
export interface Kommando {
  id: string;
  sha256: string;
}

/** Summen av innholdet, uavhengig av rekkefølgen på nøklene: samme sum som oppdragene (#792 punkt 4). */
export const kommandosum = sjekksum;

/** Utgaven av kjernen og reglene serveren skriver raden med (#3283). */
const medKjerneutgaven = (r: sql.Request): sql.Request =>
  r
    .input('projeksjonsversjon', sql.Int, KJERNE.projeksjonsversjon)
    .input('regelversjon', sql.Int, KJERNE.regler.versjon);

/** Tar låsen på godkjenningene i prosjektet. Et avslag gjelder tilgangen til prosjektet, ikke saken. */
async function laasGodkjenningene(foresp: Foresp): Promise<void> {
  try {
    await foresp().execute('koe_api.laas_godkjenningene');
  } catch (feil) {
    if (feilnummer(feil) === NEKTET)
      throw new SkrivingAvvist((feil as Error).message, { cause: feil });
    throw feil;
  }
}

/** Innholdet i `sak_opprettet` som kjernen har godtatt. */
export interface Innhold {
  format: number;
  data: Record<string, unknown>;
  /** Skiller innholdet fra en `Avvist`. */
  skriv?: never;
}

/** Det svaret på en lagret kommando trenger. Et gjentak får det fra kvitteringen (#3380). */
export type Kvittertrad = Pick<Journalrad, 'sak_id' | 'event_id' | 'versjon'>;

/** Saken, raden og versjonen fra kvitteringen, eller `null` når kommandoen ikke er skrevet. */
async function lesKvittering(foresp: Foresp, kommando: Kommando): Promise<Kvittertrad | null> {
  const svar = await foresp()
    .input('kommando_id', sql.NVarChar(4000), kommando.id)
    .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
    .output('sak_id', sql.NVarChar(36))
    .output('event_id', sql.NVarChar(36))
    .output('versjon', sql.Int)
    .execute('koe_api.kvittering');
  const { sak_id, event_id, versjon } = svar.output as Record<keyof Kvittertrad, unknown>;
  return sak_id === null ? null : ({ sak_id, event_id, versjon } as Kvittertrad);
}

/**
 * Saken fra kvitteringen for kommandoen, eller `null` når kommandoen ikke er skrevet.
 * Kvitteringen gjelder aktøren og prosjektet, ikke siden eller teamet, så et nytt forsøk
 * får saken selv om forfatterens team er endret siden, eller prosjektet har mistet
 * kontraktsteamet (#963, #1106). `koe_api.kvittert_sak` leser den med bare aktøren og
 * prosjektet i konteksten.
 *
 * @throws KommandoIdBrukt, LaasIkkeGitt, LaasFeilet, UgyldigKontekst
 */
export async function kvittertSak(
  pool: Pool,
  kontekst: Pick<Kontekst, 'aktor' | 'prosjekt'>,
  kommando: Kommando
): Promise<string | null> {
  try {
    // Bare lesing: rulles tilbake, så utfallet aldri blir usikkert av en COMMIT.
    return await transaksjon<string | null>(pool, kontekst, async (foresp) => {
      const svar = await foresp()
        .input('kommando_id', sql.NVarChar(4000), kommando.id)
        .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
        .output('sak_id', sql.NVarChar(36))
        .execute('koe_api.kvittert_sak');
      return new Tilbakerulling((svar.output as { sak_id: string | null }).sak_id);
    });
  } catch (feil) {
    throw oversett(feil, null);
  }
}

/**
 * Konteksten for en ny sak: som for skrivingen, og med kontraktsteamene serveren avgjorde
 * siden av (`Kontraktstilgang`, #877 p30).
 */
export type Opprettelseskontekst = Kontekst & { kontraktsteam: Kontraktsteam };

/** Kontraktsteamene som JSON-listen `koe_api.opprett_sak` leser. */
export function kontraktsteamSomJson(kontraktsteam: Kontraktsteam): string {
  return JSON.stringify(
    (['TE', 'BH'] as const).flatMap((side) =>
      [...kontraktsteam[side]].map((team_id) => ({ team_id, contract_role: side }))
    )
  );
}

/**
 * Topicen en sak opprettes fra (KT-U6), med ID-ene i formen 8-4-4-4-12, og Catenda-prosjektet
 * fra webhooken. Saken kobles til den i transaksjonen, og ingen ny topic lages.
 */
export interface Opprettelsesvalg {
  topic?: { catendaProsjekt: string; board: string; topic: string; nummer: number | null };
}

/**
 * Oppretter saken med `sak_opprettet` som versjon 1. Basen lager saks-ID-en og
 * hendelses-ID-en og stempler tidspunktet, aktøren, siden og teamet. `innhold`
 * er det `opprettelse` i kjernen har godtatt. Bare TE oppretter (KT-U12 punkt 2), også
 * her, så en kaller som hopper over kjernen, ikke skriver en sak fra BH i den
 * uforanderlige journalen (#696).
 *
 * Har kommandoen en kvittering, er svaret `sak_opprettet` i saken fra kvitteringen.
 * Kvitteringen leses før `innhold` kalles, så et nytt forsøk får saken selv om
 * reglene er endret siden (#792 punkt 2, avgjørelse 3 i #764). Uten TE kalles
 * `innhold` likevel først, så kjernens avvisning går foran avslaget her.
 * Avviser `innhold`, er svaret avvisningen, i samme form som fra `skrivHendelse`,
 * og transaksjonen rulles tilbake.
 *
 * @throws SkrivingAvvist, KontraktInaktiv, UgyldigKommando, IngenTopicBoard, TopicHarSak, KommandoIdBrukt, LaasIkkeGitt, LaasFeilet, UgyldigKontekst, UsikkertUtfall, og det `innhold` kaster
 */
export function opprettSak(
  pool: Pool,
  kontekst: Opprettelseskontekst,
  kommando: Kommando,
  innhold: Innhold,
  valg?: Opprettelsesvalg
): Promise<Kvittertrad>;
export function opprettSak<A>(
  pool: Pool,
  kontekst: Opprettelseskontekst,
  kommando: Kommando,
  innhold: () => Innhold | Avvist<A>,
  valg?: Opprettelsesvalg
): Promise<Kvittertrad | Avvist<A>>;
export async function opprettSak<A>(
  pool: Pool,
  kontekst: Opprettelseskontekst,
  kommando: Kommando,
  innhold: Innhold | (() => Innhold | Avvist<A>),
  { topic }: Opprettelsesvalg = {}
): Promise<Kvittertrad | Avvist<A>> {
  const lag = typeof innhold === 'function' ? innhold : () => innhold;
  try {
    return await transaksjon<Kvittertrad | Avvist<A>>(pool, kontekst, async (foresp) => {
      // Etter at transaksjon() har prøvd konteksten, som i skrivHendelse (#596).
      const kvittering = await lesKvittering(foresp, kommando);
      if (kvittering) return kvittering;
      const vurdert = lag();
      if (vurdert.skriv === false) return new Tilbakerulling(vurdert);
      if (kontekst.side !== 'TE')
        throw new SkrivingAvvist('Bare totalentreprenøren oppretter en sak.');
      const { format } = vurdert;
      const data = JSON.stringify(vurdert.data);
      const svar = await medKjerneutgaven(foresp())
        .input('format', sql.Int, format)
        .input('data', sql.NVarChar(sql.MAX), data)
        .input('kommando_id', sql.NVarChar(4000), kommando.id)
        .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
        .input('catenda_board_id', sql.NVarChar(100), topic?.board ?? null)
        .input('catenda_topic_id', sql.NVarChar(100), topic?.topic ?? null)
        .input('catenda_topic_nummer', sql.Int, topic?.nummer ?? null)
        .input('catenda_prosjekt_id', sql.UniqueIdentifier, topic?.catendaProsjekt ?? null)
        .input('kontraktsteam', sql.NVarChar(sql.MAX), kontraktsteamSomJson(kontekst.kontraktsteam))
        .output('sak_id', sql.NVarChar(36))
        .output('event_id', sql.NVarChar(36))
        .output('tidsstempel', sql.DateTime2(3))
        .execute('koe_api.opprett_sak');
      const { sak_id, event_id } = svar.output as { sak_id: string; event_id: string };
      return { sak_id, event_id, versjon: 1 };
    });
  } catch (feil) {
    throw oversett(feil, null);
  }
}

/** Det skrivingen ser inne i transaksjonen, før raden lages. */
export interface Skrivegrunnlag extends Brevgrunnlag {
  /** Journalen, lest etter at saken er låst. */
  journal: Journalrad[];
  /** Basens klokke for skrivingen; raden må ha nøyaktig dette tidspunktet. */
  tidspunkt: Date;
  /** Målet i Catenda for brevet. */
  maal: Leveringsmaal;
  /** Vedleggene i saken kommandoen kan binde. */
  vedlegg: Vedleggsoppslag;
  /** Sakens kode og løpenummer, eller dem sakens første brev fra løsningen vil få. */
  sakskode: Sakskode;
  /** Fristtabellen for prosjektet, som et fristkrav viser til (GFK-U23, KA-U79). */
  kontraktsfrister: Registrertfrist[];
  /**
   * Journalene til de andre sakene handlingen berører, lest etter at alle sakene er låst
   * (punkt 4 i anbefalingen 12.12 i #1423, #2998). Tom når handlingen bare gjelder saken.
   */
  berorte: ReadonlyMap<string, Journalrad[]>;
  /**
   * EO-saken påberopelsen bestrider utsagn i (EO-U55), eller den saken alt bestrider utsagn i når
   * kommandoen er et krav eller en aksept (#3325). Låst som sakene i `berorte`.
   */
  endringsordren: LestEndringsordre | undefined;
}

/** En annen sak handlingen berører, med versjonen klienten har lest (#2998). */
export interface Beroert {
  sakId: string;
  forventet: number;
}

/** Henvisningsraden handlingen skriver i en berørt sak (punkt 2 i anbefalingen 12.12 i #1423). */
export interface Henvisningen {
  sakId: string;
  art: Relasjonsart;
  /** De bestridte utsagnene, med arten `bestridt_i_krav_om_endringsordre`. */
  utsagn?: string[];
}

/**
 * Koden og løpenummeret saken har (`tildelt`), eller koden etter parten som opprettet
 * saken og det neste løpenummeret for koden i prosjektet, som sakens første brev fra
 * løsningen gir saken (LV-U88 punkt 7, LV-U46, LV-U47). «KOE-17» settes sammen når det vises.
 */
export interface Sakskode {
  kode: 'koe' | 'eo';
  loepenummer: number;
  tildelt: boolean;
}

/**
 * Leser `koe_api.sakskode`. Uten tildelt kode holder transaksjonen låsen på løpenumrene
 * for koden i prosjektet til den er ferdig, så ingen annen sak får nummeret imens.
 * `sakstype` er den kjernens opprettelse gir, for en sak som ikke er lagret; for en lagret
 * sak gjelder sakstypen i basen.
 */
async function lesSakskode(
  foresp: Foresp,
  sakId: string,
  sakstype: Sakstype | null
): Promise<Sakskode> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .input('sakstype', sql.NVarChar(40), sakstype)
    .execute<Sakskode>('koe_api.sakskode');
  const [rad] = svar.recordset;
  if (!rad) throw new Error('koe_api.sakskode ga ingen rad.');
  return { kode: rad.kode, loepenummer: rad.loepenummer, tildelt: rad.tildelt };
}

/**
 * Koden og løpenummeret saken har, eller dem sakens første brev fra løsningen vil få, lest
 * i en kort transaksjon med siden i konteksten, så brevkontrollen kan vise nummeret
 * (LV-U46). En sak uten journal gir det neste nummeret for `sakstype`, og uten den avvises
 * lesingen som en ukjent sak. Nummeret er
 * ikke holdt av når transaksjonen er ferdig; skrivingen leser det på nytt.
 *
 * @throws SkrivingAvvist, UgyldigKontekst
 */
export async function lesNesteSakskode(
  pool: Pool,
  kontekst: Kontekst,
  sakId: string,
  sakstype: Sakstype | null
): Promise<Sakskode & Brevgrunnlag & { klokkaIBasen: string }> {
  try {
    return await transaksjon(pool, kontekst, async (foresp) => {
      if (!kontekst.side) throw new SkrivingAvvist('Konteksten har ingen kontraktsside.');
      const sakskode = await lesSakskode(foresp, sakId, sakstype);
      return {
        ...sakskode,
        ...(await lesBrevgrunnlag(foresp, kontekst)),
        klokkaIBasen: await lesKlokkaIBasen(foresp),
      };
    });
  } catch (feil) {
    throw oversett(feil, null);
  }
}

/**
 * Fristene i fristtabellen for prosjektet i konteksten, slik kjernen leser dem (GFK-U23,
 * KA-U79). Lest i skrivetransaksjonen, så prosjektgrensen er den samme som for saken.
 */
async function registrerteFrister(foresp: Foresp): Promise<Registrertfrist[]> {
  return (await lesKontraktsfrister(foresp)).frister.map(({ fristId, nummer, navn }) => ({
    fristId,
    nummer,
    navn,
  }));
}

/**
 * Løpenummeret `koe_api.skriv_hendelse` skal ha: nummeret saken får, når raden er sakens
 * første brev fra løsningen, ellers `null`. Et brev fra løsningen har brevteksten (MM-U17, MM-U50).
 */
function loepenummerFor(rad: Journalrad, sakskode: Sakskode): number | null {
  return !sakskode.tildelt &&
    rad.event_type === 'dokument_registrert' &&
    rad.data.brevtekst !== undefined
    ? sakskode.loepenummer
    : null;
}

/** Kjernens avvisning; ingenting skrives. */
export type Avvist<A> = { skriv: false; avvisning: A };

/** Raden og oppdraget som skal lagres, eller en avvisning som avbryter uten å skrive. */
export type Skriveutfall<A> = Godtatt | Avvist<A>;

/** Kommandoen er skrevet før; brevet fra kvitteringen. */
export type Gjentatt = { skriv: 'gjentatt'; rad: Kvittertrad };

/**
 * Skriver én rad, og oppdraget for den, i én transaksjon. Saken låses og
 * journalen leses, versjonen kontrolleres, og `lag` får journalen og basens
 * klokke og avgjør hva som skrives. Raden må gjelde saken og neste versjon og
 * ha aktøren, siden, teamet og tidspunktet basen stempler; ellers skrives ingenting.
 * Har kommandoen en kvittering for saken, er svaret brevet fra den, uten
 * versjonskontroll og uten å kalle `lag`.
 *
 * Med `vedlegg` leses bare vedleggene kommandoen viser til, og ingen når lista er
 * tom; uten leses alle kommandoen kan binde. Brevet bindes til vedleggene bare når
 * det har `dokumentasjon` (#827 punkt 4).
 *
 * Med `berorte` gjelder handlingen også andre saker (#2998). Alle sakene låses i stigende
 * `sak_id`, så to handlinger som berører de samme sakene i motsatt rekkefølge ikke venter på
 * hverandre (tillegget 11.11 i #1423). Versjonen prøves i hver sak, og `lag` får journalene.
 * En sak utenfor prosjektet finnes ikke (RV-07). Henvisningsradene i utfallet skrives etter
 * raden, hver med basens klokke for sin skriving, og kvitteres under en ID avledet av
 * kommandoens og saken (`henvisningensKommandoId`).
 *
 * `bestrider` er EO-saken påberopelsen bestrider utsagn i (EO-U55). Den låses med de andre, og `lag`
 * får den, uansett hvilken versjon den har. Med `kravEllerAksept` gjelder det samme EO-saken saken alt
 * bestrider utsagn i (#3325). Den står i journalen, som først er lest når saken er låst, så skrivingen
 * begynner på nytt og låser sakene i rekkefølge. En sak som ikke bestrider noe, leser ikke mer og tar
 * ingen ny lås.
 *
 * Skrivingen venter på godkjenningene og de andre brevene som kan endre dagene i prosjektet, unntatt når
 * `dageneStaar` er sann (`koe_api.laas_godkjenningene`, #3635).
 *
 * Med `godkjenning` er `forventet` versjonen svaret ble lagt fram på, og saken kan ha kommet lenger.
 *
 * Avviser basen brevet fordi tidspunktet er eldre enn 30 sekunder (51419),
 * prøves skrivingen én gang til med et nytt tidspunkt (#599). Avvises også den,
 * kastes basens feil.
 *
 * @throws Versjonskonflikt, LoepenummerTatt, InngaarAlleredeIEndringsordre, SakFinnesIkke, SkrivingAvvist, KontraktInaktiv, UgyldigKommando, KommandoIdBrukt, LaasIkkeGitt, LaasFeilet, MidlertidigOpptatt, UgyldigKontekst, UsikkertUtfall
 */
export async function skrivHendelse<A>(
  pool: Pool,
  kontekst: Kontekst,
  sakId: string,
  forventet: number,
  kommando: Kommando,
  lag: (grunnlag: Skrivegrunnlag) => Skriveutfall<A>,
  {
    vedlegg: vedleggider,
    berorte = [],
    bestrider,
    kravEllerAksept = false,
    godkjenning,
    dageneStaar = false,
  }: {
    vedlegg?: readonly string[];
    berorte?: readonly Beroert[];
    bestrider?: string;
    kravEllerAksept?: boolean;
    godkjenning?: Godkjenningssteg;
    dageneStaar?: boolean;
  } = {}
): Promise<Skriveutfall<A> | Gjentatt> {
  const forsoek = (endringsordren: string | undefined) =>
    transaksjon<Skriveutfall<A> | Gjentatt>(pool, kontekst, async (foresp) => {
      // Etter at transaksjon() har prøvd konteksten, så en ugyldig kontekst gir UgyldigKontekst (#596).
      if (!kontekst.side) throw new SkrivingAvvist('Konteksten har ingen kontraktsside.');
      // En annen form kan ikke være en sak (#566).
      // Formen `sak_metadata_sak_id_form` krever; saksnummeret er en slik ID (DL-U6).
      if (typeof sakId !== 'string' || !UUID.test(sakId))
        throw new SakFinnesIkke(`Saken ${sakId} finnes ikke i prosjektet.`);
      for (const b of berorte)
        if (typeof b.sakId !== 'string' || !UUID.test(b.sakId))
          throw new SakFinnesIkke(`Saken ${b.sakId} finnes ikke i prosjektet.`);
      if (endringsordren !== undefined && !UUID.test(endringsordren))
        throw new SakFinnesIkke(`Saken ${endringsordren} finnes ikke i prosjektet.`);
      const andre = [...berorte.map((b) => b.sakId), ...(endringsordren ? [endringsordren] : [])];
      if (new Set([sakId, ...andre]).size !== andre.length + 1)
        throw new UgyldigKommando('Samme sak er berørt to ganger.');
      // Kvitteringen låses før saken, i samme rekkefølge som opprettelsen.
      // Summen gjelder saken, så en kvittering for en annen sak har gitt 51410.
      const kvittering = await lesKvittering(foresp, kommando);
      if (kvittering) return { skriv: 'gjentatt', rad: kvittering };
      if (!dageneStaar) await laasGodkjenningene(foresp);
      const { grunnlag, journaler, maal } = await lesSkrivegrunnlag(
        foresp,
        kontekst,
        sakId,
        forventet,
        {
          vedlegg: vedleggider,
          berorte,
          bestrider: endringsordren,
          kravEllerAksept,
          godkjenning,
        },
        () => skrivetidspunkt(foresp)
      );
      const utfall = lag(grunnlag);
      // Rulles tilbake, så tidspunktet skrivetidspunkt førte ikke blir stående.
      if (!utfall.skriv) return new Tilbakerulling(utfall);
      const { rad, henvisninger } = utfall;
      await skrivOgBind(
        foresp,
        kontekst,
        sakId,
        grunnlag.journal.at(-1)?.versjon ?? 0,
        grunnlag.tidspunkt,
        utfall,
        maal,
        kommando,
        grunnlag.sakskode,
        { pakkeId: godkjenning?.pakkeId }
      );
      await skrivHenvisningene(foresp, kontekst, kommando, rad, henvisninger, journaler);
      await godkjenning?.etter(foresp, rad);
      return utfall;
    });
  return medNyttForsoek(async () => {
    try {
      return await forsoek(bestrider);
    } catch (feil) {
      if (!(feil instanceof EndringsordrenErIkkeLaast)) throw feil;
      return forsoek(feil.sakId);
    }
  }, forventet);
}

/** Saken bestrider utsagn i EO-saken `sakId`, som må låses i rekkefølge med den. Ingenting er skrevet. */
class EndringsordrenErIkkeLaast extends Error {
  readonly sakId: string;
  constructor(sakId: string) {
    super(`Saken bestrider utsagn i ${sakId}, som ikke er låst.`);
    this.sakId = sakId;
  }
}

/** Det skrivingen gjør når svaret sendes ved godkjenningen, i samme transaksjon (GFK-U7). */
export interface Godkjenningssteg {
  pakkeId: string;
  /** Etter at saken er låst, og før brevet lages. */
  foer: (foresp: Foresp, journal: Journalrad[]) => Promise<void>;
  /** Etter at brevet er skrevet og vedleggene bundet. */
  etter: (foresp: Foresp, rad: Journalrad) => Promise<void>;
}

/**
 * Det skrivingen ser, lest etter at sakene er låst og versjonen prøvd. `lesTidspunktet` kalles til
 * slutt, så ventingen på låsene ikke eldes det (#880-1). Med `pakkeId` er vedleggene i svaret som
 * venter på godkjenning, med for godkjenneren.
 */
async function lesSkrivegrunnlag(
  foresp: Foresp,
  kontekst: Kontekst,
  sakId: string,
  forventet: number,
  {
    vedlegg: vedleggider,
    berorte = [],
    bestrider,
    kravEllerAksept = false,
    godkjenning,
  }: {
    vedlegg?: readonly string[];
    berorte?: readonly Beroert[];
    bestrider?: string;
    kravEllerAksept?: boolean;
    godkjenning?: Godkjenningssteg;
  },
  lesTidspunktet: () => Promise<Date>
): Promise<{
  grunnlag: Skrivegrunnlag;
  journaler: Map<string, Journalrad[]>;
  maal: Leveringsmaal;
}> {
  // Løpenumrene låses før saken, som i opprettelsen. Ellers kan to saker uten kode
  // låse hver sin journal og vente på hverandre (vranglås, 1205).
  const sakskode = await lesSakskode(foresp, sakId, null);
  // Sakene låses i stigende `sak_id`: de berørte foran saken, saken, så de etter (#2998).
  const [foer, etter] = iRekkefoelge(sakId, [
    ...berorte.map((b) => b.sakId),
    ...(bestrider ? [bestrider] : []),
  ]);
  const journaler = await lesJournalene(foresp, foer);
  // En sak uten journal er ikke skrevet av kjernen (#739, #597).
  const journal = await lesJournal(foresp, sakId, true);
  // Samme skille som lesingen, så GET og POST svarer likt for saken (#716 punkt 1).
  if (!skrevetAvKjernen(journal))
    throw new SakFinnesIkke(`Saken ${sakId} finnes ikke i prosjektet.`);
  if (kravEllerAksept && bestrider === undefined) {
    const bestridt = utledJournal(journal, KJERNE).bestridelsen?.endringsordre;
    if (bestridt !== undefined) throw new EndringsordrenErIkkeLaast(bestridt);
  }
  for (const [id, j] of await lesJournalene(foresp, etter)) journaler.set(id, j);
  // Målet før versjonen, så klienten hører om det som hindrer (#763 punkt 1).
  const maal = await lesLeveringsmaal(foresp, sakId);
  const versjon = journal.at(-1)?.versjon ?? 0;
  // Et svar som er lagt fram, sendes også når saken har fått nye hendelser. Kravet, fullmakten og teksten
  // prøves for seg (GFK-U7, GFK-U43, GFK-U49).
  const pakkeId = godkjenning?.pakkeId;
  if (pakkeId === undefined ? versjon !== forventet : versjon < forventet)
    throw new Versjonskonflikt(forventet, versjon);
  for (const b of berorte) {
    const v = journaler.get(b.sakId)!.at(-1)?.versjon ?? 0;
    if (v !== b.forventet) throw new Versjonskonflikt(b.forventet, v);
  }
  const vedlegg = await lesVedlegg(foresp, kontekst, sakId, vedleggider, pakkeId);
  const brevgrunnlag = await lesBrevgrunnlag(foresp, kontekst);
  const kontraktsfrister = await registrerteFrister(foresp);
  const endringsordren = bestrider
    ? await lesEndringsordren(foresp, bestrider, journaler.get(bestrider)!)
    : undefined;
  await godkjenning?.foer(foresp, journal);
  return {
    grunnlag: {
      journal,
      tidspunkt: await lesTidspunktet(),
      maal,
      vedlegg,
      sakskode,
      ...brevgrunnlag,
      kontraktsfrister,
      berorte: new Map(berorte.map((b) => [b.sakId, journaler.get(b.sakId)!])),
      endringsordren,
    },
    journaler,
    maal,
  };
}

/**
 * Det skrivingen ville sett nå, uten å skrive i journalen: for et svar som legges fram til
 * godkjenning. Tidspunktet er klokka i basen, og ingen skriving er knyttet til det.
 *
 * @throws Versjonskonflikt, SakFinnesIkke, SkrivingAvvist, UgyldigKontekst, UsikkertUtfall, og det `arbeid` kaster
 */
export async function medSkrivegrunnlag<T>(
  pool: Pool,
  kontekst: Kontekst,
  sakId: string,
  forventet: number,
  vedlegg: readonly string[],
  arbeid: (foresp: Foresp, grunnlag: Skrivegrunnlag) => Promise<T | Tilbakerulling<T>>
): Promise<T> {
  try {
    return await transaksjon<T>(pool, kontekst, async (foresp) => {
      if (!UUID.test(sakId)) throw new SakFinnesIkke(`Saken ${sakId} finnes ikke i prosjektet.`);
      const { grunnlag } = await lesSkrivegrunnlag(
        foresp,
        kontekst,
        sakId,
        forventet,
        { vedlegg },
        async () => new Date(await lesKlokkaIBasen(foresp))
      );
      return arbeid(foresp, grunnlag);
    });
  } catch (feil) {
    throw oversett(feil, forventet);
  }
}

/**
 * En rad kjernen har godtatt, med oppdraget når målet er lest. Målet har mappene for saken etter
 * skrivingen (#3027).
 */
export type Godtatt = {
  skriv: true;
  rad: Journalrad;
  /** Om saken er åpen etter raden (`sakenErAapen`), for tallet drift ser (DL-U20). */
  aapen: boolean;
  oppdrag: (maal: Oppdragsmaal) => Oppdragsrad | null;
  /** Henvisningsradene etter raden, én per berørt sak (#2998). */
  henvisninger?: readonly Henvisningen[];
};

/**
 * Saken og den første påberopelsen kjernen har godtatt. Sto varselet i et dokument, er raden dokumentet, og
 * `paaberopelse` lager påberopelsen med basens klokke for sin egen skriving.
 */
export type Opprettelsesutfall<A> =
  | (Godtatt & {
      opprettet: Journalrad;
      paaberopelse?: (tidspunkt: Date) => Godtatt | Avvist<A>;
    })
  | Avvist<A>;

/**
 * Oppretter saken med ID-en fra klienten og skriver den første påberopelsen som versjon 2,
 * i én transaksjon (KT-U11, #1487). `lag` får basens klokke for skrivingen og avgjør begge
 * radene; avviser kjernen en av dem, rulles transaksjonen tilbake, og det finnes
 * ingen sak, ingen hendelse og ingen jobb for topicen. `sak_opprettet` får samme tidspunkt
 * som raden etter. Kvitteringen gjelder påberopelsen, så et gjentak med samme innhold får
 * den uten å kalle `lag`, og en annen sak eller et annet innhold med samme ID gir 51410.
 *
 * Vedleggene i `vedleggider` er lastet opp før saken fantes (`koe.vedlegg_uten_sak`,
 * #1037). `lag` får dem med oppdateringslås, og de flyttes inn i saken etter
 * `opprett_sak` og bindes av raden som viser til dem først. Et dokument med varselet etter punkt 32.2
 * (VS-U146 punkt 10) skrives som versjon 2 og påberopelsen som versjon 3 i samme transaksjon. Dokumentet
 * kvitteres under en kommando-ID avledet av handlingens (`dokumentetsKommandoId`).
 *
 * `fraSakId` er saken den nye kommer fra (GR-U40 punkt 9). Den låses, `lag` får journalen, og den får
 * en henvisningsrad etter påberopelsen, uansett hvilken versjon den har. En sak utenfor prosjektet
 * finnes ikke (RV-07).
 *
 * `bestrider` er EO-saken påberopelsen bestrider utsagn i, som i `skrivHendelse`. Bare da venter
 * opprettelsen på godkjenningene i prosjektet.
 *
 * @throws SakFinnesIkke, SakIdBrukt, LoepenummerTatt, SkrivingAvvist, UgyldigKommando, IngenTopicBoard, KommandoIdBrukt, LaasIkkeGitt, LaasFeilet, MidlertidigOpptatt, UgyldigKontekst, UsikkertUtfall
 */
export async function opprettSakMedPaaberopelse<A>(
  pool: Pool,
  kontekst: Opprettelseskontekst,
  sakId: string,
  kommando: Kommando,
  vedleggider: readonly string[],
  lag: (
    grunnlag: Pick<
      Skrivegrunnlag,
      'tidspunkt' | 'vedlegg' | 'sakskode' | 'kontraktsfrister' | 'endringsordren'
    > &
      Brevgrunnlag & { fraJournalen: Journalrad[] | null }
  ) => Opprettelsesutfall<A>,
  {
    fraSakId = null,
    bestrider = null,
  }: { fraSakId?: string | null; bestrider?: string | null } = {}
): Promise<{ skriv: true; rad: Journalrad } | Gjentatt | Avvist<A>> {
  const forsoek = () =>
    transaksjon<{ skriv: true; rad: Journalrad } | Gjentatt | Avvist<A>>(
      pool,
      kontekst,
      async (foresp) => {
        if (typeof sakId !== 'string' || !UUID.test(sakId))
          throw new UgyldigKommando('Saks-ID-en er ikke en UUID med små bokstaver.');
        const andre = [...new Set([fraSakId, bestrider])].filter((id) => id !== null).sort();
        for (const id of andre)
          if (!UUID.test(id)) throw new SakFinnesIkke(`Saken ${id} finnes ikke i prosjektet.`);
        const kvittering = await lesKvittering(foresp, kommando);
        if (kvittering) return { skriv: 'gjentatt', rad: kvittering };
        // Bestridelsen endrer dagene fullmakten i andre saker regner med (GFK-U43). Før de andre
        // låsene, som i `skrivHendelse`.
        if (bestrider !== null) await laasGodkjenningene(foresp);
        // Før tidspunktet, så ventingen på låsen på vedleggene ikke eldes det (#880-1).
        const vedlegg = await lesVedleggUtenSak(foresp, kontekst, vedleggider);
        // Bare TE oppretter en sak; for en annen side avvises kommandoen etter `lag`. Kjernen
        // trenger koden for teksten også da (S3 i #1497).
        const sakskode = await lesSakskode(foresp, sakId, KRAV_OM_ENDRINGSORDRE);
        // Etter løpenumrene, som i `lesSkrivegrunnlag`.
        const journaler = await lesJournalene(foresp, andre);
        const endringsordren =
          bestrider === null
            ? undefined
            : await lesEndringsordren(foresp, bestrider, journaler.get(bestrider)!);
        const brevgrunnlag = await lesBrevgrunnlag(foresp, kontekst);
        const kontraktsfrister = await registrerteFrister(foresp);
        const tidspunkt = await skrivetidspunkt(foresp);
        const utfall = lag({
          tidspunkt,
          vedlegg,
          sakskode,
          ...brevgrunnlag,
          kontraktsfrister,
          fraJournalen: fraSakId === null ? null : journaler.get(fraSakId)!,
          endringsordren,
        });
        if (!utfall.skriv) return new Tilbakerulling(utfall);
        // Etter `lag`, så kjernens avvisning går foran avslaget her, som i `opprettSak`.
        if (kontekst.side !== 'TE')
          throw new SkrivingAvvist('Bare totalentreprenøren oppretter en sak.');
        const { opprettet, rad } = utfall;
        kontrollerRad(opprettet, null, kontekst, sakId, 0, tidspunkt);
        if (opprettet.event_type !== 'sak_opprettet')
          throw new Error('Den første raden er ikke sak_opprettet.');
        if ((opprettet.data.opprettet_fra_sak ?? null) !== fraSakId)
          throw new Error('Den første raden viser ikke til saken den nye kommer fra.');
        const henvisninger: Henvisningen[] =
          fraSakId === null ? [] : [{ sakId: fraSakId, art: 'ny_sak_opprettet' }];
        // Koblingen til den gamle saken kommer fra opprettelsen, og bestridelsen fra påberopelsen.
        const skrivHenvisningsradene = async (paaberopelsen: Godtatt) => {
          await skrivHenvisningene(foresp, kontekst, kommando, opprettet, henvisninger, journaler);
          await skrivHenvisningene(
            foresp,
            kontekst,
            kommando,
            paaberopelsen.rad,
            paaberopelsen.henvisninger,
            journaler
          );
        };
        await skrivSakOpprettet(foresp, kontekst, sakId, kommando, opprettet);
        if (vedleggider.length)
          await foresp()
            .input('sak_id', sql.NVarChar(36), sakId)
            .input('ider', sql.NVarChar(sql.MAX), JSON.stringify(vedleggider))
            .execute('koe_api.flytt_vedlegg_til_sak');
        // Målet finnes først når saken er lagret; topicen lages av jobben (KT-U3).
        const maal = await lesLeveringsmaal(foresp, sakId);
        if (!utfall.paaberopelse) {
          await skrivOgBind(
            foresp,
            kontekst,
            sakId,
            1,
            tidspunkt,
            utfall,
            maal,
            kommando,
            sakskode
          );
          await skrivHenvisningsradene(utfall);
          return { skriv: true, rad };
        }
        await skrivOgBind(
          foresp,
          kontekst,
          sakId,
          1,
          tidspunkt,
          utfall,
          maal,
          { id: dokumentetsKommandoId(kommando.id), sha256: kommando.sha256 },
          sakskode,
          { faarKoden: true }
        );
        // `skriv_hendelse` har brukt tidspunktet for dokumentet, så påberopelsen får sitt eget.
        const tid = await skrivetidspunkt(foresp);
        const paaberopelse = utfall.paaberopelse(tid);
        if (!paaberopelse.skriv) return new Tilbakerulling(paaberopelse);
        await skrivOgBind(foresp, kontekst, sakId, 2, tid, paaberopelse, maal, kommando, sakskode);
        await skrivHenvisningsradene(paaberopelse);
        return { skriv: true, rad: paaberopelse.rad };
      }
    );
  return medNyttForsoek(forsoek, null);
}

/** `sak_opprettet` i en sak uten topic, med ID-en fra klienten (`koe_api.opprett_sak`). */
async function skrivSakOpprettet(
  foresp: Foresp,
  kontekst: Opprettelseskontekst,
  sakId: string,
  kommando: Kommando,
  opprettet: Journalrad
): Promise<void> {
  await medKjerneutgaven(foresp())
    .input('format', sql.Int, opprettet.format)
    .input('data', sql.NVarChar(sql.MAX), JSON.stringify(opprettet.data))
    .input('kommando_id', sql.NVarChar(4000), kommando.id)
    .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
    .input('catenda_board_id', sql.NVarChar(100), null)
    .input('catenda_topic_id', sql.NVarChar(100), null)
    .input('catenda_topic_nummer', sql.Int, null)
    .input('kontraktsteam', sql.NVarChar(sql.MAX), kontraktsteamSomJson(kontekst.kontraktsteam))
    .output('sak_id', sql.NVarChar(36), sakId)
    .output('event_id', sql.NVarChar(36), opprettet.event_id)
    .output('tidsstempel', sql.DateTime2(3))
    .execute('koe_api.opprett_sak');
}

/** Ett nytt forsøk når transaksjonen var for gammel, og feilen oversatt (`oversett`). */
async function medNyttForsoek<T>(forsoek: () => Promise<T>, forventet: number | null): Promise<T> {
  try {
    try {
      return await forsoek();
    } catch (feil) {
      if (feilnummer(feil) !== FOR_GAMMELT) throw feil;
      return await forsoek();
    }
  } catch (feil) {
    throw oversett(feil, forventet);
  }
}

/** Det utstedelsen av en endringsordre ser i transaksjonen, før radene lages (#2999). */
export interface Utstedelsesgrunnlag extends Brevgrunnlag {
  tidspunkt: Date;
  /** Koden og løpenummeret EO-saken får med brevet (LV-U44, LV-U46). */
  sakskode: Sakskode;
  /**
   * Journalen og den tildelte koden til hver KOE-sak endringsordren omfatter, lest etter at sakene
   * er låst. Koden er `null` når saken ikke har fått en (LV-U47).
   */
  omfattet: ReadonlyMap<string, LestKoeSak>;
  /** Koden til EO-sakene en av KOE-sakene alt inngår i, til meldingen i avvisningen. */
  inngaarI: ReadonlyMap<string, Kjernesakskode>;
  /** EO-sakene KOE-sakene bestrider utsagn i, etter `sak_id` (EO-U49 punkt 39). */
  endringsordrene: ReadonlyMap<string, LestAnnenSak>;
  /** Fristene i fristtabellen, for postene om fristen (EO-U49 punkt 21, KA-U79). */
  kontraktsfrister: Registrertfrist[];
}

/**
 * Byggherren utsteder en endringsordre i en ny EO-sak (EO-U49 punkt 1, 5–8 og 20, #2999 del 1):
 * `sak_opprettet` med ID-en fra klienten, brevet med endringsordren som versjon 2 og en
 * henvisningsrad i hver KOE-sak den omfatter, i én transaksjon. KOE-sakene låses i stigende
 * `sak_id`, og versjonen prøves i hver, som med `berorte` i `skrivHendelse`. En sak utenfor
 * prosjektet finnes ikke (RV-07). `lag` får journalene og basens klokke og avgjør radene før noe
 * skrives; avviser kjernen, rulles transaksjonen tilbake. Kvitteringen gjelder brevet. Inngår en
 * av sakene alt i en endringsordre som ble sendt samtidig, avviser skranken
 * `sakrelasjon_hoeyst_en_endringsordre` henvisningen, og ingenting er skrevet (EO-U49 punkt 7).
 *
 * @throws InngaarAlleredeIEndringsordre, Versjonskonflikt, SakFinnesIkke, SakIdBrukt, LoepenummerTatt, SkrivingAvvist, UgyldigKommando, IngenTopicBoard, KommandoIdBrukt, LaasIkkeGitt, LaasFeilet, MidlertidigOpptatt, UgyldigKontekst, UsikkertUtfall
 */
export async function utstedEndringsordre<A>(
  pool: Pool,
  kontekst: Opprettelseskontekst,
  sakId: string,
  kommando: Kommando,
  berorte: readonly Beroert[],
  lag: (
    grunnlag: Utstedelsesgrunnlag
  ) => (Godtatt & { opprettet: Journalrad; henvisninger: readonly Henvisningen[] }) | Avvist<A>
): Promise<{ skriv: true; rad: Journalrad } | Gjentatt | Avvist<A>> {
  const forsoek = () =>
    transaksjon<{ skriv: true; rad: Journalrad } | Gjentatt | Avvist<A>>(
      pool,
      kontekst,
      async (foresp) => {
        if (typeof sakId !== 'string' || !UUID.test(sakId))
          throw new UgyldigKommando('Saks-ID-en er ikke en UUID med små bokstaver.');
        for (const b of berorte)
          if (typeof b.sakId !== 'string' || !UUID.test(b.sakId))
            throw new SakFinnesIkke(`Saken ${b.sakId} finnes ikke i prosjektet.`);
        if (new Set(berorte.map((b) => b.sakId)).size !== berorte.length)
          throw new UgyldigKommando('Samme sak er berørt to ganger.');
        const kvittering = await lesKvittering(foresp, kommando);
        if (kvittering) return { skriv: 'gjentatt', rad: kvittering };
        await laasGodkjenningene(foresp);
        // Løpenumrene låses før sakene, som i `skrivHendelse` (vranglås, 1205).
        const sakskode = await lesSakskode(foresp, sakId, ENDRINGSORDRE);
        const journaler = await lesJournalene(foresp, berorte.map((b) => b.sakId).sort());
        for (const b of berorte) {
          const v = journaler.get(b.sakId)!.at(-1)?.versjon ?? 0;
          if (v !== b.forventet) throw new Versjonskonflikt(b.forventet, v);
        }
        // Bare koden saken har fått. `lesSakskode` ville gitt det neste nummeret for en sak uten
        // kode, og låst løpenumrene etter sakene (LV-U47, vranglås mot `skrivHendelse`).
        const omfattet = new Map<string, LestKoeSak>();
        const inngaarI = new Map<string, Kjernesakskode>();
        const endringsordrene = new Map<string, LestAnnenSak>();
        for (const [id, journal] of journaler) {
          omfattet.set(id, { journal, sakskode: await lesTildeltSakskode(foresp, id) });
          const u = utledJournal(journal, KJERNE);
          const eo = u.inngaarIEndringsordre?.sak;
          const kode = eo && !inngaarI.has(eo) ? await lesTildeltSakskode(foresp, eo) : null;
          if (eo && kode) inngaarI.set(eo, kode);
          const bestridt = u.bestridelsen?.endringsordre;
          if (bestridt && !endringsordrene.has(bestridt))
            endringsordrene.set(bestridt, await lesAnnenSak(foresp, bestridt));
        }
        const brevgrunnlag = await lesBrevgrunnlag(foresp, kontekst);
        const tidspunkt = await skrivetidspunkt(foresp);
        const kontraktsfrister = await registrerteFrister(foresp);
        const utfall = lag({
          tidspunkt,
          sakskode,
          omfattet,
          inngaarI,
          endringsordrene,
          kontraktsfrister,
          ...brevgrunnlag,
        });
        if (!utfall.skriv) return new Tilbakerulling(utfall);
        // Kjernens avvisning går foran avslaget her, som i `opprettSak`.
        if (kontekst.side !== 'BH')
          throw new SkrivingAvvist('Bare byggherren utsteder en endringsordre.');
        const { opprettet, rad, henvisninger } = utfall;
        kontrollerRad(opprettet, null, kontekst, sakId, 0, tidspunkt);
        if (opprettet.event_type !== 'sak_opprettet' || opprettet.data.sakstype !== ENDRINGSORDRE)
          throw new Error('Den første raden er ikke sak_opprettet for en endringsordre.');
        if (
          henvisninger.length !== berorte.length ||
          henvisninger.some((h) => !journaler.has(h.sakId))
        )
          throw new Error('Henvisningene gjelder ikke de berørte sakene.');
        await skrivSakOpprettet(foresp, kontekst, sakId, kommando, opprettet);
        const maal = await lesLeveringsmaal(foresp, sakId);
        await skrivOgBind(foresp, kontekst, sakId, 1, tidspunkt, utfall, maal, kommando, sakskode);
        await skrivHenvisningene(foresp, kontekst, kommando, rad, henvisninger, journaler);
        return { skriv: true, rad };
      }
    );
  return medNyttForsoek(forsoek, null);
}

/** De andre sakene foran og etter saken, hver i stigende `sak_id` (#2998). */
function iRekkefoelge(sakId: string, andre: readonly string[]): [string[], string[]] {
  const ider = [...andre].sort();
  return [ider.filter((id) => id < sakId), ider.filter((id) => id > sakId)];
}

/** Journalen til en sak en annen sak i prosjektet viser til, uten lås, med koden den har fått. */
async function lesAnnenSak(foresp: Foresp, sakId: string): Promise<LestAnnenSak> {
  return {
    journal: await lesJournal(foresp, sakId, false),
    sakskode: await lesTildeltSakskode(foresp, sakId),
  };
}

/**
 * EO-saken med den låste `journal`, sakene endringsordren omfatter og KOE-ene som har bestridt
 * utsagn i den. Låsen på EO-saken gjør at to bestridelser av samme utsagn kommer etter hverandre.
 * `undefined` når saken ikke har en kode, og derfor ikke en sendt endringsordre.
 */
async function lesEndringsordren(
  foresp: Foresp,
  sakId: string,
  journal: Journalrad[]
): Promise<LestEndringsordre | undefined> {
  const sakskode = await lesTildeltSakskode(foresp, sakId);
  if (!sakskode) return undefined;
  const lest = tolkJournal(journal, KJERNE.leserformat);
  const utsagnet = endringsordrebrevet(lest)?.utsagn[0];
  const ider = new Set([
    ...(utsagnet?.art === 'endringsordre' ? utsagnet.omfatter : []),
    ...bestridelseneIEndringsordren(lest).map((b) => b.sak),
  ]);
  const saker = new Map<string, LestAnnenSak>();
  for (const id of ider) saker.set(id, await lesAnnenSak(foresp, id));
  return { sakId, sakskode, journal, saker };
}

/**
 * Journalene til sakene, låst i rekkefølgen de står i (#2998). En sak uten journal, eller utenfor
 * prosjektet, finnes ikke (RV-07, #739).
 */
async function lesJournalene(
  foresp: Foresp,
  sakene: readonly string[]
): Promise<Map<string, Journalrad[]>> {
  const journaler = new Map<string, Journalrad[]>();
  for (const id of sakene) {
    const journal = await lesJournal(foresp, id, true);
    if (!skrevetAvKjernen(journal))
      throw new SakFinnesIkke(`Saken ${id} finnes ikke i prosjektet.`);
    journaler.set(id, journal);
  }
  return journaler;
}

/**
 * Henvisningsradene etter `fra`, raden handlingen skrev, hver i en berørt sak og med basens
 * klokke for sin skriving (punkt 2 i anbefalingen 12.12 i #1423).
 */
async function skrivHenvisningene(
  foresp: Foresp,
  kontekst: Kontekst,
  kommando: Kommando,
  fra: Journalrad,
  henvisninger: readonly Henvisningen[] = [],
  journaler: ReadonlyMap<string, Journalrad[]>
): Promise<void> {
  if (new Set(henvisninger.map((h) => h.sakId)).size !== henvisninger.length)
    throw new Error('To henvisninger gjelder samme sak.');
  for (const h of henvisninger) {
    const journal = h.sakId === fra.sak_id ? undefined : journaler.get(h.sakId);
    if (!journal) throw new Error(`Saken ${h.sakId} er ikke en berørt sak.`);
    const forventet = journal.at(-1)?.versjon ?? 0;
    const tidspunkt = await skrivetidspunkt(foresp);
    const rad = henvisningsrad(
      {
        sakId: h.sakId,
        versjon: forventet,
        eventId: randomUUID(),
        tidspunkt,
        aktoerId: kontekst.aktor.toLowerCase(),
        part: kontekst.side!,
        teamId: kontekst.team ?? null,
      },
      { art: h.art, fraSak: fra.sak_id, fraHendelse: fra.event_id, utsagn: h.utsagn },
      KJERNE
    );
    kontrollerRad(rad, null, kontekst, h.sakId, forventet, tidspunkt);
    await medKjerneutgaven(foresp())
      .input('sak_id', sql.NVarChar(36), h.sakId)
      .input('forventet_versjon', sql.Int, forventet)
      .input('event_id', sql.NVarChar(4000), rad.event_id)
      .input('event_type', sql.NVarChar(4000), rad.event_type)
      .input('tidsstempel', sql.DateTime2(3), tidspunkt)
      .input('format', sql.Int, rad.format)
      .input('data', sql.NVarChar(sql.MAX), JSON.stringify(rad.data))
      .input('kommando_id', sql.NVarChar(4000), henvisningensKommandoId(kommando.id, h.sakId))
      .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
      .input('aapen', sql.Bit, sakenErAapen(utledJournal([...journal, rad], KJERNE)))
      .execute('koe_api.skriv_hendelse');
  }
}

async function skrivetidspunkt(foresp: Foresp): Promise<Date> {
  const tid = await foresp()
    .output('tidspunkt', sql.DateTime2(3))
    .execute('koe_api.skrivetidspunkt');
  return tid.output.tidspunkt as Date;
}

/**
 * Skriver raden kjernen har godtatt som versjonen etter `forventet`, og binder vedleggene den viser til.
 * `faarKoden` er satt når et senere brev i samme transaksjon gir saken koden, så raden leveres til mappen
 * med den.
 */
async function skrivOgBind(
  foresp: Foresp,
  kontekst: Kontekst,
  sakId: string,
  forventet: number,
  tidspunkt: Date,
  godtatt: Godtatt,
  maal: Leveringsmaal,
  kommando: Kommando,
  sakskode: Sakskode,
  { pakkeId, faarKoden = false }: { pakkeId?: string; faarKoden?: boolean } = {}
): Promise<void> {
  const { rad } = godtatt;
  // Saken har koden etter skrivingen når den er tildelt, eller når raden er sakens første brev
  // fra løsningen (LV-U88, beslutningsdelen).
  const harKode = faarKoden || sakskode.tildelt || loepenummerFor(rad, sakskode) !== null;
  const oppdrag = godtatt.oppdrag({ ...maal, mapper: saksmapper(sakskode, harKode) });
  kontrollerRad(rad, oppdrag, kontekst, sakId, forventet, tidspunkt);
  await medKjerneutgaven(foresp())
    .input('sak_id', sql.NVarChar(36), sakId)
    .input('forventet_versjon', sql.Int, forventet)
    .input('event_id', sql.NVarChar(4000), rad.event_id)
    .input('event_type', sql.NVarChar(4000), rad.event_type)
    .input('tidsstempel', sql.DateTime2(3), tidspunkt)
    .input('format', sql.Int, rad.format)
    .input('data', sql.NVarChar(sql.MAX), JSON.stringify(rad.data))
    .input('oppdrag_id', sql.NVarChar(4000), oppdrag?.id ?? null)
    .input('dokumentnoekkel', sql.NVarChar(4000), oppdrag?.dokumentnoekkel ?? null)
    .input('oppdrag', sql.NVarChar(sql.MAX), oppdrag ? JSON.stringify(oppdrag.innhold) : null)
    .input('oppdrag_sha256', sql.NVarChar(4000), oppdrag?.innhold_sha256 ?? null)
    .input('kommando_id', sql.NVarChar(4000), kommando.id)
    .input('kommando_sha256', sql.NVarChar(4000), kommando.sha256)
    .input('loepenummer', sql.Int, loepenummerFor(rad, sakskode))
    .input('aapen', sql.Bit, godtatt.aapen)
    .execute('koe_api.skriv_hendelse');
  if (rad.data.dokumentasjon !== undefined)
    await foresp()
      .input('event_id', sql.NVarChar(36), rad.event_id)
      .input('sak_id', sql.NVarChar(36), sakId)
      .input('pakke_id', sql.UniqueIdentifier, pakkeId ?? null)
      .execute('koe_api.bind_vedlegg');
}

/**
 * Kommando-ID-en dokumentet i opprettelsen kvitteres under. Kvitteringen har én
 * rad per kommando-ID (`kvittering_pk`), og handlingens ID har påberopelsen. ID-en er en
 * UUID av versjon 8 fra SHA-256 av handlingens ID, så et nytt forsøk får den samme.
 */
function dokumentetsKommandoId(handlingensId: string): string {
  return avledetId(`dokument_32_2:${handlingensId}`);
}

/**
 * Kommando-ID-en henvisningsraden i `sakId` kvitteres under (#2998). Laget som
 * `dokumentetsKommandoId`, så et nytt forsøk får den samme.
 */
function henvisningensKommandoId(handlingensId: string, sakId: string): string {
  return avledetId(`henvisning:${sakId}:${handlingensId}`);
}

function avledetId(grunnlag: string): string {
  const h = sha256(grunnlag);
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Vedleggene uten sak aktøren har lastet opp i prosjektet med teamet i konteksten, med
 * oppdateringslås, så en sletting venter på opprettelsen. Bare aktørens egne kan flyttes
 * inn i saken (`koe_api.flytt_vedlegg_til_sak`).
 */
async function lesVedleggUtenSak(
  foresp: Foresp,
  kontekst: Kontekst,
  ider: readonly string[]
): Promise<Vedleggsoppslag> {
  if (!ider.length) return new Map();
  const svar = await foresp()
    .input('prosjekt', sql.NVarChar(100), kontekst.prosjekt)
    .input('aktor', sql.UniqueIdentifier, kontekst.aktor)
    .input('team', sql.NVarChar(32), kontekst.team ?? null)
    .input('ider', sql.NVarChar(sql.MAX), JSON.stringify(ider))
    .query<Vedlegg>(
      `SELECT LOWER(CONVERT(nvarchar(36), vedlegg_id)) AS vedlegg_id, filnavn, innhold_sha256
         FROM koe.vedlegg_uten_sak WITH (UPDLOCK, HOLDLOCK)
        WHERE prosjekt_id = @prosjekt AND lastet_opp_av = @aktor AND lastet_opp_team = @team
          AND vedlegg_id IN (SELECT TRY_CAST(value AS uniqueidentifier) FROM OPENJSON(@ider))`
    );
  return new Map(svar.recordset.map((v) => [v.vedlegg_id, v]));
}

/**
 * Vedleggene i saken kommandoen kan binde: de bundne, og de ubundne teamet i konteksten
 * har lastet opp (arbeidsvalg 3 i #790), og med `ider` bare de oppgitte. Radsikkerheten
 * holder prosjektet og teamet i tillegg. Innholdet leses ikke. Radene låses til
 * transaksjonen er ferdig, så et vedlegg som slettes samtidig, enten finnes for
 * kjernen og bindes, eller mangler for begge (#827 punkt 2). Med `pakkeId` er også vedleggene i den
 * åpne pakken med, som et annet team kan ha lastet opp.
 */
async function lesVedlegg(
  foresp: Foresp,
  kontekst: Kontekst,
  sakId: string,
  ider?: readonly string[],
  pakkeId?: string
): Promise<Vedleggsoppslag> {
  if (ider?.length === 0) return new Map();
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .input('prosjekt', sql.NVarChar(100), kontekst.prosjekt)
    .input('team', sql.NVarChar(32), kontekst.team ?? null)
    .input('ider', sql.NVarChar(sql.MAX), ider ? JSON.stringify(ider) : null)
    .input('pakke_id', sql.UniqueIdentifier, pakkeId ?? null)
    .query<Vedlegg>(
      `SELECT LOWER(CONVERT(nvarchar(36), vedlegg_id)) AS vedlegg_id, filnavn, innhold_sha256
         FROM koe.vedlegg WITH (UPDLOCK)
        WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt
          AND (bundet_av_event_id IS NOT NULL OR lastet_opp_team = @team
               OR vedlegg_id IN (SELECT TRY_CAST(f.value AS uniqueidentifier)
                                   FROM koe.godkjenningspakke p CROSS APPLY OPENJSON(p.vedlegg) f
                                  WHERE p.pakke_id = @pakke_id))
          AND (@ider IS NULL
               OR vedlegg_id IN (SELECT TRY_CAST(value AS uniqueidentifier) FROM OPENJSON(@ider)))`
    );
  return new Map(svar.recordset.map((v) => [v.vedlegg_id, v]));
}

/**
 * Raden er den basen kommer til å lagre: samme sak, versjon, aktør, side, team og
 * tidspunkt. Formen på feltene prøver `koe_api.skriv_hendelse` (#629).
 */
function kontrollerRad(
  rad: Journalrad,
  oppdrag: Oppdragsrad | null,
  kontekst: Kontekst,
  sakId: string,
  forventet: number,
  tidspunkt: Date
): void {
  const avvik = [
    rad.sak_id !== sakId && 'saken',
    rad.versjon !== forventet + 1 && 'versjonen',
    rad.aktor_id.toLowerCase() !== kontekst.aktor.toLowerCase() && 'aktøren',
    rad.aktor_rolle !== kontekst.side && 'siden',
    (rad.aktor_team_id ?? null) !== (kontekst.team ?? null) && 'teamet',
    rad.tidsstempel !== tidspunkt.toISOString() && 'tidspunktet',
    rad.refererer_til_event_id !== null && 'referansen',
    oppdrag !== null && oppdrag.event_id !== rad.event_id && 'oppdragets hendelse',
  ].filter(Boolean);
  if (avvik.length)
    throw new Error(`Raden skiller seg fra det basen stempler: ${avvik.join(', ')}.`);
}
