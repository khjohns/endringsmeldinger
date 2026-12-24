/**
 * Lesingen av alle kontraktene for driften (#3246). Forventningene er resultatene i #3246 og
 * U-1, U-3 og D-2 i BF-54 (`docs/domenetabell/brukerforlop/BF-54.md`).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesKontraktsoversikt } from '../kontraktsoversikt.ts';
import { lesMigrasjoner, migrer } from '../migrering.ts';
import { lesObjekter } from '../objekter.ts';
import {
  avvisning,
  catendaBruker,
  iTransaksjon,
  opprettMigrertTestbase,
  settInn,
  type Foresp,
} from './sqlserver_migrert.ts';
import {
  opprettKjoeretid,
  opprettTestbase,
  slettAlle,
  SQLSERVER_TILKOBLING,
  type Pool,
  type Testbase,
} from './sqlserver.ts';

const INGEN_RETT = 229;
const OVERSIKTEN = '20261222120000';
const teamId = () => randomBytes(16).toString('hex');

async function nyttMedlem(pool: Pool, prosjekt: string): Promise<string> {
  const bruker = await catendaBruker(pool);
  await settInn(() => pool.request(), 'app_project_memberships', {
    project_id: prosjekt,
    user_id: bruker,
    catenda_subject: teamId(),
    display_name: '',
    role: 'member',
    viewer_override: 0,
    active: 1,
  });
  return bruker;
}

/** Lagrer saker i kontrakten som et medlem på totalentreprenørens side. */
async function lagreSaker(
  pool: Pool,
  k: { prosjekt: string; te: string },
  antall: number,
  etter: (r: Foresp) => Promise<void> = async () => {},
  medlem?: string
) {
  const bruker = medlem ?? (await nyttMedlem(pool, k.prosjekt));
  const kontekst = { aktor: bruker, prosjekt: k.prosjekt, side: 'TE', team: k.te };
  await iTransaksjon(pool, kontekst, async (r) => {
    for (let i = 0; i < antall; i++)
      await settInn(r, 'sak_metadata', {
        sak_id: randomUUID(),
        prosjekt_id: k.prosjekt,
        sakstype: 'krav_om_endringsordre',
        created_by: bruker,
      });
    await etter(r);
  });
}

describe.skipIf(!SQLSERVER_TILKOBLING)('oversikten over kontraktene', () => {
  let base: Testbase;
  let drift: { pool: Pool; slett(): Promise<void> };
  let kjoeretid: { pool: Pool; slett(): Promise<void> };

  beforeAll(async () => {
    base = await opprettMigrertTestbase('kontraktsoversikt', { maks: 6 });
    drift = await opprettKjoeretid(base, { maks: 4, rolle: 'koe_driftsrolle' });
    kjoeretid = await opprettKjoeretid(base, { maks: 2 });
  }, 240_000);
  afterAll(() => slettAlle(drift, kjoeretid, base), 60_000);

  function kall(prosedyre: string, felt: Record<string, unknown>, pool = drift.pool) {
    const r = pool.request();
    for (const [navn, verdi] of Object.entries(felt)) r.input(navn, verdi);
    return r.execute(`koe_drift.${prosedyre}`);
  }

  const settWebhooker = (prosjekt: string, catenda_prosjekt: string, i_orden: boolean) =>
    kall('sett_webhookstatus', { prosjekt, catenda_prosjekt, i_orden });

  /** En kontrakt med det som må være med, og ikke noe annet. */
  async function kontrakt(overstyr: Record<string, unknown> = {}) {
    const [bh, te] = [teamId(), teamId()];
    const felt = {
      prosjekt: `k-${randomUUID().slice(0, 8)}`,
      navn: 'Lunden barnehage',
      beskrivelse: null,
      organisasjon: 'org-1',
      catenda_prosjekt: randomUUID(),
      bibliotek: randomUUID(),
      mappe: randomUUID(),
      board: randomUUID(),
      team: JSON.stringify([
        { team_id: bh, contract_role: 'BH' },
        { team_id: te, contract_role: 'TE' },
      ]),
      ...overstyr,
    };
    await kall('registrer_prosjekt', felt);
    await settWebhooker(felt.prosjekt, felt.catenda_prosjekt, true);
    return { ...felt, bh, te };
  }
  let kontrakter = 0;
  const settParter = (prosjekt: string, felt: Record<string, unknown> = {}) =>
    kall('sett_kontraktsparter', {
      prosjekt,
      byggherre: 'Byggherren KF',
      totalentreprenor: 'Bygg AS',
      kontraktsforkortelse: `LB${++kontrakter}`,
      ...felt,
    });

  async function les(prosjekt: string) {
    const treff = (await lesKontraktsoversikt(drift.pool)).filter((k) => k.prosjekt === prosjekt);
    expect(treff).toHaveLength(1);
    return treff[0]!;
  }

  it('gir prosjektet, partene, Catenda, teamene, fristene og summen for en kontrakt der alt er registrert (#3246 resultat 1)', async () => {
    const nummer = `9${randomBytes(4).toString('hex')}`;
    const { recordset } = await kall('registrer_samleprosjekt', {
      navn: 'Lunden',
      nummer,
      prosjekttype: 'Investeringsprosjekt',
      adresse: 'Lundveien 3',
      websak_saksnummer: '22/1',
    });
    const samleprosjekt = recordset[0].id as string;
    await base.pool
      .request()
      .input('id', samleprosjekt)
      .input('nummer', nummer)
      .query(
        `UPDATE koe.samleprosjekt SET oekonomi_nummer = @nummer, oekonomi_status = N'aktiv',
                oekonomi_hentet = SYSUTCDATETIME() WHERE id = @id`
      );
    const k = await kontrakt({ samleprosjekt });
    await base.pool
      .request()
      .input('id', samleprosjekt)
      .query(`UPDATE koe.samleprosjekt SET oekonomi_status = N'sperret' WHERE id = @id`);
    await settParter(k.prosjekt, {
      kontraktsnavn: 'Totalentreprise',
      websak_saksnummer: '22/2',
      byggherre_representant_navn: 'Kari Prøve',
      totalentreprenor_representant_navn: 'Ola Prøve',
    });
    await kall('sett_kontraktssum', { prosjekt: k.prosjekt, kontraktssum: 10_000_000 });
    await kall('sett_dagmulktsatser', {
      prosjekt: k.prosjekt,
      satser: '[{"fristtype":"overtakelsesfrist","promille":1,"minstebeloep":3000}]',
    });
    await kall('sett_kontraktsfrist', {
      prosjekt: k.prosjekt,
      frist_id: null,
      nummer: '1',
      navn: 'Overtakelse',
      dato: '2027-06-01',
      dagmulktbelagt: true,
      fristtype: 'overtakelsesfrist',
      delens_verdi: null,
    });
    const andre = await kontrakt();

    expect(await les(k.prosjekt)).toEqual({
      prosjekt: k.prosjekt,
      navn: 'Lunden barnehage',
      aktiv: true,
      samleprosjekt: {
        id: samleprosjekt,
        nummer,
        navn: 'Lunden',
        prosjekttype: 'Investeringsprosjekt',
        adresse: 'Lundveien 3',
        websakSaksnummer: '22/1',
        oekonomistatus: 'sperret',
      },
      oekonomistatusVedRegistrering: 'aktiv',
      byggherre: 'Byggherren KF',
      totalentreprenoer: 'Bygg AS',
      kontraktsforkortelse: `LB${kontrakter}`,
      kontraktsnavn: 'Totalentreprise',
      websakSaksnummer: '22/2',
      catendaProsjekt: k.catenda_prosjekt,
      bibliotek: k.bibliotek,
      mappe: k.mappe,
      board: k.board,
      webhookerKontrollert: expect.any(Date),
      team: [
        { team_id: k.bh, contract_role: 'BH' },
        { team_id: k.te, contract_role: 'TE' },
      ],
      fristtabell: {
        kontraktssum: 10_000_000,
        satser: { overtakelsesfrist: { promille: 1, minstebeloep: 3000 }, delfrist: null },
        frister: [
          {
            fristId: 1,
            nummer: '1',
            navn: 'Overtakelse',
            dato: '2027-06-01',
            dagmulktbelagt: true,
            fristtype: 'overtakelsesfrist',
            delensVerdi: null,
            sats: 10_000,
          },
        ],
      },
      antallSaker: 0,
      harBrev: false,
      mangler: [],
      uregistrert: [],
    });
    // Teamene og fristene følger kontrakten de er registrert på.
    expect(await les(andre.prosjekt)).toMatchObject({
      team: [{ team_id: andre.bh }, { team_id: andre.te }],
      fristtabell: {
        kontraktssum: null,
        satser: { overtakelsesfrist: null, delfrist: null },
        frister: [],
      },
      samleprosjekt: null,
    });
  });

  it('en kontrakt uten sum, frister, representanter og saksnummer mangler ikke noe, men de er nevnt (U-3)', async () => {
    const k = await kontrakt();
    await settParter(k.prosjekt);
    expect(await les(k.prosjekt)).toMatchObject({
      mangler: [],
      uregistrert: [
        'kontraktssum',
        'frister',
        'byggherrens_representant',
        'totalentreprenoerens_representant',
        'websak_saksnummer',
      ],
    });
  });

  describe('det som mangler (#3246 resultat 2)', () => {
    it.each([
      ['board', { board: null }, ['board']],
      ['team', { team: null }, ['team_for_byggherren', 'team_for_totalentreprenoeren']],
    ])('en kontrakt registrert uten %s er merket med det', async (_, felt, mangler) => {
      const k = await kontrakt(felt);
      await settParter(k.prosjekt);
      expect((await les(k.prosjekt)).mangler).toEqual(mangler);
    });

    it.each([
      ['BH', 'team_for_byggherren'],
      ['TE', 'team_for_totalentreprenoeren'],
    ])('en kontrakt der bare %s er uten team, er merket med den parten', async (side, mangel) => {
      const k = await kontrakt();
      await settParter(k.prosjekt);
      await base.pool
        .request()
        .input('p', k.prosjekt)
        .input('side', side)
        .query(
          'DELETE koe.catenda_contract_teams WHERE internal_project_id = @p AND contract_role = @side'
        );
      expect((await les(k.prosjekt)).mangler).toEqual([mangel]);
    });

    it('en kontrakt uten partene er merket, fordi brevene ikke kan merkes uten forkortelsen', async () => {
      const k = await kontrakt();
      expect(await les(k.prosjekt)).toMatchObject({ mangler: ['parter'], totalentreprenoer: null });
    });

    it('en kontrakt registrert før mappen ble påkrevd, er merket, fordi brevene ikke leveres uten (LV-U106)', async () => {
      const k = await kontrakt();
      await settParter(k.prosjekt);
      await base.pool
        .request()
        .input('p', k.prosjekt)
        .query(
          'UPDATE koe.catenda_project_configs SET folder_id = NULL WHERE internal_project_id = @p'
        );
      expect((await les(k.prosjekt)).mangler).toEqual(['mappe']);
    });

    it('en kontrakt uten kobling til Catenda er med, og er ikke aktiv', async () => {
      const prosjekt = `k-${randomUUID().slice(0, 8)}`;
      await settInn(() => base.pool.request(), 'projects', {
        id: prosjekt,
        name: 'Uten kobling',
        organisasjon_id: 'org-1',
        is_active: 1,
      });
      expect(await les(prosjekt)).toMatchObject({
        aktiv: false,
        catendaProsjekt: null,
        mangler: [
          'parter',
          'catenda_prosjekt',
          'board',
          'mappe',
          'team_for_byggherren',
          'team_for_totalentreprenoeren',
          'webhooker',
        ],
      });
    });

    it('en kontrakt der webhookene ikke er i orden, eller er kontrollert i et annet Catenda-prosjekt, er merket (G-9, #3249)', async () => {
      const k = await kontrakt();
      await settParter(k.prosjekt);
      expect((await les(k.prosjekt)).mangler).toEqual([]);
      await settWebhooker(k.prosjekt, k.catenda_prosjekt, false);
      expect((await les(k.prosjekt)).mangler).toEqual(['webhooker']);
      await settWebhooker(k.prosjekt, randomUUID(), true);
      expect(await les(k.prosjekt)).toMatchObject({
        mangler: ['webhooker'],
        webhookerKontrollert: null,
      });
    });
  });

  it.each([
    ['kontrakten', 'UPDATE koe.projects SET is_active = 0 WHERE id = @p'],
    [
      'koblingen',
      'UPDATE koe.catenda_project_configs SET is_active = 0 WHERE internal_project_id = @p',
    ],
  ])('er ikke aktiv når %s er gjort inaktiv', async (_, setning) => {
    const k = await kontrakt();
    expect((await les(k.prosjekt)).aktiv).toBe(true);
    await base.pool.request().input('p', k.prosjekt).query(setning);
    expect((await les(k.prosjekt)).aktiv).toBe(false);
  });

  describe('antallet saker (#3246 resultat 3)', () => {
    it('er riktig for kontrakter med null, én og flere saker', async () => {
      const [ingen, en, flere] = [await kontrakt(), await kontrakt(), await kontrakt()];
      await lagreSaker(base.pool, en, 1);
      await lagreSaker(base.pool, flere, 2);
      await lagreSaker(base.pool, flere, 1);
      expect((await les(ingen.prosjekt)).antallSaker).toBe(0);
      expect((await les(en.prosjekt)).antallSaker).toBe(1);
      expect((await les(flere.prosjekt)).antallSaker).toBe(3);
    });

    it('teller ikke en sak som ikke ble lagret', async () => {
      const k = await kontrakt();
      await lagreSaker(base.pool, k, 1);
      const stopp = new Error('stopp');
      const feil = await lagreSaker(base.pool, k, 1, () => Promise.reject(stopp)).catch(
        (f: unknown) => f
      );
      expect(feil).toBe(stopp);
      expect((await les(k.prosjekt)).antallSaker).toBe(1);
    });

    it('teller hver av de samtidige sakene i samme kontrakt, også de første', async () => {
      const k = await kontrakt();
      await Promise.all([1, 2, 1, 1].map((n) => lagreSaker(base.pool, k, n)));
      expect((await les(k.prosjekt)).antallSaker).toBe(5);
    });

    it.each(['sak_metadata', 'hendelse', 'brevdokument', 'saksantall'])(
      'drift får ikke lese koe.%s direkte',
      async (tabell) => {
        expect(await avvisning(drift.pool.request().query(`SELECT * FROM koe.${tabell}`))).toBe(
          INGEN_RETT
        );
      }
    );

    it('kjøretiden får ikke lese antallet', async () => {
      expect(await avvisning(kjoeretid.pool.request().query('SELECT * FROM koe.saksantall'))).toBe(
        INGEN_RETT
      );
    });

    it('verken drift eller kjøretiden får endre antallet', async () => {
      for (const pool of [drift.pool, kjoeretid.pool])
        for (const setning of ['UPDATE koe.saksantall SET antall = 9', 'DELETE koe.saksantall'])
          expect(await avvisning(pool.request().query(setning))).toBe(INGEN_RETT);
    });

    it('antallet har bare kontrakten og tallet, så ingen sak kan kjennes igjen', async () => {
      const { recordset } = await base.pool.request().query<{
        name: string;
      }>(`SELECT name FROM sys.columns WHERE object_id = OBJECT_ID(N'koe.saksantall') ORDER BY column_id`);
      expect(recordset.map((k) => k.name)).toEqual(['prosjekt_id', 'antall']);
    });
  });

  it('kjøretiden, som sluttbrukerne er innlogget gjennom, får ikke bruke lesingen (#3246 resultat 4)', async () => {
    expect(await avvisning(lesKontraktsoversikt(kjoeretid.pool))).toBe(INGEN_RETT);
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)('oppgraderingen til oversikten', () => {
  let base: Testbase;
  beforeAll(async () => {
    base = await opprettTestbase('kontraktsoversikt_oppgradering');
  }, 60_000);
  afterAll(() => slettAlle(base), 60_000);

  it('teller sakene fra før, og radsikkerheten er på etterpå', async () => {
    const filer = lesMigrasjoner();
    await migrer(
      base.pool,
      filer.filter((f) => f.versjon < OVERSIKTEN)
    );
    const [a, b] = ['p_a', 'p_b'].map((prosjekt) => ({ prosjekt, te: teamId() }));
    for (const k of [a!, b!]) {
      const r = () => base.pool.request();
      await settInn(r, 'projects', {
        id: k.prosjekt,
        name: k.prosjekt,
        organisasjon_id: 'org',
        is_active: 1,
      });
      await settInn(r, 'catenda_project_configs', {
        internal_project_id: k.prosjekt,
        catenda_project_id: randomUUID(),
        library_id: randomUUID(),
        is_active: 1,
      });
      await settInn(r, 'catenda_contract_teams', {
        internal_project_id: k.prosjekt,
        team_id: k.te,
        contract_role: 'TE',
      });
    }
    // Skjemaet før `OVERSIKTEN` har kolonnene for e-posten, som er fjernet senere (#3372).
    const fraFoer = randomUUID();
    const r = () => base.pool.request();
    await settInn(r, 'app_users', { id: fraFoer, email: '', name: '' });
    await settInn(r, 'app_project_memberships', {
      project_id: a!.prosjekt,
      user_id: fraFoer,
      catenda_subject: teamId(),
      user_email: '',
      display_name: '',
      role: 'member',
      viewer_override: 0,
      active: 1,
    });
    await lagreSaker(base.pool, a!, 2, undefined, fraFoer);
    await migrer(base.pool, filer, lesObjekter());
    await lagreSaker(base.pool, a!, 1);

    const antall = (await lesKontraktsoversikt(base.pool)).map((k) => [k.prosjekt, k.antallSaker]);
    expect(antall).toEqual([
      ['p_a', 3],
      ['p_b', 0],
    ]);
    const { recordset } = await base.pool.request().query(
      `SELECT is_enabled, (SELECT COUNT(*) FROM koe.sak_metadata) AS synlige
         FROM sys.security_policies WHERE object_id = OBJECT_ID(N'koe_sikkerhet.tilgang')`
    );
    expect(recordset).toEqual([{ is_enabled: true, synlige: 0 }]);
  }, 240_000);
});
