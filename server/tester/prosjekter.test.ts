/**
 * Prosjektinngangene mot testbasene (F0b-6, #660). Forventningene er
 * `list_projects` og `get_project` i `backend/routes/project_routes.py`, med
 * `AuthService.user_projects` for utvalget, og `Project` i
 * `src/lib/types/project.ts` for svaret. Tilgangen til hver inngang prøves i
 * `register.test.ts`.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { catendaId, type Catenda } from '../autorisasjon.ts';
import { sha256 } from '../sjekksum.ts';
import {
  catendaFra,
  kall,
  KONTRAKTSFORKORTELSE,
  lagOppsett,
  rydd,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { settInn } from './sqlserver_migrert.ts';
import { sql } from '../datalag.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)('prosjektinngangene mot testbasene', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  const eier = () => o.datalag.base.pool.request();

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  /** Et prosjekt i SQL Server med `bruker` som medlem, og medlemslisten hentet for `alder` sekunder siden. */
  async function prosjekt(
    bruker: Testbruker,
    {
      navn = 'Prosjekt',
      aktivt = true,
      koblet = true,
      medlem = true,
      leser = false,
      alder = 0,
    } = {}
  ): Promise<string> {
    const id = `p-liste-${randomUUID().slice(0, 8)}`;
    const catenda = randomUUID();
    await settInn(eier, 'projects', {
      id,
      name: navn,
      description: 'Beskrivelse',
      organisasjon_id: 'org-liste',
      is_active: aktivt,
    });
    await settInn(eier, 'catenda_project_configs', {
      internal_project_id: id,
      catenda_project_id: catenda,
      library_id: randomUUID(),
      is_active: koblet,
    });
    await settInn(eier, 'app_membership_sync', {
      project_id: id,
      catenda_project_id: catenda,
      synced_at: { sql: `DATEADD(second, -${alder}, SYSUTCDATETIME())` },
    });
    await settInn(eier, 'app_project_memberships', {
      project_id: id,
      user_id: bruker.id,
      catenda_subject: catendaId(randomUUID()),
      user_email: `${bruker.id}@test.example`,
      display_name: 'Testbruker',
      role: 'member',
      viewer_override: leser,
      active: medlem,
    });
    return id;
  }

  /** En innlogget bruker uten medlemskap. */
  async function nyBruker(): Promise<Testbruker> {
    const b = { id: randomUUID(), subjekt: randomUUID(), token: randomUUID(), csrf: randomUUID() };
    await settInn(eier, 'app_users', { id: b.id, email: `${b.id}@test.example`, name: 'Ny' });
    await settInn(eier, 'app_sessions', {
      token_hash: sha256(b.token),
      user_id: b.id,
      csrf_token: b.csrf,
      expires_at: { sql: 'DATEADD(hour, 1, SYSUTCDATETIME())' },
      sist_brukt: { sql: 'SYSUTCDATETIME()' },
    });
    return b;
  }

  const liste = async (bruker: Testbruker, url = server.url) => {
    const svar = await kall(url, '/api/projects', { bruker, prosjektId: null });
    return { status: svar.status, kropp: svar.kropp };
  };
  const ider = (kropp: Record<string, unknown>) =>
    (kropp.projects as { id: string }[]).map((p) => p.id);

  it('lista har prosjektene brukeren er medlem i, i Project-formen, og ikke andres', async () => {
    const svar = await liste(o.te);
    expect(svar.status).toBe(200);
    expect(svar.kropp.projects).toEqual([
      {
        id: o.prosjekt.id,
        organisasjon_id: 'org-test',
        name: 'Testmiljøet',
        description: null,
        settings: {},
        created_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
        created_by: null,
        is_active: true,
      },
    ]);
    expect(ider((await liste(o.utenfor)).kropp)).toEqual([o.annetProsjekt.id]);
  });

  it('en bruker uten medlemskap får en tom liste', async () => {
    expect(await liste(await nyBruker())).toEqual({ status: 200, kropp: { projects: [] } });
  });

  it('lista har et aktivt medlemskap med leserolle, og et inaktivt prosjekt, som står som inaktivt, men ikke et inaktivt medlemskap eller en inaktiv kobling (DL-U17 punkt 10 og designdelen)', async () => {
    const b = await nyBruker();
    const leser = await prosjekt(b, { navn: 'B', leser: true });
    const medlem = await prosjekt(b, { navn: 'A' });
    await prosjekt(b, { medlem: false });
    await prosjekt(b, { koblet: false });
    const inaktivt = await prosjekt(b, { navn: 'C', aktivt: false });
    // Sortert på navnet.
    const { kropp } = await liste(b);
    expect(ider(kropp)).toEqual([medlem, leser, inaktivt]);
    expect(
      (kropp as { projects: { is_active: boolean }[] }).projects.map((p) => p.is_active)
    ).toEqual([true, true, false]);
  });

  it('et gammelt medlemskap synkroniseres før lista leses, og et medlemskap synkroniseringen fjerner, er ikke med', async () => {
    const b = await nyBruker();
    const fersk = await prosjekt(b, { navn: 'A' });
    const gammel = await prosjekt(b, { navn: 'B', alder: 3600 });
    const synkronisert: string[] = [];
    const catenda: Catenda = {
      ...catendaFra(o.teammedlemmer),
      // En fullstendig liste uten brukeren gjør medlemskapet inaktivt.
      async medlemmer(catendaProsjekt) {
        synkronisert.push(catendaProsjekt);
        return [];
      },
    };
    const kobling = await eier().input('prosjekt', gammel).query<{
      c: string;
    }>('SELECT catenda_project_id AS c FROM koe.catenda_project_configs WHERE internal_project_id = @prosjekt');
    const egen = await startServer(o, { catenda });
    try {
      expect(ider((await liste(b, egen.url)).kropp)).toEqual([fersk]);
      expect(synkronisert).toEqual([kobling.recordset[0].c.toLowerCase()]);
    } finally {
      await egen.stopp();
    }
  });

  it('prosjektlista viser lagrede medlemskap når Catenda-hentingen feiler (#51)', async () => {
    const b = await nyBruker();
    const gammel = await prosjekt(b, { alder: 3600, navn: 'A' });
    const fersk = await prosjekt(b, { navn: 'B' });
    const egen = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        async medlemmer() {
          throw new Error('Catenda er nede');
        },
      },
    });
    const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const svar = await liste(b, egen.url);
      expect(svar.status).toBe(200);
      expect(ider(svar.kropp)).toEqual([gammel, fersk]);
      const prosjektSvar = await kall(egen.url, `/api/projects/${gammel}`, {
        bruker: b,
        prosjektId: gammel,
      });
      expect(prosjektSvar).toMatchObject({ status: 200, kropp: { id: gammel } });
      expect(logg.mock.calls.map(([linje]) => JSON.parse(String(linje)).sted)).toContain(
        'Medlemslisten fra Catenda kunne ikke synkroniseres'
      );
      expect(logg.mock.calls.join('\n')).not.toContain('Catenda er nede');
    } finally {
      logg.mockRestore();
      await egen.stopp();
    }
  });

  it('prosjektlista gir 503 når Catenda feiler og et prosjekt ikke har en lagret liste fra koblingen (#2243)', async () => {
    const b = await nyBruker();
    await prosjekt(b, { navn: 'A' });
    const uten = await prosjekt(b, { alder: 3600, navn: 'B' });
    await eier()
      .input('p', uten)
      .query(
        'UPDATE koe.app_membership_sync SET catenda_project_id = NEWID() WHERE project_id = @p'
      );
    const egen = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        async medlemmer() {
          throw new Error('Catenda er nede');
        },
      },
    });
    const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const svar = await liste(b, egen.url);
      expect(svar.status).toBe(503);
      expect(svar.kropp.error).toBe('ACCESS_UNAVAILABLE');
      // Årsaken logges, som ruterens sluttfanger gjør (#724 punkt 2), uten meldingen (#867 punkt 5).
      expect(logg.mock.calls.map(([linje]) => JSON.parse(String(linje)).sted)).toContain(
        'Prosjektene kunne ikke leses'
      );
      expect(logg.mock.calls.join('\n')).not.toContain('Catenda er nede');
    } finally {
      logg.mockRestore();
      await egen.stopp();
    }
  });

  it('lista synkroniserer høyst tre gamle prosjekter samtidig, og alle blir synkronisert (#877)', async () => {
    const b = await nyBruker();
    for (let i = 0; i < 5; i++) await prosjekt(b, { alder: 3600 });
    let samtidig = 0;
    let flest = 0;
    let hentinger = 0;
    let slipp!: () => void;
    const treHarStartet = new Promise<void>((ok) => (slipp = ok));
    // Grensen gjør testen rød, ikke hengende, når færre enn tre går samtidig.
    const grense = setTimeout(slipp, 5_000);
    const catenda: Catenda = {
      ...catendaFra(o.teammedlemmer),
      async medlemmer() {
        flest = Math.max(flest, ++samtidig);
        if (++hentinger === 3) slipp();
        await treHarStartet;
        // En fjerde henting rekker å starte her hvis serveren slipper den til.
        await new Promise((ferdig) => setTimeout(ferdig, 200));
        samtidig--;
        return [];
      },
    };
    const egen = await startServer(o, { catenda });
    try {
      expect(await liste(b, egen.url)).toEqual({ status: 200, kropp: { projects: [] } });
      expect(hentinger).toBe(5);
      expect(flest).toBe(3);
    } finally {
      clearTimeout(grense);
      await egen.stopp();
    }
  });

  it('prosjektet er det samme som i lista, også for et medlem uten kontraktsteam', async () => {
    const [iLista] = (await liste(o.te)).kropp.projects as unknown[];
    for (const bruker of [o.te, o.utenTeam]) {
      const svar = await kall(server.url, `/api/projects/${encodeURIComponent(o.prosjekt.id)}`, {
        bruker,
        prosjektId: o.prosjekt.id,
      });
      expect(svar.status).toBe(200);
      // Lista har ikke kontraktspartene, som testoppsettet gir prosjektet (#1398, #1497).
      expect(svar.kropp).toEqual({
        ...(iLista as object),
        settings: {
          contract: {
            byggherre_navn: 'Byggherren',
            totalentreprenor_navn: 'Totalentreprenøren',
            kontraktsforkortelse: KONTRAKTSFORKORTELSE,
          },
        },
      });
    }
  });

  it('et medlem med leserolle får prosjektet, som `require_project_access()` med `viewer`', async () => {
    const b = await nyBruker();
    const id = await prosjekt(b, { leser: true });
    const svar = await kall(server.url, `/api/projects/${id}`, { bruker: b, prosjektId: id });
    expect(svar.status).toBe(200);
    expect(svar.kropp.id).toBe(id);
  });

  // Forventningen er `ContractSettings` i `src/lib/types/project.ts` og arbeidsvalget
  // 30.10 i #1398 og N1 04.11 i #1497: prosjektet har partsnavnene og kontraktsforkortelsen
  // i `settings.contract`, og uten navn står `contract` ikke der.
  it('prosjektet har navnene på byggherren og totalentreprenøren og kontraktsforkortelsen i settings.contract (#1398, #1497)', async () => {
    const b = await nyBruker();
    const id = await prosjekt(b);
    await settInn(eier, 'kontraktsparter', {
      prosjekt_id: id,
      byggherre_navn: 'Byggherren AS',
      totalentreprenor_navn: 'Entreprenøren AS',
      kontraktsforkortelse: 'P1',
    });
    const svar = await kall(server.url, `/api/projects/${id}`, { bruker: b, prosjektId: id });
    expect(svar.status).toBe(200);
    expect(svar.kropp.settings).toEqual({
      contract: {
        byggherre_navn: 'Byggherren AS',
        totalentreprenor_navn: 'Entreprenøren AS',
        kontraktsforkortelse: 'P1',
      },
    });
  });

  it('navnene leses bare for en aktør med aktivt medlemskap i prosjektet (#1398)', async () => {
    const b = await nyBruker();
    const id = await prosjekt(b);
    const inaktiv = await nyBruker();
    const annet = await prosjekt(inaktiv, { medlem: false });
    for (const [p, kontraktsforkortelse] of [
      [id, 'P2'],
      [annet, 'P3'],
    ])
      await settInn(eier, 'kontraktsparter', {
        prosjekt_id: p,
        byggherre_navn: 'Byggherren AS',
        totalentreprenor_navn: 'Entreprenøren AS',
        kontraktsforkortelse,
      });
    const les = async (aktor: string, p: string) =>
      (
        await o.datalag.kjoeretid.pool
          .request()
          .input('aktor', sql.UniqueIdentifier, aktor)
          .input('prosjekt', sql.NVarChar(4000), p)
          .execute('koe_api.kontraktsparter')
      ).recordset.length;
    expect(await les(b.id, id)).toBe(1);
    expect(await les(b.id, annet)).toBe(0);
    expect(await les(inaktiv.id, annet)).toBe(0);
    expect(await les((await nyBruker()).id, id)).toBe(0);
  });
});

/**
 * Medlemsinngangene (F-1a, #820). Forventningene er `list_members`,
 * `sync_members` og `limit_member` i `backend/routes/membership_routes.py`, med
 * `AuthService.sync` for tellingen. Tilgangen til hver inngang prøves i
 * `register.test.ts`; her prøves rollen admin og hva inngangene skriver.
 */
describe.skipIf(!SQLSERVER_TILKOBLING)('medlemsinngangene mot testbasene', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  const eier = () => o.datalag.base.pool.request();

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  type Deltaker = Testbruker & { catendaSubjekt: string };

  /** Et koblet prosjekt med fersk medlemsliste og ett medlem per rolle i `roller`. */
  async function prosjektMed(
    roller: { rolle: 'admin' | 'member'; leser?: boolean; aktiv?: boolean }[],
    listensAlder = 30
  ): Promise<{ id: string; catenda: string; deltakere: Deltaker[] }> {
    const id = `p-medl-${randomUUID().slice(0, 8)}`;
    const catenda = randomUUID();
    await settInn(eier, 'projects', {
      id,
      name: 'Medlemmer',
      organisasjon_id: 'org-medl',
      is_active: true,
    });
    await settInn(eier, 'catenda_project_configs', {
      internal_project_id: id,
      catenda_project_id: catenda,
      library_id: randomUUID(),
      is_active: true,
    });
    // Fersk for tilgangskontrollen, men eldre enn en synkronisering i testen; prosedyren
    // skriver ikke en liste hentet samme millisekund som eller før `synced_at` (DL-U7, #830).
    await settInn(eier, 'app_membership_sync', {
      project_id: id,
      catenda_project_id: catenda,
      synced_at: { sql: `DATEADD(second, -${listensAlder}, SYSUTCDATETIME())` },
    });
    const deltakere: Deltaker[] = [];
    for (const [i, { rolle, leser = false, aktiv = true }] of roller.entries()) {
      const b = {
        id: randomUUID(),
        subjekt: randomUUID(),
        token: randomUUID(),
        csrf: randomUUID(),
      };
      const d = { ...b, catendaSubjekt: catendaId(b.subjekt)! };
      await settInn(eier, 'app_users', { id: b.id, email: `${b.id}@test.example`, name: 'X' });
      // Identiteten, så synkroniseringen finner samme bruker for subjektet.
      await settInn(eier, 'app_identities', {
        id: randomUUID(),
        user_id: b.id,
        provider: 'catenda',
        issuer: 'https://api.catenda.com',
        subject: d.catendaSubjekt,
      });
      await settInn(eier, 'app_sessions', {
        token_hash: sha256(b.token),
        user_id: b.id,
        csrf_token: b.csrf,
        expires_at: { sql: 'DATEADD(hour, 1, SYSUTCDATETIME())' },
        sist_brukt: { sql: 'SYSUTCDATETIME()' },
      });
      await settInn(eier, 'app_project_memberships', {
        project_id: id,
        user_id: b.id,
        catenda_subject: d.catendaSubjekt,
        user_email: `${b.id}@test.example`,
        display_name: `Medlem ${i}`,
        role: rolle,
        viewer_override: leser,
        active: aktiv,
      });
      deltakere.push(d);
    }
    return { id, catenda, deltakere };
  }

  const leserolle = async (prosjekt: string, bruker: string) =>
    (
      await eier().input('p', prosjekt).input('b', bruker).query<{
        v: boolean;
      }>('SELECT viewer_override AS v FROM koe.app_project_memberships WHERE project_id = @p AND user_id = @b')
    ).recordset[0].v;

  it('medlemmene er de aktive, i formen fra public_member, med leserollen som rollen viewer', async () => {
    const p = await prosjektMed([
      { rolle: 'admin' },
      { rolle: 'member', leser: true },
      { rolle: 'member', aktiv: false },
    ]);
    const [admin, leser] = p.deltakere;
    const svar = await kall(server.url, `/api/projects/${p.id}/members`, {
      bruker: leser,
      prosjektId: p.id,
    });
    expect(svar.status).toBe(200);
    const tid = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(svar.kropp.members).toEqual([
      {
        id: admin.id,
        project_id: p.id,
        user_id: admin.id,
        user_email: `${admin.id}@test.example`,
        display_name: 'Medlem 0',
        created_at: tid,
        updated_at: tid,
        external_id: admin.catendaSubjekt,
        source: 'catenda',
        role: 'admin',
        catenda_role: 'admin',
        viewer_override: false,
      },
      expect.objectContaining({
        id: leser.id,
        role: 'viewer',
        catenda_role: 'member',
        viewer_override: true,
      }),
    ]);
  });

  it('admin setter og fjerner leserollen til et annet medlem', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }, { rolle: 'member' }]);
    const [admin, medlem] = p.deltakere;
    for (const verdi of [true, false]) {
      const svar = await kall(server.url, `/api/projects/${p.id}/members/${medlem.id}`, {
        bruker: admin,
        prosjektId: p.id,
        metode: 'PATCH',
        kropp: { viewer_override: verdi },
      });
      expect(svar).toEqual({ status: 200, kropp: { success: true } });
      expect(await leserolle(p.id, medlem.id)).toBe(verdi);
    }
  });

  it('en ekte admin får 503 SYNC_UNAVAILABLE på leserollen mens applåsen holdes i basen, og leserollen er urørt (#825, #867, #877)', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }, { rolle: 'member' }]);
    const [admin, medlem] = p.deltakere;
    // Eieren holder låsen synkroniseringen tar, så prosedyren gir 52044 etter tidsgrensen på 10 s.
    const laas = new sql.Transaction(o.datalag.base.pool);
    await laas.begin();
    try {
      await laas
        .request()
        .input('r', sql.NVarChar(255), `koe.medlemskap:${p.id}`)
        .query(
          `DECLARE @svar int; EXEC @svar = sp_getapplock @Resource = @r, @LockMode = 'Exclusive', @LockOwner = 'Transaction';
           IF @svar < 0 THROW 50000, N'Fikk ikke låsen i testen', 1;`
        );
      const svar = await kall(server.url, `/api/projects/${p.id}/members/${medlem.id}`, {
        bruker: admin,
        prosjektId: p.id,
        metode: 'PATCH',
        kropp: { viewer_override: true },
      });
      expect(svar.status).toBe(503);
      expect(svar.kropp.error).toBe('SYNC_UNAVAILABLE');
    } finally {
      await laas.commit();
    }
    expect(await leserolle(p.id, medlem.id)).toBe(false);
  }, 30_000);

  it('en kropp med annet enn viewer_override som boolsk verdi gir 400 og endrer ingenting', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }, { rolle: 'member' }]);
    const [admin, medlem] = p.deltakere;
    // Et felt utenom `viewer_override` avvises av ruteren, som for hver inngang (#2765).
    for (const [kropp, feil] of [
      [{}, 'INVALID_REQUEST'],
      [{ viewer_override: 'true' }, 'INVALID_REQUEST'],
      [{ viewer_override: 1 }, 'INVALID_REQUEST'],
      [{ viewer_override: true, role: 'admin' }, 'UGYLDIG_FORESPOERSEL'],
    ] as const) {
      const svar = await kall(server.url, `/api/projects/${p.id}/members/${medlem.id}`, {
        bruker: admin,
        prosjektId: p.id,
        metode: 'PATCH',
        kropp,
      });
      expect(svar.status, JSON.stringify(kropp)).toBe(400);
      expect(svar.kropp.error).toBe(feil);
    }
    expect(await leserolle(p.id, medlem.id)).toBe(false);
  });

  it('eget medlemskap, et inaktivt medlem, et medlem i et annet prosjekt og en ID som ikke er en UUID gir 403', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }, { rolle: 'member', aktiv: false }]);
    const annet = await prosjektMed([{ rolle: 'member' }]);
    const [admin, inaktiv] = p.deltakere;
    for (const medlem of [admin.id, inaktiv.id, annet.deltakere[0].id, 'ikke-en-uuid']) {
      const svar = await kall(server.url, `/api/projects/${p.id}/members/${medlem}`, {
        bruker: admin,
        prosjektId: p.id,
        metode: 'PATCH',
        kropp: { viewer_override: true },
      });
      expect(svar.status, medlem).toBe(403);
      expect(svar.kropp.error).toBe('FORBIDDEN');
    }
    expect(await leserolle(p.id, admin.id)).toBe(false);
    expect(await leserolle(annet.id, annet.deltakere[0].id)).toBe(false);
  });

  it('et medlem og en admin med leserolle får 403 på synkroniseringen og leserollen, som min_role="admin"', async () => {
    const p = await prosjektMed([
      { rolle: 'member' },
      { rolle: 'admin', leser: true },
      { rolle: 'member' },
    ]);
    const [medlem, leserAdmin, maal] = p.deltakere;
    for (const bruker of [medlem, leserAdmin]) {
      const sync = await kall(server.url, `/api/projects/${p.id}/members/sync`, {
        bruker,
        prosjektId: p.id,
        kropp: {},
      });
      expect(sync.status).toBe(403);
      const patch = await kall(server.url, `/api/projects/${p.id}/members/${maal.id}`, {
        bruker,
        prosjektId: p.id,
        metode: 'PATCH',
        kropp: { viewer_override: true },
      });
      expect(patch.status).toBe(403);
    }
    expect(await leserolle(p.id, maal.id)).toBe(false);
  });

  it('prosedyren endrer ikke leserollen for en aktør som ikke er aktiv admin, også kalt direkte', async () => {
    const p = await prosjektMed([{ rolle: 'member' }, { rolle: 'member' }]);
    const [aktor, maal] = p.deltakere;
    const svar = await o.datalag.kjoeretid.pool
      .request()
      .input('aktor', sql.UniqueIdentifier, aktor.id)
      .input('prosjekt', sql.NVarChar(4000), p.id)
      .input('medlem', sql.UniqueIdentifier, maal.id)
      .input('leserolle', sql.Bit, true)
      .output('endret', sql.Bit)
      .execute('koe_api.sett_leserolle');
    expect(svar.output.endret).toBe(false);
    expect(await leserolle(p.id, maal.id)).toBe(false);
  });

  it('prosedyren gir en tom liste, ikke et manglende resultatsett, til en aktør som ikke er aktivt medlem i prosjektet', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }, { rolle: 'member', aktiv: false }]);
    const annet = await prosjektMed([{ rolle: 'admin' }]);
    for (const aktor of [p.deltakere[1].id, annet.deltakere[0].id, randomUUID(), null]) {
      const svar = await o.datalag.kjoeretid.pool
        .request()
        .input('aktor', sql.UniqueIdentifier, aktor)
        .input('prosjekt', sql.NVarChar(4000), p.id)
        .execute('koe_api.medlemmer');
      expect(svar.recordset).toEqual([]);
    }
  });

  it.each([
    ['fersk', 30],
    ['gammel, så tilgangskontrollen synkroniserer først', 3600],
  ])(
    'synkroniseringen skriver listen fra det koblede Catenda-prosjektet og teller medlemmene og de deaktiverte, med én henting når listen er %s (#825 punkt 7)',
    async (_liste, alder) => {
      const p = await prosjektMed([{ rolle: 'admin' }, { rolle: 'member' }], alder);
      const [admin, fjernet] = p.deltakere;
      const nytt = catendaId(randomUUID())!;
      const hentetFra: string[] = [];
      const egen = await startServer(o, {
        catenda: {
          ...catendaFra(o.teammedlemmer),
          async medlemmer(c) {
            hentetFra.push(c);
            return [
              { subjekt: admin.catendaSubjekt, epost: 'a@test.example', navn: 'A', rolle: 'admin' },
              { subjekt: nytt, epost: 'n@test.example', navn: 'N', rolle: 'member' },
            ];
          },
        },
      });
      try {
        const svar = await kall(egen.url, `/api/projects/${p.id}/members/sync`, {
          bruker: admin,
          prosjektId: p.id,
          kropp: {},
        });
        expect(svar).toEqual({
          status: 200,
          kropp: { success: true, members: 2, deactivated: 1 },
        });
        expect(hentetFra).toEqual([p.catenda.toLowerCase()]);
        const aktive = await eier().input('p', p.id).query<{
          s: string;
        }>('SELECT catenda_subject AS s FROM koe.app_project_memberships WHERE project_id = @p AND active = 1');
        expect(aktive.recordset.map((r) => r.s).sort()).toEqual(
          [admin.catendaSubjekt, nytt].sort()
        );
        expect(aktive.recordset.map((r) => r.s)).not.toContain(fjernet.catendaSubjekt);
      } finally {
        await egen.stopp();
      }
    }
  );

  it('har tilgangskontrollen alt prøvd hentingen og feilet, gir synkroniseringen 503 uten å spørre Catenda igjen (#825 punkt 7, #2243)', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }], 3600);
    let hentinger = 0;
    const egen = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        async medlemmer() {
          hentinger++;
          throw new Error('Catenda er nede');
        },
      },
    });
    const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const svar = await kall(egen.url, `/api/projects/${p.id}/members/sync`, {
        bruker: p.deltakere[0],
        prosjektId: p.id,
        kropp: {},
      });
      expect(svar.status).toBe(503);
      expect(svar.kropp.error).toBe('SYNC_UNAVAILABLE');
      expect(hentinger).toBe(1);
    } finally {
      logg.mockRestore();
      await egen.stopp();
    }
  });

  it('feiler hentingen fra Catenda, gir synkroniseringen 503 SYNC_UNAVAILABLE', async () => {
    const p = await prosjektMed([{ rolle: 'admin' }]);
    const egen = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        async medlemmer() {
          throw new Error('Catenda er nede');
        },
      },
    });
    const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const svar = await kall(egen.url, `/api/projects/${p.id}/members/sync`, {
        bruker: p.deltakere[0],
        prosjektId: p.id,
        kropp: {},
      });
      expect(svar.status).toBe(503);
      expect(svar.kropp.error).toBe('SYNC_UNAVAILABLE');
      expect(JSON.parse(String(logg.mock.calls[0][0]))).toMatchObject({
        sted: 'Medlemmene kunne ikke synkroniseres',
        feilklasse: 'Error',
      });
      expect(logg.mock.calls.join('\n')).not.toContain('Catenda er nede');
    } finally {
      logg.mockRestore();
      await egen.stopp();
    }
  });
});
