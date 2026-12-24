/**
 * Den lagrede lista over kontraktsteamene (`teamliste.ts`) mot SQL Server. Kilden er DL-U21, og
 * radene TL-01 til TL-23 står i
 * `docs/vedtaksregister/vurdering-naar-catenda-ikke-svarer-2026-12-23.md`. Tiden flyttes ved å
 * gjøre radene i basen eldre.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  catendaId,
  hindringForGodkjenner,
  krevKontraktsrolle,
  type Kontraktstilgang,
  type Prosjekttilgang,
} from '../autorisasjon.ts';
import { CatendaAvvisning, CatendaOppsettfeil, CatendaUtilgjengelig } from '../catenda.ts';
import {
  ELDSTE_LISTE_S,
  hentNesteTeamliste,
  startTeamhenting,
  teamtilhoerighet,
} from '../teamliste.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { settInn } from './sqlserver_migrert.ts';
import {
  glemTeamlista,
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  sendKommando,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';

const TIME = 3600;

describe.skipIf(!SQLSERVER_TILKOBLING)('lista over teamene', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  let sak: string;
  let teTeam: string;
  let bhTeam: string;
  let annetTeTeam: string;
  let catendaProsjekt: string;
  /** Det Catenda svarer for hvert team: subjektene, `null` når teamet ikke finnes, eller en feil. */
  let svar: Record<string, string[] | null | Error>;
  let nede: Error | null;
  let kallene: string[];
  let logg: string[];
  let foerSvar: () => Promise<void>;

  const catenda = {
    async medlemmer() {
      throw new Error('Medlemslisten er fersk og skal ikke hentes.');
    },
    async teammedlemmer(_prosjekt: string, teamId: string) {
      kallene.push(teamId);
      await foerSvar();
      if (nede) throw nede;
      const s = teamId in svar ? svar[teamId] : [];
      if (s instanceof Error) throw s;
      return s && new Set(s);
    },
  };
  const db = () => o.datalag.kjoeretid.pool;
  const eier = () => o.datalag.base.pool.request().input('p', o.prosjekt.id);
  const hent = () => hentNesteTeamliste(db(), catenda);
  /** Lar tiden gå, for lista og forsøket. */
  const etter = (sekunder: number) =>
    eier()
      .input('s', -sekunder)
      .batch(
        `UPDATE koe.teamliste SET hentet = DATEADD(second, @s, hentet);
         UPDATE koe.teamhenting SET forsoekt = DATEADD(second, @s, forsoekt);
         UPDATE koe.catenda_contract_teams SET created_at = DATEADD(second, @s, created_at);
         UPDATE koe.arbeidslease SET utloeper = DATEADD(second, @s, utloeper);`
      );
  /** Løsningen henter lista på nytt når det har gått fem minutter. */
  const femMinutterSenere = async () => {
    await etter(300);
    expect(await hent()).toBe(true);
  };
  const lesSaken = (bruker: Testbruker) =>
    kall(server.url, `/api/kjerne/saker/${sak}`, { bruker, prosjektId: o.prosjekt.id });
  const siden = (bruker: Testbruker): Promise<Kontraktstilgang> =>
    krevKontraktsrolle(db(), catenda, {
      prosjektId: o.prosjekt.id,
      aktor: bruker.id,
      rolle: 'member',
      oppsett: { catendaProsjekt, kontraktAktiv: true },
      medlemskap: { rolle: 'member', leserolle: false, subjekt: catendaId(bruker.subjekt)! },
    } satisfies Prosjekttilgang);
  /** Oppslaget for forfatteren av en topic. */
  const endelig = ({ id }: Pick<Testbruker, 'id'>) =>
    teamtilhoerighet(
      db(),
      catenda,
      id,
      { prosjekt: o.prosjekt.id, catendaProsjekt },
      { endelig: true }
    );
  /** Et medlem av prosjektet ingen har slått opp før. */
  const nyttMedlem = async (): Promise<Testbruker> => {
    const id = randomUUID();
    const subjekt = catendaId(randomUUID())!;
    const r = () => o.datalag.base.pool.request();
    await settInn(r, 'app_users', { id, name: 'Testbruker' });
    await settInn(r, 'app_project_memberships', {
      project_id: o.prosjekt.id,
      user_id: id,
      catenda_subject: subjekt,
      display_name: 'Testbruker',
      role: 'member',
      viewer_override: false,
      active: true,
    });
    return { ...o.utenTeam, id, subjekt };
  };
  const utfall = async (bruker: Testbruker) => {
    try {
      const { rolle, teamId } = await siden(bruker);
      return `${rolle} ${teamId === null ? 'uten team' : teamId}`;
    } catch (feil) {
      return (feil as { status?: number }).status ?? feil;
    }
  };

  beforeAll(async () => {
    o = await lagOppsett();
    catendaProsjekt = o.prosjekt.catendaProsjekt.toLowerCase();
    teTeam = catendaId(o.prosjekt.teTeam)!;
    bhTeam = catendaId(o.prosjekt.bhTeam)!;
    annetTeTeam = catendaId(randomUUID())!;
    await settInn(() => o.datalag.base.pool.request(), 'catenda_contract_teams', {
      internal_project_id: o.prosjekt.id,
      team_id: annetTeTeam,
      contract_role: 'TE',
    });
    // Det andre prosjektet har ingen kobling, så jobben bare har ett prosjekt å hente for.
    await eier().query(
      'UPDATE koe.catenda_project_configs SET is_active = 0 WHERE internal_project_id <> @p'
    );
    sak = await opprettKjernesak(o);
    server = await startServer(o, { catenda });
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  beforeEach(async () => {
    svar = {
      [teTeam]: [o.te.subjekt],
      [annetTeTeam]: [],
      [bhTeam]: [o.bh.subjekt],
    };
    nede = null;
    foerSvar = async () => {};
    logg = [];
    for (const nivaa of ['info', 'warn', 'error'] as const)
      vi.spyOn(console, nivaa).mockImplementation((linje: string) => void logg.push(linje));
    await o.datalag.base.pool.request().batch('DELETE koe.arbeidslease;');
    await glemTeamlista(o);
    kallene = [];
    await hent();
    expect([...kallene].sort()).toEqual([teTeam, annetTeTeam, bhTeam].sort());
    kallene = [];
    return () => vi.restoreAllMocks();
  });

  const stengt = { status: 503, error: 'CONTRACT_ACCESS_UNAVAILABLE' };
  const FOR_GAMMEL =
    'Løsningen har ikke fått svar fra Catenda på over 72 timer, og vet derfor ikke sikkert hvem som er med i teamene. Ingenting kan vises eller sendes før Catenda svarer igjen. Haster det å varsle, må du gjøre det på en annen måte.';

  describe('når Catenda ikke svarer', () => {
    it('TL-01: med en liste på 71 timer leser begge sider, og totalentreprenøren sender', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(71 * TIME);
      const egen = await opprettKjernesak(o);
      expect((await lesSaken(o.te)).kropp.part).toBe('TE');
      expect((await lesSaken(o.bh)).kropp.part).toBe('BH');
      expect((await sendKommando(server.url, o, egen, { versjon: 1 })).status).toBe(201);
    });

    it('TL-02: med en liste på over 72 timer kan ingen part lese eller sende, og teksten sier hvorfor', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(73 * TIME);
      for (const bruker of [o.te, o.bh]) {
        const lest = await lesSaken(bruker);
        expect({ status: lest.status, error: lest.kropp.error }).toEqual(stengt);
        expect(lest.kropp.message).toBe(FOR_GAMMEL);
      }
      const sendt = await sendKommando(server.url, o, sak, { versjon: 1 });
      expect({ status: sendt.status, error: sendt.kropp.error }).toEqual(stengt);
    });

    it('TL-02: grensen er 72 timer', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(ELDSTE_LISTE_S - 60);
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      await etter(60);
      expect(await utfall(o.te)).toBe(503);
    });

    it('en liste på over 72 timer hentes på nytt før det stenges', async () => {
      await etter(73 * TIME);
      expect((await lesSaken(o.te)).status).toBe(200);
      expect(kallene).toHaveLength(3);
    });

    it.each([
      ['TL-03: passordet er utløpt', new CatendaOppsettfeil('Catenda avviste tokenkallet')],
      [
        'TL-04: løsningen er fjernet fra prosjektet, og Catenda svarer 403',
        new CatendaAvvisning(403),
      ],
    ])('%s: den siste lista gjelder, og driften varsles', async (_navn, feil) => {
      nede = feil;
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      const varsel = logg.map((l) => JSON.parse(l)).filter((l) => l.nivaa === 'error');
      expect(varsel).toHaveLength(3);
      expect(varsel[0]).toMatchObject({
        sted: 'Medlemmene i et team kunne ikke hentes fra Catenda',
        prosjekt_id: o.prosjekt.id,
      });
      await etter(73 * TIME);
      expect(await utfall(o.te)).toBe(503);
    });

    it('TL-04: svarer Catenda 404 for alle teamene, er ingen av dem tomme', async () => {
      svar = { [teTeam]: null, [annetTeTeam]: null, [bhTeam]: null };
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      expect(await utfall(o.bh)).toBe(`BH ${bhTeam}`);
    });

    it('TL-12: en som ikke står i lista, får ikke tilgang, og teksten sier at Catenda ikke svarer', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(60);
      const lest = await lesSaken(o.utenTeam);
      expect({ status: lest.status, error: lest.kropp.error }).toEqual(stengt);
      expect(lest.kropp.message).toMatch(/^Catenda svarer ikke, og løsningen kan derfor ikke/);
    });

    it('TL-18: leserollen leser også når lista er eldre enn 72 timer', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(73 * TIME);
      expect((await lesSaken(o.leser)).status).toBe(200);
    });

    it('TL-20: i en inaktiv kontrakt kan saken fortsatt leses', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(TIME);
      await eier().query('UPDATE koe.projects SET is_active = 0 WHERE id = @p');
      try {
        expect((await lesSaken(o.te)).status).toBe(200);
      } finally {
        await eier().query('UPDATE koe.projects SET is_active = 1 WHERE id = @p');
      }
    });

    it('TL-17: kan bare medlemslisten ikke hentes, kan partene lese som ellers, og Catenda spørres ikke for hvert kall', async () => {
      let hentinger = 0;
      const egen = await startServer(o, {
        catenda: {
          ...catenda,
          async medlemmer() {
            hentinger++;
            throw new CatendaUtilgjengelig('Catenda svarte ikke');
          },
        },
      });
      await eier().query(
        'UPDATE koe.app_membership_sync SET synced_at = DATEADD(hour, -1, SYSUTCDATETIME()) WHERE project_id = @p'
      );
      try {
        for (let i = 0; i < 3; i++) {
          const lest = await kall(egen.url, `/api/kjerne/saker/${sak}`, {
            bruker: o.te,
            prosjektId: o.prosjekt.id,
          });
          expect(lest.status).toBe(200);
        }
        expect(hentinger).toBe(1);
      } finally {
        await eier().query(
          'UPDATE koe.app_membership_sync SET synced_at = SYSUTCDATETIME() WHERE project_id = @p'
        );
        await egen.stopp();
      }
    });

    it('driften varsles om alderen når jobben ikke har gått', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(2 * TIME);
      // Varselet skrives høyst én gang i timen, og en tidligere test kan ha skrevet det.
      const naa = Date.now() + 2 * TIME * 1000;
      vi.spyOn(Date, 'now').mockImplementation(() => naa);
      await utfall(o.te);
      await utfall(o.te);
      const varsler = logg.map((l) => JSON.parse(l)).filter((l) => /utdatert/.test(l.sted));
      expect(varsler).toHaveLength(1);
      expect(varsler[0]).toMatchObject({ nivaa: 'warn', prosjekt_id: o.prosjekt.id });
      expect(varsler[0].alder_sekunder).toBeGreaterThanOrEqual(2 * TIME);
    });
  });

  describe('når et team er endret i Catenda', () => {
    it('TL-05 og TL-06: en som er fjernet, har tilgang til lista er hentet på nytt, og ikke etter', async () => {
      svar[teTeam] = [];
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      nede = null;
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(403);
    });

    it('TL-07: en som er flyttet til byggherren, står hos totalentreprenøren til lista er hentet', async () => {
      svar = { [teTeam]: [], [annetTeTeam]: [], [bhTeam]: [o.bh.subjekt, o.te.subjekt] };
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`BH ${bhTeam}`);
    });

    it('TL-08: en som er flyttet til et annet team på samme side, står i det gamle til lista er hentet', async () => {
      svar[teTeam] = [];
      svar[annetTeTeam] = [o.te.subjekt];
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`TE ${annetTeTeam}`);
    });

    it('TL-09: en som står på begge sider, får ikke tilgang', async () => {
      svar[bhTeam] = [o.bh.subjekt, o.te.subjekt];
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(403);
    });

    it('TL-10: en som står i to team på samme side, har siden og ikke noe team', async () => {
      svar[annetTeTeam] = [o.te.subjekt];
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe('TE uten team');
    });

    it('TL-11 og TL-23: en som er lagt til, får tilgang med en gang, og beholder den når Catenda slutter å svare', async () => {
      expect(await utfall(o.utenTeam)).toBe(403);
      svar[teTeam] = [o.te.subjekt, o.utenTeam.subjekt];
      await etter(60);
      expect(await utfall(o.utenTeam)).toBe(`TE ${teTeam}`);
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(8 * 60);
      expect(await utfall(o.utenTeam)).toBe(`TE ${teTeam}`);
    });

    // Codex av #3416: bremsen gjaldt prosjektet, så hentingen for en annen stoppet oppslaget.
    it('TL-11: en som er lagt til rett etter en henting, får tilgang med en gang', async () => {
      const nyKollega = await nyttMedlem();
      svar[teTeam] = [o.te.subjekt, nyKollega.subjekt];
      expect(await utfall(nyKollega)).toBe(`TE ${teTeam}`);
    });

    it('TL-11: to forespørsler samtidig fra en som er lagt til rett etter en henting, får samme svar', async () => {
      const nyKollega = await nyttMedlem();
      svar[bhTeam] = [o.bh.subjekt, nyKollega.subjekt];
      let slipp!: () => void;
      const venter = new Promise<void>((ok) => (slipp = ok));
      foerSvar = () => venter;
      const foerste = utfall(nyKollega);
      await vi.waitFor(() => expect(kallene).toHaveLength(3));
      const andre = utfall(nyKollega);
      setTimeout(slipp, 200);
      expect([await foerste, await andre]).toEqual([`BH ${bhTeam}`, `BH ${bhTeam}`]);
      expect(kallene).toHaveLength(3);
    });

    it('TL-11: et endelig oppslag spør Catenda også når personen nettopp er slått opp', async () => {
      const forfatter = await nyttMedlem();
      expect(await utfall(forfatter)).toBe(403);
      svar[teTeam] = [o.te.subjekt, forfatter.subjekt];
      expect(await utfall(forfatter)).toBe(403);
      expect((await endelig(forfatter)).treff).toEqual([['TE', teTeam]]);
    });

    // Codex av #3416: det endelige utfallet for en topic kunne bygge på et svar fra før endringen.
    it('TL-11: en som er lagt til mens en henting pågår, får svaret fra en ny henting', async () => {
      const forfatter = await nyttMedlem();
      await etter(300);
      let slipp!: () => void;
      const venter = new Promise<void>((ok) => (slipp = ok));
      let startet = 0;
      const eldre = hentNesteTeamliste(db(), {
        async teammedlemmer(_prosjekt, teamId) {
          const foerEndringen = new Set(svar[teamId] as string[]);
          startet++;
          await venter;
          return foerEndringen;
        },
      });
      try {
        await vi.waitFor(() => expect(startet).toBe(3));
        svar[teTeam] = [o.te.subjekt, forfatter.subjekt];
        const oppslag = endelig(forfatter);
        const aapning = utfall(forfatter);
        // Begge oppslagene skal ha kommet til hentingen før den eldre blir ferdig.
        setTimeout(slipp, 500);
        expect((await oppslag).treff).toEqual([['TE', teTeam]]);
        expect(await aapning).toBe(`TE ${teTeam}`);
      } finally {
        slipp();
        await eldre;
      }
    });

    it('en som ikke står i et team, utløser ikke et oppslag for hvert kall', async () => {
      await etter(60);
      for (let i = 0; i < 4; i++) expect(await utfall(o.utenTeam)).toBe(403);
      expect(kallene).toHaveLength(3);
    });

    it('TL-14: svarer Catenda ikke for ett team, gjelder svaret for de andre straks, og lista er like gammel som det eldste svaret', async () => {
      svar[teTeam] = [];
      svar[bhTeam] = new CatendaUtilgjengelig('Catenda svarte ikke');
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(503);
      expect(await utfall(o.bh)).toBe(`BH ${bhTeam}`);
      await etter(ELDSTE_LISTE_S - 200);
      svar[teTeam] = [o.te.subjekt];
      await hent();
      expect(await utfall(o.te)).toBe(503);
    });

    it('TL-22: er teamet hos totalentreprenøren uten svar når personen er flyttet til byggherren, er det stengt til begge har svart', async () => {
      svar[teTeam] = new CatendaUtilgjengelig('Catenda svarte ikke');
      svar[bhTeam] = [o.bh.subjekt, o.te.subjekt];
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(403);
      svar[teTeam] = [];
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`BH ${bhTeam}`);
    });

    it('TL-15: et team Catenda ikke finner, er tomt når Catenda svarer for de andre', async () => {
      svar[teTeam] = null;
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(403);
      expect(await utfall(o.bh)).toBe(`BH ${bhTeam}`);
    });

    it('TL-15: et team Catenda ikke finner, er ikke tomt når et annet team ikke har svar', async () => {
      svar[teTeam] = null;
      svar[annetTeTeam] = new CatendaUtilgjengelig('Catenda svarte ikke');
      await femMinutterSenere();
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
    });

    it('TL-16: en som er ute av prosjektet i medlemslisten, får ikke tilgang', async () => {
      svar[teTeam] = [o.te.subjekt, o.utenTeam.subjekt];
      await femMinutterSenere();
      expect(await utfall(o.utenTeam)).toBe(`TE ${teTeam}`);
      const aktiv = (verdi: 0 | 1) =>
        eier()
          .input('u', o.utenTeam.id)
          .query(
            `UPDATE koe.app_project_memberships SET active = ${verdi} WHERE project_id = @p AND user_id = @u`
          );
      await aktiv(0);
      try {
        expect(await utfall(o.utenTeam)).toBe(403);
      } finally {
        await aktiv(1);
      }
    });

    it('TL-19: når koblingen endres, er det stengt til Catenda har svart for alle teamene', async () => {
      const koble = async (til: string) => {
        await eier()
          .input('c', til)
          .query(
            `UPDATE koe.catenda_contract_teams SET created_at = DATEADD(minute, -1, SYSUTCDATETIME()) WHERE internal_project_id = @p;
             UPDATE koe.catenda_project_configs SET catenda_project_id = @c WHERE internal_project_id = @p;
             UPDATE koe.app_project_memberships SET active = 1, deactivated_at = NULL, deaktivert_hentemerke = NULL WHERE project_id = @p;`
          );
        catendaProsjekt = til;
      };
      const gammelt = catendaProsjekt;
      await koble(randomUUID());
      try {
        svar[bhTeam] = new CatendaUtilgjengelig('Catenda svarte ikke');
        expect(await utfall(o.te)).toBe(503);
        svar[bhTeam] = [o.bh.subjekt];
        await etter(60);
        expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
      } finally {
        await koble(gammelt);
        await eier().query(
          `UPDATE koe.app_membership_sync SET catenda_project_id = (SELECT catenda_project_id FROM koe.catenda_project_configs WHERE internal_project_id = @p),
                  synced_at = SYSUTCDATETIME() WHERE project_id = @p`
        );
      }
    });
  });

  describe('godkjenneren', () => {
    const hindring = (bruker: Testbruker) =>
      hindringForGodkjenner(db(), catenda, bruker.id, o.prosjekt.id);

    it('TL-01: når Catenda ikke svarer, avgjør lista om godkjenneren er hos totalentreprenøren', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(71 * TIME);
      expect(await hindring(o.bh)).toBeNull();
      expect(await hindring(o.utenTeam)).toBeNull();
      expect(await hindring(o.te)).toBe('te_team');
    });

    it('TL-02: med en liste på over 72 timer kan ingen godkjenne', async () => {
      nede = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(73 * TIME);
      await expect(hindring(o.bh)).rejects.toMatchObject({ message: FOR_GAMMEL });
    });

    it('en som står hos totalentreprenøren, kan ikke godkjenne, heller ikke uten medlemskap i prosjektet', async () => {
      await eier().input('u', o.utenfor.id).input('s', catendaId(o.utenfor.subjekt)).query(`
          INSERT koe.app_identities (id, user_id, provider, issuer, subject)
          VALUES (NEWID(), @u, N'catenda', N'https://api.catenda.com', @s)`);
      expect(await hindring(o.utenfor)).toBeNull();
      svar[teTeam] = [o.te.subjekt, o.utenfor.subjekt];
      await femMinutterSenere();
      expect(await hindring(o.utenfor)).toBe('te_team');
    });

    // /code-review av #3416: uten svar for teamet vet ikke løsningen om godkjenneren er i det.
    it.each(['TE', 'BH'] as const)(
      'TL-12: et nytt %s-team Catenda aldri har svart for, stenger for godkjenneren bare når det er TE-teamet',
      async (side) => {
        const nytt = catendaId(randomUUID())!;
        svar[nytt] = new CatendaUtilgjengelig('Catenda svarte ikke');
        await etter(60);
        await settInn(() => o.datalag.base.pool.request(), 'catenda_contract_teams', {
          internal_project_id: o.prosjekt.id,
          team_id: nytt,
          contract_role: side,
        });
        try {
          for (const godkjenner of [o.utenTeam, o.bh])
            if (side === 'BH') expect(await hindring(godkjenner)).toBeNull();
            else
              await expect(hindring(godkjenner)).rejects.toMatchObject({
                message: expect.stringContaining('Catenda svarer ikke'),
              });
          expect(await hindring(o.te)).toBe('te_team');
          svar[nytt] = [o.utenTeam.subjekt];
          await femMinutterSenere();
          svar[nytt] = new CatendaUtilgjengelig('Catenda svarte ikke');
          await femMinutterSenere();
          expect(await hindring(o.utenTeam)).toBe(side === 'TE' ? 'te_team' : null);
        } finally {
          await eier()
            .input('t', nytt)
            .query(
              `DELETE koe.teammedlem WHERE prosjekt_id = @p AND team_id = @t;
               DELETE koe.teamliste WHERE prosjekt_id = @p AND team_id = @t;
               DELETE koe.catenda_contract_teams WHERE internal_project_id = @p AND team_id = @t;`
            );
        }
      }
    );
  });

  describe('hentingen', () => {
    it('hentes hvert femte minutt, og ikke oftere', async () => {
      await etter(240);
      expect(await hent()).toBe(false);
      await etter(60);
      expect(await hent()).toBe(true);
      expect(await hent()).toBe(false);
    });

    it('to instanser samtidig gir én henting', async () => {
      await etter(300);
      // Et annet objekt for Catenda deler ikke hentingen i prosessen, bare leasen i basen.
      let andre = 0;
      let slipp!: () => void;
      const venter = new Promise<void>((ok) => (slipp = ok));
      foerSvar = () => venter;
      const foerste = hent();
      await vi.waitFor(() => expect(kallene).toHaveLength(3));
      const annen = await hentNesteTeamliste(db(), {
        teammedlemmer: async () => (andre++, new Set<string>()),
      });
      slipp();
      expect([await foerste, annen, andre]).toEqual([true, false, 0]);
    });

    it('stopper en instans midt i hentingen, tar en annen over når leasen er ute', async () => {
      await etter(300);
      const ta = () =>
        db()
          .request()
          .input('intervall_sekunder', 290)
          .input('leasetid_sekunder', 120)
          .execute('koe_api.neste_teamliste');
      expect((await ta()).recordset).toHaveLength(1);
      expect(await hent()).toBe(false);
      await etter(121);
      expect(await hent()).toBe(true);
    });

    it('et team driften registrerer, hentes med en gang, og stenger ikke for de andre når det ikke svarer', async () => {
      const nytt = catendaId(randomUUID())!;
      svar[nytt] = new CatendaUtilgjengelig('Catenda svarte ikke');
      await etter(60);
      await settInn(() => o.datalag.base.pool.request(), 'catenda_contract_teams', {
        internal_project_id: o.prosjekt.id,
        team_id: nytt,
        contract_role: 'BH',
      });
      try {
        expect(await hent()).toBe(true);
        expect(kallene).toContain(nytt);
        expect(await hent()).toBe(false);
        expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
        expect(await utfall(o.bh)).toBe(`BH ${bhTeam}`);
      } finally {
        await eier()
          .input('t', nytt)
          .query(
            'DELETE koe.catenda_contract_teams WHERE internal_project_id = @p AND team_id = @t'
          );
      }
    });

    it('har jobben ikke gått, hentes lista før den gamle brukes', async () => {
      svar[teTeam] = [];
      await etter(TIME);
      expect(await utfall(o.te)).toBe(403);
    });

    it('en henting som begynte før en annen, og ble ferdig etter, henter på nytt og skriver ikke over den nyere', async () => {
      await etter(400);
      let slipp!: () => void;
      const venter = new Promise<void>((ok) => (slipp = ok));
      const treg = {
        n: 0,
        async teammedlemmer(_p: string, team: string) {
          // Det første svaret er fra før personen ble fjernet.
          const foerst = this.n++ < 3;
          if (foerst) await venter;
          return new Set(team === teTeam && foerst ? [o.te.subjekt] : []);
        },
      };
      const jobben = hentNesteTeamliste(db(), treg);
      await vi.waitFor(() => expect(treg.n).toBe(3));
      svar[teTeam] = [];
      // Oppslaget for personen går utenom jobben, som det gjør fra en annen instans.
      const m = async () =>
        Number((await db().request().execute('koe_api.hentemerke')).recordset[0].merke);
      const foer = await m();
      const lagret = await db()
        .request()
        .input('prosjekt', o.prosjekt.id)
        .input('catenda_prosjekt', sql.UniqueIdentifier, catendaProsjekt)
        .input('svar', JSON.stringify([{ team_id: teTeam, subjekter: [] }]))
        .input('hentet', sql.DateTime2(3), new Date(Date.now() - 1000))
        .input('hentemerke_foer', sql.BigInt, foer)
        .input('hentemerke_etter', sql.BigInt, await m())
        .input('feilet', false)
        .output('uavklart', sql.Bit)
        .output('lagt_til', sql.Int)
        .output('fjernet', sql.Int)
        .output('feilet_foer', sql.Bit)
        .execute('koe_api.lagre_teamliste');
      expect(lagret.output.fjernet).toBe(1);
      slipp();
      expect(await jobben).toBe(true);
      expect(treg.n).toBe(6);
      expect(await utfall(o.te)).toBe(403);
    });

    it('DL-U17 punkt 7: en eldre henting skriver ikke over en nyere', async () => {
      const merke = async () =>
        (await db().request().execute<{ hentet: Date; merke: string }>('koe_api.hentemerke'))
          .recordset[0];
      const [foer, slutt] = [await merke(), await merke()];
      svar[teTeam] = [];
      await femMinutterSenere();
      const gammel = await db()
        .request()
        .input('prosjekt', o.prosjekt.id)
        .input('catenda_prosjekt', sql.UniqueIdentifier, catendaProsjekt)
        .input('svar', JSON.stringify([{ team_id: teTeam, subjekter: [catendaId(o.te.subjekt)] }]))
        .input('hentet', sql.DateTime2(3), foer.hentet)
        .input('hentemerke_foer', sql.BigInt, foer.merke)
        .input('hentemerke_etter', sql.BigInt, slutt.merke)
        .input('feilet', false)
        .output('uavklart', sql.Bit)
        .output('lagt_til', sql.Int)
        .output('fjernet', sql.Int)
        .output('feilet_foer', sql.Bit)
        .execute('koe_api.lagre_teamliste');
      expect(gammel.output).toMatchObject({ uavklart: false, lagt_til: 0 });
      expect(await utfall(o.te)).toBe(403);
    });

    // Funnet i /simplify av #3416: prosjektet var forfalt med en gang, og løkka hentet på nytt uten pause.
    it('kan svaret ikke lagres, hentes lista ikke igjen før leasen er ute', async () => {
      await etter(300);
      const rettighet = (hva: string) =>
        o.datalag.base.pool
          .request()
          .batch(`${hva} EXECUTE ON koe_api.lagre_teamliste TO koe_runtime`);
      await rettighet('DENY');
      try {
        expect(await hent()).toBe(true);
        expect(kallene).toHaveLength(3);
        expect(logg.filter((l) => l.includes('Lista over teamene kunne ikke lagres'))).toHaveLength(
          1
        );
        expect(await hent()).toBe(false);
        expect(kallene).toHaveLength(3);
      } finally {
        await rettighet('GRANT');
      }
      await etter(121);
      expect(await hent()).toBe(true);
      expect(kallene).toHaveLength(6);
      expect(await utfall(o.te)).toBe(`TE ${teTeam}`);
    });

    it('logger bare endringer og feil', async () => {
      logg = [];
      await femMinutterSenere();
      expect(logg).toEqual([]);
      svar[teTeam] = [];
      await femMinutterSenere();
      expect(logg.map((l) => JSON.parse(l))).toEqual([
        expect.objectContaining({
          sted: 'Lista over teamene er endret',
          prosjekt_id: o.prosjekt.id,
          lagt_til: 0,
          fjernet: 1,
        }),
      ]);
    });

    it('løkka henter når tiden er inne, og stopper', async () => {
      await etter(300);
      const loekke = startTeamhenting({ datalag: db(), catenda }, 20);
      await vi.waitFor(() => expect(kallene).toHaveLength(3), { timeout: 5000 });
      await loekke.stopp();
      expect(kallene).toHaveLength(3);
    });
  });
});
