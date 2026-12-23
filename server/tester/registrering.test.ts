/**
 * Driftsskriptet for registreringen (F-1, #820) mot en migrert base, med en
 * innlogging som bare har `koe_driftsrolle`. Forventningene har kilde i svarene
 * 18.10: registreringen er et driftsskript mot prosedyrer bare driften kan kjøre
 * (#820), og kontraktsteamene kan bare få nye team når prosjektet har saker
 * (#764, «Runde 8: avgjort 18.10»). Kravet om begge sider følger
 * `koe_set_contract_teams`, og kravet om at et team bare står på én side, følger
 * primærnøkkelen på `catenda_contract_teams`, begge i `supabase/migrations/` (RV-07).
 */

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { catendaId, uuidMedBindestreker } from '../autorisasjon.ts';
import { CatendaAvvisning, TOPICTYPE, type Boardstatus, type CatendaOAuth } from '../catenda.ts';
import { feilnummer, type Pool } from '../datalag.ts';
import { kjoer, teamutgave } from '../driftsskript.ts';
import {
  BoardFinnes,
  BOARDETS_OPPSETT,
  endreKontraktsteam,
  kontraktsteamFra,
  lesFristtabell,
  lesKontraktsparter,
  lesKontraktsteam,
  registrerNyKontrakt,
  Registreringsfeil,
  settDagmulktsatser,
  settKontraktsfrist,
  type Avhengigheter,
  type Kontraktsteam,
  type NyKontrakt,
} from '../registrering.ts';
import { STANDARDSATSER } from '../kontraktsfrister.ts';
import { WEBHOOKHENDELSER } from '../webhook.ts';
import { opprettKjoeretid, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { lagOppsett, opprettKjernesak, rydd, type Oppsett } from './testbase.ts';

const team = () => catendaId(randomUUID())!;

describe('kontraktsteamFra', () => {
  it('normaliserer team-ID-ene og gir hvert team sin side', () => {
    const [b, t] = [randomUUID(), randomUUID()];
    expect(kontraktsteamFra([b.toUpperCase()], [`{${t}}`])).toEqual([
      { team_id: catendaId(b), contract_role: 'BH' },
      { team_id: catendaId(t), contract_role: 'TE' },
    ]);
  });

  it('avviser en liste uten den ene siden', () => {
    expect(() => kontraktsteamFra([team()], [])).toThrow(Registreringsfeil);
    expect(() => kontraktsteamFra([], [team()])).toThrow(Registreringsfeil);
  });

  it.each([
    [[team()], []],
    [[], [team()]],
  ])('sier hvilke team som mangler, uten å nevne flagg i driftsskriptet (#3350)', (bh, te) => {
    expect(() => kontraktsteamFra(bh, te)).toThrow(
      'Kontrakten må ha minst ett team for byggherren og minst ett for totalentreprenøren.'
    );
  });

  it('avviser samme team på begge sider og en ID som ikke er en Catenda-ID', () => {
    const t = team();
    expect(() => kontraktsteamFra([t], [t])).toThrow(/både BH og TE/);
    expect(() => kontraktsteamFra(['ikke-en-id'], [team()])).toThrow(/Catenda-ID/);
  });
});

describe('argumentene til kontraktsteam, før basen og Catenda brukes', () => {
  const skript = (...argv: string[]) =>
    kjoer(argv, {
      pool: () => Promise.reject(new Error('basen ble brukt')),
      catenda: () => {
        throw new Error('Catenda ble brukt');
      },
      webhookadresse: () => '',
      skriv: () => {},
    });

  it.each(['--bh', '--te'])('bare %s avvises med flaggene som mangler', async (flagg) => {
    await expect(
      skript('kontraktsteam', 'p-1', flagg, team(), '--en-totalentreprenoer')
    ).rejects.toThrow('Både --bh og --te må oppgis for å sette kontraktsteamene.');
  });

  it('den gamle kommandoen avvises og viser til den nye (#3350)', () => {
    const svar = spawnSync('node', ['server/registrering.ts', 'webhooker', 'p-1'], {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      encoding: 'utf8',
    });
    expect(svar.status).toBe(1);
    expect(svar.stderr).toContain('node server/driftsskript.ts');
  });

  it('både prosjektargument og --prosjekt avvises, så et ekstra team-ID ikke blir prosjektet', async () => {
    await expect(skript('kontraktsteam', '--prosjekt', 'p-1', team())).rejects.toThrow(
      /oppgitt to ganger/
    );
  });

  it('flere team etter én --bh blir team, ikke prosjektet (#836)', async () => {
    await expect(
      skript('kontraktsteam', '--bh', team(), team(), '--te', team(), '--en-totalentreprenoer')
    ).rejects.toThrow(/Prosjektet må oppgis/);
  });

  it('teamene avvises uten bekreftelsen av én totalentreprenør, før basen brukes (DL-U14)', async () => {
    await expect(skript('kontraktsteam', 'p-1', '--bh', team(), '--te', team())).rejects.toThrow(
      /--en-totalentreprenoer/
    );
    await expect(skript('kontraktsteam', 'p-1', '--en-totalentreprenoer')).rejects.toThrow(
      /bare sammen med --bh og --te/
    );
  });

  it.each([
    ['--board'],
    ['--navn'],
    ['--organisasjon'],
    ['--mappe'],
    ['--beskrivelse'],
    ['--catenda-prosjekt'],
    ['--bibliotek'],
  ])(
    'flagget %s gjelder bare registrer og avvises (#836, listen utledet av flaggene i #868)',
    async (flagg) => {
      await expect(skript('kontraktsteam', 'p-1', flagg, 'x')).rejects.toThrow(
        new RegExp(`${flagg} gjelder bare «registrer»`)
      );
    }
  );

  it('partsnavnene gjelder bare kontraktsparter, og flaggene for de andre kommandoene avvises der (#1398)', async () => {
    await expect(skript('kontraktsteam', 'p-1', '--byggherre', 'B')).rejects.toThrow(
      /--byggherre gjelder bare «kontraktsparter»/
    );
    await expect(
      skript('registrer', '--prosjekt', 'p-1', '--totalentreprenoer', 'T')
    ).rejects.toThrow(/--totalentreprenoer gjelder bare «kontraktsparter»/);
    await expect(skript('kontraktsparter', 'p-1', '--navn', 'x')).rejects.toThrow(
      /--navn gjelder bare «registrer»/
    );
    await expect(
      skript('kontraktsparter', 'p-1', '--bh', team(), '--te', team(), '--en-totalentreprenoer')
    ).rejects.toThrow(/gjelder bare «kontraktsteam»/);
  });
});

let forkortelser = 0;
/** To kontrakter kan ikke ha samme forkortelse (#3247), og testene deler basen. */
const nyForkortelse = () => `F${++forkortelser}`;

describe.skipIf(!SQLSERVER_TILKOBLING)('registreringen mot SQL Server', () => {
  let o: Oppsett;
  let drift: { pool: Pool; slett(): Promise<void> };
  let iCatenda: Map<string, string>;
  /** Catenda-prosjektet til hvert board, begge i `catendaId()`-formen. */
  const boardProsjekt = new Map<string, string>();
  let catendaKall: number;
  const linjer: string[] = [];
  /** Typene og statusene i boardet, og navnene på dem som er i bruk på en topic. */
  let boardet: { typer: string[]; statuser: Boardstatus[]; iBruk: Set<string> };
  /** Boardene i Catenda-prosjektet og de som er opprettet, med navnet. */
  let boardene: { id: string; navn: string }[];
  beforeEach(() => {
    boardet = {
      typer: BOARDETS_OPPSETT.typer.map((t) => t.navn),
      statuser: BOARDETS_OPPSETT.statuser.map((s) => ({ ...s })),
      iBruk: new Set(),
    };
    boardene = [];
    avvisEndring = null;
    naarBoardetErOpprettet = null;
  });
  /** Statusen Catenda avviser endringene i boardet med, når den er satt. */
  let avvisEndring: number | null;
  const endre = <T>(endring: () => T): T => {
    if (avvisEndring) throw new CatendaAvvisning(avvisEndring);
    return endring();
  };
  const slett = (liste: { navn: string }[] | string[], navn: string) => {
    if (boardet.iBruk.has(navn)) return false;
    const i = liste.findIndex((x) => (typeof x === 'string' ? x : x.navn) === navn);
    liste.splice(i, 1);
    return true;
  };

  beforeAll(async () => {
    o = await lagOppsett();
    drift = await opprettKjoeretid(o.datalag.base, { maks: 2, rolle: 'koe_driftsrolle' });
  }, 240_000);
  afterAll(async () => {
    await drift?.slett();
    if (o) await rydd(o);
  }, 60_000);

  /** Kjøres når Catenda har opprettet et board, før registreringen lagres. */
  let naarBoardetErOpprettet: (() => Promise<unknown>) | null = null;

  function avhengigheter(): Avhengigheter {
    return {
      pool: async () => drift.pool,
      catenda: () => ({
        oauth: {
          samling: async () => {
            catendaKall++;
            return [...iCatenda].map(([id, name]) => ({ user: { id, type: 'team', name } }));
          },
          boardetsProsjekt: async (board: string) => {
            catendaKall++;
            return boardProsjekt.get(catendaId(board)!) ?? null;
          },
          boardetsTyperOgStatuser: async () => {
            catendaKall++;
            return { typer: [...boardet.typer], statuser: boardet.statuser.map((x) => ({ ...x })) };
          },
          // Kontrollen av mappen og webhookene prøves i `catendavalg.test.ts` (#3249).
          bibliotekFinnes: async () => true,
          mappenFinnes: async () => true,
          webhookene: async () =>
            Object.values(WEBHOOKHENDELSER).map((hendelse, id) => ({
              id: String(id),
              hendelse,
              aktiv: true,
            })),
          boardeneIProsjektet: async () => boardene,
          opprettBoard: async (prosjekt: string, navn: string) => {
            const id = catendaId(randomUUID())!;
            boardene.push({ id, navn });
            boardProsjekt.set(id, catendaId(prosjekt)!);
            await naarBoardetErOpprettet?.();
            return id;
          },
          opprettType: async (_: string, { navn }: { navn: string }) =>
            endre(() => void boardet.typer.push(navn)),
          slettType: async (_: string, navn: string) => endre(() => slett(boardet.typer, navn)),
          opprettStatus: async (_: string, status: Boardstatus) =>
            endre(() => void boardet.statuser.push({ ...status })),
          endreStatus: async (_: string, status: Boardstatus) => {
            Object.assign(boardet.statuser.find((x) => x.navn === status.navn)!, status);
          },
          slettStatus: async (_: string, navn: string) =>
            endre(() => slett(boardet.statuser, navn)),
        } as unknown as CatendaOAuth,
        token: async () => 'token',
      }),
      webhookadresse: () => 'https://termino.example/webhook',
      skriv: (linje) => linjer.push(linje),
    };
  }

  const skript = (...argv: string[]) => kjoer(argv, avhengigheter());

  const teamArgumenter = (t: Kontraktsteam[]) => [
    ...t.flatMap((x) => [`--${x.contract_role.toLowerCase()}`, x.team_id]),
    ...(t.length ? ['--en-totalentreprenoer'] : []),
  ];

  /** Utgaven av kontraktsteamene som står, til `kontraktsteam`. */
  const lest = async (prosjekt: string) => [
    '--lest',
    teamutgave((await lesKontraktsteam(drift.pool, prosjekt))!.team),
  ];

  async function nyttProsjekt(t: Kontraktsteam[]) {
    const prosjekt = `p-reg-${randomUUID().slice(0, 8)}`;
    const catendaProsjekt = randomUUID();
    iCatenda = new Map(t.map((x) => [x.team_id, 'Team']));
    await skript(
      'registrer',
      '--prosjekt',
      prosjekt,
      '--navn',
      'Registrert',
      '--organisasjon',
      'org-1',
      '--catenda-prosjekt',
      catendaProsjekt,
      '--bibliotek',
      randomUUID(),
      '--mappe',
      randomUUID(),
      ...teamArgumenter(t)
    );
    return { prosjekt, catendaProsjekt };
  }

  async function prosjektrad(prosjekt: string) {
    const svar = await o.datalag.base.pool.request().input('p', prosjekt).query<{
      name: string;
      organisasjon_id: string;
      is_active: boolean;
    }>('SELECT name, organisasjon_id, is_active FROM koe.projects WHERE id = @p');
    return svar.recordset[0];
  }

  async function avvisning(lover: Promise<unknown>) {
    try {
      await lover;
    } catch (feil) {
      return feilnummer(feil) ?? (feil as Error).message;
    }
    throw new Error('Kallet ble ikke avvist');
  }

  it('driftsrollen har bare EXECUTE på prosedyrene i listen, og kjøretiden har ingen rett i koe_drift', async () => {
    const svar = await o.datalag.base.pool.request().query<{ rolle: string; rett: string }>(
      `SELECT USER_NAME(p.grantee_principal_id) AS rolle,
              CONCAT(p.permission_name, N' ', OBJECT_SCHEMA_NAME(p.major_id), N'.', OBJECT_NAME(p.major_id)) AS rett
         FROM sys.database_permissions p
        WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_driftsrolle')
           OR (p.class = 1 AND OBJECT_SCHEMA_NAME(p.major_id) = N'koe_drift')
           OR (p.class = 3 AND SCHEMA_NAME(p.major_id) = N'koe_drift')`
    );
    expect(svar.recordset.map((r) => `${r.rolle} ${r.rett}`).sort()).toEqual([
      'koe_driftsrolle EXECUTE koe_drift.fjern_kontraktsfrist',
      'koe_driftsrolle EXECUTE koe_drift.fjern_rolle',
      'koe_driftsrolle EXECUTE koe_drift.fjern_stillingstittel',
      'koe_driftsrolle EXECUTE koe_drift.flytt_kontrakt',
      'koe_driftsrolle EXECUTE koe_drift.koble_catenda_identitet',
      'koe_driftsrolle EXECUTE koe_drift.kontraktsfrister',
      'koe_driftsrolle EXECUTE koe_drift.kontraktsoversikt',
      'koe_driftsrolle EXECUTE koe_drift.kontraktsparter',
      'koe_driftsrolle EXECUTE koe_drift.kontraktsstatus',
      'koe_driftsrolle EXECUTE koe_drift.kontraktsteam',
      'koe_driftsrolle EXECUTE koe_drift.kontroller_bytte',
      'koe_driftsrolle EXECUTE koe_drift.kontroller_mappe',
      'koe_driftsrolle EXECUTE koe_drift.registrer_entra_identitet',
      'koe_driftsrolle EXECUTE koe_drift.registrer_kontrakt',
      'koe_driftsrolle EXECUTE koe_drift.registrer_prosjekt',
      'koe_driftsrolle EXECUTE koe_drift.registrer_samleprosjekt',
      'koe_driftsrolle EXECUTE koe_drift.rett_kobling',
      'koe_driftsrolle EXECUTE koe_drift.rett_prosjektnavn',
      'koe_driftsrolle EXECUTE koe_drift.rett_samleprosjekt',
      'koe_driftsrolle EXECUTE koe_drift.samleprosjekter',
      'koe_driftsrolle EXECUTE koe_drift.sett_dagmulktsatser',
      'koe_driftsrolle EXECUTE koe_drift.sett_kontrakt_aktiv',
      'koe_driftsrolle EXECUTE koe_drift.sett_kontraktsfrist',
      'koe_driftsrolle EXECUTE koe_drift.sett_kontraktsparter',
      'koe_driftsrolle EXECUTE koe_drift.sett_kontraktssum',
      'koe_driftsrolle EXECUTE koe_drift.sett_kontraktsteam',
      'koe_driftsrolle EXECUTE koe_drift.sett_rolle',
      'koe_driftsrolle EXECUTE koe_drift.sett_stillingstittel',
      'koe_driftsrolle EXECUTE koe_drift.sett_webhookstatus',
    ]);
    // 229: EXECUTE er nektet.
    expect(
      await avvisning(
        o.datalag.kjoeretid.pool
          .request()
          .input('p', o.prosjekt.id)
          .execute('koe_drift.kontraktsteam')
      )
    ).toBe(229);
    expect(
      await avvisning(drift.pool.request().query('SELECT COUNT(*) FROM koe.catenda_contract_teams'))
    ).toBe(229);
  });

  it('registrer lager prosjektet, koblingen og kontraktsteamene', async () => {
    const t: Kontraktsteam[] = [
      { team_id: team(), contract_role: 'BH' },
      { team_id: team(), contract_role: 'TE' },
    ];
    const { prosjekt, catendaProsjekt } = await nyttProsjekt(t);
    expect(await prosjektrad(prosjekt)).toEqual({
      name: 'Registrert',
      organisasjon_id: 'org-1',
      is_active: true,
    });
    expect(await lesKontraktsteam(drift.pool, prosjekt)).toEqual({
      catendaProsjekt,
      aktiv: true,
      harSaker: false,
      team: t,
    });
  });

  it('en ny registrering endrer navnet, men ikke virksomheten, og sier det (#836)', async () => {
    const { prosjekt, catendaProsjekt } = await nyttProsjekt([
      { team_id: team(), contract_role: 'BH' },
      { team_id: team(), contract_role: 'TE' },
    ]);
    linjer.length = 0;
    await skript(
      'registrer',
      '--prosjekt',
      prosjekt,
      '--navn',
      'Nytt navn',
      '--organisasjon',
      'org-2',
      '--catenda-prosjekt',
      catendaProsjekt,
      '--bibliotek',
      randomUUID(),
      '--mappe',
      randomUUID()
    );
    expect(await prosjektrad(prosjekt)).toMatchObject({
      name: 'Nytt navn',
      organisasjon_id: 'org-1',
    });
    expect(linjer).toContain(
      'Virksomheten er uendret: org-1. En ny registrering endrer den ikke (KR-01).'
    );
  });

  async function bibliotek(prosjekt: string): Promise<string | undefined> {
    const svar = await o.datalag.base.pool
      .request()
      .input('p', prosjekt)
      .query<{ bibliotek: string }>(
        `SELECT LOWER(CONVERT(nvarchar(36), library_id)) AS bibliotek
           FROM koe.catenda_project_configs WHERE internal_project_id = @p`
      );
    return svar.recordset[0]?.bibliotek;
  }

  async function kobling(prosjekt: string) {
    const svar = await o.datalag.base.pool
      .request()
      .input('p', prosjekt)
      .query<{
        catenda: string;
        mappe: string | null;
        board: string | null;
      }>(
        `SELECT LOWER(CONVERT(nvarchar(36), catenda_project_id)) AS catenda,
              LOWER(CONVERT(nvarchar(36), folder_id)) AS mappe,
              LOWER(CONVERT(nvarchar(36), topic_board_id)) AS board
         FROM koe.catenda_project_configs WHERE internal_project_id = @p`
      );
    return svar.recordset[0];
  }

  /** Registrerer prosjektet med mappe og board, og så på nytt uten board og med `nyMappe`. */
  async function registrerPaaNytt(
    sammeProsjekt: boolean,
    nyeTeam: Kontraktsteam[] | null,
    {
      nyttBibliotek = false,
      nyMappe,
      foersteTeam: t = naaFor(),
    }: { nyttBibliotek?: boolean; nyMappe?: string; foersteTeam?: Kontraktsteam[] } = {}
  ) {
    const { prosjekt, catendaProsjekt } = await nyttProsjekt(t);
    const [mappe, board, bibliotek] = [randomUUID(), randomUUID(), randomUUID()];
    boardProsjekt.set(catendaId(board)!, catendaId(catendaProsjekt)!);
    const felles = ['--prosjekt', prosjekt, '--organisasjon', 'org-1'];
    await skript(
      'registrer',
      ...felles,
      '--bibliotek',
      bibliotek,
      '--catenda-prosjekt',
      catendaProsjekt,
      '--navn',
      'Med board',
      '--mappe',
      mappe,
      '--board',
      board
    );
    const nyttCatenda = sammeProsjekt ? catendaProsjekt : randomUUID();
    if (nyeTeam) iCatenda = new Map(nyeTeam.map((x) => [x.team_id, 'Team']));
    linjer.length = 0;
    const kall = skript(
      'registrer',
      ...felles,
      '--bibliotek',
      nyttBibliotek ? randomUUID() : bibliotek,
      '--catenda-prosjekt',
      nyttCatenda,
      '--navn',
      'Uten board',
      ...(nyMappe ? ['--mappe', nyMappe] : []),
      ...teamArgumenter(nyeTeam ?? [])
    );
    return { prosjekt, catendaProsjekt, nyttCatenda, mappe, board, gamleTeam: t, kall };
  }

  it('samme Catenda-prosjekt beholder mappen og boardet uten --mappe og --board (#836, svaret 18.10 i #764)', async () => {
    const r = await registrerPaaNytt(true, null);
    await r.kall;
    expect(await kobling(r.prosjekt)).toEqual({
      catenda: r.catendaProsjekt,
      mappe: r.mappe,
      board: r.board,
    });
    expect((await lesKontraktsteam(drift.pool, r.prosjekt))?.team).toEqual(r.gamleTeam);
    expect(linjer.join('\n')).not.toMatch(/board/);
  });

  it('et nytt bibliotek i samme Catenda-prosjekt får den nye mappen og beholder boardet (#836, svaret 18.10 i #764; mappen hører til biblioteket)', async () => {
    const nyMappe = randomUUID();
    const r = await registrerPaaNytt(true, null, { nyttBibliotek: true, nyMappe });
    await r.kall;
    expect(await kobling(r.prosjekt)).toEqual({
      catenda: r.catendaProsjekt,
      mappe: nyMappe,
      board: r.board,
    });
  });

  it('et nytt Catenda-prosjekt uten saker får den nye mappen, mister boardet, erstatter teamene og varsler om boardet (#836)', async () => {
    const nye = naaFor();
    const nyMappe = randomUUID();
    const r = await registrerPaaNytt(false, nye, { nyMappe });
    await r.kall;
    expect(await kobling(r.prosjekt)).toEqual({
      catenda: r.nyttCatenda,
      mappe: nyMappe,
      board: null,
    });
    expect((await lesKontraktsteam(drift.pool, r.prosjekt))?.team).toEqual(nye);
    expect(linjer).toContain(
      'Prosjektet har ikke noe board: nye saker avvises (51412) til det registreres med --board.'
    );
  });

  it('et nytt Catenda-prosjekt uten --bh og --te avvises med 52067, og koblingen og teamene står (#836)', async () => {
    const r = await registrerPaaNytt(false, null, { nyMappe: randomUUID() });
    expect(await avvisning(r.kall)).toMatch(/\(52067\)/);
    expect(await kobling(r.prosjekt)).toEqual({
      catenda: r.catendaProsjekt,
      mappe: r.mappe,
      board: r.board,
    });
    expect((await lesKontraktsteam(drift.pool, r.prosjekt))?.team).toEqual(r.gamleTeam);
    expect(await prosjektrad(r.prosjekt)).toMatchObject({ name: 'Med board' });
  });

  // Kilde: LV-U106 (et prosjekt kan bare registreres med en mappe i biblioteket).
  describe('uten en mappe i biblioteket (LV-U106, #3174)', () => {
    const UTEN_MAPPE =
      'Prosjektet har ingen mappe i biblioteket: oppgi mappen med --mappe (52086).';

    it('et nytt prosjekt uten --mappe avvises før Catenda kalles, og verken prosjektet eller boardet opprettes', async () => {
      const prosjekt = `p-reg-${randomUUID().slice(0, 8)}`;
      const t = naaFor();
      iCatenda = new Map(t.map((x) => [x.team_id, 'Team']));
      catendaKall = 0;
      const kall = skript(
        'registrer',
        '--prosjekt',
        prosjekt,
        '--navn',
        'Uten mappe',
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        randomUUID(),
        '--bibliotek',
        randomUUID(),
        '--opprett-board',
        'Endringsmeldinger',
        ...teamArgumenter(t)
      );
      expect(await avvisning(kall)).toBe(UTEN_MAPPE);
      expect(catendaKall).toBe(0);
      expect(boardene).toHaveLength(0);
      expect(await prosjektrad(prosjekt)).toBeUndefined();
    });

    it.each([
      ['et nytt bibliotek', true, null],
      ['et nytt Catenda-prosjekt', false, naaFor()],
    ] as const)(
      'en ny registrering med %s avvises, og koblingen og teamene står',
      async (_, sammeProsjekt, nyeTeam) => {
        const r = await registrerPaaNytt(sammeProsjekt, nyeTeam && [...nyeTeam], {
          nyttBibliotek: sammeProsjekt,
        });
        expect(await avvisning(r.kall)).toBe(UTEN_MAPPE);
        expect(await kobling(r.prosjekt)).toEqual({
          catenda: r.catendaProsjekt,
          mappe: r.mappe,
          board: r.board,
        });
        expect((await lesKontraktsteam(drift.pool, r.prosjekt))?.team).toEqual(r.gamleTeam);
        expect(await prosjektrad(r.prosjekt)).toMatchObject({ name: 'Med board' });
      }
    );

    it('en ny registrering avvises når koblingen som står, ikke har noen mappe', async () => {
      const r = await registrerPaaNytt(true, null);
      await r.kall;
      await o.datalag.base.pool
        .request()
        .input('p', r.prosjekt)
        .query(
          'UPDATE koe.catenda_project_configs SET folder_id = NULL WHERE internal_project_id = @p'
        );
      const igjen = skript(
        'registrer',
        '--prosjekt',
        r.prosjekt,
        '--navn',
        'Igjen',
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        r.catendaProsjekt,
        '--bibliotek',
        (await bibliotek(r.prosjekt))!
      );
      expect(await avvisning(igjen)).toBe(UTEN_MAPPE);
      expect(await prosjektrad(r.prosjekt)).toMatchObject({ name: 'Uten board' });
    });

    it('prosedyren avviser et nytt prosjekt uten mappe med 52086 også uten skriptets kontroll', async () => {
      const prosjekt = `p-reg-${randomUUID().slice(0, 8)}`;
      const kall = drift.pool
        .request()
        .input('prosjekt', prosjekt)
        .input('navn', 'Uten mappe')
        .input('beskrivelse', null)
        .input('organisasjon', 'org-1')
        .input('catenda_prosjekt', randomUUID())
        .input('bibliotek', randomUUID())
        .input('mappe', null)
        .input('board', null)
        .input('team', JSON.stringify(naaFor()))
        .execute('koe_drift.registrer_prosjekt');
      expect(await avvisning(kall)).toBe(52086);
      expect(await prosjektrad(prosjekt)).toBeUndefined();
    });
  });

  it('et prosjekt uten kobling regnes som et bytte og krever --bh og --te (52067), og ingenting skrives (#844)', async () => {
    const { prosjekt } = await nyttProsjekt(naaFor());
    await o.datalag.base.pool
      .request()
      .input('p', prosjekt)
      .query('DELETE koe.catenda_project_configs WHERE internal_project_id = @p');
    const kall = skript(
      'registrer',
      '--prosjekt',
      prosjekt,
      '--navn',
      'Uten kobling',
      '--organisasjon',
      'org-1',
      '--catenda-prosjekt',
      randomUUID(),
      '--bibliotek',
      randomUUID(),
      '--mappe',
      randomUUID()
    );
    expect(await avvisning(kall)).toMatch(/\(52067\)/);
    expect(await prosjektrad(prosjekt)).not.toMatchObject({ name: 'Uten kobling' });
  });

  it('et team som ikke finnes i Catenda-prosjektet, avvises før noe skrives', async () => {
    const prosjekt = `p-reg-${randomUUID().slice(0, 8)}`;
    iCatenda = new Map([[team(), 'Annet']]);
    catendaKall = 0;
    const feil = await avvisning(
      skript(
        'registrer',
        '--prosjekt',
        prosjekt,
        '--navn',
        'Avvist',
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        randomUUID(),
        '--bibliotek',
        randomUUID(),
        '--mappe',
        randomUUID(),
        '--bh',
        team(),
        '--te',
        team(),
        '--en-totalentreprenoer'
      )
    );
    expect(feil).toMatch(/finnes ikke i Catenda-prosjektet/);
    expect(catendaKall).toBe(1);
    expect(await prosjektrad(prosjekt)).toBeUndefined();
  });

  it('et board som ikke hører til Catenda-prosjektet, avvises før noe skrives (#836 punkt 2)', async () => {
    const prosjekt = `p-reg-${randomUUID().slice(0, 8)}`;
    const t = naaFor();
    iCatenda = new Map(t.map((x) => [x.team_id, 'Team']));
    const catendaProsjekt = randomUUID();
    // Boardet finnes, men i et annet Catenda-prosjekt.
    const board = randomUUID();
    boardProsjekt.set(catendaId(board)!, catendaId(randomUUID())!);
    const feil = await avvisning(
      skript(
        'registrer',
        '--prosjekt',
        prosjekt,
        '--navn',
        'Avvist',
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        catendaProsjekt,
        '--bibliotek',
        randomUUID(),
        '--mappe',
        randomUUID(),
        '--board',
        board,
        ...teamArgumenter(t)
      )
    );
    expect(feil).toMatch(/Boardet finnes ikke i Catenda-prosjektet/);
    expect(await prosjektrad(prosjekt)).toBeUndefined();
  });

  /** Registrerer et nytt prosjekt med boardet fra `--board` eller `--opprett-board`. */
  async function registrerMedBoard(...boardvalg: string[]) {
    const prosjekt = `p-reg-${randomUUID().slice(0, 8)}`;
    const catendaProsjekt = randomUUID();
    const [board, mappe] = [randomUUID(), randomUUID()];
    boardProsjekt.set(catendaId(board)!, catendaId(catendaProsjekt)!);
    linjer.length = 0;
    const kall = skript(
      'registrer',
      '--prosjekt',
      prosjekt,
      '--navn',
      'Med board',
      '--organisasjon',
      'org-1',
      '--catenda-prosjekt',
      catendaProsjekt,
      '--bibliotek',
      randomUUID(),
      '--mappe',
      mappe,
      ...(boardvalg.length ? boardvalg : ['--board', board])
    );
    return { prosjekt, catendaProsjekt, board, mappe, kall };
  }

  const STANDARD = {
    typer: ['Clash', 'Warning', 'RFI', 'Info'],
    statuser: [
      { navn: 'Active', type: 'open' },
      { navn: 'In-progress', type: 'open' },
      { navn: 'Resolved', type: 'open' },
      { navn: 'Approved', type: 'closed' },
      { navn: 'Rejected', type: 'closed' },
    ] satisfies Boardstatus[],
  };

  it('et board med standardoppsettet i Catenda får typen og statusene i oppskriften, og resten slettes (#3050, svarene 17.12)', async () => {
    boardet.typer = [...STANDARD.typer];
    boardet.statuser = STANDARD.statuser.map((x) => ({ ...x }));
    const r = await registrerMedBoard();
    await r.kall;
    expect(boardet.typer).toEqual([TOPICTYPE]);
    expect(boardet.statuser).toEqual([
      { navn: 'Åpen', type: 'open', farge: '#1f8a3b' },
      { navn: 'Lukket', type: 'closed', farge: '#8a8f98' },
    ]);
    expect(await kobling(r.prosjekt)).toEqual({
      catenda: r.catendaProsjekt,
      mappe: r.mappe,
      board: r.board,
    });
    expect(linjer).toContain(`Boardet har fått typen «${TOPICTYPE}».`);
    expect(linjer).toContain('Typen «Clash» er slettet.');
    expect(linjer).toContain('Statusen «Active» er slettet.');
    expect(linjer.at(-1)).toMatch(/Tilgangsstyringen i boardet settes i Catenda/);
  });

  it('en type og en status som er i bruk, står igjen og nevnes, og registreringen fullføres (#3050)', async () => {
    boardet.typer = [TOPICTYPE, 'Clash'];
    boardet.statuser.push({ navn: 'Active', type: 'open' });
    boardet.iBruk = new Set(['Clash', 'Active']);
    const r = await registrerMedBoard();
    await r.kall;
    expect(boardet.typer).toEqual([TOPICTYPE, 'Clash']);
    expect(linjer).toContain('Typen «Clash» er i bruk og står igjen.');
    expect(linjer).toContain('Statusen «Active» er i bruk og står igjen.');
    expect((await kobling(r.prosjekt))?.board).toBe(r.board);
  });

  it('en status med riktig navn og feil type eller farge får typen og fargen i oppskriften (#3050, oppdragsgiver 17.12)', async () => {
    boardet.statuser = [
      { navn: 'Åpen', type: 'open', farge: '#000000' },
      { navn: 'Lukket', type: 'open', farge: '#8a8f98' },
    ];
    await (
      await registrerMedBoard()
    ).kall;
    expect(boardet.statuser).toEqual([
      { navn: 'Åpen', type: 'open', farge: '#1f8a3b' },
      { navn: 'Lukket', type: 'closed', farge: '#8a8f98' },
    ]);
    expect(linjer).toContain('Statusen «Åpen» har fått typen og fargen i oppskriften.');
    expect(linjer).toContain('Statusen «Lukket» har fått typen og fargen i oppskriften.');
  });

  it('en farge med store bokstaver regnes som samme farge (#3050)', async () => {
    boardet.statuser = BOARDETS_OPPSETT.statuser.map((x) => ({
      ...x,
      farge: x.farge!.toUpperCase(),
    }));
    await (
      await registrerMedBoard()
    ).kall;
    expect(linjer.join('\n')).not.toMatch(/har fått typen og fargen/);
  });

  it('et board som er satt opp, endres ikke ved en ny registrering (#3050)', async () => {
    await (
      await registrerMedBoard()
    ).kall;
    expect(linjer.join('\n')).not.toMatch(/har fått|slettet/);
  });

  it('--opprett-board oppretter boardet, setter det opp og registrerer prosjektet med det (#3050, svarene 17.12)', async () => {
    boardet.typer = [...STANDARD.typer];
    const r = await registrerMedBoard('--opprett-board', 'Endringsmeldinger');
    await r.kall;
    expect(boardene).toHaveLength(1);
    expect((await kobling(r.prosjekt))?.board).toBe(uuidMedBindestreker(boardene[0].id));
    expect(linjer).toContain(
      `Boardet «Endringsmeldinger» er opprettet: ${uuidMedBindestreker(boardene[0].id)}.`
    );
    expect(boardet.typer).toEqual([TOPICTYPE]);
  });

  it('--opprett-board avvises før noe skrives når prosjektet har et board med samme navn (#3050)', async () => {
    boardene = [{ id: catendaId(randomUUID())!, navn: 'Endringsmeldinger' }];
    const r = await registrerMedBoard('--opprett-board', 'Endringsmeldinger');
    expect(await avvisning(r.kall)).toMatch(/har allerede et board som heter «Endringsmeldinger»/);
    expect(boardene).toHaveLength(1);
    expect(await prosjektrad(r.prosjekt)).toBeUndefined();
  });

  it('--board og --opprett-board sammen avvises (#3050)', async () => {
    const board = randomUUID();
    const r = await registrerMedBoard('--board', board, '--opprett-board', 'Endringsmeldinger');
    expect(await avvisning(r.kall)).toMatch(/ikke begge/);
    expect(boardene).toHaveLength(0);
  });

  it('uten full tilgang til boardet avvises registreringen med en forklaring (#3050)', async () => {
    boardet.typer = ['Clash'];
    avvisEndring = 403;
    const r = await registrerMedBoard();
    expect(await avvisning(r.kall)).toMatch(/ikke full tilgang til boardet/);
    expect(await prosjektrad(r.prosjekt)).toBeUndefined();
  });

  it('uten saker erstatter listen kontraktsteamene, også når et team bytter side', async () => {
    const [bh, te] = [team(), team()];
    const { prosjekt } = await nyttProsjekt([
      { team_id: bh, contract_role: 'BH' },
      { team_id: te, contract_role: 'TE' },
    ]);
    const nye: Kontraktsteam[] = [
      { team_id: te, contract_role: 'BH' },
      { team_id: team(), contract_role: 'TE' },
    ];
    iCatenda = new Map(nye.map((x) => [x.team_id, 'Team']));
    await skript('kontraktsteam', prosjekt, ...teamArgumenter(nye), ...(await lest(prosjekt)));
    expect((await lesKontraktsteam(drift.pool, prosjekt))?.team).toEqual(nye);
  });

  it('kontraktsteam med flere team etter én --bh lagrer alle (#836, som nargs i catenda_admin.py)', async () => {
    const { prosjekt } = await nyttProsjekt(naaFor());
    const [b1, b2, t1] = [team(), team(), team()];
    iCatenda = new Map([b1, b2, t1].map((x) => [x, 'Team']));
    await skript(
      'kontraktsteam',
      prosjekt,
      '--bh',
      b1,
      b2,
      '--te',
      t1,
      '--en-totalentreprenoer',
      ...(await lest(prosjekt))
    );
    expect((await lesKontraktsteam(drift.pool, prosjekt))?.team).toEqual(
      [
        { team_id: b1, contract_role: 'BH' },
        { team_id: b2, contract_role: 'BH' },
        { team_id: t1, contract_role: 'TE' },
      ].sort(
        (x, y) =>
          x.contract_role.localeCompare(y.contract_role) || x.team_id.localeCompare(y.team_id)
      )
    );
  });

  // #3302 og G-12 i BF-54: lista gjelder bare når den bygger på teamene som står.
  it('kontraktsteam krever utgaven av teamene som står, og avviser en liste en annen har endret siden', async () => {
    const foerst = naaFor();
    const { prosjekt } = await nyttProsjekt(foerst);
    linjer.length = 0;
    await skript('kontraktsteam', prosjekt);
    const utgave = teamutgave([...foerst].reverse());
    expect(linjer).toContain(`Utgave: ${utgave}`);
    const [mitt, andres] = [team(), team()].map((team_id): Kontraktsteam[] => [
      ...foerst,
      { team_id, contract_role: 'BH' },
    ]);
    iCatenda = new Map([...mitt, ...andres].map((x) => [x.team_id, 'Team']));
    const lagre = (t: Kontraktsteam[], ...a: string[]) =>
      skript('kontraktsteam', prosjekt, ...teamArgumenter(t), ...a);

    await expect(lagre(mitt)).rejects.toThrow(/oppgi utgaven med --lest/);
    await lagre(andres, '--lest', utgave);
    catendaKall = 0;
    await expect(lagre(mitt, '--lest', utgave)).rejects.toThrow(/endret etter at de ble lest/);
    expect(catendaKall).toBe(0);
    expect(new Set((await lesKontraktsteam(drift.pool, prosjekt))?.team)).toEqual(new Set(andres));
    await expect(skript('kontraktsteam', prosjekt, '--lest', utgave)).rejects.toThrow(
      /--lest gjelder bare/
    );
  });

  it('en ny registrering med andre kontraktsteam enn de som står, avvises, og med de samme går den (#3302)', async () => {
    const andre = await registrerPaaNytt(true, naaFor());
    expect(await avvisning(andre.kall)).toMatch(/\(52097\)/);
    expect((await lesKontraktsteam(drift.pool, andre.prosjekt))?.team).toEqual(andre.gamleTeam);
    expect(await prosjektrad(andre.prosjekt)).toMatchObject({ name: 'Med board' });

    const samme = await registrerPaaNytt(true, andre.gamleTeam, { foersteTeam: andre.gamleTeam });
    await samme.kall;
    expect(await prosjektrad(samme.prosjekt)).toMatchObject({ name: 'Uten board' });
  });

  it('en inaktiv kobling avvises før Catenda-kallet, og visningen sier at den er inaktiv (#836)', async () => {
    const { prosjekt } = await nyttProsjekt(naaFor());
    await o.datalag.base.pool
      .request()
      .input('p', prosjekt)
      .query('UPDATE koe.catenda_project_configs SET is_active = 0 WHERE internal_project_id = @p');
    catendaKall = 0;
    expect(
      await avvisning(
        skript('kontraktsteam', prosjekt, ...teamArgumenter(naaFor()), ...(await lest(prosjekt)))
      )
    ).toMatch(/Koblingen til Catenda er inaktiv/);
    expect(catendaKall).toBe(0);
    linjer.length = 0;
    await skript('kontraktsteam', prosjekt);
    expect(linjer).toContain('Koblingen til Catenda er inaktiv.');
  });

  it('en ny registrering med kontraktsteam gjør en inaktiv kobling aktiv (#3247)', async () => {
    const t = naaFor();
    const { prosjekt, catendaProsjekt } = await nyttProsjekt(t);
    await o.datalag.base.pool
      .request()
      .input('p', prosjekt)
      .query('UPDATE koe.catenda_project_configs SET is_active = 0 WHERE internal_project_id = @p');
    const registrer = (navn: string) =>
      skript(
        'registrer',
        ...['--prosjekt', prosjekt, '--navn', navn, '--organisasjon', 'org-1'],
        ...['--catenda-prosjekt', catendaProsjekt, '--bibliotek', randomUUID()],
        ...['--mappe', randomUUID()],
        ...teamArgumenter(t)
      );
    expect(await avvisning(registrer('På to\nlinjer'))).toMatch(/\(52065\)/);
    await registrer('Registrert på nytt');
    expect(await lesKontraktsteam(drift.pool, prosjekt)).toMatchObject({ aktiv: true, team: t });
  });

  describe('når prosjektet har saker', () => {
    const naa = (): Kontraktsteam[] => [
      { team_id: catendaId(o.prosjekt.bhTeam)!, contract_role: 'BH' },
      { team_id: catendaId(o.prosjekt.teTeam)!, contract_role: 'TE' },
    ];

    beforeAll(async () => {
      await opprettKjernesak(o);
    }, 60_000);

    async function sett(t: Kontraktsteam[]) {
      iCatenda = new Map(t.map((x) => [x.team_id, 'Team']));
      return skript(
        'kontraktsteam',
        o.prosjekt.id,
        ...teamArgumenter(t),
        ...(await lest(o.prosjekt.id))
      );
    }

    it('skriptet ser at prosjektet har saker', async () => {
      expect(await lesKontraktsteam(drift.pool, o.prosjekt.id)).toMatchObject({
        harSaker: true,
        team: naa(),
      });
    });

    it('samme liste godtas, og et nytt team kan legges til på hver side', async () => {
      await sett(naa());
      const nye = [...naa(), { team_id: team(), contract_role: 'BH' as const }];
      await sett(nye);
      expect((await lesKontraktsteam(drift.pool, o.prosjekt.id))?.team).toHaveLength(3);
    });

    it('et team som flyttes til den andre siden, avvises med 52064, og teamene står', async () => {
      const foer = (await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team;
      const flyttet = foer.map((t) =>
        t.team_id === catendaId(o.prosjekt.teTeam) ? { ...t, contract_role: 'BH' as const } : t
      );
      expect(await avvisning(sett([...flyttet, { team_id: team(), contract_role: 'TE' }]))).toMatch(
        /\(52064\)/
      );
      expect((await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team).toEqual(foer);
    });

    it('bytte av Catenda-prosjekt avvises før Catenda-kallet, også med nye team (#836, svaret 18.10 i #764; #868 punkt 2)', async () => {
      const foer = await kobling(o.prosjekt.id);
      const teamFoer = (await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team;
      const nye = naaFor();
      iCatenda = new Map(nye.map((x) => [x.team_id, 'Team']));
      catendaKall = 0;
      linjer.length = 0;
      const kall = skript(
        'registrer',
        '--prosjekt',
        o.prosjekt.id,
        '--navn',
        'Byttet',
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        randomUUID(),
        '--bibliotek',
        randomUUID(),
        ...teamArgumenter(nye)
      );
      expect(await avvisning(kall)).toMatch(
        /har saker: Catenda-prosjektet kan ikke byttes \(52066\)/
      );
      expect(catendaKall).toBe(0);
      expect(linjer).toEqual([]);
      expect(await kobling(o.prosjekt.id)).toEqual(foer);
      expect((await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team).toEqual(teamFoer);
    });

    it('prosedyren avviser bytte av Catenda-prosjekt med 52066 også uten skriptets kontroll (#836)', async () => {
      const foer = await kobling(o.prosjekt.id);
      const kall = drift.pool
        .request()
        .input('prosjekt', o.prosjekt.id)
        .input('navn', 'Byttet')
        .input('beskrivelse', null)
        .input('organisasjon', 'org-1')
        .input('catenda_prosjekt', randomUUID())
        .input('bibliotek', randomUUID())
        .input('mappe', null)
        .input('board', null)
        .input('team', JSON.stringify(naaFor()))
        .execute('koe_drift.registrer_prosjekt');
      expect(await avvisning(kall)).toBe(52066);
      expect(await kobling(o.prosjekt.id)).toEqual(foer);
    });

    it('bytte av bibliotek avvises før Catenda-kallet når prosjektet har saker (#868 punkt 3, svar 4 19.10 i #764)', async () => {
      const foer = await kobling(o.prosjekt.id);
      const bibliotekFoer = await bibliotek(o.prosjekt.id);
      catendaKall = 0;
      linjer.length = 0;
      const kall = skript(
        'registrer',
        '--prosjekt',
        o.prosjekt.id,
        '--navn',
        'Byttet',
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        foer.catenda!,
        '--bibliotek',
        randomUUID()
      );
      expect(await avvisning(kall)).toMatch(
        /har saker: Catenda-biblioteket kan ikke byttes \(52066\)/
      );
      expect(catendaKall).toBe(0);
      expect(linjer).toEqual([]);
      expect(await kobling(o.prosjekt.id)).toEqual(foer);
      expect(await bibliotek(o.prosjekt.id)).toBe(bibliotekFoer);
    });

    it('prosedyren avviser bytte av bibliotek med 52066 også uten skriptets kontroll (#868 punkt 3)', async () => {
      const foer = await kobling(o.prosjekt.id);
      const bibliotekFoer = await bibliotek(o.prosjekt.id);
      const kall = drift.pool
        .request()
        .input('prosjekt', o.prosjekt.id)
        .input('navn', 'Byttet')
        .input('beskrivelse', null)
        .input('organisasjon', 'org-1')
        .input('catenda_prosjekt', foer.catenda)
        .input('bibliotek', randomUUID())
        .input('mappe', null)
        .input('board', null)
        .input('team', null)
        .execute('koe_drift.registrer_prosjekt');
      expect(await avvisning(kall)).toBe(52066);
      expect(await kobling(o.prosjekt.id)).toEqual(foer);
      expect(await bibliotek(o.prosjekt.id)).toBe(bibliotekFoer);
    });

    it('et team som fjernes, avvises med 52064, og teamene står', async () => {
      const foer = (await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team;
      const uten = foer.filter((t) => t.team_id !== catendaId(o.prosjekt.bhTeam));
      expect(await avvisning(sett(uten))).toMatch(/\(52064\)/);
      expect((await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team).toEqual(foer);
    });
  });

  it('prosedyren avviser en liste uten begge sider, en dobbel oppføring og en ugyldig form', async () => {
    const lestTeam = (await lesKontraktsteam(drift.pool, o.annetProsjekt.id))!.team;
    const kall = (t: string) =>
      drift.pool
        .request()
        .input('prosjekt', o.annetProsjekt.id)
        .input('team', t)
        .input('lest', JSON.stringify(lestTeam))
        .execute('koe_drift.sett_kontraktsteam');
    const t = team();
    expect(await avvisning(kall(JSON.stringify([{ team_id: t, contract_role: 'TE' }])))).toBe(
      52062
    );
    expect(
      await avvisning(
        kall(
          JSON.stringify([
            { team_id: t, contract_role: 'TE' },
            { team_id: t, contract_role: 'BH' },
          ])
        )
      )
    ).toBe(52061);
    for (const ugyldig of [
      '{}',
      JSON.stringify([{ team_id: t.toUpperCase(), contract_role: 'TE' }]),
      JSON.stringify([{ team_id: t, contract_role: 'te' }]),
      JSON.stringify([{ team_id: t, contract_role: 'TE' }, 'BH']),
    ])
      expect(await avvisning(kall(ugyldig))).toBe(52060);
  });

  it('kontraktsteam for et prosjekt uten kobling avvises', async () => {
    expect(await avvisning(skript('kontraktsteam', 'p-finnes-ikke'))).toMatch(/ingen kobling/);
    expect(
      await avvisning(
        drift.pool
          .request()
          .input('prosjekt', 'p-finnes-ikke')
          .input('team', JSON.stringify(naaFor()))
          .execute('koe_drift.sett_kontraktsteam')
      )
    ).toBe(52063);
  });

  // Arbeidsvalget 30.10 i #1398: driften setter navnene på partene med skriptet,
  // begge sammen, og kan rette dem.
  it('kontraktsparter lagrer begge navnene, viser dem og skriver dem over (#1398)', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    linjer.length = 0;
    const kode = nyForkortelse();
    await skript('kontraktsparter', prosjekt);
    expect(linjer).toEqual([
      'Byggherre: (ikke satt)',
      'Totalentreprenør: (ikke satt)',
      'Kontraktsforkortelse: (ikke satt)',
      'Kontraktsnavn: (ikke satt)',
      'Saksnummer i Websak: (ikke satt)',
      'Byggherrens representant: (ikke satt)',
      'Byggherrens representants stilling: (ikke satt)',
      'Totalentreprenørens representant: (ikke satt)',
      'Totalentreprenørens representants stilling: (ikke satt)',
      'Byggherrens kopiliste: []',
      'Totalentreprenørens kopiliste: []',
      'Opplysningene om byggherren: {}',
      'Opplysningene om totalentreprenøren: {}',
    ]);
    await skript(
      'kontraktsparter',
      prosjekt,
      '--byggherre',
      'Byggherren AS',
      '--totalentreprenoer',
      'Entreprenøren AS',
      '--kontraktsforkortelse',
      nyForkortelse()
    );
    await skript(
      'kontraktsparter',
      prosjekt,
      '--byggherre',
      'Ny byggherre',
      '--totalentreprenoer',
      'Ny TE',
      '--kontraktsforkortelse',
      kode
    );
    linjer.length = 0;
    await skript('kontraktsparter', '--prosjekt', prosjekt);
    expect(linjer).toEqual([
      'Byggherre: Ny byggherre',
      'Totalentreprenør: Ny TE',
      `Kontraktsforkortelse: ${kode}`,
      'Kontraktsnavn: (ikke satt)',
      'Saksnummer i Websak: (ikke satt)',
      'Byggherrens representant: (ikke satt)',
      'Byggherrens representants stilling: (ikke satt)',
      'Totalentreprenørens representant: (ikke satt)',
      'Totalentreprenørens representants stilling: (ikke satt)',
      'Byggherrens kopiliste: []',
      'Totalentreprenørens kopiliste: []',
      'Opplysningene om byggherren: {}',
      'Opplysningene om totalentreprenøren: {}',
    ]);
  });

  it('drift fører og retter brevhodet og den ordnede kopilisten for hver side (LV-U88)', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    const parter = [
      'kontraktsparter',
      prosjekt,
      '--byggherre',
      'B',
      '--totalentreprenoer',
      'T',
      '--kontraktsforkortelse',
      nyForkortelse(),
    ];
    const bhKopi =
      '[{"navn":"Éva Vik","organisasjon":"Drift"},{"navn":"Ada Li","organisasjon":"Tilsyn"}]';
    const teKopi = '[{"navn":"Ola Mo","organisasjon":"Bygg"}]';
    await skript(
      ...parter,
      '--kontraktsnavn',
      'Ombygging',
      '--websak-saksnummer',
      '26/0042',
      '--bh-representant',
      'Per Vik',
      '--bh-representant-stilling',
      'Prosjektleder',
      '--te-representant',
      'Mia Berg',
      '--te-representant-stilling',
      'Anleggsleder',
      '--bh-kopiliste',
      bhKopi,
      '--te-kopiliste',
      teKopi
    );
    linjer.length = 0;
    await skript('kontraktsparter', prosjekt);
    expect(linjer.slice(3)).toEqual([
      'Kontraktsnavn: Ombygging',
      'Saksnummer i Websak: 26/0042',
      'Byggherrens representant: Per Vik',
      'Byggherrens representants stilling: Prosjektleder',
      'Totalentreprenørens representant: Mia Berg',
      'Totalentreprenørens representants stilling: Anleggsleder',
      `Byggherrens kopiliste: ${bhKopi}`,
      `Totalentreprenørens kopiliste: ${teKopi}`,
      'Opplysningene om byggherren: {}',
      'Opplysningene om totalentreprenøren: {}',
    ]);
    await expect(
      skript(
        ...parter,
        '--bh-representant',
        'Ulagret',
        '--te-kopiliste',
        '[{"navn":42,"organisasjon":"Bygg"}]'
      )
    ).rejects.toThrow(/kopimottaker/);
    expect(await lesKontraktsparter(drift.pool, prosjekt)).toMatchObject({
      byggherre_representant_navn: 'Per Vik',
      bh_kopiliste: bhKopi,
      te_kopiliste: teKopi,
    });

    await skript(
      ...parter,
      '--bh-representant',
      'Ola Li',
      '--te-kopiliste',
      '[]',
      '--websak-saksnummer='
    );
    expect(await lesKontraktsparter(drift.pool, prosjekt)).toMatchObject({
      kontraktsnavn: 'Ombygging',
      websak_saksnummer: null,
      byggherre_representant_navn: 'Ola Li',
      byggherre_representant_stilling: 'Prosjektleder',
      totalentreprenor_representant_navn: 'Mia Berg',
      bh_kopiliste: bhKopi,
    });
    linjer.length = 0;
    await skript('kontraktsparter', prosjekt);
    expect(linjer).toContain('Totalentreprenørens kopiliste: []');
  });

  // #2937: opplysningene om partene skrives inn for hånd, etter feltene i Enhetsregisteret
  // uten næringskoden. Et objekt erstatter opplysningene om parten, og NULL lar dem stå.
  it('drift fører, erstatter og fjerner opplysningene om hver part, og avviser ukjente felt (#2937)', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    const parter = [
      'kontraktsparter',
      prosjekt,
      '--byggherre',
      'B',
      '--totalentreprenoer',
      'T',
      '--kontraktsforkortelse',
      nyForkortelse(),
    ];
    const bh = {
      organisasjonsnummer: '974778807',
      organisasjonsform: 'Kommunalt foretak',
      forretningsadresse: { adresse: 'Gateveien 1', postnummer: '0150', poststed: 'OSLO' },
      postadresse: { adresse: 'Postboks 1', postnummer: '0101', poststed: 'OSLO' },
      epost: 'post@byggherre.no',
      telefon: '+47 21 00 00 00',
    };
    const te = { postadresse: { adresse: 'Postboks 9', postnummer: '5001', poststed: 'BERGEN' } };
    await skript(
      ...parter,
      '--bh-opplysninger',
      JSON.stringify(bh),
      '--te-opplysninger',
      JSON.stringify(te)
    );
    const lest = await lesKontraktsparter(drift.pool, prosjekt);
    expect(JSON.parse(lest?.bh_opplysninger ?? 'null')).toEqual(bh);
    expect(JSON.parse(lest?.te_opplysninger ?? 'null')).toEqual(te);

    // Uten flagg står opplysningene; et objekt erstatter dem, så postnummeret som utelates, fjernes.
    await skript(...parter);
    await skript(
      ...parter,
      '--te-opplysninger',
      '{"postadresse":{"adresse":"Postboks 10","poststed":"BERGEN"}}'
    );
    const rettet = await lesKontraktsparter(drift.pool, prosjekt);
    expect(JSON.parse(rettet?.bh_opplysninger ?? 'null')).toEqual(bh);
    expect(JSON.parse(rettet?.te_opplysninger ?? 'null')).toEqual({
      postadresse: { adresse: 'Postboks 10', poststed: 'BERGEN' },
    });

    for (const [ugyldig, melding] of [
      ['[]', /JSON-objekt/],
      ['{"naeringskode":"41.200"}', /ukjent felt/],
      ['{"telefon":42}', /ukjent felt/],
      ['{"postadresse":{"land":"Norge"}}', /adresse, postnummer og poststed/],
      ['{"organisasjonsnummer":"97477880"}', /ni sifre/],
      ['{"epost":"post byggherre.no"}', /E-postadressen/],
      ['{"telefon":" 21 00 00 00"}', /mellomrom i endene/],
      ['{"telefon":"21 00 00 00","telefon":"22 00 00 00"}', /to ganger/],
    ] as const)
      await expect(skript(...parter, '--bh-opplysninger', ugyldig)).rejects.toThrow(melding);
    expect(
      JSON.parse((await lesKontraktsparter(drift.pool, prosjekt))?.bh_opplysninger ?? 'null')
    ).toEqual(bh);

    await skript(...parter, '--bh-opplysninger', '{}');
    expect((await lesKontraktsparter(drift.pool, prosjekt))?.bh_opplysninger).toBeNull();
  });

  it('kontraktsparter avviser ett navn alene, et tomt navn, et prosjekt som ikke er registrert og en prosjekt-ID med mellomrom til slutt (#1398)', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    await expect(skript('kontraktsparter', prosjekt, '--byggherre', 'B')).rejects.toThrow(
      /--totalentreprenoer må oppgis/
    );
    const k = ['--kontraktsforkortelse', nyForkortelse()];
    await expect(
      skript('kontraktsparter', prosjekt, '--byggherre', ' B', '--totalentreprenoer', 'T', ...k)
    ).rejects.toThrow(/Byggherrens navn .*\(52065\)/);
    await expect(
      skript(
        'kontraktsparter',
        'p-finnes-ikke',
        '--byggherre',
        'B',
        '--totalentreprenoer',
        'T',
        ...k
      )
    ).rejects.toThrow(/\(52073\)/);
    // Med mellomrom til slutt ville oppslaget i koe.projects truffet prosjektet.
    await expect(
      skript(
        'kontraktsparter',
        `${prosjekt} `,
        '--byggherre',
        'B',
        '--totalentreprenoer',
        'T',
        ...k
      )
    ).rejects.toThrow(/Prosjekt-ID-en .*\(52043\)/);
    expect(await lesKontraktsparter(drift.pool, prosjekt)).toBeNull();
    // Tabellen avviser et tomt navn også uten prosedyren.
    expect(
      await avvisning(
        o.datalag.base.pool
          .request()
          .input('p', prosjekt)
          .query(
            "INSERT koe.kontraktsparter (prosjekt_id, byggherre_navn, totalentreprenor_navn, kontraktsforkortelse) VALUES (@p, N'   ', N'T', N'IKKEBRUKT')"
          )
      )
    ).toBe(547);
  });

  // Arbeidsvalget N1 04.11 i #1497: driften setter kontraktsforkortelsen sammen med
  // navnene. Formen (1–20 tegn, A–Z og 0–9) er det tekniske valget i PR-en, så K201 i
  // `K201-KOE-17-03` (LV-U44) ikke kan inneholde skilletegnet.
  it('kontraktsparter krever kontraktsforkortelsen og avviser en med andre tegn enn A–Z og 0–9 (#1497)', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    const navn = ['--byggherre', 'B', '--totalentreprenoer', 'T'];
    await expect(skript('kontraktsparter', prosjekt, ...navn)).rejects.toThrow(
      /--kontraktsforkortelse må oppgis/
    );
    for (const feil of ['k201', 'K-201', 'K201 ', 'K'.repeat(21)])
      await expect(
        skript('kontraktsparter', prosjekt, ...navn, '--kontraktsforkortelse', feil)
      ).rejects.toThrow(/Kontraktsforkortelsen .*\(52074\)/);
    expect(await lesKontraktsparter(drift.pool, prosjekt)).toBeNull();
    await skript('kontraktsparter', prosjekt, ...navn, '--kontraktsforkortelse', 'K'.repeat(20));
    expect((await lesKontraktsparter(drift.pool, prosjekt))?.kontraktsforkortelse).toBe(
      'K'.repeat(20)
    );
    // Tabellen avviser formen også uten prosedyren.
    const annet = (await nyttProsjekt([])).prosjekt;
    for (const feil of ['', 'k201', 'K-201'])
      expect(
        await avvisning(
          o.datalag.base.pool
            .request()
            .input('p', annet)
            .input('k', feil)
            .query(
              "INSERT koe.kontraktsparter (prosjekt_id, byggherre_navn, totalentreprenor_navn, kontraktsforkortelse) VALUES (@p, N'B', N'T', @k)"
            )
        )
      ).toBe(547);
  });

  it('kjøretiden kan ikke sette navnene (#1398)', async () => {
    expect(
      await avvisning(
        o.datalag.kjoeretid.pool
          .request()
          .input('prosjekt', o.prosjekt.id)
          .input('byggherre', 'B')
          .input('totalentreprenor', 'T')
          .input('kontraktsforkortelse', 'K201')
          .execute('koe_drift.sett_kontraktsparter')
      )
    ).toBe(229);
  });

  // #1408: et navn i brevhodet står på én linje, uten mellomrom av noe slag i endene.
  it('kontraktsparter avviser kontrolltegn, linjeskift og mellomrom som ikke er U+0020 i navnene (#1408)', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    const k = ['--kontraktsforkortelse', nyForkortelse()];
    for (const feil of [
      'B\t',
      '\u00a0B',
      'B\u3000',
      '\u200bB',
      'Bygg\nherren',
      'B\u2028C',
      'B\u0085C',
      'B\u0000C',
    ])
      await expect(
        skript('kontraktsparter', prosjekt, '--byggherre', 'B', '--totalentreprenoer', feil, ...k)
      ).rejects.toThrow(/Totalentreprenørens navn .*\(52065\)/);
    expect(await lesKontraktsparter(drift.pool, prosjekt)).toBeNull();
    await skript(
      'kontraktsparter',
      prosjekt,
      '--byggherre',
      'Bygg- og eiendom ÆØÅ',
      '--totalentreprenoer',
      'T\u00a0AS',
      ...k
    );
    expect(await lesKontraktsparter(drift.pool, prosjekt)).toMatchObject({
      byggherre_navn: 'Bygg- og eiendom ÆØÅ',
      totalentreprenor_navn: 'T\u00a0AS',
    });
    // Tabellen avviser navnet også uten prosedyren.
    const annet = (await nyttProsjekt([])).prosjekt;
    for (const feil of ['B\t', 'Bygg\nherren'])
      expect(
        await avvisning(
          o.datalag.base.pool
            .request()
            .input('p', annet)
            .input('b', feil)
            .query(
              "INSERT koe.kontraktsparter (prosjekt_id, byggherre_navn, totalentreprenor_navn, kontraktsforkortelse) VALUES (@p, @b, N'T', N'IKKEBRUKT')"
            )
        )
      ).toBe(547);
  });

  // U-12, D-8 og G-13 i BF-54 og #3248: satsen registreres én gang for hver type frist. ID-en er det
  // tekniske valget i #721: tildelt av basen, og den står når fristen rettes. Fristens ID er teknisk;
  // kontraktens nummer og navnet er betegnelsen (KA-U79).
  describe('kontraktsfrister', () => {
    const frister = (prosjekt: string, ...a: string[]) =>
      skript('kontraktsfrister', prosjekt, ...a);
    const ny = (prosjekt: string, navn: string, type: string, ...a: string[]) =>
      frister(
        prosjekt,
        'ny',
        ...['--frist', navn, '--dato', '2027-06-30', '--fristtype', type],
        ...(a.length ? a : ['--dagmulktbelagt'])
      );
    const les = (prosjekt: string) => lesFristtabell(drift.pool, prosjekt);
    /** Dagmulkten per dag for hver frist. */
    const dagmulkten = async (prosjekt: string) =>
      Object.fromEntries((await les(prosjekt)).frister.map((f) => [f.navn, f.sats]));

    it('registrerer satsene og fristene med ID, retter dem uten å endre ID-en og viser dagmulkten', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      linjer.length = 0;
      await frister(prosjekt);
      expect(linjer).toEqual([
        'Kontraktssum: (ikke satt)',
        'Sats for overtakelsesfrist: (ikke satt)',
        'Sats for delfrist: (ikke satt)',
        'Ingen frister er registrert.',
      ]);
      await ny(prosjekt, 'Sluttfrist', 'overtakelsesfrist', '--nummer', 'E.1', '--dagmulktbelagt');
      await ny(prosjekt, 'Tett bygg', 'delfrist', '--ikke-dagmulktbelagt');
      await ny(prosjekt, 'Delfrist A', 'delfrist', '--dagmulktbelagt', '--delens-verdi', '400000');
      await ny(prosjekt, 'Delfrist B', 'delfrist');
      await ny(prosjekt, 'Utomhus', 'overtakelsesfrist');
      await frister(prosjekt, 'dagmulktsats', 'overtakelsesfrist', '--standardsats');
      linjer.length = 0;
      await frister(prosjekt, 'dagmulktsats', 'delfrist', '--standardsats');
      await frister(prosjekt);
      expect(linjer).toEqual([
        `Satsen for delfrist i ${prosjekt} er lagret: 1 ‰ av verdien av delen, minst 1\u00a0500\u00a0kr.`,
        'Kontraktssum: (ikke satt)',
        'Sats for overtakelsesfrist: 1 ‰ av kontraktssummen, minst 3\u00a0000\u00a0kr',
        'Sats for delfrist: 1 ‰ av verdien av delen, minst 1\u00a0500\u00a0kr',
        'ID 1: E.1 Sluttfrist, 2027-06-30, overtakelsesfrist, dagmulktbelagt: kontraktssummen mangler',
        'ID 2: Tett bygg, 2027-06-30, delfrist, ikke dagmulktbelagt',
        'ID 3: Delfrist A, 2027-06-30, delfrist, dagmulktbelagt, verdien av delen er 400\u00a0000\u00a0kr: 1\u00a0500\u00a0kr per dag',
        'ID 4: Delfrist B, 2027-06-30, delfrist, dagmulktbelagt: verdien av delen mangler',
        'ID 5: Utomhus, 2027-06-30, overtakelsesfrist, dagmulktbelagt: kontraktssummen mangler',
      ]);

      await frister(prosjekt, 'kontraktssum', '120000000');
      await frister(prosjekt, 'rett', '2', '--dato', '2026-12-20', '--dagmulktbelagt');
      // --prosjekt virker som argumentet. En retting av navnet og datoen lar resten stå.
      await skript(
        'kontraktsfrister',
        ...['--prosjekt', prosjekt, 'rett', '3', '--frist', 'Delfrist C', '--dato', '2027-07-01']
      );
      expect(
        (await les(prosjekt)).frister.map((f) => [f.fristId, f.nummer, f.navn, f.dato, f.sats])
      ).toEqual([
        [1, 'E.1', 'Sluttfrist', '2027-06-30', 120_000],
        [2, null, 'Tett bygg', '2026-12-20', null],
        [3, null, 'Delfrist C', '2027-07-01', 1500],
        [4, null, 'Delfrist B', '2027-06-30', null],
        [5, null, 'Utomhus', '2027-06-30', 120_000],
      ]);

      // En frist som ikke lenger er en dagmulktbelagt delfrist, mister verdien av delen.
      await frister(prosjekt, 'rett', '3', '--fristtype', 'overtakelsesfrist');
      expect((await les(prosjekt)).frister[2]).toMatchObject({ delensVerdi: null, sats: 120_000 });
    });

    it('en delfrist uten verdien av delen lagres, satsen for delfristene står, og dagmulkten kan ikke regnes (resultat 5)', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      await frister(
        prosjekt,
        'dagmulktsats',
        'delfrist',
        ...['--promille', '0.5', '--minstebeloep', '1000']
      );
      await ny(prosjekt, 'Tett bygg', 'delfrist');
      const tabell = await les(prosjekt);
      expect(tabell.satser.delfrist).toEqual({ promille: 0.5, minstebeloep: 1000 });
      expect(tabell.frister[0]).toMatchObject({ delensVerdi: null, sats: null });
      await frister(prosjekt, 'rett', '1', '--delens-verdi', '4000000');
      expect(await dagmulkten(prosjekt)).toEqual({ 'Tett bygg': 2000 });
    });

    it('en frist som legges til senere, får satsen for typen sin, også et fast beløp (resultat 3 og 6)', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      await frister(prosjekt, 'kontraktssum', '10000000');
      await frister(prosjekt, 'dagmulktsats', 'overtakelsesfrist', '--standardsats');
      await frister(prosjekt, 'dagmulktsats', 'delfrist', '--beloep-per-dag', '2500.50');
      await ny(prosjekt, 'Overtakelse', 'overtakelsesfrist');
      await ny(prosjekt, 'Tett bygg', 'delfrist');
      expect(await dagmulkten(prosjekt)).toEqual({ Overtakelse: 10_000, 'Tett bygg': 2500.5 });
    });

    it('en sats kan endres og fjernes når kontrakten ikke har saker, og den andre satsen står', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      await frister(prosjekt, 'dagmulktsats', 'overtakelsesfrist', '--standardsats');
      await frister(prosjekt, 'dagmulktsats', 'delfrist', '--standardsats');
      await frister(prosjekt, 'dagmulktsats', 'overtakelsesfrist', '--beloep-per-dag', '9000');
      await frister(prosjekt, 'dagmulktsats', 'delfrist', '--uten-sats');
      expect((await les(prosjekt)).satser).toEqual({
        overtakelsesfrist: { beloepPerDag: 9000 },
        delfrist: null,
      });
    });

    it('satsene avvises når en annen har endret dem siden de ble lest (G-12)', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      const { satser: lest } = await les(prosjekt);
      const foerst = { ...lest, delfrist: STANDARDSATSER.delfrist };
      await settDagmulktsatser(drift.pool, prosjekt, foerst, lest);
      await expect(
        settDagmulktsatser(drift.pool, prosjekt, { ...lest, delfrist: { beloepPerDag: 1 } }, lest)
      ).rejects.toThrow(/\(52097\)/);
      expect((await les(prosjekt)).satser).toEqual(foerst);
    });

    // T-2 i BF-54 er åpen, og #3248 krever at den er avklart før satsene kan endres.
    it('en registrert sats kan ikke endres når kontrakten har saker, men en som mangler, kan registreres', async () => {
      const { prosjekt: p } = await nyttProsjekt([]);
      const { satser: lest } = await les(p);
      const satser = { ...lest, overtakelsesfrist: STANDARDSATSER.overtakelsesfrist };
      await settDagmulktsatser(drift.pool, p, satser, lest);
      await o.datalag.base.pool
        .request()
        .input('p', p)
        .query('INSERT koe.prosjekt_med_saker (prosjekt_id) VALUES (@p)');
      for (const overtakelsesfrist of [null, { beloepPerDag: 1 }, { promille: 1, minstebeloep: 1 }])
        await expect(
          settDagmulktsatser(drift.pool, p, { ...satser, overtakelsesfrist }, satser)
        ).rejects.toThrow(/har saker.*\(52099\)/);
      // En annen type gir fristen en annen sats. Uten en registrert sats kan typen rettes.
      await ny(p, 'Overtakelse', 'overtakelsesfrist');
      await ny(p, 'Tett bygg', 'delfrist');
      await expect(frister(p, 'rett', '1', '--fristtype', 'delfrist')).rejects.toThrow(
        /har saker.*\(52099\)/
      );
      await frister(p, 'rett', '1', '--dato', '2027-07-31');
      await frister(p, 'rett', '2', '--fristtype', 'overtakelsesfrist');
      expect((await les(p)).frister.map((f) => [f.dato, f.fristtype])).toEqual([
        ['2027-07-31', 'overtakelsesfrist'],
        ['2027-06-30', 'overtakelsesfrist'],
      ]);
      const begge = { ...satser, delfrist: STANDARDSATSER.delfrist };
      await settDagmulktsatser(drift.pool, p, begge, satser);
      expect((await les(p)).satser).toEqual(begge);
    });

    it('basen avviser satser som ikke har en gyldig form, også uten prosedyren', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      const promille = { promille: 1, minstebeloep: 3000 };
      for (const satser of [
        null,
        {},
        ['x'],
        [{ ...promille }],
        [{ fristtype: 'annet', ...promille }],
        [{ fristtype: 'delfrist ', ...promille }],
        [
          { fristtype: 'delfrist', ...promille },
          { fristtype: 'delfrist', beloep_per_dag: 1 },
        ],
        [{ fristtype: 'delfrist' }],
        [{ fristtype: 'delfrist', promille: 1 }],
        [{ fristtype: 'delfrist', promille: 0, minstebeloep: 3000 }],
        [{ fristtype: 'delfrist', promille: 1, minstebeloep: -1 }],
        [{ fristtype: 'delfrist', beloep_per_dag: 0 }],
        [{ fristtype: 'delfrist', ...promille, beloep_per_dag: 1 }],
      ]) {
        const kall = drift.pool
          .request()
          .input('prosjekt', prosjekt)
          .input('satser', satser && JSON.stringify(satser))
          .execute('koe_drift.sett_dagmulktsatser');
        expect(await avvisning(kall), JSON.stringify(satser)).toBe(52078);
      }
      for (const verdier of [
        "N'delfrist ', 1, 3000, NULL",
        "N'annet', 1, 3000, NULL",
        "N'delfrist', NULL, NULL, NULL",
        "N'delfrist', 1, NULL, NULL",
        "N'delfrist', 1, 3000, 10",
      ])
        expect(
          await avvisning(
            o.datalag.base.pool
              .request()
              .input('p', prosjekt)
              .query(
                `INSERT koe.dagmulktsats (prosjekt_id, fristtype, promille, minstebeloep, beloep_per_dag) VALUES (@p, ${verdier})`
              )
          ),
          verdier
        ).toBe(547);
    });

    it('verdien av delen gjelder bare en dagmulktbelagt delfrist, og fristen har en av de to typene (resultat 4)', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      const verdi = ['--delens-verdi', '400000'];
      await expect(
        ny(prosjekt, 'S', 'overtakelsesfrist', '--dagmulktbelagt', ...verdi)
      ).rejects.toThrow(/\(52098\)/);
      await expect(
        ny(prosjekt, 'S', 'delfrist', '--ikke-dagmulktbelagt', ...verdi)
      ).rejects.toThrow(/\(52098\)/);
      await expect(
        ny(prosjekt, 'S', 'delfrist', '--dagmulktbelagt', '--delens-verdi', '0')
      ).rejects.toThrow(/\(52098\)/);
      await expect(ny(prosjekt, 'S', 'sluttfrist')).rejects.toThrow(/ikke sluttfrist/);
      await expect(
        frister(prosjekt, 'ny', '--frist', 'S', '--dato', '2027-06-30', '--dagmulktbelagt')
      ).rejects.toThrow(/--fristtype må oppgis/);
      for (const verdier of [
        "N'overtakelsesfrist', 1, 1",
        "N'delfrist', 0, 1",
        "N'delfrist', 1, 0",
        "N'delfrist ', 1, NULL",
        "N'annet', 1, NULL",
      ])
        expect(
          await avvisning(
            o.datalag.base.pool
              .request()
              .input('p', prosjekt)
              .query(
                `INSERT koe.kontraktsfrist (prosjekt_id, frist_id, navn, dato, fristtype, dagmulktbelagt, delens_verdi) VALUES (@p, 9, N'X', '2027-01-01', ${verdier})`
              )
          ),
          verdier
        ).toBe(547);
      expect((await les(prosjekt)).frister).toEqual([]);
    });

    it('nummeret i kontrakten er unikt, og en frist kan være uten', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      for (const navn of ['S', 'T', 'U']) await ny(prosjekt, navn, 'delfrist');
      await frister(prosjekt, 'rett', '1', '--nummer', 'E.1');
      await frister(prosjekt, 'rett', '2', '--nummer', 'E.2');
      await expect(frister(prosjekt, 'rett', '3', '--nummer', 'E.2')).rejects.toThrow(
        /nummeret i kontrakten \(52083\)/
      );
      await expect(frister(prosjekt, 'rett', '3', '--nummer', 'E.3\t')).rejects.toThrow(
        /\(52082\)/
      );
      // Tabellen holder nummeret unikt i prosjektet også uten prosedyren.
      expect(
        await avvisning(
          o.datalag.base.pool
            .request()
            .input('p', prosjekt)
            .query(
              "INSERT koe.kontraktsfrist (prosjekt_id, frist_id, nummer, navn, dato, fristtype, dagmulktbelagt) VALUES (@p, 9, N'E.2', N'X', '2027-01-01', N'delfrist', 0)"
            )
        )
      ).toBe(2601);
      await frister(prosjekt, 'rett', '1', '--uten-nummer');
      expect((await les(prosjekt)).frister.map((f) => [f.fristId, f.nummer])).toEqual([
        [1, null],
        [2, 'E.2'],
        [3, null],
      ]);
    });

    it('avviser flagg som ikke passer sammen, en ugyldig dato, et navn som finnes, og et ukjent prosjekt', async () => {
      const { prosjekt } = await nyttProsjekt([]);
      const sats = (...a: string[]) => frister(prosjekt, 'dagmulktsats', 'delfrist', ...a);
      for (const flagg of [
        [],
        ['--standardsats', '--promille', '2'],
        ['--beloep-per-dag', '10', '--minstebeloep', '1'],
        ['--uten-sats', '--standardsats'],
      ])
        await expect(sats(...flagg), flagg.join(' ')).rejects.toThrow(/Oppgi enten --standardsats/);
      await expect(sats('--promille', '1')).rejects.toThrow(/Både --promille og --minstebeloep/);
      await expect(sats('--promille', '100000', '--minstebeloep', '0')).rejects.toThrow(
        /høyst 5 sifre/
      );
      await expect(sats('--beloep-per-dag', '10,5')).rejects.toThrow(/punktum/);
      await expect(frister(prosjekt, 'dagmulktsats', '--standardsats')).rejects.toThrow(/mangler/);
      await expect(ny(prosjekt, 'S', 'delfrist', '--standardsats')).rejects.toThrow(
        /--standardsats gjelder bare «kontraktsfrister dagmulktsats»/
      );
      await expect(ny(prosjekt, 'S', 'delfrist', '--nummer', 'E')).rejects.toThrow(
        /Oppgi --dagmulktbelagt eller --ikke-dagmulktbelagt/
      );
      await expect(
        ny(prosjekt, 'S', 'delfrist', '--dagmulktbelagt', '--ikke-dagmulktbelagt')
      ).rejects.toThrow(/enten/);
      await expect(
        ny(prosjekt, 'S', 'delfrist', '--dagmulktbelagt', '--nummer', 'E.1', '--uten-nummer')
      ).rejects.toThrow(/enten --nummer eller --uten-nummer/);
      for (const dato of ['2027-02-30', '0000-01-01'])
        await expect(frister(prosjekt, 'ny', '--frist', 'S', '--dato', dato)).rejects.toThrow(
          /ÅÅÅÅ-MM-DD/
        );
      await expect(ny(prosjekt, ' S', 'delfrist')).rejects.toThrow(/Fristens navn .*\(52076\)/);
      await expect(ny(prosjekt, 'S\nT', 'delfrist')).rejects.toThrow(/\(52076\)/);
      await ny(prosjekt, 'S', 'delfrist');
      await ny(prosjekt, 'T', 'delfrist');
      await expect(ny(prosjekt, 'S', 'delfrist')).rejects.toThrow(
        /alt en frist med det navnet \(52079\)/
      );
      await expect(frister(prosjekt, 'rett', '2', '--frist', 'S', '--nummer', 'X')).rejects.toThrow(
        /\(52079\)/
      );
      await expect(frister(prosjekt, 'rett', '7', '--frist', 'S')).rejects.toThrow(
        /ingen frist med ID-en 7/
      );
      await expect(frister(prosjekt, 'rett', '1')).rejects.toThrow(/Oppgi det som skal rettes/);
      await expect(frister(prosjekt, 'rett', '0')).rejects.toThrow(/positivt heltall/);
      await expect(frister('p-finnes-ikke')).rejects.toThrow(/\(52073\)/);
      await expect(frister(prosjekt, 'fjern', '--frist', 'S')).rejects.toThrow(
        /--frist gjelder bare/
      );
      await expect(frister(prosjekt, 'kontraktssum', '0')).rejects.toThrow(/\(52075\)/);
      await expect(skript('kontraktsparter', prosjekt, '--frist', 'S')).rejects.toThrow(
        /--frist gjelder bare «kontraktsfrister»/
      );
      expect((await les(prosjekt)).frister.map((f) => f.navn)).toEqual(['S', 'T']);
    });
  });

  // Det tekniske valget i #721: et krav kan vise til fristen når prosjektet har saker.
  it('kontraktsfrister fjerner en frist bare så lenge prosjektet ikke har saker', async () => {
    const { prosjekt } = await nyttProsjekt([]);
    const ikke = '--ikke-dagmulktbelagt';
    await skript(
      'kontraktsfrister',
      prosjekt,
      'ny',
      '--frist',
      'S',
      '--dato',
      '2027-06-30',
      '--fristtype',
      'delfrist',
      ikke
    );
    await skript('kontraktsfrister', prosjekt, 'fjern', '1');
    expect((await lesFristtabell(drift.pool, prosjekt)).frister).toEqual([]);
    await expect(skript('kontraktsfrister', prosjekt, 'fjern', '1')).rejects.toThrow(/\(52080\)/);

    await skript(
      'kontraktsfrister',
      o.prosjekt.id,
      'ny',
      '--frist',
      'Sluttfrist',
      '--dato',
      '2027-06-30',
      '--fristtype',
      'overtakelsesfrist',
      ikke
    );
    await opprettKjernesak(o);
    await expect(skript('kontraktsfrister', o.prosjekt.id, 'fjern', '1')).rejects.toThrow(
      /har saker, så fristen kan ikke fjernes \(52081\)/
    );
    await skript('kontraktsfrister', o.prosjekt.id, 'rett', '1', '--dato', '2027-07-31');
    expect((await lesFristtabell(drift.pool, o.prosjekt.id)).frister[0]?.dato).toBe('2027-07-31');
  });

  it('kjøretiden kan ikke registrere eller fjerne frister', async () => {
    for (const [prosedyre, inn] of [
      ['koe_drift.sett_kontraktssum', { prosjekt: o.prosjekt.id, kontraktssum: 1 }],
      ['koe_drift.fjern_kontraktsfrist', { prosjekt: o.prosjekt.id, frist_id: 1 }],
      ['koe_drift.sett_dagmulktsatser', { prosjekt: o.prosjekt.id, satser: '[]' }],
      ['koe_drift.kontraktsfrister', { prosjekt: o.prosjekt.id }],
    ] as const) {
      const r = o.datalag.kjoeretid.pool.request();
      for (const [navn, verdi] of Object.entries(inn)) r.input(navn, verdi);
      expect(await avvisning(r.execute(prosedyre))).toBe(229);
    }
  });

  // Kildene er #3245 og BF-54 (U-6, D-1, D-3, D-5, T-3 og T-7).
  describe('hele registreringen i én transaksjon (#3245)', () => {
    const TE_TEAM = team();
    const BH_TEAM = team();

    function nyKontrakt(endring: Partial<NyKontrakt> = {}): NyKontrakt {
      iCatenda = new Map([
        [BH_TEAM, 'Byggherren'],
        [TE_TEAM, 'Totalentreprenøren'],
      ]);
      return {
        navn: 'Kvernhaugen brannstasjon',
        beskrivelse: null,
        catendaProsjekt: randomUUID(),
        bibliotek: randomUUID(),
        mappe: randomUUID(),
        board: { opprett: 'Endringsmeldinger' },
        team: { bh: [BH_TEAM], te: [TE_TEAM], enTotalentreprenoer: true },
        samleprosjekt: {
          navn: 'Kvernhaugen',
          nummer: randomUUID().slice(0, 8),
          prosjekttype: null,
          adresse: 'Kvernveien 1',
          websakSaksnummer: null,
        },
        parter: {
          byggherre_navn: 'Byggherren KF',
          totalentreprenor_navn: 'Entreprenøren AS',
          kontraktsforkortelse: nyForkortelse(),
          kontraktsnavn: 'K201 Totalentreprise',
          websak_saksnummer: null,
          byggherre_representant_navn: 'Kari Nordmann',
          byggherre_representant_stilling: null,
          totalentreprenor_representant_navn: null,
          totalentreprenor_representant_stilling: null,
          bh_kopiliste: '[{"navn":"Rådgiveren","organisasjon":"Råd AS"}]',
          te_kopiliste: null,
          bh_opplysninger: null,
          te_opplysninger: '{"organisasjonsnummer":"123456789","epost":"post@te.example"}',
        },
        kontraktssum: 12_000_000.5,
        satser: {
          overtakelsesfrist: { promille: 1, minstebeloep: 3000 },
          delfrist: { beloepPerDag: 2500.5 },
        },
        frister: [
          {
            nummer: 'E.1.1',
            navn: 'Overtakelse',
            dato: '2028-06-30',
            fristtype: 'overtakelsesfrist',
            dagmulktbelagt: true,
            delensVerdi: null,
          },
          {
            nummer: null,
            navn: 'Tett bygg',
            dato: '2027-10-01',
            fristtype: 'delfrist',
            dagmulktbelagt: true,
            delensVerdi: 4_000_000,
          },
          {
            nummer: null,
            navn: 'Oppstart',
            dato: '2027-01-04',
            fristtype: 'delfrist',
            dagmulktbelagt: false,
            delensVerdi: null,
          },
        ],
        ...endring,
      };
    }

    const registrer = (k: NyKontrakt) => registrerNyKontrakt(avhengigheter(), 'org-fast', k);

    /** Radene i hver tabell registreringen skriver til, for hele basen. */
    async function antallRader() {
      const svar = await o.datalag.base.pool.request().query(
        `SELECT (SELECT COUNT(*) FROM koe.projects) AS kontrakter,
                (SELECT COUNT(*) FROM koe.samleprosjekt) AS prosjekter,
                (SELECT COUNT(*) FROM koe.catenda_project_configs) AS koblinger,
                (SELECT COUNT(*) FROM koe.catenda_contract_teams) AS team,
                (SELECT COUNT(*) FROM koe.kontraktsparter) AS parter,
                (SELECT COUNT(*) FROM koe.kopimottaker) AS kopimottakere,
                (SELECT COUNT(*) FROM koe.partsopplysninger) AS partsopplysninger,
                (SELECT COUNT(*) FROM koe.kontraktssum) AS summer,
                (SELECT COUNT(*) FROM koe.dagmulktsats) AS satser,
                (SELECT COUNT(*) FROM koe.kontraktsfrist) AS frister`
      );
      return svar.recordset[0];
    }

    async function samleprosjektet(prosjekt: string) {
      const svar = await o.datalag.base.pool
        .request()
        .input('p', prosjekt)
        .query<{
          id: string;
          navn: string;
          nummer: string;
          adresse: string;
        }>(
          `SELECT s.id, s.navn, s.nummer, s.adresse FROM koe.samleprosjekt s
           JOIN koe.projects p ON p.samleprosjekt_id = s.id WHERE p.id = @p`
        );
      return svar.recordset[0];
    }

    it('lagrer prosjektet, koblingen, teamene, partene, kontraktssummen og fristene, med en ID løsningen lager og den faste virksomheten (T-7)', async () => {
      const k = nyKontrakt();
      const svar = await registrer(k);
      expect(svar).toEqual({
        prosjekt: expect.stringMatching(/^[0-9a-f-]{36}$/),
        nytt: true,
        organisasjon_id: 'org-fast',
        board: uuidMedBindestreker(boardene[0].id),
        webhookfeil: null,
      });
      const { prosjekt } = svar;
      expect(await prosjektrad(prosjekt)).toEqual({
        name: k.navn,
        organisasjon_id: 'org-fast',
        is_active: true,
      });
      expect(await samleprosjektet(prosjekt)).toMatchObject({
        navn: 'Kvernhaugen',
        nummer: (k.samleprosjekt as { nummer: string }).nummer,
        adresse: 'Kvernveien 1',
      });
      expect(await kobling(prosjekt)).toEqual({
        catenda: k.catendaProsjekt,
        mappe: k.mappe,
        board: svar.board,
      });
      expect(new Set((await lesKontraktsteam(drift.pool, prosjekt))?.team)).toEqual(
        new Set([
          { team_id: BH_TEAM, contract_role: 'BH' },
          { team_id: TE_TEAM, contract_role: 'TE' },
        ])
      );
      const parter = (await lesKontraktsparter(drift.pool, prosjekt))!;
      expect(parter).toMatchObject({
        byggherre_navn: 'Byggherren KF',
        totalentreprenor_navn: 'Entreprenøren AS',
        kontraktsforkortelse: k.parter.kontraktsforkortelse,
        kontraktsnavn: 'K201 Totalentreprise',
        websak_saksnummer: null,
        byggherre_representant_navn: 'Kari Nordmann',
        totalentreprenor_representant_navn: null,
      });
      expect(JSON.parse(parter.bh_kopiliste!)).toEqual([
        { navn: 'Rådgiveren', organisasjon: 'Råd AS' },
      ]);
      expect(JSON.parse(parter.te_opplysninger!)).toEqual({
        organisasjonsnummer: '123456789',
        epost: 'post@te.example',
      });
      const tabell = await lesFristtabell(drift.pool, prosjekt);
      expect(tabell.kontraktssum).toBe(12_000_000.5);
      expect(tabell.satser).toEqual(k.satser);
      expect(
        tabell.frister
          .map(({ nummer, navn, dato, fristtype, dagmulktbelagt, delensVerdi }) => ({
            nummer,
            navn,
            dato,
            fristtype,
            dagmulktbelagt,
            delensVerdi,
          }))
          .sort(
            (x, y) =>
              k.frister.findIndex((f) => f.navn === x.navn) -
              k.frister.findIndex((f) => f.navn === y.navn)
          )
      ).toEqual(k.frister);
    });

    it('to kontrakter kan registreres på samme prosjekt, og et prosjekt som ikke finnes, avvises', async () => {
      const foerste = await samleprosjektet((await registrer(nyKontrakt())).prosjekt);
      boardene = [];
      const { prosjekt } = await registrer(nyKontrakt({ samleprosjekt: { id: foerste.id } }));
      expect((await samleprosjektet(prosjekt)).id).toBe(foerste.id);
      expect(
        await avvisning(registrer(nyKontrakt({ samleprosjekt: { id: randomUUID() } })))
      ).toMatch(/\(52088\)/);
    });

    it.each<[string, () => Partial<NyKontrakt>, RegExp]>([
      [
        'den siste fristen har et navn som er brukt',
        () => ({
          frister: [...nyKontrakt().frister, { ...nyKontrakt().frister[0], nummer: null }],
        }),
        /\(52079\)/,
      ],
      ['kontraktssummen er 0', () => ({ kontraktssum: 0 }), /\(52075\)/],
      [
        'navnet på byggherren er tomt',
        () => ({ parter: { ...nyKontrakt().parter, byggherre_navn: '' } }),
        /\(52065\)/,
      ],
      [
        'prosjektet ikke har et navn',
        () => ({ samleprosjekt: { ...nyKontrakt().samleprosjekt, navn: '' } as never }),
        /\(52065\)/,
      ],
      ['kontrakten ikke har en mappe (LV-U106)', () => ({ mappe: null }), /\(52086\)/],
    ])('når %s, lagres ingenting, og Catenda kalles ikke', async (_, endring, feil) => {
      const foer = await antallRader();
      catendaKall = 0;
      expect(await avvisning(registrer(nyKontrakt(endring())))).toMatch(feil);
      expect(await antallRader()).toEqual(foer);
      expect(catendaKall).toBe(0);
      expect(boardene).toHaveLength(0);
    });

    it('når den endelige lagringen feiler på den siste delen, står ingenting igjen', async () => {
      const k = nyKontrakt();
      const foer = await antallRader();
      await expect(
        drift.pool
          .request()
          .input('prosjekt', 'p-halv')
          .input('navn', k.navn)
          .input('beskrivelse', null)
          .input('organisasjon', 'org-1')
          .input('catenda_prosjekt', k.catendaProsjekt)
          .input('bibliotek', k.bibliotek)
          .input('mappe', k.mappe)
          .input('board', null)
          .input('team', JSON.stringify(naaFor()))
          .input('samleprosjekt_navn', 'Halvt')
          .input('byggherre', 'B')
          .input('totalentreprenor', 'T')
          .input('kontraktsforkortelse', 'H1')
          .input('kontraktssum', 100)
          .input('frister', '[{"navn":"S","dato":"2027-02-30","dagmulktbelagt":false}]')
          .execute('koe_drift.registrer_kontrakt')
      ).rejects.toMatchObject({ number: 52077 });
      expect(await antallRader()).toEqual(foer);
    });

    it('feiler basen etter at boardet er opprettet, fullføres registreringen med det samme boardet (T-3)', async () => {
      const k = nyKontrakt();
      const foer = await antallRader();
      const base = o.datalag.base.pool;
      naarBoardetErOpprettet = () =>
        base.request().query('DENY EXECUTE ON koe_drift.registrer_kontrakt TO koe_driftsrolle');
      let feil: unknown;
      try {
        feil = await registrer(k).catch((x: unknown) => x);
      } finally {
        await base
          .request()
          .query('GRANT EXECUTE ON koe_drift.registrer_kontrakt TO koe_driftsrolle');
      }
      expect(feil).toBeInstanceOf(BoardFinnes);
      expect(await antallRader()).toEqual(foer);
      expect(boardene).toHaveLength(1);

      const { board } = feil as BoardFinnes;
      const svar = await registrer({ ...k, board: { id: board } });
      expect(svar.board).toBe(uuidMedBindestreker(boardene[0].id));
      expect(boardene).toHaveLength(1);
    });

    it('den samme registreringen på nytt uten boardet avvises med boardet som finnes, og oppretter ikke et til', async () => {
      const k = nyKontrakt();
      naarBoardetErOpprettet = () => Promise.reject(new Error('Catenda svarte ikke'));
      await expect(registrer(k)).rejects.toThrow('Catenda svarte ikke');
      const feil = await registrer(k).catch((x: unknown) => x);
      expect(feil).toBeInstanceOf(BoardFinnes);
      expect((feil as BoardFinnes).board).toBe(boardene[0].id);
      expect(boardene).toHaveLength(1);
    });

    it('avviser basen etter at boardet er opprettet, har feilen både boardet og nummeret fra basen', async () => {
      const k = nyKontrakt();
      naarBoardetErOpprettet = async () => {
        naarBoardetErOpprettet = null;
        await registrer({ ...k, board: null, samleprosjekt: nyKontrakt().samleprosjekt });
      };
      const feil = await registrer(k).catch((x: unknown) => x);
      expect(feil).toBeInstanceOf(BoardFinnes);
      expect((feil as BoardFinnes).nummer).toBe(52091);
    });

    it('skriptet sier hvilket --board registreringen fullføres med, når oppsettet av boardet feiler', async () => {
      boardet.typer = ['Clash'];
      avvisEndring = 403;
      const k = nyKontrakt();
      const kall = skript(
        'registrer',
        '--prosjekt',
        `p-reg-${randomUUID().slice(0, 8)}`,
        '--navn',
        k.navn,
        '--organisasjon',
        'org-1',
        '--catenda-prosjekt',
        k.catendaProsjekt,
        '--bibliotek',
        k.bibliotek,
        '--mappe',
        k.mappe!,
        '--opprett-board',
        'Endringsmeldinger'
      );
      const melding = await avvisning(kall);
      expect(melding).toMatch(/ikke full tilgang til boardet/);
      expect(melding).toContain(`Bruk --board ${uuidMedBindestreker(boardene[0].id)}.`);
    });

    describe('et Catenda-prosjekt som er i bruk (DL-U17 punkt 3)', () => {
      it('avvises med navnet og ID-en til kontrakten som har det, før Catenda kalles', async () => {
        const k = nyKontrakt();
        k.parter.kontraktsnavn = 'Rehab 100% skole';
        const { prosjekt } = await registrer(k);
        const melding = `Catenda-prosjektet er i bruk av kontrakten «Rehab 100% skole» med prosjekt-ID-en ${prosjekt} (52091).`;
        catendaKall = 0;
        expect(await avvisning(registrer(nyKontrakt({ catendaProsjekt: k.catendaProsjekt })))).toBe(
          melding
        );
        expect(
          await avvisning(
            skript(
              'registrer',
              '--prosjekt',
              'p-opptatt',
              '--navn',
              'Opptatt',
              '--organisasjon',
              'org-1',
              '--catenda-prosjekt',
              k.catendaProsjekt,
              '--bibliotek',
              randomUUID(),
              '--mappe',
              randomUUID()
            )
          )
        ).toBe(melding);
        expect(catendaKall).toBe(0);
        expect(await prosjektrad('p-opptatt')).toBeUndefined();
      });

      it('nevner prosjektnavnet når kontrakten ikke har et navn', async () => {
        const { catendaProsjekt } = await nyttProsjekt([]);
        expect(await avvisning(registrer(nyKontrakt({ catendaProsjekt })))).toMatch(
          /kontrakten «Registrert» .*\(52091\)/
        );
      });

      it('to samtidige registreringer gir én kontrakt, og den andre avvises med 52091', async () => {
        const catendaProsjekt = randomUUID();
        const utfall = await Promise.allSettled([
          registrer(nyKontrakt({ catendaProsjekt, board: null })),
          registrer(nyKontrakt({ catendaProsjekt, board: null })),
        ]);
        expect(utfall.filter((u) => u.status === 'fulfilled')).toHaveLength(1);
        const avvist = utfall.find((u) => u.status === 'rejected');
        expect((avvist?.reason as Registreringsfeil).nummer).toBe(52091);
      });
    });

    describe('kontrollene av teamene uten kommandolinja (DL-U17 punkt 2–4)', () => {
      const valg = (bh: string[], te: string[], enTotalentreprenoer = true) => ({
        bh,
        te,
        enTotalentreprenoer,
      });

      it.each([
        [
          'uten bekreftelsen av én totalentreprenør',
          valg([BH_TEAM], [TE_TEAM], false),
          /ikke bekreftet/,
        ],
        ['med samme team for begge partene', valg([BH_TEAM], [BH_TEAM]), /både BH og TE/],
        ['uten team for totalentreprenøren', valg([BH_TEAM], []), Registreringsfeil],
        [
          'med et team som ikke er i Catenda-prosjektet',
          valg([BH_TEAM], [team()]),
          /finnes ikke i Catenda/,
        ],
      ])('registreringen og endringen avvises %s', async (_, t, feil) => {
        const foer = await antallRader();
        await expect(registrer(nyKontrakt({ team: t }))).rejects.toThrow(feil);
        expect(await antallRader()).toEqual(foer);
        expect(boardene).toHaveLength(0);

        const teamFoer = (await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team;
        await expect(
          endreKontraktsteam(avhengigheter(), o.prosjekt.id, t, teamFoer)
        ).rejects.toThrow(feil);
        expect((await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team).toEqual(teamFoer);
      });

      it('et team kan ikke fjernes når kontrakten har saker (punkt 4)', async () => {
        nyKontrakt();
        const feil = await endreKontraktsteam(
          avhengigheter(),
          o.prosjekt.id,
          valg([BH_TEAM], [TE_TEAM]),
          (await lesKontraktsteam(drift.pool, o.prosjekt.id))!.team
        ).catch((x: unknown) => x);
        expect((feil as Registreringsfeil).nummer).toBe(52064);
      });
    });

    it('en frist med en dato som ikke finnes, avvises også uten kommandolinja', async () => {
      const [frist] = nyKontrakt().frister;
      await expect(
        settKontraktsfrist(drift.pool, o.prosjekt.id, { ...frist, dato: '2027-02-30' }, null)
      ).rejects.toThrow(/ÅÅÅÅ-MM-DD: 2027-02-30/);
    });

    it.each([
      ['{}', 52092],
      ['["S"]', 52092],
      ['[{"navn":"S","dato":"2027-06-30"}]', 52077],
      ['[{"navn":"S","dato":"2027-06-30","dagmulktbelagt":true}]', 52077],
      ['[{"navn":"S","dato":"2027-06-30","dagmulktbelagt":true,"fristtype":"delfrist "}]', 52077],
      [
        '[{"navn":"S","dato":"2027-06-30","dagmulktbelagt":true,"fristtype":"delfrist","delens_verdi":"x"}]',
        52098,
      ],
    ])('prosedyren avviser fristlisten %s med %i', async (frister, nummer) => {
      const kall = drift.pool
        .request()
        .input('prosjekt', `p-${randomUUID()}`)
        .input('navn', 'N')
        .input('beskrivelse', null)
        .input('organisasjon', 'org-1')
        .input('catenda_prosjekt', randomUUID())
        .input('bibliotek', randomUUID())
        .input('mappe', randomUUID())
        .input('board', null)
        .input('team', null)
        .input('frister', frister)
        .execute('koe_drift.registrer_kontrakt');
      expect(await avvisning(kall)).toBe(nummer);
    });
  });
});

function naaFor(): Kontraktsteam[] {
  return [
    { team_id: team(), contract_role: 'BH' },
    { team_id: team(), contract_role: 'TE' },
  ];
}
