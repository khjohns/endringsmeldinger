/**
 * Tilgangsoppslagene i `server/autorisasjon.ts` mot en base bygget fra
 * `database/migrasjoner/`, med kjøretidens egne rettigheter (#658).
 * Forventningene har disse kildene:
 * - `require_project_access` i `backend/lib/auth/project_access.py`: aktiv kobling,
 *   aktivt medlemskap, leserollen, prosjektgrensen for hver sak det vises til (RV-07);
 * - B-04 punkt 4: en liste som mangler eller er for gammel, forsøkes synkronisert.
 *   Synkroniseringsfeil logges, og en lagret liste fra samme kobling kan fortsatt
 *   brukes. Driftsvarselet følger listens alder;
 * - #726 punkt 2 og 3, #707 kommentar a: listen hentes fra koblingen
 *   tilgangskontrollen alt har lest. Samtidige forespørsler deler hentingen.
 *   En liste som mangler eller er eldre enn den hentede etter en vellykket
 *   synkronisering, gir 503;
 * - `require_contract_role` og `contract_membership`: én entydig side, ellers 403;
 * - #53, kommentar 6212192068: teamet er et kontraktsteam på avsenderens side, og
 *   `null` når avsenderen er med i flere av dem;
 * - sikkerhetsinvariantene i CLAUDE.md: ingen defaultverdi for prosjektet, og en
 *   `X-Project-ID` som basen ville tolket som et annet prosjekt (52043), nektes.
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  catendaId,
  ferskeProsjekter,
  krevKontraktsrolle,
  krevProsjekttilgang,
  type FraSti,
  UTEN_STI,
  UTEN_KONTRAKTSSIDE,
  Nektet,
  type Bruker,
  type Kontraktstilgang,
  type Catenda,
} from '../autorisasjon.ts';
import {
  FORSOEK_VED_UAVKLART,
  synkroniserMedlemskap,
  type Medlem as Medlemsrad,
} from '../medlemskap.ts';
import {
  catendaBruker,
  iTransaksjon,
  kopierMigrertTestbase,
  nyeHentemerker,
  settInn,
} from './sqlserver_migrert.ts';
import {
  opprettKjoeretid,
  slettAlle,
  sql,
  SQLSERVER_TILKOBLING,
  type Pool,
  type Testbase,
} from './sqlserver.ts';
import { medFoer, medRundt } from './rundt.ts';

const hex = () => randomBytes(16).toString('hex');

/** En sperre som slipper når `antall` har nådd den. */
function sperre(antall: number) {
  let slipp!: () => void;
  const sluppet = new Promise<void>((ok) => (slipp = ok));
  let ventende = 0;
  return () => {
    if (++ventende >= antall) slipp();
    return sluppet;
  };
}

interface Medlemsvalg {
  rolle?: 'viewer' | 'member' | 'admin';
  leserolle?: boolean;
  aktiv?: boolean;
}

interface Prosjekt {
  id: string;
  catenda: string;
  te: string[];
  bh: string[];
}

interface Medlem {
  bruker: Bruker;
  subjekt: string;
}

/**
 * Catendas team-API som et kart fra team til subjekter, og hvilke Catenda-prosjekter
 * medlemslisten hentes fra.
 */
function catendaMed(
  team: Record<string, string[]> = {},
  medlemmer: () => Promise<Medlemsrad[]> = async () => []
) {
  const kall: string[] = [];
  const catenda: Catenda = {
    async medlemmer(catendaProsjekt) {
      kall.push(catendaProsjekt);
      return medlemmer();
    },
    async teammedlemmer(_prosjekt, teamId) {
      return new Set(team[teamId] ?? []);
    },
  };
  return { catenda, kall };
}

const foresporsel = (prosjektId?: string) =>
  ({
    method: 'GET',
    headers: prosjektId === undefined ? {} : { 'x-project-id': prosjektId },
  }) as unknown as IncomingMessage;

async function nektet(p: Promise<unknown>): Promise<{ status: number; error: unknown } | null> {
  try {
    await p;
    return null;
  } catch (feil) {
    if (!(feil instanceof Nektet)) throw feil;
    return { status: feil.status, error: feil.kropp.error };
  }
}

describe.skipIf(!SQLSERVER_TILKOBLING)('tilgangsoppslagene i SQL Server', () => {
  let base: Testbase;
  let kjoeretid: { pool: Pool; slett(): Promise<void> };

  beforeAll(async () => {
    base = await kopierMigrertTestbase('autorisasjon', { maks: 8 });
    kjoeretid = await opprettKjoeretid(base, { maks: 4 });
  }, 240_000);
  afterAll(() => slettAlle(kjoeretid, base), 60_000);

  const r = () => base.pool.request();

  /** Et prosjekt med to kontraktsteam per side, koblet og med fersk liste når ikke annet er valgt. */
  async function prosjekt({
    kobling = 'aktiv',
    liste = 'fersk',
    alder = 3600,
  }: {
    kobling?: 'aktiv' | 'inaktiv' | 'ingen';
    liste?: 'fersk' | 'gammel' | 'ingen';
    alder?: number;
  } = {}): Promise<Prosjekt> {
    const p: Prosjekt = {
      id: `autorisasjon-${randomBytes(4).toString('hex')}`,
      catenda: randomUUID(),
      te: [hex(), hex()],
      bh: [hex(), hex()],
    };
    await settInn(r, 'projects', {
      id: p.id,
      name: p.id,
      organisasjon_id: 'org-test',
      is_active: true,
    });
    if (kobling !== 'ingen')
      await settInn(r, 'catenda_project_configs', {
        internal_project_id: p.id,
        catenda_project_id: p.catenda,
        library_id: randomUUID(),
        is_active: kobling === 'aktiv',
      });
    if (liste !== 'ingen')
      await settInn(r, 'app_membership_sync', {
        project_id: p.id,
        catenda_project_id: p.catenda,
        // Kuttet til millisekunder, så avrundingen til datetime2(3) ikke gjør listen
        // yngre enn `alder` når alderen leses i samme tikk på basens klokke (#2372).
        synced_at: {
          sql:
            liste === 'fersk'
              ? 'SYSUTCDATETIME()'
              : `DATEADD(second, -${alder}, DATETRUNC(millisecond, SYSUTCDATETIME()))`,
        },
      });
    for (const [side, team] of [
      ['TE', p.te],
      ['BH', p.bh],
    ] as const)
      for (const t of team)
        await settInn(r, 'catenda_contract_teams', {
          internal_project_id: p.id,
          team_id: t,
          contract_role: side,
        });
    return p;
  }

  async function medlem(p: Prosjekt, valg: Medlemsvalg = {}): Promise<Medlem> {
    const subjekt = hex();
    const id = await catendaBruker(base.pool, subjekt);
    await settInn(r, 'app_project_memberships', {
      project_id: p.id,
      user_id: id,
      catenda_subject: subjekt,
      display_name: 'Testbruker',
      role: valg.rolle ?? 'member',
      viewer_override: valg.leserolle ?? false,
      active: valg.aktiv ?? true,
    });
    return { bruker: { id, name: '' }, subjekt };
  }

  async function sak(p: Prosjekt, te: Medlem): Promise<string> {
    const sakId = randomUUID();
    const kontekst = { aktor: te.bruker.id, prosjekt: p.id, side: 'TE', team: p.te[0] };
    await iTransaksjon(base.pool, kontekst, (f) =>
      settInn(f, 'sak_metadata', {
        sak_id: sakId,
        prosjekt_id: p.id,
        sakstype: 'krav_om_endringsordre',
        created_by: te.bruker.id,
      })
    );
    return sakId;
  }

  const tilgang = (
    m: Medlem,
    prosjektId: string | undefined,
    {
      catenda = catendaMed().catenda,
      minsteRolle = 'viewer' as const as 'viewer' | 'member' | 'admin',
      nyttelast = {} as unknown,
      fraSti = UTEN_STI as FraSti,
      pool = kjoeretid.pool,
      side = { rolle: 'TE', teamId: null } as Kontraktstilgang | null,
    } = {}
  ) =>
    krevProsjekttilgang(
      pool,
      catenda,
      foresporsel(prosjektId),
      m.bruker,
      minsteRolle,
      nyttelast,
      fraSti,
      async () => side
    );

  describe('prosjekttilgangen', () => {
    it('et aktivt medlem med fersk liste får tilgang uten synkronisering (kontroll)', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const { catenda, kall } = catendaMed();
      const t = await tilgang(m, p.id, { catenda, minsteRolle: 'member' });
      expect(t).toMatchObject({
        prosjektId: p.id,
        aktor: m.bruker.id,
        rolle: 'member',
        oppsett: { catendaProsjekt: p.catenda.toLowerCase() },
      });
      expect(kall).toEqual([]);
    });

    it('et inaktivt medlemskap gir 403', async () => {
      const p = await prosjekt();
      const m = await medlem(p, { aktiv: false });
      expect(await nektet(tilgang(m, p.id))).toEqual({ status: 403, error: 'FORBIDDEN' });
    });

    it('leserollen gir rollen viewer, og 403 der inngangen krever member', async () => {
      const p = await prosjekt();
      const m = await medlem(p, { rolle: 'admin', leserolle: true });
      expect((await tilgang(m, p.id)).rolle).toBe('viewer');
      expect(await nektet(tilgang(m, p.id, { minsteRolle: 'member' }))).toEqual({
        status: 403,
        error: 'FORBIDDEN',
      });
    });

    it('en inaktiv kobling og et prosjekt uten kobling gir 403', async () => {
      for (const kobling of ['inaktiv', 'ingen'] as const) {
        const p = await prosjekt({ kobling });
        const m = await medlem(p);
        expect(await nektet(tilgang(m, p.id)), kobling).toEqual({
          status: 403,
          error: 'FORBIDDEN',
        });
      }
    });

    it('et medlem av et annet prosjekt får 403 i dette', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const m = await medlem(annet);
      expect(await nektet(tilgang(m, p.id))).toEqual({ status: 403, error: 'FORBIDDEN' });
    });

    it('et annet prosjekt i stien enn i X-Project-ID gir 403, også for et medlem av prosjektet i hodet (#724 punkt 1)', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const m = await medlem(p);
      expect(await nektet(tilgang(m, p.id, { fraSti: { prosjektId: annet.id } }))).toEqual({
        status: 403,
        error: 'FORBIDDEN',
      });
      // Kontrollsak: samme prosjekt i stien og i hodet gir tilgang.
      expect((await tilgang(m, p.id, { fraSti: { prosjektId: p.id } })).prosjektId).toBe(p.id);
    });

    it('en rute kan ikke utelate stien; uten sak eller prosjekt i stien sier den UTEN_STI (#763, 17.10)', () => {
      // @ts-expect-error `tsc -p server` feiler om `null` igjen blir en sti.
      const utelatt: FraSti = null;
      expect(utelatt).toBeNull();
    });

    it('uten X-Project-ID er prosjektet ukjent og gir 403', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      for (const id of [undefined, ''])
        expect(await nektet(tilgang(m, id)), String(id)).toEqual({
          status: 403,
          error: 'FORBIDDEN',
        });
    });

    it('en prosjekt-ID med mellomrom i endene eller over 100 tegn gir 403', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      for (const id of [`${p.id} `, ` ${p.id}`, `${p.id}\t`, 'p'.repeat(101)])
        expect(await nektet(tilgang(m, id)), JSON.stringify(id)).toEqual({
          status: 403,
          error: 'FORBIDDEN',
        });
    });

    it('prosedyrene avviser en prosjekt-ID med mellomrom til slutt, som basen ellers ville likestilt', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      for (const [prosedyre, medAktor] of [
        ['koe_api.prosjektkobling', false],
        ['koe_api.prosjektmedlemskap', true],
        ['koe_api.teamtilhoerighet', true],
      ] as const) {
        const kall = (prosjektId: string) => {
          const f = kjoeretid.pool.request().input('prosjekt', sql.NVarChar(4000), prosjektId);
          if (medAktor) f.input('aktor', sql.UniqueIdentifier, m.bruker.id);
          return f.execute(prosedyre);
        };
        expect((await kall(p.id)).recordset.length, prosedyre).toBeGreaterThan(0);
        await expect(kall(`${p.id} `), prosedyre).rejects.toMatchObject({ number: 52043 });
      }
    });

    it('prosjekt_id i nyttelasten for et annet prosjekt gir 403', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      expect(await tilgang(m, p.id, { nyttelast: { prosjekt_id: p.id } })).toBeTruthy();
      expect(await nektet(tilgang(m, p.id, { nyttelast: { prosjekt_id: `${p.id} ` } }))).toEqual({
        status: 403,
        error: 'FORBIDDEN',
      });
    });

    // `.claude/rules/tilgang.md`: prosjektgrensen avgjøres uavhengig av siden, som i Flask (#1106).
    // Lesefilteret på saken selv prøves i `tilgang.test.ts`.
    it('uten side holder prosjektgrensen saken i eget prosjekt, og en sak i et annet prosjekt gir 403 (#1106)', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const m = await medlem(p);
      const egen = await sak(p, m);
      const fremmed = await sak(annet, await medlem(annet));
      expect(await tilgang(m, p.id, { fraSti: { sakId: egen }, side: null })).toBeTruthy();
      expect(await nektet(tilgang(m, p.id, { fraSti: { sakId: fremmed }, side: null }))).toEqual({
        status: 403,
        error: 'FORBIDDEN',
      });
    });

    it('en sak i et annet prosjekt gir 403, i stien og i en relasjon', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const m = await medlem(p);
      const egen = await sak(p, m);
      const fremmed = await sak(annet, await medlem(annet));
      expect(await tilgang(m, p.id, { fraSti: { sakId: egen } })).toBeTruthy();
      expect(
        await tilgang(m, p.id, {
          fraSti: { sakId: egen },
          nyttelast: { relaterte_koe_saker: [egen] },
        })
      ).toBeTruthy();
      for (const valg of [
        { fraSti: { sakId: fremmed } },
        { nyttelast: { sak_id: fremmed } },
        { fraSti: { sakId: egen }, nyttelast: { relaterte_koe_saker: [egen, fremmed] } },
        { fraSti: { sakId: egen }, nyttelast: { data: { relatert_sak_id: fremmed } } },
        { fraSti: { sakId: randomUUID() } },
      ])
        expect(await nektet(tilgang(m, p.id, valg)), JSON.stringify(valg)).toEqual({
          status: 403,
          error: 'FORBIDDEN',
        });
    });

    it.each(['sak_id', 'sakId', 'koe_sak_id', 'relatert_sak_id', 'opprettet_fra_sak'])(
      '%s i nyttelasten kontrolleres på hvert nivå, og en ukjent sak får samme avslag som en i et annet prosjekt (RV-07)',
      async (felt) => {
        const p = await prosjekt();
        const annet = await prosjekt();
        const m = await medlem(p);
        const egen = await sak(p, m);
        const fremmed = await sak(annet, await medlem(annet));
        const nivaaer = (id: string) => [
          { [felt]: id },
          { data: { [felt]: id } },
          { data: { liste: [{ x: 1 }, { dypere: { [felt]: id } }] } },
        ];
        for (const nyttelast of nivaaer(egen))
          expect(await tilgang(m, p.id, { nyttelast }), JSON.stringify(nyttelast)).toBeTruthy();
        for (const id of [fremmed, randomUUID()])
          for (const nyttelast of nivaaer(id))
            expect(
              await nektet(tilgang(m, p.id, { nyttelast })),
              JSON.stringify(nyttelast)
            ).toEqual({ status: 403, error: 'FORBIDDEN' });
      }
    );

    it('EO-saken i bestrider kontrolleres, og endringsordre i innholdet i påberopelsen er fritekst (RV-07, EO-U55)', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const m = await medlem(p);
      const egen = await sak(p, m);
      const fremmed = await sak(annet, await medlem(annet));
      const nivaaer = (endringsordre: unknown) => [
        { kommando: { bestrider: { endringsordre, utsagn: [] } } },
        { paaberopelse: { bestrider: { endringsordre, utsagn: [] } } },
      ];
      for (const nyttelast of [
        ...nivaaer(egen),
        { paaberopelse: { innhold: { endringsordre: 'EO-14 av 1. oktober' } } },
        { kommando: { innhold: { kravposter: [{ bestrider: randomUUID() }] } } },
      ])
        expect(await tilgang(m, p.id, { nyttelast }), JSON.stringify(nyttelast)).toBeTruthy();
      for (const nyttelast of [...nivaaer(fremmed), ...nivaaer(randomUUID())])
        expect(await nektet(tilgang(m, p.id, { nyttelast })), JSON.stringify(nyttelast)).toEqual({
          status: 403,
          error: 'FORBIDDEN',
        });
      for (const nyttelast of nivaaer(123))
        expect(await nektet(tilgang(m, p.id, { nyttelast }))).toMatchObject({ status: 400 });
    });

    it('en saksreferanse som ikke er en streng, gir 400 for et medlem og 403 for en utenfor prosjektet (SV-2 i #2848)', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const m = await medlem(p);
      const utenfor = await medlem(annet);
      const egen = await sak(p, m);
      // Kontrollsak: samme nyttelaster med saken som streng gir tilgang.
      expect(
        await tilgang(m, p.id, { nyttelast: { data: { relatert_sak_id: egen } } })
      ).toBeTruthy();
      expect(await tilgang(m, p.id, { nyttelast: { koe_sak_ids: [egen] } })).toBeTruthy();
      for (const nyttelast of [
        { sak_id: 123 },
        { data: { relatert_sak_id: 123 } },
        { koe_sak_ids: [egen, 123] },
        { koe_sak_ids: egen },
      ]) {
        expect(await nektet(tilgang(m, p.id, { nyttelast })), JSON.stringify(nyttelast)).toEqual({
          status: 400,
          error: 'UGYLDIG_FORESPOERSEL',
        });
        expect(
          await nektet(tilgang(utenfor, p.id, { nyttelast })),
          JSON.stringify(nyttelast)
        ).toEqual({ status: 403, error: 'FORBIDDEN' });
      }
    });

    it('en kropp som ikke er et objekt, gir 400 for et medlem og 403 for en utenfor prosjektet (SV-1 i #2848)', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const utenfor = await medlem(await prosjekt());
      for (const nyttelast of [['x'], 'x', 1, null]) {
        expect(await nektet(tilgang(m, p.id, { nyttelast })), JSON.stringify(nyttelast)).toEqual({
          status: 400,
          error: 'UGYLDIG_FORESPOERSEL',
        });
        expect(
          await nektet(tilgang(utenfor, p.id, { nyttelast })),
          JSON.stringify(nyttelast)
        ).toEqual({ status: 403, error: 'FORBIDDEN' });
      }
    });

    it('en gammel eller manglende liste hentes fra Catenda-prosjektet i koblingen, en fersk ikke', async () => {
      for (const [liste, forventet] of [
        ['fersk', 0],
        ['gammel', 1],
        ['ingen', 1],
      ] as const) {
        const p = await prosjekt({ liste });
        const m = await medlem(p);
        const { catenda, kall } = catendaMed({}, async () => [
          { subjekt: m.subjekt, navn: '', rolle: 'member' },
        ]);
        expect(await tilgang(m, p.id, { catenda }), liste).toBeTruthy();
        expect(kall, liste).toEqual(Array(forventet).fill(p.catenda));
      }
    });

    it('en ny liste uten medlemmet gir 403', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const { catenda } = catendaMed();
      expect(await nektet(tilgang(m, p.id, { catenda }))).toEqual({
        status: 403,
        error: 'FORBIDDEN',
      });
    });

    it('samtidige forespørsler med gammel liste deler én henting fra Catenda (#726 punkt 3)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const { catenda, kall } = catendaMed({}, async () => [
        { subjekt: m.subjekt, navn: '', rolle: 'member' },
      ]);
      // De tre første svarene på alderen venter til alle tre har lest den, så hver
      // forespørsel har sett den gamle listen før en henting kan bli ferdig (#858).
      const lest = sperre(3);
      let kallTilAlderen = 0;
      const pool = medRundt(kjoeretid.pool, 'koe_api.medlemsliste_alder', async (kjoer) => {
        const svar = await kjoer();
        if (++kallTilAlderen <= 3) await lest();
        return svar;
      });
      const svar = await Promise.all([1, 2, 3].map(() => tilgang(m, p.id, { catenda, pool })));
      expect(svar.every(Boolean)).toBe(true);
      expect(kall).toEqual([p.catenda]);
      // Bare forespørselen som startet hentingen, har synkroniseringen (#825 punkt 7).
      expect(svar.filter((t) => t.synkronisert)).toHaveLength(1);
    });

    it('tar hentingen lenger enn den største alderen, godtas listen den skrev (#858 punkt 1)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const { catenda, kall } = catendaMed({}, async () => [
        { subjekt: m.subjekt, navn: '', rolle: 'member' },
      ]);
      // Etter hentingen sier basen at listen er eldre enn den største alderen, slik
      // den gjør når hentingen og ventingen på låsen tar så lang tid.
      let kallTilAlderen = 0;
      const pool = medRundt(kjoeretid.pool, 'koe_api.medlemsliste_alder', async (kjoer) => {
        const svar = await kjoer();
        const rad = (svar as { recordset: { alder_sekunder: number }[] }).recordset[0];
        if (++kallTilAlderen > 1 && rad) rad.alder_sekunder = 100_000;
        return svar;
      });
      const t = await tilgang(m, p.id, { catenda, pool });
      expect(kall).toEqual([p.catenda]);
      expect(kallTilAlderen).toBe(2);
      // Synkroniseringen denne forespørselen gjorde, følger tilgangen (#825 punkt 7).
      expect(t.synkronisert).toMatchObject({ skrevet: true, medlemmer: 1 });
      // Tidspunktet for hentingen blir i autorisasjonen (#638 punkt 2).
      expect(t.synkronisert).not.toHaveProperty('hentet');
    });

    describe('når noe endres mellom skrivingen av listen og gjenlesingen', () => {
      /** Kjører `endring` rett før alderen leses etter hentingen. */
      const foerGjenlesingen = (endring: () => Promise<unknown>) => {
        let kallTilAlderen = 0;
        return medRundt(kjoeretid.pool, 'koe_api.medlemsliste_alder', async (kjoer) => {
          if (++kallTilAlderen === 2) await endring();
          return kjoer();
        });
      };
      const oppsett = async () => {
        const p = await prosjekt({ liste: 'gammel' });
        const m = await medlem(p);
        const rad = { subjekt: m.subjekt, navn: '', rolle: 'member' as const };
        const { catenda } = catendaMed({}, async () => [rad]);
        return { p, m, rad, catenda };
      };

      it.each([
        ['med personen gir tilgang', true, 'member'],
        ['uten personen gir 403', false, { status: 403, error: 'FORBIDDEN' }],
      ] as const)(
        'en nyere liste %s, også når basens klokke har gått tilbake (DL-U17 punkt 7, #3421)',
        async (_, erMed, forventet) => {
          const { p, m, rad, catenda } = await oppsett();
          const pool = foerGjenlesingen(async () => {
            const { skrevet } = await synkroniserMedlemskap(kjoeretid.pool, {
              prosjekt: p.id,
              catendaProsjekt: p.catenda,
              hentet: new Date(Date.now() - 60_000),
              merker: await nyeHentemerker(kjoeretid.pool),
              medlemmer: erMed ? [rad] : [],
            });
            expect(skrevet).toBe(true);
          });
          const forsoek = tilgang(m, p.id, { catenda, pool });
          expect(erMed ? (await forsoek).rolle : await nektet(forsoek)).toEqual(forventet);
        }
      );

      it('endres koblingen, gir det 503 (DL-U17 punkt 9)', async () => {
        const { p, m, catenda } = await oppsett();
        const pool = foerGjenlesingen(() =>
          r()
            .input('p', sql.NVarChar(100), p.id)
            .query(
              'UPDATE koe.catenda_project_configs SET catenda_project_id = NEWID() WHERE internal_project_id = @p'
            )
        );
        const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
          expect(await nektet(tilgang(m, p.id, { catenda, pool }))).toEqual({
            status: 503,
            error: 'ACCESS_UNAVAILABLE',
          });
        } finally {
          logg.mockRestore();
        }
      });
    });

    it('er listen fersk, følger ingen synkronisering tilgangen (#825 punkt 7)', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const { catenda, kall } = catendaMed();
      const t = await tilgang(m, p.id, { catenda });
      expect(kall).toEqual([]);
      expect(t).not.toHaveProperty('synkronisert');
    });

    it('endres koblingen under kontrollen, hentes listen fra koblingen som ble lest først, og basen avviser den med 503 (#726 punkt 2)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const ny = randomUUID();
      // Koblingen flyttes etter at tilgangskontrollen har lest den, rett før alderen
      // leses og før synkroniseringen kunne lest den på nytt (#2262).
      const pool = medFoer(kjoeretid.pool, 'koe_api.medlemsliste_alder', async () => {
        await r()
          .input('prosjekt', sql.NVarChar(100), p.id)
          .input('ny', sql.UniqueIdentifier, ny)
          .query(
            `UPDATE koe.catenda_project_configs SET catenda_project_id = @ny
              WHERE internal_project_id = @prosjekt AND catenda_project_id <> @ny`
          );
      });
      const { catenda, kall } = catendaMed({}, async () => [
        { subjekt: m.subjekt, navn: '', rolle: 'member' },
      ]);
      const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        expect(await nektet(tilgang(m, p.id, { catenda, pool }))).toEqual({
          status: 503,
          error: 'ACCESS_UNAVAILABLE',
        });
      } finally {
        logg.mockRestore();
      }
      expect(kall).toEqual([p.catenda]);
    });

    it.each(['liste', 'feil'] as const)(
      'ved endret kobling under hentingen gir Catenda-utfallet %s 503 (#726 punkt 2, #51)',
      async (utfall) => {
        const p = await prosjekt({ liste: 'gammel' });
        const m = await medlem(p);
        const ny = randomUUID();
        const { catenda, kall } = catendaMed({}, async () => {
          await r()
            .input('prosjekt', sql.NVarChar(100), p.id)
            .input('ny', sql.UniqueIdentifier, ny)
            .query(
              `UPDATE koe.catenda_project_configs SET catenda_project_id = @ny
              WHERE internal_project_id = @prosjekt AND catenda_project_id <> @ny`
            );
          if (utfall === 'feil') throw new Error('Catenda er nede');
          return [{ subjekt: m.subjekt, navn: '', rolle: 'member' }];
        });
        const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
          expect(await nektet(tilgang(m, p.id, { catenda }))).toEqual({
            status: 503,
            error: 'ACCESS_UNAVAILABLE',
          });
        } finally {
          logg.mockRestore();
        }
        expect(kall).toEqual([p.catenda]);
      }
    );

    it('skriver ikke synkroniseringen fordi listen er markert nyere, og listen er fortsatt ikke fersk, gir det 503 (#707 kommentar a)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      // Det triggeren på koblingen etterlater når koblingen endres under hver henting:
      // en markør uten Catenda-prosjekt, med et hentemerke mellom merkene før og etter
      // hentingen, så rekkefølgen er uavklart hver gang (#1129).
      const { catenda, kall } = catendaMed({}, async () => {
        await r()
          .input('prosjekt', sql.NVarChar(100), p.id)
          .query(
            `UPDATE koe.app_membership_sync
                    SET catenda_project_id = NULL,
                    synced_at = DATEADD(second, 1, SYSUTCDATETIME()),
                    hentemerke_foer = NEXT VALUE FOR koe.hentemerke,
                    hentemerke_etter = NEXT VALUE FOR koe.hentemerke
              WHERE project_id = @prosjekt`
          );
        return [{ subjekt: m.subjekt, navn: '', rolle: 'member' }];
      });
      expect(await nektet(tilgang(m, p.id, { catenda }))).toEqual({
        status: 503,
        error: 'ACCESS_UNAVAILABLE',
      });
      expect(kall).toEqual(Array.from({ length: FORSOEK_VED_UAVKLART }, () => p.catenda));
    });

    it('ferskeProsjekter henter listene for gamle prosjekter samtidig, og ikke for et ferskt (#724 punkt 5)', async () => {
      const [a, b, c] = [
        await prosjekt({ liste: 'gammel' }),
        await prosjekt({ liste: 'ingen' }),
        await prosjekt(),
      ];
      let aktive = 0;
      let flest = 0;
      // Hver henting venter til begge har begynt (#858). Hentes de etter hverandre,
      // slipper tidsgrensen den første, og `flest` blir 1.
      const begge = sperre(2);
      const { catenda, kall } = catendaMed({}, async () => {
        flest = Math.max(flest, ++aktive);
        await Promise.race([begge(), new Promise((ferdig) => setTimeout(ferdig, 5_000))]);
        aktive--;
        return [];
      });
      await ferskeProsjekter(kjoeretid.pool, catenda, [a.id, b.id, c.id]);
      expect(kall.sort()).toEqual([a.catenda, b.catenda].sort());
      expect(flest).toBe(2);
    });

    it('ved Catenda-feil brukes aktivt medlemskap fra den lagrede listen og feilen logges (#51)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const inaktiv = await medlem(p, { aktiv: false });
      const nede = new Error('Catenda er nede');
      const { catenda } = catendaMed({ [p.te[0]]: [m.subjekt] }, async () => {
        throw nede;
      });
      const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        const t = await tilgang(m, p.id, { catenda, minsteRolle: 'member' });
        expect(t).toMatchObject({ prosjektId: p.id, rolle: 'member' });
        expect(t.synkronisert).toBeUndefined();
        expect(t.synkroniseringFeilet).toBe(true);
        expect(await krevKontraktsrolle(kjoeretid.pool, catenda, t)).toMatchObject({
          rolle: 'TE',
          teamId: p.te[0],
        });
        expect(await nektet(tilgang(inaktiv, p.id, { catenda }))).toEqual({
          status: 403,
          error: 'FORBIDDEN',
        });
        // Loggen har stedet og feilklassen, ikke meldingen (#867 punkt 5).
        const [linje] = logg.mock.calls[0] as [string];
        expect(JSON.parse(linje)).toMatchObject({
          sted: 'Medlemslisten fra Catenda kunne ikke synkroniseres',
          feilklasse: 'Error',
          kallstakk: expect.any(Array),
        });
        expect(linje).not.toContain(nede.message);
      } finally {
        logg.mockRestore();
      }
    });

    it('ved Catenda-feil uten en lagret liste fra koblingen er tilgang utilgjengelig (#51)', async () => {
      const p = await prosjekt({ liste: 'ingen' });
      const m = await medlem(p);
      const { catenda } = catendaMed({}, async () => {
        throw new Error('Catenda er nede');
      });
      const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        expect(await nektet(tilgang(m, p.id, { catenda }))).toEqual({
          status: 503,
          error: 'ACCESS_UNAVAILABLE',
        });
      } finally {
        logg.mockRestore();
      }
    });

    it('ved skrivefeil i synkroniseringen brukes aktivt medlemskap fra den lagrede listen (#51)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const { catenda, kall } = catendaMed();
      const pool = medFoer(kjoeretid.pool, 'koe_api.synkroniser_medlemskap', async () => {
        throw new Error('Listen kunne ikke skrives');
      });
      const logg = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        expect(await tilgang(m, p.id, { catenda, pool })).toMatchObject({ rolle: 'member' });
        expect(kall).toEqual([p.catenda]);
        expect(JSON.parse(String(logg.mock.calls[0][0]))).toMatchObject({
          sted: 'Medlemslisten fra Catenda kunne ikke synkroniseres',
          feilklasse: 'Error',
        });
      } finally {
        logg.mockRestore();
      }
    });

    it('driftsvarselet følger aldersgrensen uten feil fra Catenda (#51)', async () => {
      const p = await prosjekt({ liste: 'gammel', alder: 60 });
      const m = await medlem(p);
      const { catenda, kall } = catendaMed();
      const logg = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.stubEnv('AUTH_MEMBERSHIP_MAX_AGE_SECONDS', '900');
      try {
        vi.stubEnv('AUTH_MEMBERSHIP_ALERT_AGE_SECONDS', '600');
        await tilgang(m, p.id, { catenda });
        expect(logg).not.toHaveBeenCalled();
        vi.stubEnv('AUTH_MEMBERSHIP_ALERT_AGE_SECONDS', '60');
        await tilgang(m, p.id, { catenda });
        expect(kall).toEqual([]);
        expect(logg).toHaveBeenCalledOnce();
        expect(JSON.parse(String(logg.mock.calls[0][0]))).toMatchObject({
          sted: 'Medlemslisten fra Catenda er utdatert',
          prosjekt_id: p.id,
          alder_sekunder: expect.any(Number),
        });
      } finally {
        vi.unstubAllEnvs();
        logg.mockRestore();
      }
    });

    it('driftsvarselet gjelder listen som brukes: ikke en som nettopp ble hentet, men den lagrede etter en feil (#2243)', async () => {
      const p = await prosjekt({ liste: 'gammel' });
      const m = await medlem(p);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv('AUTH_MEMBERSHIP_ALERT_AGE_SECONDS', '60');
      try {
        const { catenda: virker, kall } = catendaMed({}, async () => [
          { subjekt: m.subjekt, navn: '', rolle: 'member' },
        ]);
        await tilgang(m, p.id, { catenda: virker });
        expect(kall).toEqual([p.catenda]);
        expect(warn).not.toHaveBeenCalled();
        const q = await prosjekt({ liste: 'gammel' });
        const n = await medlem(q);
        const { catenda: nede } = catendaMed({}, async () => {
          throw new Error('Catenda er nede');
        });
        await tilgang(n, q.id, { catenda: nede });
        // Neste kontroll innenfor terskelen gir ikke et nytt varsel.
        await tilgang(n, q.id, { catenda: nede });
        expect(warn).toHaveBeenCalledOnce();
        expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({
          sted: 'Medlemslisten fra Catenda er utdatert',
          prosjekt_id: q.id,
        });
      } finally {
        vi.unstubAllEnvs();
        warn.mockRestore();
        error.mockRestore();
      }
    });

    it('en varselgrense som ikke er et positivt heltall, gir 503 i stedet for å slå av varselet (#2243)', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const { catenda } = catendaMed();
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv('AUTH_MEMBERSHIP_ALERT_AGE_SECONDS', '1h');
      try {
        expect(await nektet(tilgang(m, p.id, { catenda }))).toEqual({
          status: 503,
          error: 'ACCESS_UNAVAILABLE',
        });
      } finally {
        vi.unstubAllEnvs();
        error.mockRestore();
      }
    });
  });

  describe('kontraktsrollen', () => {
    async function kontrakt(p: Prosjekt, m: Medlem, team: Record<string, string[]>) {
      const { catenda } = catendaMed(team);
      const t = await tilgang(m, p.id, { catenda });
      return krevKontraktsrolle(kjoeretid.pool, catenda, t);
    }

    it('teamet er kontraktsteamet på avsenderens side', async () => {
      const p = await prosjekt();
      const te = await medlem(p);
      const bh = await medlem(p);
      const team = { [p.te[1]]: [te.subjekt], [p.bh[0]]: [bh.subjekt], [hex()]: [te.subjekt] };
      expect(await kontrakt(p, te, team)).toEqual({
        rolle: 'TE',
        teamId: p.te[1],
        kontraktsteam: { TE: new Set(p.te), BH: new Set(p.bh) },
      });
      expect(await kontrakt(p, bh, team)).toEqual({
        rolle: 'BH',
        teamId: p.bh[0],
        kontraktsteam: { TE: new Set(p.te), BH: new Set(p.bh) },
      });
    });

    it('med i to kontraktsteam på samme side gir siden og teamet null', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const team = { [p.te[0]]: [m.subjekt], [p.te[1]]: [m.subjekt] };
      expect(await kontrakt(p, m, team)).toEqual({
        rolle: 'TE',
        teamId: null,
        kontraktsteam: { TE: new Set(p.te), BH: new Set(p.bh) },
      });
    });

    it('subjektet fra Catenda sammenliknes i catendaId-formen', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const uuid = m.subjekt.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
      expect(catendaId(uuid.toUpperCase())).toBe(m.subjekt);
      expect(await kontrakt(p, m, { [p.bh[1]]: [uuid.toUpperCase()] })).toEqual({
        rolle: 'BH',
        teamId: p.bh[1],
        kontraktsteam: { TE: new Set(p.te), BH: new Set(p.bh) },
      });
    });

    it('med i team på begge sider gir 403', async () => {
      const p = await prosjekt();
      const m = await medlem(p);
      const team = { [p.te[0]]: [m.subjekt], [p.bh[0]]: [m.subjekt] };
      await expect(kontrakt(p, m, team)).rejects.toMatchObject({
        status: 403,
        kropp: { error: 'CONTRACT_ROLE_REQUIRED', message: UTEN_KONTRAKTSSIDE },
      });
    });

    it('uten kontraktsteam og med leserollen gir 403', async () => {
      const p = await prosjekt();
      const utenTeam = await medlem(p);
      const leser = await medlem(p, { leserolle: true });
      const team = { [p.te[0]]: [leser.subjekt], [hex()]: [utenTeam.subjekt] };
      for (const m of [utenTeam, leser])
        await expect(kontrakt(p, m, team)).rejects.toMatchObject({
          status: 403,
          kropp: { error: 'CONTRACT_ROLE_REQUIRED' },
        });
    });

    it('koe_api.teamtilhoerighet gir bare rader for et aktivt medlem med handlingsrett', async () => {
      const p = await prosjekt();
      const annet = await prosjekt();
      const medlemmer = {
        aktivt: await medlem(p),
        inaktivt: await medlem(p, { aktiv: false }),
        leserolle: await medlem(p, { leserolle: true }),
        annetProsjekt: await medlem(annet),
      };
      const rader: Record<string, number> = {};
      for (const [navn, m] of Object.entries(medlemmer)) {
        const svar = await kjoeretid.pool
          .request()
          .input('aktor', sql.UniqueIdentifier, m.bruker.id)
          .input('prosjekt', sql.NVarChar(4000), p.id)
          .execute('koe_api.teamtilhoerighet');
        rader[navn] = svar.recordset.length;
      }
      expect(rader).toEqual({ aktivt: 4, inaktivt: 0, leserolle: 0, annetProsjekt: 0 });
    });
  });
});
