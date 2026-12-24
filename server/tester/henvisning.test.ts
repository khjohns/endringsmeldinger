/**
 * Virkning på tvers av saker (#2998): handlingen i én sak skriver en henvisningsrad i saken
 * den rammer, i samme transaksjon, og relasjonsprojeksjonen `koe.sakrelasjon` bygges fra
 * journalen. Kildene er punkt 2–4 i anbefalingen 12.12 i #1423 og arbeidsvalget 15.12 der,
 * B-01 (a), tillegget 11.11 om låsingen, kravet 12.11 om prosjektgrensen (RV-07), EO-U49
 * punkt 7 og sikkerhetsinvariantene i CLAUDE.md. Kjørt som kjøretiden, gjennom
 * `skrivHendelse` i `server/kommandoer.ts`, i en base bygget fra `database/migrasjoner/`.
 * Kjernens lesing av raden står i `kjerne/tester/henvisning.test.ts`.
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Journalrad } from '../../kjerne/typer.ts';
import { sql, transaksjon, type Kontekst, type Pool } from '../datalag.ts';
import {
  InngaarAlleredeIEndringsordre,
  opprettSak,
  SakFinnesIkke,
  skrivHendelse,
  Versjonskonflikt,
  type Beroert,
  type Kommando,
  type Opprettelseskontekst,
  type Skriveutfall,
} from '../kommandoer.ts';
import { lesRelasjoner, type Oppdragsrad } from '../lager.ts';
import { sjekksum } from '../sjekksum.ts';
import { catendaBruker, opprettMigrertTestbase } from './sqlserver_migrert.ts';
import { feilnummer, opprettKjoeretid, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const CATENDA_PROSJEKT = '3f0c1a52-6d1b-4c57-9f0e-2a7d5b8c9e10';

const P1 = 'henvisning-p1';
const P2 = 'henvisning-p2';
const heks = () => randomBytes(16).toString('hex');
const TE1 = heks();
const BH1 = heks();
const TE_P2 = heks();
const ny = (): Kommando => ({ id: randomUUID(), sha256: heks() + heks() });
const SAK_OPPRETTET = { sakstittel: 'Henvisningen', sakstype: 'krav_om_endringsordre' };
const ART = 'inngaar_i_endringsordre' as const;

describe.skipIf(!SQLSERVER_TILKOBLING)('henvisningen fra en annen sak i SQL Server (#2998)', () => {
  let base: Testbase;
  let kjoeretid: { pool: Pool; slett(): Promise<void> };
  const b = { te: '', bh: '', p2: '' };
  let te: Opprettelseskontekst;
  let bh: Kontekst;
  let p2: Opprettelseskontekst;

  beforeAll(async () => {
    base = await opprettMigrertTestbase('henvisning');
    for (const navn of Object.keys(b) as (keyof typeof b)[])
      b[navn] = await catendaBruker(base.pool);
    const medlem = (p: string, u: string) =>
      `(N'${p}', '${u}', N'${heks()}', N'', N'member', 0, 1)`;
    await base.pool.request().batch(`
      INSERT koe.projects (id, name, organisasjon_id, is_active)
      VALUES (N'${P1}', N'P1', N'org', 1), (N'${P2}', N'P2', N'org', 1);
      INSERT koe.app_project_memberships
        (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
      VALUES ${[medlem(P1, b.te), medlem(P1, b.bh), medlem(P2, b.p2)].join(', ')};
      INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role)
      VALUES (N'${P1}', N'${TE1}', N'TE'), (N'${P1}', N'${BH1}', N'BH'), (N'${P2}', N'${TE_P2}', N'TE');
      INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active)
      VALUES (N'${P1}', NEWID(), NEWID(), NEWID(), 1), (N'${P2}', NEWID(), NEWID(), NEWID(), 1);`);
    kjoeretid = await opprettKjoeretid(base);
    const teamI = (p: string) =>
      p === P1
        ? { TE: new Set([TE1]), BH: new Set([BH1]) }
        : { TE: new Set([TE_P2]), BH: new Set<string>() };
    te = { aktor: b.te, prosjekt: P1, side: 'TE', team: TE1, kontraktsteam: teamI(P1) };
    bh = { aktor: b.bh, prosjekt: P1, side: 'BH', team: BH1 };
    p2 = { aktor: b.p2, prosjekt: P2, side: 'TE', team: TE_P2, kontraktsteam: teamI(P2) };
  }, 240_000);
  afterAll(async () => {
    try {
      await kjoeretid?.slett();
    } finally {
      await base?.slett();
    }
  }, 60_000);
  afterEach(() => vi.restoreAllMocks());

  function brev(g: { journal: Journalrad[]; tidspunkt: Date }, k: Kontekst, data = {}): Journalrad {
    const forrige = g.journal.at(-1)!;
    return {
      event_id: randomUUID(),
      sak_id: forrige.sak_id,
      event_type: 'dokument_registrert',
      versjon: forrige.versjon + 1,
      tidsstempel: g.tidspunkt.toISOString(),
      aktor_id: k.aktor,
      aktor_rolle: k.side!,
      aktor_team_id: k.team ?? null,
      refererer_til_event_id: null,
      format: 1,
      data: { prove: 'brev', ...data },
    };
  }

  function oppdragFor(rad: Journalrad): Oppdragsrad {
    // Triggeren legger inn jobben for kommentaren, som krever Catenda-prosjektet i målet.
    const maal = { catenda_project_id: CATENDA_PROSJEKT };
    const innhold = { mottaker: 'TE', event_id: rad.event_id, maal };
    return {
      id: randomUUID(),
      event_id: rad.event_id,
      dokumentnoekkel: `dok-${rad.event_id}`,
      innhold,
      innhold_sha256: sjekksum(innhold),
    };
  }

  /**
   * En sak med kode og løpenummer, i versjon 2. Med koden låser ikke skrivingen løpenumrene
   * for prosjektet, så to skrivinger i hver sin sak venter bare på journalene.
   */
  async function nySak(k: Opprettelseskontekst = te): Promise<string> {
    const { sak_id } = await opprettSak(kjoeretid.pool, k, ny(), {
      format: 1,
      data: SAK_OPPRETTET,
    });
    await skrivHendelse(kjoeretid.pool, k, sak_id, 1, ny(), (g) => {
      const rad = brev(g, k, { brevtekst: [] });
      return { skriv: true, rad, aapen: true, oppdrag: () => oppdragFor(rad) };
    });
    return sak_id;
  }

  /** Handlingen i `sakId`: ett brev der, og en henvisningsrad i hver berørt sak. */
  function handling(
    sakId: string,
    forventet: number,
    berorte: Beroert[],
    {
      kommando = ny(),
      k = bh,
      henvisninger = berorte.map((x) => ({ sakId: x.sakId, art: ART })),
    }: {
      kommando?: Kommando;
      k?: Kontekst;
      henvisninger?: { sakId: string; art: typeof ART }[];
    } = {}
  ) {
    return skrivHendelse(
      kjoeretid.pool,
      k,
      sakId,
      forventet,
      kommando,
      (g): Skriveutfall<never> => {
        const rad = brev(g, k);
        return { skriv: true, rad, aapen: true, oppdrag: () => oppdragFor(rad), henvisninger };
      },
      { berorte }
    );
  }

  /** Radene i saken, lest av eieren i konteksten. */
  function lagret(sakId: string, k: Kontekst = te) {
    return transaksjon(base.pool, k, async (f) => {
      const r = () => f().input('sak_id', sql.NVarChar(36), sakId);
      const hendelser = await r().query<{
        event_id: string;
        event_type: string;
        versjon: number;
        transaksjon: string;
        data: string;
      }>(
        `SELECT event_id, event_type, versjon, CAST(transaksjon AS nvarchar(20)) AS transaksjon, data
           FROM koe.hendelse WHERE sak_id = @sak_id ORDER BY versjon`
      );
      const oppdrag = await r().query(
        'SELECT event_id FROM koe.leveringsoppdrag WHERE sak_id = @sak_id'
      );
      const kode = await r().query(
        'SELECT kode, loepenummer FROM koe.sak_kode WHERE sak_id = @sak_id'
      );
      return { hendelser: hendelser.recordset, oppdrag: oppdrag.recordset, kode: kode.recordset };
    });
  }

  const relasjoner = (sakId: string, k: Kontekst = te) =>
    transaksjon(kjoeretid.pool, k, (f) => lesRelasjoner(f, sakId));

  describe('skrivingen (punkt 2 i anbefalingen 12.12)', () => {
    it('skriver henvisningsraden i samme transaksjon, øker versjonen i saken den rammer, uten kode, løpenummer og leveringsoppdrag', async () => {
      const eo = await nySak();
      const koe = await nySak();
      const foer = await lagret(koe);
      const utfall = await handling(eo, 2, [{ sakId: koe, forventet: 2 }]);
      if (utfall.skriv !== true) throw new Error('Forutsetning: handlingen er skrevet');

      const [iEo, iKoe] = [await lagret(eo), await lagret(koe)];
      const henvisning = iKoe.hendelser.at(-1)!;
      expect(henvisning).toMatchObject({ event_type: 'henvisning_fra_sak', versjon: 3 });
      expect(JSON.parse(henvisning.data)).toEqual({
        art: ART,
        fra_sak: eo,
        fra_hendelse: utfall.rad.event_id,
      });
      expect(henvisning.transaksjon).toBe(iEo.hendelser.at(-1)!.transaksjon);
      // Ingen levering og ingen ny kode: oppdraget og koden er de fra sakens første brev.
      expect(iKoe.oppdrag).toEqual(foer.oppdrag);
      expect(iKoe.kode).toEqual(foer.kode);
      expect(await relasjoner(koe)).toEqual([
        { eventId: henvisning.event_id, sakId: koe, art: ART, fraSakId: eo },
      ]);
    });

    it('et nytt forsøk med samme kommando skriver ingen ny henvisningsrad', async () => {
      const eo = await nySak();
      const koe = await nySak();
      const kommando = ny();
      await handling(eo, 2, [{ sakId: koe, forventet: 2 }], { kommando });
      const igjen = await handling(eo, 2, [{ sakId: koe, forventet: 2 }], { kommando });
      expect(igjen.skriv).toBe('gjentatt');
      expect((await lagret(koe)).hendelser.map((h) => h.versjon)).toEqual([1, 2, 3]);
    });

    it('versjonskonflikt i en berørt sak skriver ingenting i noen av sakene', async () => {
      const eo = await nySak();
      const koe = await nySak();
      const feil = await handling(eo, 2, [{ sakId: koe, forventet: 1 }]).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(Versjonskonflikt);
      expect((await lagret(eo)).hendelser).toHaveLength(2);
      expect((await lagret(koe)).hendelser).toHaveLength(2);
    });
  });

  describe('basen avviser en henvisningsrad som ikke hører til en handling (koe_api.skriv_hendelse)', () => {
    /**
     * Kaller prosedyren direkte som kjøretiden, i én transaksjon: først brevet i `fra` når
     * `medBrev`, så henvisningsraden i `sakId` med `data` og eventuelt oppdrag eller løpenummer.
     */
    async function direkte(
      sakId: string,
      fra: string,
      endring: {
        data?: (brevId: string) => Record<string, unknown>;
        medBrev?: boolean;
        oppdrag?: boolean;
        loepenummer?: number;
      } = {}
    ): Promise<number | undefined> {
      const tid = async (f: () => sql.Request) =>
        (await f().output('tidspunkt', sql.DateTime2(3)).execute('koe_api.skrivetidspunkt')).output
          .tidspunkt as Date;
      const versjon = async (f: () => sql.Request, id: string) =>
        (
          await f()
            .input('s', sql.NVarChar(36), id)
            .query<{ v: number }>('SELECT MAX(versjon) AS v FROM koe.hendelse WHERE sak_id = @s')
        ).recordset[0].v;
      const skriving = transaksjon(kjoeretid.pool, bh, async (f) => {
        // Uten brev viser raden til sakens siste rad, som er skrevet i en tidligere transaksjon.
        const brevId =
          endring.medBrev === false
            ? (
                await f().input('s', sql.NVarChar(36), fra).query<{
                  id: string;
                }>('SELECT TOP 1 event_id AS id FROM koe.hendelse WHERE sak_id = @s ORDER BY versjon DESC')
              ).recordset[0].id
            : randomUUID();
        if (endring.medBrev !== false) {
          const innhold = { event_id: brevId, maal: { catenda_project_id: CATENDA_PROSJEKT } };
          await f()
            .input('sak_id', sql.NVarChar(36), fra)
            .input('forventet_versjon', sql.Int, await versjon(f, fra))
            .input('event_id', sql.NVarChar(36), brevId)
            .input('event_type', sql.NVarChar(100), 'dokument_registrert')
            .input('tidsstempel', sql.DateTime2(3), await tid(f))
            .input('format', sql.Int, 1)
            .input('projeksjonsversjon', sql.Int, 1)
            .input('regelversjon', sql.Int, 1)
            .input('data', sql.NVarChar(sql.MAX), '{"prove":"brev"}')
            .input('oppdrag_id', sql.NVarChar(36), randomUUID())
            .input('dokumentnoekkel', sql.NVarChar(100), `dok-${brevId}`)
            .input('oppdrag', sql.NVarChar(sql.MAX), JSON.stringify(innhold))
            .input('oppdrag_sha256', sql.NVarChar(64), sjekksum(innhold))
            .input('kommando_id', sql.NVarChar(36), randomUUID())
            .input('kommando_sha256', sql.NVarChar(64), heks() + heks())
            .execute('koe_api.skriv_hendelse');
        }
        const id = randomUUID();
        const innhold = { event_id: id, maal: { catenda_project_id: CATENDA_PROSJEKT } };
        const data = endring.data?.(brevId) ?? { art: ART, fra_sak: fra, fra_hendelse: brevId };
        const r = f()
          .input('sak_id', sql.NVarChar(36), sakId)
          .input('forventet_versjon', sql.Int, await versjon(f, sakId))
          .input('event_id', sql.NVarChar(36), id)
          .input('event_type', sql.NVarChar(100), 'henvisning_fra_sak')
          .input('tidsstempel', sql.DateTime2(3), await tid(f))
          .input('format', sql.Int, 1)
          .input('projeksjonsversjon', sql.Int, 1)
          .input('regelversjon', sql.Int, 1)
          .input('data', sql.NVarChar(sql.MAX), JSON.stringify(data))
          .input('kommando_id', sql.NVarChar(36), randomUUID())
          .input('kommando_sha256', sql.NVarChar(64), heks() + heks());
        if (endring.oppdrag)
          r.input('oppdrag_id', sql.NVarChar(36), randomUUID())
            .input('dokumentnoekkel', sql.NVarChar(100), `dok-${id}`)
            .input('oppdrag', sql.NVarChar(sql.MAX), JSON.stringify(innhold))
            .input('oppdrag_sha256', sql.NVarChar(64), sjekksum(innhold));
        if (endring.loepenummer !== undefined) r.input('loepenummer', sql.Int, endring.loepenummer);
        await r.execute('koe_api.skriv_hendelse');
      });
      return skriving.then(
        () => undefined,
        (feil: unknown) => feilnummer(feil) ?? feilnummer((feil as Error).cause)
      );
    }

    it('kontrollsak: en henvisningsrad til brevet i samme transaksjon godtas', async () => {
      expect(await direkte(await nySak(), await nySak())).toBeUndefined();
    });

    it.each([
      [
        'med en rad fra en tidligere transaksjon i stedet for et brev i samme',
        { medBrev: false },
        51422,
      ],
      [
        'til en hendelse i en annen sak',
        { data: () => ({ art: ART, fra_sak: '', fra_hendelse: randomUUID() }) },
        51422,
      ],
      [
        'med arten i store bokstaver, som ikke er arten i koe.relasjonsart',
        {
          data: (id: string) => ({ art: 'INNGAAR_I_ENDRINGSORDRE', fra_sak: '', fra_hendelse: id }),
        },
        51422,
      ],
      [
        'med en art som ikke står i koe.relasjonsart',
        { data: (id: string) => ({ art: 'omfatter', fra_sak: '', fra_hendelse: id }) },
        51422,
      ],
      ['med leveringsoppdrag', { oppdrag: true }, 51422],
      ['med løpenummer', { loepenummer: 1 }, 51422],
    ] as const)('avvises %s', async (_hva, endring, nummer) => {
      const sak = await nySak();
      const fra = await nySak();
      const medFra =
        'data' in endring
          ? { ...endring, data: (id: string) => ({ ...endring.data(id), fra_sak: fra }) }
          : endring;
      expect(await direkte(sak, fra, medFra)).toBe(nummer);
      expect((await lagret(sak)).hendelser).toHaveLength(2);
    });

    it('avvises når den viser til saken den står i', async () => {
      const sak = await nySak();
      expect(await direkte(sak, sak)).toBe(51422);
    });
  });

  describe('samtidigheten (tillegget 11.11 i #1423, punkt 1)', () => {
    /**
     * Holder låsen på journalene til sakene til `slipp` kalles, så to handlinger som venter,
     * starter samtidig når den slippes.
     */
    async function holdJournalene(sakene: string[]) {
      let slipp!: () => void;
      const sluppet = new Promise<void>((ok) => (slipp = ok));
      let laast!: () => void;
      const erLaast = new Promise<void>((ok) => (laast = ok));
      const holder = transaksjon(base.pool, te, async (f) => {
        for (const s of sakene)
          await f()
            .input('s', sql.NVarChar(36), s)
            .query('SELECT versjon FROM koe.hendelse WITH (UPDLOCK, HOLDLOCK) WHERE sak_id = @s');
        laast();
        await sluppet;
      });
      await erLaast;
      return { slipp: async () => (slipp(), await holder) };
    }

    it('to handlinger som berører de samme to sakene i motsatt rekkefølge, gir én skriving og én versjonskonflikt uten vranglås', async () => {
      const advarsel = vi.spyOn(console, 'warn').mockImplementation(() => {});
      for (let runde = 0; runde < 3; runde++) {
        const [a, c] = [await nySak(), await nySak()];
        const laas = await holdJournalene([a, c]);
        const begge = Promise.allSettled([
          handling(a, 2, [{ sakId: c, forventet: 2 }]),
          handling(c, 2, [{ sakId: a, forventet: 2 }]),
        ]);
        // Begge venter på låsen før den slippes.
        await new Promise((ok) => setTimeout(ok, 300));
        await laas.slipp();
        const utfall = await begge;
        const skrevet = utfall.filter((u) => u.status === 'fulfilled');
        const avvist = utfall.flatMap((u) => (u.status === 'rejected' ? [u.reason] : []));
        expect(skrevet).toHaveLength(1);
        expect(avvist).toHaveLength(1);
        expect(avvist[0]).toBeInstanceOf(Versjonskonflikt);
        const sum = (await lagret(a)).hendelser.length + (await lagret(c)).hendelser.length;
        expect(sum).toBe(6);
      }
      const meldinger = advarsel.mock.calls.map((c) => c.map(String).join(' ')).join('\n');
      expect(meldinger).not.toContain('vranglåsoffer');
    }, 60_000);
  });

  describe('projeksjonen (punkt 3 i anbefalingen 12.12, B-01 (a))', () => {
    it('er lik det koe.sakrelasjon_fra_journalen leser av journalen', async () => {
      await handling(await nySak(), 2, [{ sakId: await nySak(), forventet: 2 }]);
      const [tabellen, journalen] = await transaksjon(base.pool, te, async (f) => {
        const les = async (kilde: string) =>
          (
            await f().query(
              `SELECT event_id, sak_id, prosjekt_id, art, fra_sak_id FROM ${kilde} ORDER BY event_id`
            )
          ).recordset;
        return [await les('koe.sakrelasjon'), await les('koe.sakrelasjon_fra_journalen')];
      });
      expect(tabellen.length).toBeGreaterThan(0);
      expect(tabellen).toEqual(journalen);
    });

    it('den unike skranken avviser at en sak inngår i en endringsordre nummer to, også når versjonen stemmer (EO-U49 punkt 7)', async () => {
      const [eo1, eo2, koe] = [await nySak(), await nySak(), await nySak()];
      await handling(eo1, 2, [{ sakId: koe, forventet: 2 }]);
      const feil = await handling(eo2, 2, [{ sakId: koe, forventet: 3 }]).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(InngaarAlleredeIEndringsordre);
      // Brevet i den andre saken er rullet tilbake med henvisningen.
      expect((await lagret(eo2)).hendelser).toHaveLength(2);
      expect((await lagret(koe)).hendelser).toHaveLength(3);
      expect((await relasjoner(koe)).map((r) => r.fraSakId)).toEqual([eo1]);
    });
  });

  describe('prosjektgrensen (RV-07, kravet 12.11 i #1423)', () => {
    it('en berørt sak i et annet prosjekt gir avvisning, og ingenting skrives', async () => {
      const eo = await nySak();
      const annen = await nySak(p2);
      const feil = await handling(eo, 2, [{ sakId: annen, forventet: 2 }]).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(SakFinnesIkke);
      expect((await lagret(eo)).hendelser).toHaveLength(2);
      expect((await lagret(annen, p2)).hendelser).toHaveLength(2);
    });

    it('relasjonene leses ikke fra et annet prosjekt, og kontrollsaken i prosjektet gir raden', async () => {
      const eo = await nySak();
      const koe = await nySak();
      await handling(eo, 2, [{ sakId: koe, forventet: 2 }]);
      expect(await relasjoner(koe)).toHaveLength(1);
      expect(await relasjoner(eo)).toHaveLength(1);
      expect(await relasjoner(koe, p2)).toEqual([]);
      expect(await relasjoner(eo, p2)).toEqual([]);
    });
  });
});
