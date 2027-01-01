/**
 * Oppsett mot en migrert testbase i SQL Server for TS-serveren. Radene er de
 * innloggingen og medlemssynkroniseringen ellers skriver: bruker, sesjon,
 * prosjektmedlemskap, koblingen til Catenda med leveringsmålet, fersk
 * synkronisering og kontraktsteam. Hvert oppsett har sin egen base, som `rydd`
 * sletter.
 */

import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { lagServer } from '../app.ts';
import type { Avhengigheter } from '../rutetyper.ts';
import { catendaId, type Catenda, type Kontraktsteam } from '../autorisasjon.ts';
import { sha256 } from '../sjekksum.ts';
import { forkast, reservasjon, sql, type Utlaan } from '../datalag.ts';
import { opprettelse } from '../../kjerne/kommandoer/opprettelse.ts';
import {
  forhaandsvis,
  forhaandsvistBrev,
  type Vedleggsoppslag,
} from '../../kjerne/kommandoer/skriving.ts';
import type { ForhaandsvistBrev } from '../../kjerne/kommandoer/kommando.ts';
import type { Registrertfrist } from '../../kjerne/spor/frist/format.ts';
import { KRAV_OM_ENDRINGSORDRE, VARSELSPOR, type Godkjenning } from '../../kjerne/typer.ts';
import { SOM_BREV } from '../../kjerne/tester/brevet.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { kommandosum, lesNesteSakskode, opprettSak } from '../kommandoer.ts';
import { lesSaken } from '../lager.ts';
import { endringsordrenSakenBestrider } from './endringsordrekropp.ts';
import { opprettKjoeretid, type Pool, type Testbase } from './sqlserver.ts';
import { iTransaksjon, kopierMigrertTestbase, settInn } from './sqlserver_migrert.ts';

export interface Testbruker {
  id: string;
  subjekt: string;
  token: string;
  csrf: string;
}

export interface Testprosjekt {
  id: string;
  catendaProsjekt: string;
  teTeam: string;
  bhTeam: string;
}

/** Kontraktsteamene i prosjektet, slik `kontraktsside` leser dem (#877 p30). */
export const kontraktsteamI = (p: Testprosjekt): Kontraktsteam => ({
  TE: new Set([catendaId(p.teTeam)!]),
  BH: new Set([catendaId(p.bhTeam)!]),
});

/**
 * Kontraktsteamene i prosjektet slik de står i basen nå, som `kontraktsside` ville lest
 * dem; en test kan ha byttet dem etter `lagOppsett` (#877 p30).
 */
export async function lesKontraktsteam(o: Oppsett, p: Testprosjekt): Promise<Kontraktsteam> {
  const svar = await o.datalag.base.pool.request().input('prosjekt', p.id).query<{
    team_id: string;
    contract_role: 'TE' | 'BH';
  }>('SELECT team_id, contract_role FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt');
  const team = { TE: new Set<string>(), BH: new Set<string>() };
  for (const r of svar.recordset) team[r.contract_role].add(r.team_id);
  return team;
}

export interface Oppsett {
  /** Den migrerte basen og kjøretidens pool mot den. */
  datalag: Datalag;
  prosjekt: Testprosjekt;
  annetProsjekt: Testprosjekt;
  te: Testbruker;
  bh: Testbruker;
  /** Medlem i prosjektet, men i ingen av kontraktsteamene. */
  utenTeam: Testbruker;
  /** Medlem i prosjektet med leserolle (`viewer_override`), i ingen av kontraktsteamene. */
  leser: Testbruker;
  /** Medlem bare i det andre prosjektet. */
  utenfor: Testbruker;
  /** Catendas team-API, slik serverne får det i miljøet (`TESTMILJO_TEAMMEDLEMMER`). */
  teammedlemmer: Record<string, string[]>;
  /** Forkortelsen brevene i prosjektet merkes med, eller `null` uten kontraktsparter (S2 A i #1497). */
  kontraktsforkortelse: string | null;
}

export interface Datalag {
  base: Testbase;
  kjoeretid: { pool: Pool; slett(): Promise<void> };
}

/** Koblingen til Catenda for det første prosjektet. Uten den får prosjektet tilfeldige ID-er. */
export interface Catendakobling {
  catendaProsjekt: string;
  bibliotek: string;
  mappe: string;
  board: string;
}

/** Kontraktsforkortelsen i testprosjektene, K201 i merkingen `K201-KOE-005-03` (LV-U44). */
export const KONTRAKTSFORKORTELSE = 'K201';
/** Forkortelsen i det andre prosjektet. To kontrakter kan ikke ha den samme (#3247). */
export const ANNEN_KONTRAKTSFORKORTELSE = 'K202';

/**
 * Med `utenKontraktsforkortelse` har prosjektet ingen kontraktsparter, og et brev fra
 * løsningen kan ikke merkes (S2 A i #1497).
 */
export async function lagOppsett(
  kobling?: Catendakobling,
  { utenKontraktsforkortelse = false }: { utenKontraktsforkortelse?: boolean } = {}
): Promise<Oppsett> {
  const brukerFor = (): Testbruker => ({
    id: randomUUID(),
    subjekt: randomUUID(),
    token: randomUUID(),
    csrf: randomUUID(),
  });
  const prosjektFor = (navn: string): Testprosjekt => ({
    id: `p-test-${navn}-${randomUUID().slice(0, 8)}`,
    catendaProsjekt: randomUUID(),
    teTeam: randomUUID(),
    bhTeam: randomUUID(),
  });
  const [p, annet] = [prosjektFor('a'), prosjektFor('b')];
  if (kobling) p.catendaProsjekt = kobling.catendaProsjekt;
  const [te, bh, utenTeam, leser, utenfor] = [
    brukerFor(),
    brukerFor(),
    brukerFor(),
    brukerFor(),
    brukerFor(),
  ];
  const base = await kopierMigrertTestbase('serveren', { maks: 4 });
  const r = () => base.pool.request();
  const prosjekter: [Testprosjekt, Testbruker[]][] = [
    [p, [te, bh, utenTeam, leser]],
    [annet, [utenfor]],
  ];
  try {
    for (const [prosjekt, brukere] of prosjekter) {
      await settInn(r, 'projects', {
        id: prosjekt.id,
        name: 'Testmiljøet',
        organisasjon_id: 'org-test',
        is_active: true,
      });
      if (prosjekt !== p || !utenKontraktsforkortelse)
        await settInn(r, 'kontraktsparter', {
          prosjekt_id: prosjekt.id,
          byggherre_navn: 'Byggherren',
          totalentreprenor_navn: 'Totalentreprenøren',
          kontraktsforkortelse: prosjekt === p ? KONTRAKTSFORKORTELSE : ANNEN_KONTRAKTSFORKORTELSE,
        });
      const ekte = prosjekt === p ? kobling : undefined;
      await settInn(r, 'catenda_project_configs', {
        internal_project_id: prosjekt.id,
        catenda_project_id: prosjekt.catendaProsjekt,
        library_id: ekte?.bibliotek ?? randomUUID(),
        // Uten mappe leveres ingenting (LV-U106).
        folder_id: ekte?.mappe ?? randomUUID(),
        topic_board_id: ekte?.board ?? randomUUID(),
        is_active: true,
      });
      await settInn(r, 'app_membership_sync', {
        project_id: prosjekt.id,
        catenda_project_id: prosjekt.catendaProsjekt,
        synced_at: { sql: 'SYSUTCDATETIME()' },
      });
      for (const [team, side] of [
        [prosjekt.teTeam, 'TE'],
        [prosjekt.bhTeam, 'BH'],
      ])
        await settInn(r, 'catenda_contract_teams', {
          internal_project_id: prosjekt.id,
          team_id: catendaId(team),
          contract_role: side,
        });
      for (const b of brukere) {
        await settInn(r, 'app_users', {
          id: b.id,
          name: 'Testbruker',
        });
        await settInn(r, 'app_project_memberships', {
          project_id: prosjekt.id,
          user_id: b.id,
          catenda_subject: catendaId(b.subjekt),
          display_name: 'Testbruker',
          role: 'member',
          viewer_override: b === leser,
          active: true,
        });
        await settInn(r, 'app_sessions', {
          token_hash: sha256(b.token),
          user_id: b.id,
          csrf_token: b.csrf,
          expires_at: { sql: 'DATEADD(hour, 1, SYSUTCDATETIME())' },
          sist_brukt: { sql: 'SYSUTCDATETIME()' },
        });
      }
    }
    return {
      datalag: { base, kjoeretid: await opprettKjoeretid(base) },
      prosjekt: p,
      annetProsjekt: annet,
      te,
      bh,
      utenTeam,
      leser,
      utenfor,
      teammedlemmer: {
        [p.teTeam]: [te.subjekt],
        [p.bhTeam]: [bh.subjekt],
        [annet.teTeam]: [utenfor.subjekt],
      },
      kontraktsforkortelse: utenKontraktsforkortelse ? null : KONTRAKTSFORKORTELSE,
    };
  } catch (feil) {
    await base.slett();
    throw feil;
  }
}

/**
 * Rettighetene testene trenger for å lese og endre jobbene som kjøreveien. I en
 * migrert base har brukeren ingen; prosedyrene går gjennom eierskapskjeden. De gis og
 * trekkes tilbake i samme transaksjon som setningen, så de aldri er synlige for en
 * annen forbindelse: en jobbløkke som kjører samtidig, venter og ser bare rettighetene
 * drift har (#778).
 */
const TESTRETTIGHETER = [
  'SELECT ON koe.brevdokument',
  'SELECT, UPDATE ON koe.jobb',
  'SELECT ON koe.jobbforsoek',
  'SELECT ON koe.leveringskvittering',
  'SELECT ON koe.leveringsoppdrag',
  'SELECT, INSERT ON koe.sak_catenda_topic',
  'SELECT, UPDATE ON koe.vedlegg',
  'SELECT ON koe.vedleggskvittering',
];
const gi = TESTRETTIGHETER.map((r) => `GRANT ${r} TO koe_jobbkjoerer;`).join(' ');
const ta = TESTRETTIGHETER.map((r) => `REVOKE ${r} FROM koe_jobbkjoerer;`).join(' ');

/**
 * Setter forbindelsen tilbake til eieren (`dbo`) uten transaksjon: ruller en åpen
 * transaksjon tilbake og går ut av hvert nivå `EXECUTE AS`, høyst 32 (#945 punkt 3).
 * Svaret er tilstanden før og etter. Den sendes som sats og ikke med `sp_executesql`, som
 * avviser en endret `@@TRANCOUNT` (266).
 */
const SETT_TILBAKE = `DECLARE @bruker sysname = USER_NAME(), @transaksjoner int = @@TRANCOUNT, @n int = 0;
  IF @@TRANCOUNT > 0 ROLLBACK;
  WHILE USER_NAME() <> N'dbo' AND @n < 32 BEGIN REVERT; SET @n += 1; END;
  SELECT @bruker AS bruker, @transaksjoner AS transaksjoner,
         USER_NAME() AS bruker_etter, @@TRANCOUNT AS transaksjoner_etter;`;

interface Tilbakesetting {
  bruker: string;
  transaksjoner: number;
  bruker_etter: string;
  transaksjoner_etter: number;
}

/**
 * Setningen som eieren kjører som `koe_jobbkjoerer`, så radsikkerheten slipper den
 * gjennom, med `TESTRETTIGHETER` i transaksjonen. Feiler setningen, rulles den og
 * rettighetene tilbake før identiteten settes tilbake, så feilen er setningens og
 * ikke 3930 (#922). `XACT_ABORT` er på for hver forbindelse fra `opprettPool`, så
 * et tidsavbrudd ruller også tilbake, men det avbryter satsen før `CATCH`, og
 * identiteten blir stående. Derfor går setningen på en reservert forbindelse, som
 * etterpå settes tilbake med `SETT_TILBAKE`, også når den lyktes, og forkastes når
 * den ikke er eieren uten transaksjon (#813, #945). Etterlater setningen en egen
 * `EXECUTE AS`, kastes en feil før `COMMIT`, så rettighetene aldri blir committet.
 * Avslutter den satsen (`RETURN`), rulles transaksjonen tilbake, og det kastes en feil.
 */
export async function somJobbkjoerer<T>(
  o: { datalag: { base: Pick<Testbase, 'pool'> } },
  setning: string,
  parametre: Record<string, unknown> = {}
) {
  const pool = o.datalag.base.pool;
  const utlaan = pool as unknown as Utlaan;
  const forbindelse = await utlaan.acquire(pool);
  const egen = reservasjon(pool, forbindelse);
  let svar: sql.IResult<T> | undefined;
  let feil: unknown;
  try {
    const r = egen.request();
    for (const [navn, verdi] of Object.entries(parametre)) r.input(navn, verdi);
    svar = await r.query<T>(
      `BEGIN TRANSACTION;
       ${gi}
       EXECUTE AS USER = 'koe_jobbkjoerer';
       BEGIN TRY ${setning}; END TRY
       BEGIN CATCH IF XACT_STATE() <> 0 ROLLBACK; REVERT; THROW; END CATCH;
       REVERT;
       IF USER_NAME() <> N'dbo' THROW 51000, N'Setningen etterlot en egen EXECUTE AS; transaksjonen er rullet tilbake.', 1;
       ${ta}
       COMMIT;`
    );
  } catch (f) {
    feil = f;
  }
  let t: Tilbakesetting | undefined;
  try {
    t = (await egen.request().batch<Tilbakesetting>(SETT_TILBAKE)).recordset[0];
  } catch (f) {
    feil ??= f;
  }
  if (t?.bruker_etter === 'dbo' && t.transaksjoner_etter === 0) utlaan.release(forbindelse);
  else forkast(pool, forbindelse);
  if (feil !== undefined) throw feil;
  if (!t || t.bruker !== 'dbo' || t.transaksjoner !== 0)
    throw new Error(
      `Setningen etterlot forbindelsen som ${t?.bruker} med @@TRANCOUNT ${t?.transaksjoner}; transaksjonen er rullet tilbake.`
    );
  return svar!;
}

export async function rydd(o: Oppsett): Promise<void> {
  try {
    await o.datalag.kjoeretid.slett();
  } finally {
    await o.datalag.base.slett();
  }
}

/**
 * En KOE-sak med `sak_opprettet` i kjernens format, opprettet av TE med
 * `opprettelse` i kjernen og `opprettSak`, som inngangen gjør (#370).
 * Med `format: null` er den en sak TS-kjernen ikke har skrevet, lagt inn av eieren.
 */
export async function opprettKjernesak(
  o: Oppsett,
  prosjekt = o.prosjekt,
  format: 1 | null = 1
): Promise<string> {
  const te = prosjekt === o.prosjekt ? o.te : o.utenfor;
  const kontekst = {
    aktor: te.id,
    prosjekt: prosjekt.id,
    side: 'TE' as const,
    team: catendaId(prosjekt.teTeam)!,
  };
  const data = { sakstittel: 'Skiva', sakstype: 'krav_om_endringsordre' };
  if (format !== null) {
    const vurdert = opprettelse({ type: 'opprett_sak', sakstittel: data.sakstittel }, 'TE');
    if (!vurdert.godtatt) throw new Error(vurdert.avvisning.melding);
    const { format: f, data: d } = vurdert;
    return (
      await opprettSak(
        o.datalag.kjoeretid.pool,
        { ...kontekst, kontraktsteam: await lesKontraktsteam(o, prosjekt) },
        { id: randomUUID(), sha256: kommandosum(d) },
        { format: f, data: d }
      )
    ).sak_id;
  }
  const sakId = randomUUID();
  await iTransaksjon(o.datalag.base.pool, kontekst, async (r) => {
    await settInn(r, 'sak_metadata', {
      sak_id: sakId,
      prosjekt_id: prosjekt.id,
      sakstype: 'krav_om_endringsordre',
      created_by: te.id,
    });
    await settInn(r, 'hendelse', {
      event_id: randomUUID(),
      sak_id: sakId,
      prosjekt_id: prosjekt.id,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: new Date(),
      aktor_id: te.id,
      aktor_rolle: 'TE',
      aktor_team_id: kontekst.team,
      refererer_til_event_id: null,
      format: null,
      data: JSON.stringify(data),
      transaksjon: { sql: 'CURRENT_TRANSACTION_ID()' },
      skriving: { sql: "CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)" },
    });
  });
  return sakId;
}

/** TEs krav om forhold, uten den låste teksten. */
export const PAABEROPELSE = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    paalegg_mottatt: '2026-10-01',
  },
  utdypning: 'Byggherren har pålagt en annen fundamentering.',
};

export async function brevgrunnlagFor(o: Oppsett, sakId: string, side: 'TE' | 'BH' = 'TE') {
  const [bruker, team] = side === 'TE' ? [o.te, o.prosjekt.teTeam] : [o.bh, o.prosjekt.bhTeam];
  return lesNesteSakskode(
    o.datalag.kjoeretid.pool,
    { aktor: bruker.id, prosjekt: o.prosjekt.id, side, team: catendaId(team)! },
    sakId,
    KRAV_OM_ENDRINGSORDRE
  );
}

/**
 * Partens kommando med den låste teksten forhåndsvisningen i kjernen gir for saken slik
 * den er lagret nå, som skjemaet viser den (LV-U2).
 */
export async function medLaastTekst(
  o: Oppsett,
  sakId: string,
  kommando: Record<string, unknown> = PAABEROPELSE,
  vedlegg?: Vedleggsoppslag,
  part: 'TE' | 'BH' = 'TE',
  kontraktsfrister: Registrertfrist[] = []
): Promise<Record<string, unknown>> {
  const aktor = part === 'TE' ? o.te : o.bh;
  const { journal } = await lesSaken(
    o.datalag.kjoeretid.pool,
    { aktor: aktor.id, prosjekt: o.prosjekt.id, side: part },
    sakId
  );
  const { kode, loepenummer, brevhode, kontraktsforkortelse, klokkaIBasen } = await brevgrunnlagFor(
    o,
    sakId,
    part
  );
  const vist = forhaandsvis(
    kommando,
    {
      sakId,
      aktoerId: aktor.id,
      part,
      teamId: null,
      sakskode: { kode, loepenummer },
      kontraktsforkortelse,
      brevhode,
      kontraktsfrister,
      endringsordren: await endringsordrenSakenBestrider(o, sakId, journal),
      tidspunkt: () => new Date(klokkaIBasen),
      nyId: randomUUID,
    },
    journal,
    KJERNE,
    vedlegg
  );
  if (!vist.godtatt)
    throw new Error(`Forhåndsvisningen avviste kommandoen: ${JSON.stringify(vist.avvisning)}`);
  // Brevet er den siste raden handlingen gir (VS-U53).
  return { ...kommando, ...forhaandsvistBrev(vist.hendelser.at(-1)!) };
}

/** Sender TEs kommando med den låste teksten til saken over HTTP, som brevskjemaet gjør. */
export async function sendKommando(
  url: string,
  o: Oppsett,
  sakId: string,
  {
    versjon,
    kommando = PAABEROPELSE,
    kommandoId = randomUUID(),
  }: { versjon: number; kommando?: Record<string, unknown>; kommandoId?: string }
): Promise<Svar> {
  return sendMedTekst(url, o, sakId, {
    versjon,
    kommando: await medLaastTekst(o, sakId, kommando),
    kommandoId,
  });
}

/**
 * Oppretter en sak og sender et brev i det andre prosjektet, så SQL Server har planene for
 * opprettelsen og sendingen. Hver testbase kompilerer sine egne, om lag 4 s alene og mer når
 * filene går samtidig, og ellers belastes den første testen i fila (#3296). Kjøres i sin
 * egen `beforeAll`, etter oppsettet. Feiler sendingen, viser testen som prøver den, det:
 * feilinnføringene finner testen på navnet, og en feil her ville hoppet over den.
 */
export async function varmOpp(o: Oppsett, url: string): Promise<void> {
  const annet = { ...o, prosjekt: o.annetProsjekt, te: o.utenfor };
  try {
    await sendKommando(url, annet, await opprettKjernesak(annet), { versjon: 1 });
  } catch {
    // Testene i fila prøver opprettelsen og sendingen selv.
  }
}

/**
 * Sender TEs kommando slik den er, med teksten fra `medLaastTekst` lest på forhånd. Da
 * kan to tekster leses før noen av dem sendes, som to brevkontroller åpne samtidig (#1609).
 */
export function sendMedTekst(
  url: string,
  o: Oppsett,
  sakId: string,
  {
    versjon,
    kommando,
    kommandoId = randomUUID(),
  }: { versjon: number; kommando: Record<string, unknown>; kommandoId?: string }
): Promise<Svar> {
  return kall(url, `/api/kjerne/saker/${sakId}/kommandoer`, {
    bruker: o.te,
    prosjektId: o.prosjekt.id,
    kropp: { expected_version: versjon, kommando_id: kommandoId, kommando },
  });
}

/** Det brevet til byggherren lages med, utover saken: fristtabellen, vedleggene og underskriverne. */
export interface Brevvalg {
  fristene?: Registrertfrist[];
  vedlegg?: Vedleggsoppslag;
  /** Settes når brevet er godkjennerens: den som utarbeidet det, og stillingen til godkjenneren. */
  godkjenning?: { utarbeidetAv: Godkjenning['utarbeidetAv']; stilling: string | null };
}

/**
 * Brevet klienten til `bruker` hos byggherren lager av kommandoen, med feltene kjernen sammenligner
 * (MM-U58).
 */
export async function byggherrensBrev(
  o: Oppsett,
  bruker: Testbruker,
  sakId: string,
  kommando: Record<string, unknown>,
  { fristene = [], vedlegg, godkjenning }: Brevvalg = {}
): Promise<ForhaandsvistBrev> {
  const pool = o.datalag.kjoeretid.pool;
  const kontekst = {
    aktor: bruker.id,
    prosjekt: o.prosjekt.id,
    side: 'BH' as const,
    team: catendaId(o.prosjekt.bhTeam)!,
  };
  const { kode, loepenummer, klokkaIBasen, ...g } = await lesNesteSakskode(
    pool,
    kontekst,
    sakId,
    null
  );
  const { journal } = await lesSaken(pool, kontekst, sakId);
  const vist = forhaandsvis(
    kommando,
    {
      sakId,
      aktoerId: bruker.id,
      part: 'BH',
      teamId: null,
      sakskode: { kode, loepenummer },
      kontraktsforkortelse: g.kontraktsforkortelse,
      brevhode: g.brevhode,
      kontraktsfrister: fristene,
      endringsordren: undefined,
      tidspunkt: () => new Date(klokkaIBasen),
      nyId: randomUUID,
      ...(godkjenning
        ? {
            godkjenning: {
              utarbeidetAv: godkjenning.utarbeidetAv,
              godkjentAv: { navn: g.brevhode.avsender.navn, stilling: godkjenning.stilling },
            },
          }
        : {}),
    },
    journal,
    KJERNE,
    vedlegg
  );
  if (!vist.godtatt)
    throw new Error(`Forhåndsvisningen avviste kommandoen: ${JSON.stringify(vist.avvisning)}`);
  return forhaandsvistBrev(vist.hendelser[0]!)!;
}

/** Legger fram kommandoen, med brevet i, for godkjenneren (GFK-U34 punkt 1). */
export async function leggFramSvaret(
  url: string,
  o: Oppsett,
  sakId: string,
  {
    av = o.bh,
    versjon,
    kommando,
    godkjenner,
    tillegg = {},
  }: {
    av?: Testbruker;
    versjon: number;
    kommando: Record<string, unknown>;
    godkjenner: Testbruker;
    /** Felt i kroppen utover de påkrevde, eller i stedet for dem. */
    tillegg?: Record<string, unknown>;
  }
): Promise<{ sakId: string; pakkeId: string; svar: Svar; sti: string }> {
  const pakkeId = randomUUID();
  const sakens = `/api/kjerne/saker/${sakId}/godkjenninger`;
  const svar = await kall(url, sakens, {
    bruker: av,
    prosjektId: o.prosjekt.id,
    kropp: {
      expected_version: versjon,
      kommando_id: pakkeId,
      kommando,
      godkjenner_id: godkjenner.id,
      ...tillegg,
    },
  });
  return { sakId, pakkeId, svar, sti: `${sakens}/${pakkeId}` };
}

/**
 * Godkjenningen slik klienten sender den: brevet godkjenneren ser, og fullmakten verdien krever,
 * som godkjenneren bekrefter (GFK-U34 punkt 4).
 */
export async function godkjenningskroppen(
  url: string,
  o: Oppsett,
  godkjenner: Testbruker,
  { sakId, sti }: { sakId: string; sti: string },
  { stilling, ...valg }: Omit<Brevvalg, 'godkjenning'> & { stilling: string | null }
) {
  const lest = await kall(url, sti, { bruker: godkjenner, prosjektId: o.prosjekt.id });
  const g = lest.kropp.godkjenning as {
    kommando: Record<string, unknown>;
    utarbeidet_av: Godkjenning['utarbeidetAv'];
    verdi: { beloep: number | null };
  };
  const { beloep } = g.verdi;
  return {
    kommando_id: randomUUID(),
    brev: await byggherrensBrev(o, godkjenner, sakId, g.kommando, {
      ...valg,
      godkjenning: { utarbeidetAv: g.utarbeidet_av, stilling },
    }),
    fullmakt: beloep === null ? { art: 'ubegrenset' } : { art: 'beloep', beloep },
    stilling,
  };
}

export interface Svar {
  status: number;
  kropp: Record<string, unknown> & { error?: string; rule?: string };
}

/** Forespørsel som en innlogget nettleser sender den. `bruker: null` er uten sesjon. */
export async function kall(
  url: string,
  sti: string,
  {
    bruker,
    prosjektId,
    kropp,
    metode = kropp === undefined ? 'GET' : 'POST',
    csrf = bruker?.csrf,
  }: {
    bruker: Testbruker | null;
    prosjektId: string | null;
    kropp?: unknown;
    metode?: string;
    csrf?: string | null;
  }
): Promise<Svar> {
  const hoder: Record<string, string> = {};
  if (prosjektId) hoder['X-Project-ID'] = prosjektId;
  if (bruker) hoder.Cookie = `__Host-koe_session=${bruker.token}`;
  if (csrf) hoder['X-CSRF-Token'] = csrf;
  if (kropp !== undefined) hoder['Content-Type'] = 'application/json';
  const svar = await fetch(`${url}${sti}`, {
    method: metode,
    headers: hoder,
    body: kropp === undefined ? undefined : JSON.stringify(kropp),
  });
  // En fil, som Excel-fila for rapporten, har ingen JSON.
  const json = svar.headers.get('content-type')?.startsWith('application/json');
  return { status: svar.status, kropp: json ? ((await svar.json()) as Svar['kropp']) : {} };
}

/** Kommandoen som legger til et dokument der totalentreprenøren varsler etter `hjemmel`, sendt utenfor løsningen. */
export const varselIDokument = (
  dokumentasjon: string[],
  hjemmel: keyof typeof VARSELSPOR = '33.4'
) => ({
  type: 'registrert_brev' as const,
  innhold: [
    { avsender: 'TE' as const, art: 'varsel' as const, spor: VARSELSPOR[hjemmel], hjemmel },
  ],
  sendt: '2026-10-01',
  ...SOM_BREV,
  dokumentasjon,
});

/** `POST …/vedlegg` med bytene som kropp. Uten `filnavn` sendes ikke `X-Filnavn`. */
export async function lastOppVedlegg(
  url: string,
  {
    bruker,
    prosjektId,
    sakId,
    innhold,
    filnavn,
  }: {
    bruker: Testbruker;
    prosjektId: string;
    sakId: string;
    innhold: Uint8Array;
    filnavn?: string;
  }
): Promise<Svar> {
  const svar = await fetch(`${url}/api/kjerne/saker/${sakId}/vedlegg`, {
    method: 'POST',
    headers: {
      Cookie: `__Host-koe_session=${bruker.token}`,
      'X-CSRF-Token': bruker.csrf,
      'X-Project-ID': prosjektId,
      'Content-Type': 'application/octet-stream',
      ...(filnavn === undefined ? {} : { 'X-Filnavn': encodeURIComponent(filnavn) }),
    },
    body: new Uint8Array(innhold),
  });
  return { status: svar.status, kropp: (await svar.json()) as Svar['kropp'] };
}

export interface KjorendeServer {
  url: string;
  stopp(): Promise<void>;
}

/**
 * Glemmer den lagrede lista over teamene i alle prosjektene, så neste oppslag henter den fra
 * Catenda, som når driften nettopp har koblet prosjektet (DL-U21).
 */
export async function glemTeamlista(o: { datalag: { base: Pick<Testbase, 'pool'> } }) {
  await o.datalag.base.pool
    .request()
    .batch('DELETE koe.teammedlem; DELETE koe.teamliste; DELETE koe.teamhenting;');
}

/** Kjører `arbeid` mens brukeren er flyttet fra det ene kontraktsteamet til det andre. */
export async function medByttetTeam<T>(
  o: Oppsett,
  subjekt: string,
  [fra, til]: [string, string],
  arbeid: () => Promise<T>
): Promise<T> {
  const foer = { fra: o.teammedlemmer[fra]!, til: o.teammedlemmer[til]! };
  o.teammedlemmer[fra] = foer.fra.filter((s) => s !== subjekt);
  o.teammedlemmer[til] = [...foer.til, subjekt];
  await glemTeamlista(o);
  try {
    return await arbeid();
  } finally {
    o.teammedlemmer[fra] = foer.fra;
    o.teammedlemmer[til] = foer.til;
    await glemTeamlista(o);
  }
}

/** Catendas team-API fra oppsettet. Medlemskapene er ferske, så synkroniseringen kalles ikke. */
export function catendaFra(teammedlemmer: Record<string, string[]>): Catenda {
  return {
    async medlemmer() {
      throw new Error('Synkronisering er ikke forventet i testene.');
    },
    async teammedlemmer(_prosjekt, teamId) {
      const funnet = Object.entries(teammedlemmer).find(([id]) => catendaId(id) === teamId);
      return new Set(funnet?.[1] ?? []);
    },
  };
}

/** TS-serveren i testprosessen, som kjøretiden mot testbasen. Teamene hentes på nytt fra `avh.catenda`. */
export async function startServer(
  o: Oppsett,
  avh: Partial<Avhengigheter> = {}
): Promise<KjorendeServer> {
  await glemTeamlista(o);
  const server = createServer(
    lagServer({
      datalag: o.datalag.kjoeretid.pool,
      catenda: catendaFra(o.teammedlemmer),
      ...avh,
    })
  );
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    async stopp() {
      await new Promise<void>((ok) => server.close(() => ok()));
      await glemTeamlista(o);
    },
  };
}
