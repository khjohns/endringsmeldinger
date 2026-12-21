/**
 * `koe_drift.koble_catenda_identitet` mot testbasen (#1002). Kildene er
 * avgjørelsen 20.10 i #1002 («Driftsprosedyre før #310»: driften kobler
 * Catenda-identiteten til brukeren HR-synkroniseringen laget, før personen
 * skriver noe) og sikkerhetsinvariantene i CLAUDE.md (én `aktor_id` per person,
 * en identitet endres ikke, fail-closed). Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { catendaId } from '../autorisasjon.ts';
import { entraIdentitet, entraIssuer } from '../entra.ts';
import { lesSesjon, opprettSesjon } from '../sesjon.ts';
import { opprettKjoeretid, sql, SQLSERVER_TILKOBLING, type Pool } from './sqlserver.ts';
import { avvisning, catendaBruker, iTransaksjon, settInn } from './sqlserver_migrert.ts';
import { lagOppsett, opprettKjernesak, rydd, type Oppsett, type Testbruker } from './testbase.ts';

const INGEN_RETT = 229;
const IKKE_NORMALISERT = 52022;
const UTEN_ENTRA = 52027;
const ANNEN_CATENDA = 52028;
const BRUKT = 52029;
const ANNEN_IDENTITET = 52030;
const FLERE_ENTRA = 52087;
const ENDRES_IKKE = 51001;

const subjekt = () => randomBytes(16).toString('hex');

describe.skipIf(!SQLSERVER_TILKOBLING)('koe_drift.koble_catenda_identitet (#1002)', () => {
  let o: Oppsett;
  let drift: { pool: Pool; slett(): Promise<void> };
  let tenant: string;

  beforeAll(async () => {
    o = await lagOppsett();
    tenant = randomUUID();
    await settInn(eier, 'entra_tenant', { tenant_id: tenant });
    drift = await opprettKjoeretid(o.datalag.base, { maks: 2, rolle: 'koe_driftsrolle' });
  }, 240_000);
  afterAll(async () => {
    await drift?.slett();
    if (o) await rydd(o);
  }, 60_000);

  const eier = () => o.datalag.base.pool.request();

  /** En bruker med en Entra-identitet, slik HR-synkroniseringen lager den. */
  const hrBruker = () => registrerEntra(randomUUID());

  /** Entra-identiteten registrert på `bruker`, eller på en ny bruker. */
  async function registrerEntra(oid: string, bruker: string | null = null): Promise<string> {
    const svar = await drift.pool
      .request()
      .input('tenant', sql.UniqueIdentifier, tenant)
      .input('oid', sql.UniqueIdentifier, oid)
      .input('epost', sql.NVarChar(320), 'hr@test.example')
      .input('navn', sql.NVarChar(400), 'Fra HR')
      .output('bruker', sql.UniqueIdentifier, bruker)
      .execute('koe_drift.registrer_entra_identitet');
    return String(svar.output.bruker).toLowerCase();
  }

  function koble(s: string, bruker: string, pool = drift.pool) {
    return pool
      .request()
      .input('subjekt', sql.NVarChar(400), s)
      .input('bruker', sql.UniqueIdentifier, bruker)
      .output('beholdt', sql.UniqueIdentifier)
      .execute('koe_drift.koble_catenda_identitet');
  }

  /** Catenda-identiteten for en bruker fra oppsettet, som medlemssynkroniseringen ville gitt den. */
  async function medCatenda(b: Testbruker): Promise<string> {
    const s = catendaId(b.subjekt)!;
    await settInn(eier, 'app_identities', {
      id: randomUUID(),
      user_id: b.id,
      provider: 'catenda',
      issuer: 'https://api.catenda.com',
      subject: s,
    });
    return s;
  }

  async function identiteter(bruker: string) {
    const svar = await eier().input('b', sql.UniqueIdentifier, bruker).query<{
      provider: string;
      subject: string;
    }>('SELECT provider, subject FROM koe.app_identities WHERE user_id = @b ORDER BY provider');
    return svar.recordset;
  }

  async function antall(tabell: string, bruker: string): Promise<number> {
    const svar = await eier()
      .input('b', sql.UniqueIdentifier, bruker)
      .query<{ n: number }>(
        `SELECT COUNT(*) AS n FROM koe.${tabell} WHERE ${tabell === 'app_users' ? 'id' : 'user_id'} = @b`
      );
    return svar.recordset[0].n;
  }

  it('en Catenda-identitet ingen har, registreres på HR-brukeren, og innloggingen gir den brukeren', async () => {
    const bruker = await hrBruker();
    const s = subjekt();
    await koble(s, bruker);
    await koble(s, bruker);
    expect(await catendaBruker(o.datalag.base.pool, s)).toBe(bruker);
    expect((await identiteter(bruker)).map((i) => i.provider)).toEqual(['catenda', 'entra']);
  });

  it('en identitet på en bruker som bare har medlemskap, fravær og sesjon, flyttes, og den brukeren slettes', async () => {
    const bruker = await hrBruker();
    const s = await medCatenda(o.utenTeam);
    await settInn(eier, 'app_membership_absences', {
      project_id: o.annetProsjekt.id,
      user_id: o.utenTeam.id,
      observed_at: new Date(),
    });
    await koble(s, bruker);
    expect(await catendaBruker(o.datalag.base.pool, s)).toBe(bruker);
    expect(await antall('app_users', o.utenTeam.id)).toBe(0);
    expect(await antall('app_sessions', o.utenTeam.id)).toBe(0);
    expect(await antall('app_membership_absences', bruker)).toBe(1);
    const medlemskap = await eier().input('b', sql.UniqueIdentifier, bruker).query<{
      project_id: string;
      catenda_subject: string;
    }>('SELECT project_id, catenda_subject FROM koe.app_project_memberships WHERE user_id = @b');
    expect(medlemskap.recordset).toEqual([{ project_id: o.prosjekt.id, catenda_subject: s }]);
  });

  // Kilde: arbeidsvalget 21.12 i #1767, innenfor svaret i #1002.
  describe('Catenda-brukeren har skrevet en hendelse (#1767)', () => {
    let s: string;
    beforeAll(async () => {
      s = await medCatenda(o.te);
      await opprettKjernesak(o);
    });

    /** Det koblingen kan endre, for de to brukerne. */
    async function tilstand(a: string, b: string) {
      const svar = await eier()
        .input('a', sql.UniqueIdentifier, a)
        .input('b', sql.UniqueIdentifier, b)
        .query(`SELECT id, name, email FROM koe.app_users WHERE id IN (@a, @b) ORDER BY id;
                SELECT id, user_id, provider, issuer, subject FROM koe.app_identities WHERE user_id IN (@a, @b) ORDER BY id;
                SELECT * FROM koe.app_project_memberships WHERE user_id IN (@a, @b) ORDER BY user_id, project_id;
                SELECT * FROM koe.app_membership_absences WHERE user_id IN (@a, @b) ORDER BY user_id, project_id;
                SELECT user_id, COUNT(*) AS n FROM koe.app_sessions WHERE user_id IN (@a, @b) GROUP BY user_id ORDER BY user_id;
                SELECT * FROM koe.hr_kopi WHERE bruker_id IN (@a, @b) ORDER BY bruker_id;
                SELECT COUNT(*) AS n FROM koe.tilgangslogg;`);
      return svar.recordsets;
    }

    /** En trigger som stopper slettingen av en bruker, som en feil midt i koblingen. */
    async function medFeilVedSletting(arbeid: () => Promise<void>) {
      await eier().batch(`CREATE TRIGGER koe.proev_feil ON koe.app_users AFTER DELETE AS
                          THROW 50999, N'Feil midt i koblingen', 1;`);
      try {
        await arbeid();
      } finally {
        await eier().batch('DROP TRIGGER koe.proev_feil');
      }
    }

    /** Et notat fra brukeren, så en rad viser til den. */
    async function skrivNotat(bruker: string) {
      const kontekst = {
        aktor: bruker,
        prosjekt: o.prosjekt.id,
        side: 'BH' as const,
        team: catendaId(o.prosjekt.bhTeam)!,
      };
      const sakId = await opprettKjernesak(o);
      await settInn(eier, 'app_project_memberships', {
        project_id: o.prosjekt.id,
        user_id: bruker,
        catenda_subject: subjekt(),
        user_email: '',
        display_name: '',
        role: 'member',
        viewer_override: false,
        active: true,
      });
      await iTransaksjon(o.datalag.base.pool, kontekst, (r) =>
        settInn(r, 'notat', {
          notat_id: randomUUID(),
          sak_id: sakId,
          prosjekt_id: o.prosjekt.id,
          aktor_id: bruker,
          aktor_rolle: 'BH',
          aktor_team_id: kontekst.team,
          tekst: 'Internt notat',
        })
      );
      await eier()
        .input('b', sql.UniqueIdentifier, bruker)
        .query('DELETE koe.app_project_memberships WHERE user_id = @b');
    }

    it('er begge brukt, avvises koblingen med 52029, og ingenting endres', async () => {
      const bruker = await hrBruker();
      await skrivNotat(bruker);
      const foer = await tilstand(o.te.id, bruker);
      expect(await avvisning(koble(s, bruker))).toBe(BRUKT);
      expect(await tilstand(o.te.id, bruker)).toEqual(foer);
    });

    it('en feil midt i koblingen tar tilbake alt, i begge retningene', async () => {
      const bruker = await hrBruker();
      const ubruktSubjekt = subjekt();
      const ubrukt = await catendaBruker(o.datalag.base.pool, ubruktSubjekt);
      const foer = [await tilstand(o.te.id, bruker), await tilstand(ubrukt, bruker)];
      await medFeilVedSletting(async () => {
        expect(await avvisning(koble(s, bruker))).toBe(50999);
        expect(await avvisning(koble(ubruktSubjekt, bruker))).toBe(50999);
      });
      expect([await tilstand(o.te.id, bruker), await tilstand(ubrukt, bruker)]).toEqual(foer);
    });

    it('har brukeren flere Entra-identiteter, avvises koblingen med 52087, og ingenting endres', async () => {
      const bruker = await hrBruker();
      await registrerEntra(randomUUID(), bruker);
      const foer = await tilstand(o.te.id, bruker);
      expect(await avvisning(koble(s, bruker))).toBe(FLERE_ENTRA);
      expect(await tilstand(o.te.id, bruker)).toEqual(foer);
    });

    it('Entra-identiteten og HR-kopien flyttes til Catenda-brukeren, HR-brukeren og sesjonene slettes, og journalen står', async () => {
      const oid = randomUUID();
      const bruker = await registrerEntra(oid);
      await settInn(eier, 'hr_kopi', {
        bruker_id: bruker,
        tenant_id: tenant,
        oid,
        hentet: new Date(),
      });
      const sesjon = await opprettSesjon(o.datalag.kjoeretid.pool, bruker);
      const journalen = () =>
        iTransaksjon(
          o.datalag.base.pool,
          {
            aktor: o.te.id,
            prosjekt: o.prosjekt.id,
            side: 'TE',
            team: catendaId(o.prosjekt.teTeam)!,
          },
          async (r) =>
            (await r().query('SELECT * FROM koe.hendelse ORDER BY sak_id, versjon')).recordset
        );
      const foer = await journalen();
      expect(foer.length).toBeGreaterThan(0);

      const svar = await koble(s, bruker);
      expect(String(svar.output.beholdt).toLowerCase()).toBe(o.te.id);
      expect(await antall('app_users', bruker)).toBe(0);
      expect(await antall('app_sessions', bruker)).toBe(0);
      expect(await lesSesjon(o.datalag.kjoeretid.pool, sesjon.token)).toBeNull();
      expect(await identiteter(o.te.id)).toEqual([
        { provider: 'catenda', subject: s },
        { provider: 'entra', subject: oid },
      ]);
      expect(await antall('app_project_memberships', o.te.id)).toBe(1);
      expect(await antall('app_sessions', o.te.id)).toBe(1);
      const kopi = await eier()
        .input('oid', sql.UniqueIdentifier, oid)
        .query<{ bruker_id: string }>('SELECT bruker_id FROM koe.hr_kopi WHERE oid = @oid');
      expect(kopi.recordset.map((r) => r.bruker_id.toLowerCase())).toEqual([o.te.id]);
      expect(await journalen()).toEqual(foer);
      expect(
        await entraIdentitet(o.datalag.kjoeretid.pool, {
          issuer: entraIssuer(tenant),
          subjekt: oid,
          epost: '',
          navn: '',
        })
      ).toBe(o.te.id);

      // Den samme koblingen igjen endrer ingenting.
      const igjen = await koble(s, o.te.id);
      expect(String(igjen.output.beholdt).toLowerCase()).toBe(o.te.id);
    });
  });

  it('en bruker-ID uten fremmednøkkel, som ikke hindrer koblingen, finnes bare i disse kolonnene (#1767)', async () => {
    const svar = await eier().query<{ kolonne: string }>(
      `SELECT CONCAT(OBJECT_NAME(c.object_id) COLLATE DATABASE_DEFAULT, N'.', c.name COLLATE DATABASE_DEFAULT) AS kolonne
         FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id
        WHERE t.schema_id = SCHEMA_ID(N'koe') AND c.system_type_id = 36
          AND (c.name LIKE N'%aktor%' OR c.name LIKE N'%bruker%' OR c.name LIKE N'%user%' OR c.name LIKE N'%godkjenner%')
          AND NOT EXISTS (SELECT 1 FROM sys.foreign_key_columns k
                           WHERE k.parent_object_id = c.object_id AND k.parent_column_id = c.column_id
                             AND k.referenced_object_id = OBJECT_ID(N'koe.app_users'))`
    );
    expect(svar.recordset.map((r) => r.kolonne).sort()).toEqual([
      // Lesestatusen skal ikke hindre en kobling (#2561).
      'brevlesing.aktor_id',
      // Bare til driftsloggen.
      'jobb.logg_aktor_id',
      // Skrives bare med en hendelse fra samme aktør, som har nøkkelen.
      'kvittering.aktor_id',
      // Tilgangsloggen beholder ID-en slik den var.
      'tilgangslogg.aktor_id',
      'tilgangslogg.beroert_bruker_id',
      // Vernet mot TRUNCATE, uten rader.
      'toemmingsvern.kvittering_aktor_id',
    ]);
  });

  describe('koe_drift.ukoblede_identiteter (#1767)', () => {
    const liste = async (pool = drift.pool) =>
      (
        await pool.request().execute<{
          entra_bruker: string;
          entra_epost: string;
          catenda_bruker: string | null;
          catenda_subjekt: string | null;
        }>('koe_drift.ukoblede_identiteter')
      ).recordset.map((r) => ({
        entra: r.entra_bruker.toLowerCase(),
        catenda: r.catenda_bruker?.toLowerCase() ?? null,
        subjekt: r.catenda_subjekt,
      }));
    const medEpost = async (bruker: string, epost: string) => {
      await eier()
        .input('b', sql.UniqueIdentifier, bruker)
        .input('e', sql.NVarChar(320), epost)
        .query('UPDATE koe.app_users SET email = @e WHERE id = @b');
      return bruker;
    };

    it('viser en bruker med bare Entra-identitet, med Catenda-brukeren som har samme e-post, og kobler ingenting', async () => {
      const epost = `${subjekt()}@test.example`;
      const entra = await medEpost(await hrBruker(), epost);
      const s = subjekt();
      const catenda = await medEpost(
        await catendaBruker(o.datalag.base.pool, s),
        ` ${epost.toUpperCase()}`
      );
      const treff = async () => (await liste()).filter((r) => r.entra === entra);
      expect(await treff()).toEqual([{ entra, catenda, subjekt: s }]);
      expect((await identiteter(entra)).map((i) => i.provider)).toEqual(['entra']);
      await koble(s, entra);
      expect(await treff()).toEqual([]);
    });

    it('en bruker uten treff på e-posten, eller uten e-post, vises uten hint', async () => {
      const [uten, tom] = [
        await medEpost(await hrBruker(), `${subjekt()}@test.example`),
        await medEpost(await hrBruker(), ''),
      ];
      await medEpost(await catendaBruker(o.datalag.base.pool, subjekt()), '');
      const rader = await liste();
      for (const entra of [uten, tom])
        expect(rader.filter((r) => r.entra === entra)).toEqual([
          { entra, catenda: null, subjekt: null },
        ]);
    });

    it('kjøretiden kan ikke lese listen', async () => {
      expect(await avvisning(liste(o.datalag.kjoeretid.pool))).toBe(INGEN_RETT);
    });
  });

  it('en identitet på en bruker som også har en Entra-identitet, flyttes ikke', async () => {
    const [bruker, annen] = [await hrBruker(), await hrBruker()];
    const s = subjekt();
    await koble(s, annen);
    expect(await avvisning(koble(s, bruker))).toBe(ANNEN_IDENTITET);
    expect(await catendaBruker(o.datalag.base.pool, s)).toBe(annen);
  });

  it('avviser en bruker uten Entra-identitet og en bruker som har en annen Catenda-identitet', async () => {
    const utenEntra = await catendaBruker(o.datalag.base.pool);
    expect(await avvisning(koble(subjekt(), utenEntra))).toBe(UTEN_ENTRA);
    expect(await avvisning(koble(subjekt(), randomUUID()))).toBe(UTEN_ENTRA);
    const bruker = await hrBruker();
    await koble(subjekt(), bruker);
    expect(await avvisning(koble(subjekt(), bruker))).toBe(ANNEN_CATENDA);
  });

  it.each([
    ['store bokstaver', subjekt().toUpperCase()],
    ['for kort', subjekt().slice(1)],
    ['mellomrom til slutt', `${subjekt().slice(1)} `],
    ['bindestreker', randomUUID()],
  ])('avviser et subjekt som ikke er catenda_id()-formen: %s', async (_, s) => {
    expect(await avvisning(koble(s, await hrBruker()))).toBe(IKKE_NORMALISERT);
  });

  it('kjøretiden kan ikke kalle prosedyren', async () => {
    expect(await avvisning(koble(subjekt(), await hrBruker(), o.datalag.kjoeretid.pool))).toBe(
      INGEN_RETT
    );
  });

  it('eieren kan ikke slette eller endre en identitet, og konteksten slipper bare gjennom slettingen av én identitet i transaksjonen', async () => {
    const bruker = await hrBruker();
    await koble(subjekt(), bruker);
    const iKontekst = (
      provider: string,
      setning: string,
      transaksjon = 'CURRENT_TRANSACTION_ID()'
    ) =>
      eier()
        .input('b', sql.UniqueIdentifier, bruker)
        .input('p', sql.NVarChar(16), provider)
        .query(
          `DECLARE @id uniqueidentifier = (SELECT id FROM koe.app_identities WHERE user_id = @b AND provider = @p);
           BEGIN TRANSACTION;
           DECLARE @t bigint = ${transaksjon};
           EXEC sp_set_session_context N'koe_flytt_identitet', @id;
           EXEC sp_set_session_context N'koe_flytt_transaksjon', @t;
           BEGIN TRY ${setning}; END TRY
           BEGIN CATCH
             IF XACT_STATE() <> 0 ROLLBACK;
             EXEC sp_set_session_context N'koe_flytt_identitet', NULL;
             EXEC sp_set_session_context N'koe_flytt_transaksjon', NULL;
             THROW;
           END CATCH;
           COMMIT;
           EXEC sp_set_session_context N'koe_flytt_identitet', NULL;
           EXEC sp_set_session_context N'koe_flytt_transaksjon', NULL;`
        );
    const slettEn = 'DELETE koe.app_identities WHERE id = @id';
    expect(await avvisning(iKontekst('entra', slettEn, '0'))).toBe(ENDRES_IKKE);
    expect(
      await avvisning(
        iKontekst('catenda', 'UPDATE koe.app_identities SET subject = subject WHERE id = @id')
      )
    ).toBe(ENDRES_IKKE);
    expect(
      await avvisning(iKontekst('catenda', 'DELETE koe.app_identities WHERE user_id = @b'))
    ).toBe(ENDRES_IKKE);
    expect(await avvisning(iKontekst('catenda', slettEn, '0'))).toBe(ENDRES_IKKE);
    expect(
      await avvisning(
        eier()
          .input('b', sql.UniqueIdentifier, bruker)
          .query('DELETE koe.app_identities WHERE user_id = @b')
      )
    ).toBe(ENDRES_IKKE);
    expect(
      await avvisning(
        eier()
          .input('b', sql.UniqueIdentifier, bruker)
          .query(
            "UPDATE koe.app_identities SET subject = subject WHERE user_id = @b AND provider = N'catenda'"
          )
      )
    ).toBe(ENDRES_IKKE);
    expect((await identiteter(bruker)).map((i) => i.provider)).toEqual(['catenda', 'entra']);
    await iKontekst('catenda', slettEn);
    expect((await identiteter(bruker)).map((i) => i.provider)).toEqual(['entra']);
  });
});
