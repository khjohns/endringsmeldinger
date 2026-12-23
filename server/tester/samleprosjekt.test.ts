/**
 * Prosjektene som samler kontraktene, og prosedyrene driften registrerer, retter, flytter
 * og leser dem med (#3244). Forventningene er resultatene i #3244 og punktene i BF-54
 * (`docs/domenetabell/brukerforlop/BF-54.md`).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { avvisningMedMelding, avvisning, opprettMigrertTestbase } from './sqlserver_migrert.ts';
import {
  opprettKjoeretid,
  slettAlle,
  SQLSERVER_TILKOBLING,
  type Pool,
  type Testbase,
} from './sqlserver.ts';

const INGEN_RETT = 229;
const CHECK_BRUDD = 547;
const UNIK_BRUDD = 2627;
const UGYLDIG = 52065;
const KONTRAKTEN_FINNES_IKKE = 52073;
const NUMMERET_I_BRUK = 52087;
const PROSJEKTET_FINNES_IKKE = 52088;
const RETTES_I_OEKONOMISYSTEMET = 52089;
const ANNET_PROSJEKT = 52090;

interface Samleprosjekt {
  id: string;
  nummer: string | null;
  navn: string;
  [felt: string]: unknown;
}
interface Kontrakt {
  prosjekt: string;
  navn: string;
  samleprosjekt: string | null;
  oekonomi_status_ved_registrering: string | null;
}

describe.skipIf(!SQLSERVER_TILKOBLING)('prosjektene som samler kontraktene', () => {
  let base: Testbase;
  let drift: { pool: Pool; slett(): Promise<void> };
  let kjoeretid: { pool: Pool; slett(): Promise<void> };

  beforeAll(async () => {
    base = await opprettMigrertTestbase('samleprosjekt', { maks: 4 });
    drift = await opprettKjoeretid(base, { maks: 4, rolle: 'koe_driftsrolle' });
    kjoeretid = await opprettKjoeretid(base, { maks: 2 });
  }, 240_000);
  afterAll(() => slettAlle(drift, kjoeretid, base), 60_000);

  function kall<T>(prosedyre: string, felt: Record<string, unknown>, pool = drift.pool) {
    const r = pool.request();
    for (const [navn, verdi] of Object.entries(felt)) r.input(navn, verdi);
    return r.execute<T>(`koe_drift.${prosedyre}`);
  }
  const registrer = async (felt: Record<string, unknown>) =>
    (await kall<{ id: string }>('registrer_samleprosjekt', felt)).recordset[0].id;
  async function les(samleprosjekt: string | null = null) {
    const svar = await kall('samleprosjekter', { samleprosjekt });
    const [prosjekter, kontrakter] = svar.recordsets as unknown as [Samleprosjekt[], Kontrakt[]];
    return { prosjekter, kontrakter };
  }
  const flytt = (prosjekt: string, samleprosjekt: string) =>
    kall('flytt_kontrakt', { prosjekt, samleprosjekt });

  const kontraktfelt = () => ({
    prosjekt: `k-${randomUUID().slice(0, 8)}`,
    navn: 'Kontrakten',
    beskrivelse: null,
    organisasjon: 'org-1',
    catenda_prosjekt: randomUUID(),
    bibliotek: randomUUID(),
    mappe: randomUUID(),
    board: randomUUID(),
    team: JSON.stringify([
      { team_id: randomBytes(16).toString('hex'), contract_role: 'BH' },
      { team_id: randomBytes(16).toString('hex'), contract_role: 'TE' },
    ]),
  });
  async function kontrakt(samleprosjekt?: string) {
    const felt = { ...kontraktfelt(), ...(samleprosjekt && { samleprosjekt }) };
    await kall('registrer_prosjekt', felt);
    return felt;
  }

  /** Importen (#2982) er ikke bygget, så testen fører opplysningene som eieren. */
  const hentet = (id: string, felt: { nummer: string; navn?: string; status?: string }) =>
    base.pool
      .request()
      .input('id', id)
      .input('nummer', felt.nummer)
      .input('navn', felt.navn ?? null)
      .input('status', felt.status ?? null)
      .query(
        `UPDATE koe.samleprosjekt SET oekonomi_nummer = @nummer, oekonomi_navn = @navn,
                oekonomi_status = @status, oekonomi_hentet = SYSUTCDATETIME() WHERE id = @id`
      );

  const nummer = () => `9${randomBytes(4).toString('hex').toUpperCase()}`;

  it('drift registrerer et prosjekt med nummer og flere kontrakter, og et uten nummer (#3244 resultat 1)', async () => {
    const n = nummer();
    const id = await registrer({
      navn: 'Lunden barnehage',
      nummer: n,
      prosjekttype: 'Investeringsprosjekt',
      adresse: 'Lundveien 3',
      websak_saksnummer: '22/1234',
    });
    const [a, b] = [await kontrakt(id), await kontrakt(id)];
    const { prosjekter, kontrakter } = await les(id);
    expect(prosjekter).toEqual([
      {
        id,
        nummer: n,
        navn: 'Lunden barnehage',
        prosjekttype: 'Investeringsprosjekt',
        adresse: 'Lundveien 3',
        websak_saksnummer: '22/1234',
        registrert_nummer: n,
        registrert_navn: 'Lunden barnehage',
        registrert_prosjekttype: 'Investeringsprosjekt',
        oekonomi_nummer: null,
        oekonomi_navn: null,
        oekonomi_prosjekttype: null,
        oekonomi_koststed: null,
        oekonomi_status: null,
        oekonomi_hentet: null,
      },
    ]);
    expect(kontrakter.map((k) => k.prosjekt).sort()).toEqual([a.prosjekt, b.prosjekt].sort());

    // To prosjekter uten nummer kan stå samtidig.
    const uten = [
      await registrer({ navn: 'Uten 1' }),
      await registrer({ navn: 'Uten 2', nummer: '' }),
    ];
    const alle = (await les()).prosjekter.filter((p) => uten.includes(p.id));
    expect(alle.map((p) => p.nummer)).toEqual([null, null]);
  });

  it('en kontrakt uten prosjekt registreres som før og er med i lesingen av alle', async () => {
    const { prosjekt } = await kontrakt();
    expect((await les()).kontrakter).toContainEqual({
      prosjekt,
      navn: 'Kontrakten',
      samleprosjekt: null,
      oekonomi_status_ved_registrering: null,
    });
  });

  describe('prosjektnummeret (#3244 resultat 2)', () => {
    it('et nummer som er registrert, avvises med navnet på prosjektet, også med små bokstaver', async () => {
      const n = `${nummer()}AB`;
      await registrer({ navn: 'Solenga 100% skole', nummer: n });
      for (const likt of [n, n.toLowerCase()]) {
        const feil = await avvisningMedMelding(registrer({ navn: 'En til', nummer: likt }));
        expect(feil).toMatchObject({
          nummer: NUMMERET_I_BRUK,
          melding: expect.stringContaining('«Solenga 100% skole»'),
        });
      }
      const annet = await registrer({ navn: 'Et annet', nummer: nummer() });
      expect(await avvisning(kall('rett_samleprosjekt', { samleprosjekt: annet, nummer: n }))).toBe(
        NUMMERET_I_BRUK
      );
    });

    it('et nummer som er hentet fra økonomisystemet, avvises også (U-14)', async () => {
      const n = nummer();
      const id = await registrer({ navn: 'Koblet' });
      await hentet(id, { nummer: n });
      expect(await avvisning(registrer({ navn: 'Igjen', nummer: n }))).toBe(NUMMERET_I_BRUK);
    });

    it('av to samtidige registreringer med samme nummer lagres bare den ene', async () => {
      const n = nummer();
      const utfall = await Promise.all(
        ['A', 'B', 'C'].map((navn) => avvisning(registrer({ navn, nummer: n })))
      );
      expect(utfall.filter((u) => u === undefined)).toHaveLength(1);
      expect(utfall.filter((u) => u === NUMMERET_I_BRUK)).toHaveLength(2);
    });

    it('basen avviser to like numre også uten prosedyrene', async () => {
      const n = nummer();
      await registrer({ navn: 'Først', nummer: n });
      const kall = base.pool
        .request()
        .input('n', n)
        .query(
          "INSERT koe.samleprosjekt (id, registrert_navn, registrert_nummer) VALUES (NEWID(), N'X', @n)"
        );
      expect(await avvisning(kall)).toBe(UNIK_BRUDD);
    });
  });

  it('drift retter opplysningene; det som utelates, står, og en tom tekst fjerner', async () => {
    const n = nummer();
    const id = await registrer({ navn: 'Gammelt', nummer: n, adresse: 'Veien 1' });
    await kall('rett_samleprosjekt', { samleprosjekt: id, navn: 'Nytt' });
    expect((await les(id)).prosjekter[0]).toMatchObject({
      navn: 'Nytt',
      nummer: n,
      adresse: 'Veien 1',
    });
    // Det samme nummeret på det samme prosjektet er ikke et opptatt nummer.
    await kall('rett_samleprosjekt', { samleprosjekt: id, nummer: n, adresse: '' });
    expect((await les(id)).prosjekter[0]).toMatchObject({ nummer: n, adresse: null });
    await kall('rett_samleprosjekt', { samleprosjekt: id, nummer: '' });
    expect((await les(id)).prosjekter[0]).toMatchObject({ navn: 'Nytt', nummer: null });

    expect(await avvisning(kall('rett_samleprosjekt', { samleprosjekt: id, navn: '' }))).toBe(
      UGYLDIG
    );
    expect(
      await avvisning(kall('rett_samleprosjekt', { samleprosjekt: randomUUID(), navn: 'X' }))
    ).toBe(PROSJEKTET_FINNES_IKKE);
  });

  it.each([
    ['uten navn', { navn: null }],
    ['med tomt navn', { navn: '' }],
    ['med linjeskift i navnet', { navn: 'A\nB' }],
    ['med mellomrom i enden av nummeret', { navn: 'A', nummer: '123 ' }],
    ['med et nummer på bare mellomrom', { navn: 'A', nummer: '  ' }],
    ['med et nummer over 100 tegn', { navn: 'A', nummer: '1'.repeat(101) }],
    ['med en adresse over 400 tegn', { navn: 'A', adresse: 'x'.repeat(401) }],
  ])('et prosjekt %s avvises (52065)', async (_, felt) => {
    expect(await avvisning(registrer(felt))).toBe(UGYLDIG);
  });

  describe('opplysningene fra økonomisystemet (#3244 resultat 4)', () => {
    it('går foran det drift har registrert, og begge kan leses (U-8)', async () => {
      const id = await registrer({ navn: 'Drifts navn', prosjekttype: 'Driftsprosjekt' });
      const n = nummer();
      await hentet(id, { nummer: n, navn: 'Økonomiens navn', status: 'aktiv' });
      expect((await les(id)).prosjekter[0]).toMatchObject({
        nummer: n,
        navn: 'Økonomiens navn',
        prosjekttype: 'Driftsprosjekt',
        registrert_navn: 'Drifts navn',
        oekonomi_navn: 'Økonomiens navn',
        oekonomi_status: 'aktiv',
      });
    });

    it('rettes ikke av drift, men det økonomisystemet mangler, kan legges til (U-8)', async () => {
      const id = await registrer({ navn: 'Drifts navn' });
      await hentet(id, { nummer: nummer(), navn: 'Økonomiens navn' });
      for (const felt of [{ navn: 'X' }, { nummer: nummer() }])
        expect(await avvisning(kall('rett_samleprosjekt', { samleprosjekt: id, ...felt }))).toBe(
          RETTES_I_OEKONOMISYSTEMET
        );
      await kall('rett_samleprosjekt', {
        samleprosjekt: id,
        prosjekttype: 'Investeringsprosjekt',
        adresse: 'Veien 2',
      });
      expect((await les(id)).prosjekter[0]).toMatchObject({
        navn: 'Økonomiens navn',
        prosjekttype: 'Investeringsprosjekt',
        adresse: 'Veien 2',
      });
    });

    it('kontrakten beholder statusen fra registreringen når prosjektets status endres (U-5)', async () => {
      const id = await registrer({ navn: 'Med status' });
      const n = nummer();
      await hentet(id, { nummer: n, status: 'aktiv' });
      const felt = await kontrakt(id);
      await hentet(id, { nummer: n, status: 'sperret' });
      // Verken en ny registrering eller en flytting til det samme prosjektet er en ny registrering på det.
      await kall('registrer_prosjekt', { ...felt, samleprosjekt: id });
      await flytt(felt.prosjekt, id);
      const { prosjekter, kontrakter } = await les(id);
      expect(prosjekter[0].oekonomi_status).toBe('sperret');
      expect(kontrakter[0].oekonomi_status_ved_registrering).toBe('aktiv');
    });

    it('statusen finnes bare for et prosjekt som er koblet til økonomisystemet (U-8)', async () => {
      const id = await registrer({ navn: 'Ikke koblet' });
      const sett = (status: string) =>
        base.pool
          .request()
          .input('id', id)
          .input('s', status)
          .query('UPDATE koe.samleprosjekt SET oekonomi_status = @s WHERE id = @id');
      expect(await avvisning(sett('aktiv'))).toBe(CHECK_BRUDD);
      await hentet(id, { nummer: nummer(), status: 'parkert' });
      expect(await avvisning(sett('avsluttet'))).toBeUndefined();
      expect(await avvisning(sett('ukjent'))).toBe(CHECK_BRUDD);
    });
  });

  describe('flyttingen (#3244 resultat 3)', () => {
    /** Alt som er lagret om kontrakten, unntatt prosjektet den hører til. */
    async function opplysningene(prosjekt: string) {
      const svar = await base.pool.request().input('p', prosjekt).query(`
        SELECT id, name, description, organisasjon_id, is_active, created_at FROM koe.projects WHERE id = @p;
        SELECT * FROM koe.kontraktsparter WHERE prosjekt_id = @p;
        SELECT * FROM koe.partsopplysninger WHERE prosjekt_id = @p;
        SELECT * FROM koe.catenda_project_configs WHERE internal_project_id = @p;
        SELECT * FROM koe.catenda_contract_teams WHERE internal_project_id = @p ORDER BY team_id;`);
      return svar.recordsets as unknown as unknown[][];
    }

    it('endrer bare prosjektet og statusen fra registreringen, ikke opplysningene på kontrakten (LV-U114)', async () => {
      const fra = await registrer({ navn: 'Fra', websak_saksnummer: '22/1' });
      const til = await registrer({ navn: 'Til', websak_saksnummer: '22/2' });
      await hentet(til, { nummer: nummer(), status: 'aktiv' });
      const { prosjekt } = await kontrakt(fra);
      await kall('sett_kontraktsparter', {
        prosjekt,
        byggherre: 'Byggherre AS',
        totalentreprenor: 'Bygg AS',
        kontraktsforkortelse: 'K201',
        websak_saksnummer: '21/99',
        bh_opplysninger: '{"organisasjonsnummer":"974778807"}',
      });
      const foer = await opplysningene(prosjekt);
      expect(foer.map((rader) => rader.length)).toEqual([1, 1, 1, 1, 2]);

      await flytt(prosjekt, til);

      expect(await opplysningene(prosjekt)).toEqual(foer);
      expect((await les(fra)).kontrakter).toEqual([]);
      expect((await les(til)).kontrakter).toEqual([
        {
          prosjekt,
          navn: 'Kontrakten',
          samleprosjekt: til,
          oekonomi_status_ved_registrering: 'aktiv',
        },
      ]);
    });

    it('avvises til et prosjekt som ikke finnes, og for en kontrakt som ikke er registrert', async () => {
      const id = await registrer({ navn: 'Står' });
      const { prosjekt } = await kontrakt(id);
      expect(await avvisning(flytt(prosjekt, randomUUID()))).toBe(PROSJEKTET_FINNES_IKKE);
      expect(await avvisning(flytt('finnes-ikke', id))).toBe(KONTRAKTEN_FINNES_IKKE);
      expect((await les(id)).kontrakter).toHaveLength(1);
    });

    it('en ny registrering flytter ikke kontrakten: et annet prosjekt avvises, og uten prosjekt står det', async () => {
      const [id, annet] = [await registrer({ navn: 'Står' }), await registrer({ navn: 'Annet' })];
      const felt = await kontrakt(id);
      const igjen = { ...felt, navn: 'Nytt navn' };
      expect(await avvisning(kall('registrer_prosjekt', { ...igjen, samleprosjekt: annet }))).toBe(
        ANNET_PROSJEKT
      );
      expect((await les(id)).kontrakter).toMatchObject([{ navn: 'Kontrakten' }]);
      await kall('registrer_prosjekt', igjen);
      expect((await les(id)).kontrakter).toMatchObject([{ navn: 'Nytt navn' }]);
    });

    it('en registrering på et prosjekt som ikke finnes, lagrer ikke kontrakten', async () => {
      const felt = { ...kontraktfelt(), samleprosjekt: randomUUID() };
      expect(await avvisning(kall('registrer_prosjekt', felt))).toBe(PROSJEKTET_FINNES_IKKE);
      expect((await les()).kontrakter.map((k) => k.prosjekt)).not.toContain(felt.prosjekt);
    });
  });

  describe('tilgangen (#3244 resultat 5)', () => {
    it.each([
      'SELECT COUNT(*) FROM koe.samleprosjekt',
      "INSERT koe.samleprosjekt (id, registrert_navn) VALUES (NEWID(), N'X')",
      "UPDATE koe.samleprosjekt SET adresse = N'X'",
      'DELETE koe.samleprosjekt',
      'UPDATE koe.projects SET samleprosjekt_id = NULL',
    ])('verken koe_runtime eller koe_driftsrolle får kjøre %s', async (setning) => {
      for (const pool of [kjoeretid.pool, drift.pool])
        expect(await avvisning(pool.request().query(setning))).toBe(INGEN_RETT);
    });

    it.each([
      ['registrer_samleprosjekt', { navn: 'X' }],
      ['rett_samleprosjekt', { samleprosjekt: randomUUID() }],
      ['flytt_kontrakt', { prosjekt: 'p', samleprosjekt: randomUUID() }],
      ['samleprosjekter', {}],
    ])('koe_runtime får ikke kjøre %s', async (prosedyre, felt) => {
      expect(await avvisning(kall(prosedyre, felt, kjoeretid.pool))).toBe(INGEN_RETT);
    });

    it('bare prosedyrene i koe_drift leser prosjektet, så det avgjør ingen tilgang (D-2)', async () => {
      const svar = await base.pool.request().query<{ navn: string }>(
        `SELECT DISTINCT CONCAT(OBJECT_SCHEMA_NAME(object_id), N'.', OBJECT_NAME(object_id)) AS navn
           FROM sys.sql_modules WHERE definition LIKE N'%samleprosjekt%'`
      );
      expect(svar.recordset.length).toBeGreaterThan(0);
      expect(svar.recordset.filter((r) => !r.navn.startsWith('koe_drift.'))).toEqual([]);
    });
  });
});
