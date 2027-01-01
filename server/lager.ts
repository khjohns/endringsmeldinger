/**
 * Lesingen av journalen, leveringsoppdragene og leveringsmålet i SQL Server, for
 * sakene TS-kjernen har skrevet. Alt leses under radsikkerheten, med aktøren og
 * prosjektet i konteksten (DL-U5), så en sak utenfor prosjektet finnes ikke.
 * Skrivingen står i `server/kommandoer.ts`.
 *
 * En sak der første rad mangler kjernens `format`, er ikke skrevet av TS-kjernen
 * (#705, #712). `skrevetAvKjernen` avgjør det for både lesingen og skrivingen.
 */

import type {
  Brevhode,
  Journalrad,
  Kopimottaker,
  Part,
  Relasjonsart,
  Sakskode as Kjernesakskode,
} from '../kjerne/typer.ts';
import {
  frysOpplysningene,
  type UfullstendigeOpplysninger,
} from '../kjerne/kommandoer/skriving.ts';
import {
  sql,
  Tilbakerulling,
  UgyldigKontekst,
  transaksjon,
  type Foresp,
  type Kontekst,
  type Pool,
} from './datalag.ts';

export class Versjonskonflikt extends Error {
  readonly forventet: number;
  readonly faktisk: number;

  constructor(forventet: number, faktisk: number, valg?: ErrorOptions) {
    super(`Forventet versjon ${forventet}, journalen har ${faktisk}`, valg);
    this.forventet = forventet;
    this.faktisk = faktisk;
  }
}

/** Saken finnes ikke i det autoriserte prosjektet, eller er ikke skrevet av TS-kjernen. */
export class SakFinnesIkke extends Error {}

/** Saken har ingen aktiv kobling til Catenda og dermed ikke noe leveringsmål (#739 punkt 1). */
export class IngenLeveringsmaal extends Error {}

/** Målet i Catenda for brevene i saken: koblingen for prosjektet og topicen for saken, når den finnes. */
export interface Leveringsmaal {
  catenda_project_id: string;
  library_id: string;
  folder_id: string | null;
  board_id: string | null;
  topic_id: string | null;
}

/** Målet med topicens nummer, som lenken til saken bruker. Leveringsoppdraget fryser det uten nummeret. */
export type SakensMaal = Leveringsmaal & { topic_nummer: number | null };

export interface Oppdragsrad {
  id: string;
  event_id: string;
  dokumentnoekkel: string;
  innhold: Record<string, unknown>;
  innhold_sha256: string;
}

/** Et vedlegg i brevet, med tidspunktet i kvitteringen for dokumentreferansen på topicen. */
export interface LevertVedlegg {
  vedlegg_id: string;
  levert: string | null;
}

/**
 * `levert` er tidspunktet i kvitteringen for dokumentreferansen på topicen, eller `null` (#764).
 * Et brev uten dokument, som et dokument en part har lagt til, har ingen slik kvittering (LV-U11).
 * `vedlegg` er vedleggene i brevet i brevets rekkefølge, hvert med sin `levert` (#2028).
 * `stanset` er at leveringsjobben er parkert og ikke prøves igjen før driften starter den på
 * nytt (#1046). Ser ikke leseren jobben, er `stanset` `false`.
 */
export type LagretOppdrag = Oppdragsrad & {
  opprettet: string;
  levert: string | null;
  vedlegg: LevertVedlegg[];
  stanset: boolean;
};

/** Første rad har kjernens format, som `lesJournal` i `kjerne/format/leser.ts` krever. */
export function skrevetAvKjernen(journal: readonly Journalrad[]): boolean {
  const format = journal[0]?.format;
  return Number.isInteger(format) && (format as number) >= 1;
}

/** En rad i `koe.hendelse` slik basen gir den. */
export interface LagretRad {
  event_id: string;
  sak_id: string;
  event_type: string;
  versjon: number;
  tidsstempel: Date;
  aktor_id: string;
  aktor_rolle: Part;
  aktor_team_id: string | null;
  refererer_til_event_id: string | null;
  format: number | null;
  data: string;
}

/**
 * Journalen i saken, i versjonsrekkefølge. Med `laas` holder transaksjonen saken til den er
 * ferdig, med samme lås som `koe_api.skriv_hendelse`; andre saker låses ikke (#3286).
 */
export async function lesJournal(
  foresp: Foresp,
  sakId: string,
  laas: boolean
): Promise<Journalrad[]> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .query<LagretRad>(
      `${laas ? 'EXEC koe_api.laas_journalen @sak_id;' : ''}
       SELECT event_id, sak_id, event_type, versjon, tidsstempel, aktor_id, aktor_rolle, aktor_team_id,
              refererer_til_event_id, format, data
         FROM koe.hendelse
        WHERE sak_id = @sak_id ORDER BY versjon`
    );
  return svar.recordset.map(journalrad);
}

/**
 * En relasjon mellom to saker fra `koe.sakrelasjon` (#2998, B-01 (a)). Arten leses fra `sakId`,
 * saken henvisningsraden står i, mot `fraSakId`, saken handlingen ble gjort i.
 */
export interface Sakrelasjon {
  eventId: string;
  sakId: string;
  art: Relasjonsart;
  fraSakId: string;
}

/**
 * Relasjonene saken har til andre saker, i begge retninger, lest fra projeksjonen og aldri fra
 * det klienten oppgir. Prosjektet i konteksten avgrenser lesingen i tillegg til radsikkerheten,
 * så en sak i et annet prosjekt gir ingen rad (RV-07, kravet 12.11 i #1423).
 */
export async function lesRelasjoner(foresp: Foresp, sakId: string): Promise<Sakrelasjon[]> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .query<{ event_id: string; sak_id: string; art: Relasjonsart; fra_sak_id: string }>(
      `SELECT event_id, sak_id, art, fra_sak_id
         FROM koe.sakrelasjon
        WHERE (sak_id = @sak_id OR fra_sak_id = @sak_id)
          AND prosjekt_id = CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(100))
        ORDER BY event_id`
    );
  return svar.recordset.map((r) => ({
    eventId: r.event_id,
    sakId: r.sak_id,
    art: r.art,
    fraSakId: r.fra_sak_id,
  }));
}

/** Raden som kjernen leser den: tidspunktet i ISO, aktøren med små bokstaver og dataene tolket. */
export function journalrad(r: LagretRad): Journalrad {
  return {
    event_id: r.event_id,
    sak_id: r.sak_id,
    event_type: r.event_type,
    versjon: r.versjon,
    tidsstempel: r.tidsstempel.toISOString(),
    aktor_id: r.aktor_id.toLowerCase(),
    aktor_rolle: r.aktor_rolle,
    aktor_team_id: r.aktor_team_id,
    refererer_til_event_id: r.refererer_til_event_id,
    format: r.format,
    data: JSON.parse(r.data) as Record<string, unknown>,
  };
}

interface LagretOppdragsrad extends Omit<
  LagretOppdrag,
  'innhold' | 'opprettet' | 'levert' | 'vedlegg' | 'stanset'
> {
  innhold: string;
  opprettet: Date;
  levert: Date | null;
}

/**
 * Leveringsoppdragene til brevene til og med `versjon`, i rekkefølgen brevene ble
 * skrevet. Et oppdrag skrives i samme transaksjon som brevet og endres ikke, så
 * grensen gir samme bilde som journalen som er lest før. Kvitteringen for
 * dokumentreferansen kan komme etter journalen er lest; den viser bare leveringen.
 */
async function lesOppdrag(
  foresp: Foresp,
  sakId: string,
  versjon: number
): Promise<LagretOppdrag[]> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .input('versjon', sql.Int, versjon)
    .query<LagretOppdragsrad>(
      `SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS id, o.event_id, o.dokumentnoekkel, o.innhold,
              o.innhold_sha256, o.opprettet, k.kvittert AS levert
         FROM koe.leveringsoppdrag o
         JOIN koe.hendelse h ON h.event_id = o.event_id AND h.sak_id = o.sak_id
         LEFT JOIN koe.leveringskvittering k
           ON k.leveringsoppdrag_id = o.id AND k.operasjon = N'dokumentreferanse'
        WHERE o.sak_id = @sak_id AND h.versjon <= @versjon
        ORDER BY h.versjon`
    );
  const stansede = new Set(
    (
      await foresp()
        .input('sak_id', sql.NVarChar(36), sakId)
        .execute<{ leveringsoppdrag_id: string }>('koe_api.stansede_leveringer')
    ).recordset.map((r) => r.leveringsoppdrag_id)
  );
  const vedlegg = new Map<string, LevertVedlegg[]>();
  for (const v of (
    await foresp().input('sak_id', sql.NVarChar(36), sakId).execute<{
      leveringsoppdrag_id: string;
      vedlegg_id: string;
      levert: Date | null;
    }>('koe_api.leverte_vedlegg')
  ).recordset) {
    const liste = vedlegg.get(v.leveringsoppdrag_id) ?? [];
    liste.push({ vedlegg_id: v.vedlegg_id, levert: v.levert?.toISOString() ?? null });
    vedlegg.set(v.leveringsoppdrag_id, liste);
  }
  return svar.recordset.map((o) => ({
    ...o,
    innhold: JSON.parse(o.innhold) as Record<string, unknown>,
    opprettet: o.opprettet.toISOString(),
    levert: o.levert?.toISOString() ?? null,
    vedlegg: vedlegg.get(o.id) ?? [],
    stanset: stansede.has(o.id),
  }));
}

/** Den tildelte koden, uten lås, eller `null` når saken ikke har fått en (LV-U47, #2210). */
export async function lesTildeltSakskode(
  foresp: Foresp,
  sakId: string
): Promise<Kjernesakskode | null> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .execute<Kjernesakskode>('koe_api.les_tildelt_sakskode');
  const [rad] = svar.recordset;
  return rad ? { kode: rad.kode, loepenummer: rad.loepenummer } : null;
}

/** En sak som er knyttet til den som leses, slik den er nå. */
export interface KnyttetSak {
  sakId: string;
  sakskode: Kjernesakskode | null;
  journal: Journalrad[];
}

/** Saken denne ble opprettet fra, og sakene som er opprettet fra den (GR-U40 punkt 9). */
export interface KnyttedeSaker {
  opprettetFra: KnyttetSak | null;
  /** I rekkefølgen de ble opprettet. */
  nyeSaker: KnyttetSak[];
}

/** En sak leseren ikke når i konteksten, er ikke med (RV-07). */
async function lesKnyttedeSaker(
  foresp: Foresp,
  sakId: string,
  journalen: readonly Journalrad[]
): Promise<KnyttedeSaker> {
  let opprettetFra: KnyttetSak | null = null;
  const nyeSaker: KnyttetSak[] = [];
  const versjonen = new Map(journalen.map((h) => [h.event_id, h.versjon]));
  const relasjoner = (await lesRelasjoner(foresp, sakId)).sort(
    (a, b) => (versjonen.get(a.eventId) ?? 0) - (versjonen.get(b.eventId) ?? 0)
  );
  for (const r of relasjoner) {
    if (r.art !== 'ny_sak_opprettet') continue;
    // Henvisningsraden står i saken den nye kommer fra.
    const erNy = r.sakId === sakId;
    const id = erNy ? r.fraSakId : r.sakId;
    const journal = await lesJournal(foresp, id, false);
    if (!skrevetAvKjernen(journal)) continue;
    const sak = { sakId: id, sakskode: await lesTildeltSakskode(foresp, id), journal };
    if (erNy) nyeSaker.push(sak);
    else opprettetFra = sak;
  }
  return { opprettetFra, nyeSaker };
}

/** Journalen og oppdragene i saken, og navnet bak aktørene når det er bedt om. */
export interface LestSak {
  journal: Journalrad[];
  lesteBrev?: string[];
  oppdrag: LagretOppdrag[];
  sakskode: Kjernesakskode | null;
  kontraktsforkortelse: string | null;
  brevhode: Brevhode | null;
  /** Tidspunktet i basen i UTC, med `merking`; ellers `null` (U-5 i BF-46). */
  klokkaIBasen: string | null;
  /** Navnet bak hver aktør med navn; tomt uten `navn`, og når oppslaget feilet. */
  navn: Map<string, string>;
  /** Feilen fra navneoppslaget, når det feilet. */
  navnefeil?: unknown;
  /** Med `knyttede`. */
  knyttede?: KnyttedeSaker;
}

/**
 * Journalen og oppdragene i en sak TS-kjernen har skrevet, i prosjektet i
 * konteksten. Med `navn` leses navnet bak aktørene etter journalen, i samme
 * transaksjon, så navnene gjelder de samme hendelsene (#835 punkt 2). Navnet er
 * en visningsdetalj: et oppslag som feiler, gir ingen navn og `navnefeil`, og
 * velter ikke lesingen (CLAUDE.md). Transaksjonen rulles da tilbake, også når
 * basen alt har gjort det med XACT_ABORT, og det som er lest før, gjelder.
 *
 * @throws SakFinnesIkke
 */
export async function lesSaken(
  pool: Pool,
  kontekst: Kontekst,
  sakId: string,
  { navn = false, merking = false, brevlesing = false, knyttede = false } = {}
): Promise<LestSak> {
  return transaksjon(pool, kontekst, async (foresp) => {
    const sakskode = merking
      ? ((
          await foresp()
            .input('sak_id', sql.NVarChar(36), sakId)
            .execute<Kjernesakskode>('koe_api.les_tildelt_sakskode')
        ).recordset[0] ?? null)
      : null;
    const journal = await lesJournal(foresp, sakId, false);
    if (!skrevetAvKjernen(journal))
      throw new SakFinnesIkke(`Saken ${sakId} finnes ikke i prosjektet.`);
    const oppdrag = await lesOppdrag(foresp, sakId, journal.at(-1)!.versjon);
    const brevgrunnlag =
      sakskode && kontekst.side ? await lesBrevgrunnlag(foresp, kontekst, false) : null;
    const lesteBrev = brevlesing
      ? (
          await foresp().input('sak_id', sql.NVarChar(36), sakId).query<{
            event_id: string;
          }>('SELECT event_id FROM koe.brevlesing WHERE sak_id = @sak_id')
        ).recordset.map((r) => r.event_id)
      : undefined;
    const lest = {
      journal,
      lesteBrev,
      oppdrag,
      sakskode,
      kontraktsforkortelse: brevgrunnlag?.kontraktsforkortelse ?? null,
      brevhode: brevgrunnlag?.brevhode ?? null,
      klokkaIBasen: merking ? await lesKlokkaIBasen(foresp) : null,
      navn: new Map<string, string>(),
      ...(knyttede ? { knyttede: await lesKnyttedeSaker(foresp, sakId, journal) } : {}),
    };
    if (!navn) return lest;
    try {
      return { ...lest, navn: await aktornavn(foresp, sakId) };
    } catch (navnefeil) {
      return new Tilbakerulling({ ...lest, navnefeil });
    }
  });
}

/**
 * Tidspunktet i basen i UTC, klokka brevet dateres med når serveren skriver det
 * (`koe_api.skrivetidspunkt`). Brevkontrollen lager teksten med den, ikke med nettleserens klokke
 * (U-5 i BF-46, svar C 25.11 i #2340).
 */
export async function lesKlokkaIBasen(foresp: Foresp): Promise<string> {
  const svar = await foresp().query<{ naa: Date }>('SELECT SYSUTCDATETIME() AS naa');
  return svar.recordset[0].naa.toISOString();
}

interface Brevgrunnlagsrad {
  kontraktsforkortelse: string | null;
  prosjektnavn: string;
  kontraktsnavn: string | null;
  websak_saksnummer: string | null;
  avsender_navn: string | null;
  byggherre_navn: string | null;
  byggherre_representant_navn: string | null;
  byggherre_representant_stilling: string | null;
  totalentreprenor_navn: string | null;
  totalentreprenor_representant_navn: string | null;
  totalentreprenor_representant_stilling: string | null;
  bh_kopiliste: string | null;
  te_kopiliste: string | null;
  bh_opplysninger: string | null;
  te_opplysninger: string | null;
}

export interface Brevgrunnlag {
  kontraktsforkortelse: string | null;
  brevhode: Brevhode;
}

/**
 * Opplysningene for den autoriserte aktøren og kontraktssiden (LV-U88). Med `laas` endres de ikke
 * før transaksjonen er ferdig, som et brev krever (LV-U113).
 */
export async function lesBrevgrunnlag(
  foresp: Foresp,
  kontekst: Kontekst,
  laas = true
): Promise<Brevgrunnlag> {
  if (!kontekst.side) throw new UgyldigKontekst('Konteksten har ingen kontraktsside.');
  const svar = await foresp()
    .input('aktor', sql.UniqueIdentifier, kontekst.aktor)
    .input('prosjekt', sql.NVarChar(4000), kontekst.prosjekt)
    .input('med_brevhode', sql.Bit, true)
    .input('laas_partene', sql.Bit, laas)
    .execute<Brevgrunnlagsrad>('koe_api.kontraktsparter');
  const rad = svar.recordset[0];
  const fraBh = kontekst.side === 'BH';
  const avsender = fraBh ? 'byggherre' : 'totalentreprenor';
  const mottaker = fraBh ? 'totalentreprenor' : 'byggherre';
  const kopi = fraBh ? rad?.bh_kopiliste : rad?.te_kopiliste;
  const opplysninger = fraBh ? rad?.bh_opplysninger : rad?.te_opplysninger;
  return {
    kontraktsforkortelse: rad?.kontraktsforkortelse ?? null,
    brevhode: {
      prosjektnavn: rad?.prosjektnavn ?? null,
      kontraktsnavn: rad?.kontraktsnavn ?? null,
      websak_saksnummer: rad?.websak_saksnummer ?? null,
      avsender: {
        // Et svar som er godkjent i løsningen, har begge underskriverne, også uten navnet (GFK-U34 punkt 6).
        navn: rad?.avsender_navn || (fraBh ? kontekst.aktor.toLowerCase() : null),
        organisasjon: rad?.[`${avsender}_navn`] ?? null,
        opplysninger: frysOpplysningene(
          opplysninger ? (JSON.parse(opplysninger) as UfullstendigeOpplysninger) : undefined
        ),
      },
      mottaker: {
        navn: rad?.[`${mottaker}_representant_navn`] ?? null,
        stilling: rad?.[`${mottaker}_representant_stilling`] ?? null,
        organisasjon: rad?.[`${mottaker}_navn`] ?? null,
      },
      kopi: kopi ? (JSON.parse(kopi) as Kopimottaker[]) : [],
    },
  };
}

/**
 * Navnet bak hver aktør i sakens journal, fra `koe_api.aktornavn` (DM-08, #104).
 * Hendelsene leses under radsikkerheten, så en sak utenfor prosjektet i
 * konteksten gir ingen navn. En aktør uten navn mangler i svaret.
 */
async function aktornavn(foresp: Foresp, sakId: string): Promise<Map<string, string>> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .execute<{ aktor_id: string; navn: string }>('koe_api.aktornavn');
  return new Map(svar.recordset.filter((r) => r.navn).map((r) => [r.aktor_id, r.navn]));
}

/**
 * Leveringsmålet for saken i prosjektet i konteksten, fra `koe_api.leveringsmaal`.
 * Kalles etter at saken er funnet; en sak uten aktiv kobling har ikke noe mål, og
 * da skrives ikke brevet.
 */
export async function lesLeveringsmaal(foresp: Foresp, sakId: string): Promise<SakensMaal> {
  const maal = await lesMaal(foresp, sakId);
  if (!maal) throw new IngenLeveringsmaal(`Saken ${sakId} har ingen aktiv kobling til Catenda.`);
  return maal;
}

/**
 * Sakens mål i Catenda i prosjektet i konteksten, i en egen lesing, eller `null` uten
 * aktiv kobling. Lenken til saken settes sammen av det (U-15 i BF-44).
 */
export function lesSakensMaal(
  pool: Pool,
  kontekst: Kontekst,
  sakId: string
): Promise<SakensMaal | null> {
  return transaksjon(pool, kontekst, (foresp) => lesMaal(foresp, sakId));
}

/** Målet i prosjektet i konteksten, eller `null` uten aktiv kobling. */
async function lesMaal(foresp: Foresp, sakId: string): Promise<SakensMaal | null> {
  const svar = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .execute<SakensMaal>('koe_api.leveringsmaal');
  return svar.recordset[0] ?? null;
}
