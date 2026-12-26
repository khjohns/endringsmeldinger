/**
 * Inngangene for godkjenneren (del 4 av #831) over HTTP mot en base bygget fra
 * migrasjonene. Forventningene har kilde i:
 * - GFK-U9: godkjenneren ser bare pakken der hen er godkjenneren, mens pakken er åpen,
 *   etterpå bare sin egen handling;
 * - GFK-U34 punkt 1 og 3: saksbehandleren velger én godkjenner, som er medlem av prosjektet;
 *   er godkjenneren ikke lenger medlem, avvises både godkjenningen og returen;
 * - kravene 20.10 i #831: en aktør i et team for totalentreprenøren avvises, en pakke som er
 *   lukket mens godkjenneren hadde den, vises som lukket og ikke som manglende tilgang, og
 *   driftsopplysningene i `cause` når ikke klienten;
 * - sikkerhetsinvariantene i CLAUDE.md: sesjon, CSRF, prosjektet i `X-Project-ID` og ukjente
 *   felt i kroppen avvises.
 */
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { transaksjon, type Kontekst } from '../datalag.ts';
import { lagPakke, registrerHandling } from '../godkjenning.ts';
import { GODKJENNERRUTER } from '../godkjenner.ts';
import type { Brevverdi } from '../fullmakt.ts';
import {
  gjoerKontraktenAktiv,
  gjoerKontraktenInaktiv,
  lesKontraktsstatus,
} from '../kontraktsstatus.ts';
import { opprettSesjon } from '../sesjon.ts';
import { tapSvaretNaarLagret } from './forbindelse.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  catendaFra,
  glemTeamlista,
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  sendKommando,
  somJobbkjoerer,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';
import { opprettKjoeretid, SQLSERVER_TILKOBLING } from './sqlserver.ts';

const EN: Brevverdi = { beloep: 300000, gulv: 300000 };
const TO: Brevverdi = { beloep: 2000000, gulv: 2000000 };
const sti = (pakke: string) => `/api/godkjenning/pakker/${pakke}`;
const handlinger = (pakke: string) => `${sti(pakke)}/handlinger`;

describe.skipIf(!SQLSERVER_TILKOBLING)('inngangene for godkjenneren mot testbasen', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  // Lederen er medlem av prosjektet og er godkjenneren i pakkene; de to andre er ikke valgt.
  let leder: Testbruker;
  let ikkeValgt: Testbruker;

  const eier = <T>(arbeid: Parameters<typeof iTransaksjon<T>>[2]) =>
    iTransaksjon(o.datalag.base.pool, null, arbeid);
  const somBh = (): Kontekst => ({
    aktor: o.bh.id,
    prosjekt: o.prosjekt.id,
    side: 'BH',
    team: catendaId(o.prosjekt.bhTeam)!,
  });

  async function medSesjon(navn: string): Promise<Testbruker> {
    const id = randomUUID();
    await eier((r) => settInn(r, 'app_users', { id, name: navn }));
    const ny = await opprettSesjon(o.datalag.kjoeretid.pool, id);
    return { id, subjekt: '', token: ny.token, csrf: ny.csrfToken };
  }

  const meldInn = (id: string) =>
    eier((r) =>
      settInn(r, 'app_project_memberships', {
        project_id: o.prosjekt.id,
        user_id: id,
        catenda_subject: catendaId(randomUUID()),
        display_name: 'Godkjenner',
        role: 'member',
        viewer_override: false,
        active: true,
      })
    );
  const endreMedlem = (id: string, setning: string) =>
    eier((r) =>
      r()
        .input('id', id)
        .query(`UPDATE koe.app_project_memberships SET ${setning} WHERE user_id = @id`)
    );

  /** En pakke fra saksbehandleren i en ny sak til godkjenneren hen har valgt. */
  async function nyPakke(verdi: Brevverdi, godkjennerId = leder.id): Promise<string> {
    const sakId = await opprettKjernesak(o);
    const pakkeId = randomUUID();
    await transaksjon(o.datalag.kjoeretid.pool, somBh(), (f) =>
      lagPakke(f, {
        pakkeId,
        sakId,
        forrigePakkeId: null,
        brev: { svar: [], tekst: 'Svaret som skal godkjennes' },
        fullmaktsgrunnlag: { beloep: verdi.beloep },
        verdi,
        godkjennerId,
      })
    );
    return pakkeId;
  }

  const les = (
    bruker: Testbruker | null,
    pakke: string,
    prosjektId: string | null = o.prosjekt.id
  ) => kall(server.url, sti(pakke), { bruker, prosjektId });
  const handle = (
    bruker: Testbruker,
    pakke: string,
    kropp: unknown,
    k: { prosjektId?: string; csrf?: string | null } = {}
  ) =>
    kall(server.url, handlinger(pakke), {
      bruker,
      prosjektId: k.prosjektId ?? o.prosjekt.id,
      kropp,
      ...('csrf' in k ? { csrf: k.csrf } : {}),
    });

  beforeAll(async () => {
    o = await lagOppsett();
    [leder, ikkeValgt] = [await medSesjon('Leder'), await medSesjon('Ikke valgt')];
    await meldInn(leder.id);
    server = await startServer(o);
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  it('GFK-U9: godkjenneren leser den åpne pakken uten side og team', async () => {
    const pakke = await nyPakke(TO);
    const svar = await les(leder, pakke);
    expect(svar.status).toBe(200);
    expect(svar.kropp).toMatchObject({
      status: 'aapen',
      pakke: {
        pakke_id: pakke,
        saksbehandler_id: o.bh.id,
        brev: { tekst: 'Svaret som skal godkjennes' },
        kjede: [{ steg: 1, godkjenner_id: leder.id }],
        handlinger: [],
        venter_paa_deg: true,
      },
    });
  });

  it('i en inaktiv kontrakt er pakken ikke tilgjengelig for godkjenneren, drift ser den, og den er åpen når kontrakten blir aktiv igjen (GFK-U9, DL-U17 punkt 10, DL-U20)', async () => {
    const drift = await opprettKjoeretid(o.datalag.base, { maks: 1, rolle: 'koe_driftsrolle' });
    const antall = async () =>
      (await lesKontraktsstatus(drift.pool, o.prosjekt.id)).svarTilGodkjenning;
    const listen = async () =>
      (
        (await kall(server.url, '/api/godkjenning/pakker', { bruker: leder, prosjektId: null }))
          .kropp.pakker as {
          pakke_id: string;
        }[]
      ).map((p) => p.pakke_id);
    try {
      const foer = await antall();
      const pakke = await nyPakke(EN);
      expect(await antall()).toBe(foer + 1);
      expect(await listen(), 'kontrollsak: pakken venter på lederen').toContain(pakke);
      await gjoerKontraktenInaktiv(drift.pool, o.prosjekt.id, {
        bekreftetSkriftligAv: ['TE', 'BH'],
      });
      expect(await antall()).toBe(foer + 1);
      expect(await listen()).not.toContain(pakke);
      expect((await les(leder, pakke)).status).toBe(403);
      expect((await handle(leder, pakke, { handling: 'godkjent' })).status).toBe(403);
      await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'BH' });
      expect((await les(leder, pakke)).kropp).toMatchObject({
        status: 'aapen',
        pakke: { handlinger: [] },
      });
      expect((await handle(leder, pakke, { handling: 'godkjent' })).status).toBe(200);
      expect(await antall()).toBe(foer);
    } finally {
      await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'BH' });
      await drift.slett();
    }
  });

  it('GFK-U9: en bruker som ikke er valgt, også saksbehandlerens team, får samme 404 som for en pakke som ikke finnes', async () => {
    const pakke = await nyPakke(TO);
    for (const [bruker, id] of [
      [ikkeValgt, pakke],
      [o.bh, pakke],
      [o.utenTeam, pakke],
      [leder, randomUUID()],
      [leder, 'ikke-en-uuid'],
    ] as const) {
      const svar = await les(bruker, id);
      expect(svar.status, bruker.id).toBe(404);
      expect(svar.kropp.error).toBe('PAKKE_FINNES_IKKE');
    }
    const post = await handle(ikkeValgt, pakke, { handling: 'godkjent' });
    expect(post.status).toBe(404);
  });

  it('prosjektgrensen: pakken finnes ikke i et annet prosjekt, og uten eller med ukjent X-Project-ID gir 403', async () => {
    const pakke = await nyPakke(TO);
    const annet = await les(leder, pakke, o.annetProsjekt.id);
    expect(annet.status).toBe(404);
    for (const prosjekt of [null, 'p-finnes-ikke']) {
      const svar = await les(leder, pakke, prosjekt);
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('FORBIDDEN');
    }
    const post = await handle(
      leder,
      pakke,
      { handling: 'godkjent' },
      { prosjektId: o.annetProsjekt.id }
    );
    expect(post.status).toBe(404);
  });

  it('uten sesjon gir 401, og en handling uten eller med feil CSRF-token gir 403', async () => {
    const pakke = await nyPakke(TO);
    expect((await les(null, pakke)).status).toBe(401);
    for (const csrf of [null, 'feil']) {
      const svar = await handle(leder, pakke, { handling: 'godkjent' }, { csrf });
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('CSRF validation failed');
    }
    expect((await les(leder, pakke)).kropp.pakke).toMatchObject({ handlinger: [] });
  });

  it('kroppen: ukjente felt, en annen handling enn godkjenning og retur, og en begrunnelse som ikke er tekst, gir 400', async () => {
    const pakke = await nyPakke(TO);
    for (const kropp of [
      { handling: 'godkjent', aktor_id: leder.id },
      { handling: 'trukket' },
      {},
      { handling: 'returnert', begrunnelse: 5 },
      { handling: 'returnert', begrunnelse: 'x'.repeat(4001) },
      [],
    ]) {
      const svar = await handle(leder, pakke, kropp);
      expect(svar.status, JSON.stringify(kropp).slice(0, 60)).toBe(400);
    }
    expect((await les(leder, pakke)).kropp.pakke).toMatchObject({ handlinger: [] });
  });

  it('GFK-U9: etter godkjenningen ser godkjenneren bare sin egen handling', async () => {
    const pakke = await nyPakke(TO);
    expect((await handle(leder, pakke, { handling: 'godkjent' })).status).toBe(200);
    const etter = await les(leder, pakke);
    expect(etter.status).toBe(200);
    expect(etter.kropp.status).toBe('lukket');
    expect(etter.kropp.pakke).toBeUndefined();
    expect(etter.kropp.egne_handlinger).toMatchObject([
      { handling: 'godkjent', steg: 1, aktor_id: leder.id },
    ]);
  });

  // Kilde: de forventede resultatene 1 og 2 i #3389.
  describe('et nytt forsøk når handlingen er lagret (#3389)', () => {
    const lagrede = (pakke: string) =>
      iTransaksjon(
        o.datalag.base.pool,
        { ...somBh(), side: 'BH', team: somBh().team! },
        async (r) =>
          (
            await r().input('id', pakke).query<{
              handling: string;
            }>('SELECT handling FROM koe.godkjenningshandling WHERE pakke_id = @id')
          ).recordset.map((h) => h.handling)
      );

    it.each([{ handling: 'godkjent' }, { handling: 'returnert', begrunnelse: 'Se på beløpet' }])(
      'går svaret på COMMIT tapt når handlingen er lagret, er utfallet usikkert, og det nye forsøket sier at den er lagret: $handling',
      async (kropp) => {
        const pakke = await nyPakke(TO);
        const tapt = tapSvaretNaarLagret(
          o.datalag.kjoeretid.pool,
          async () => (await lagrede(pakke)).length > 0
        );
        const foerste = await handle(leder, pakke, kropp);
        expect(tapt()).toBe(true);
        expect([foerste.status, foerste.kropp.error]).toEqual([503, 'UTFALL_USIKKERT']);
        const igjen = await handle(leder, pakke, kropp);
        expect([igjen.status, igjen.kropp]).toEqual([
          200,
          { success: true, handling: kropp.handling },
        ]);
        expect(await lagrede(pakke)).toEqual([kropp.handling]);
      }
    );

    it('to like forsøk samtidig lagrer handlingen én gang, og det som ventet på låsen, får vite at den er lagret', async () => {
      const pakke = await nyPakke(TO);
      const blokkerte = async () =>
        (
          await o.datalag.base.pool.request().query<{
            n: number;
          }>('SELECT COUNT(*) AS n FROM sys.dm_exec_requests WHERE blocking_session_id <> 0 AND database_id = DB_ID()')
        ).recordset[0]!.n;
      let ventende: ReturnType<typeof handle> | undefined;
      await transaksjon(
        o.datalag.kjoeretid.pool,
        { aktor: leder.id, prosjekt: o.prosjekt.id },
        async (f) => {
          await registrerHandling(f, pakke, 'godkjent');
          ventende = handle(leder, pakke, { handling: 'godkjent' });
          await vi.waitFor(async () => expect(await blokkerte()).toBe(1), { timeout: 8000 });
        }
      );
      const svar = await ventende!;
      expect([svar.status, svar.kropp]).toEqual([200, { success: true, handling: 'godkjent' }]);
      expect(await lagrede(pakke)).toEqual(['godkjent']);
    });

    it.each([
      { handling: 'returnert', begrunnelse: 'Se på beløpet' },
      { handling: 'godkjent', begrunnelse: 'En annen begrunnelse' },
    ])('en annen handling eller begrunnelse enn den lagrede avvises: %o', async (kropp) => {
      const pakke = await nyPakke(TO);
      expect((await handle(leder, pakke, { handling: 'godkjent' })).status).toBe(200);
      const svar = await handle(leder, pakke, kropp);
      expect([svar.status, svar.kropp.error]).toEqual([409, 'PAKKE_LUKKET']);
      expect(await lagrede(pakke)).toEqual(['godkjent']);
    });
  });

  it('GFK-U9: etter en retur ser den som returnerte, bare sin handling', async () => {
    const pakke = await nyPakke(TO);
    const retur = await handle(leder, pakke, {
      handling: 'returnert',
      begrunnelse: 'Se på beløpet',
    });
    expect(retur.status).toBe(200);
    expect((await les(leder, pakke)).kropp).toMatchObject({
      status: 'lukket',
      egne_handlinger: [{ handling: 'returnert', steg: 1, begrunnelse: 'Se på beløpet' }],
    });
  });

  it('kravet 20.10 i #831 punkt 2: trekker teamet pakken, ser godkjenneren den som lukket, ikke som manglende tilgang', async () => {
    const pakke = await nyPakke(TO);
    await transaksjon(o.datalag.kjoeretid.pool, somBh(), (f) =>
      registrerHandling(f, pakke, 'trukket')
    );
    expect((await les(leder, pakke)).kropp).toMatchObject({
      status: 'lukket',
      egne_handlinger: [],
    });
    expect((await handle(leder, pakke, { handling: 'godkjent' })).kropp.error).toBe('PAKKE_LUKKET');
  });

  it('GFK-U34 punkt 3: en godkjenner som ikke lenger er medlem, kan verken godkjenne eller returnere', async () => {
    const pakke = await nyPakke(TO);
    await endreMedlem(leder.id, 'active = 0');
    try {
      // Sesjonen slettes når det siste medlemskapet blir inaktivt (#1806), så godkjenneren logger inn igjen.
      const ny = await opprettSesjon(o.datalag.kjoeretid.pool, leder.id);
      const igjen = { ...leder, token: ny.token, csrf: ny.csrfToken };
      for (const handling of ['godkjent', 'returnert']) {
        const svar = await handle(igjen, pakke, { handling });
        expect(svar.status, handling).toBe(409);
        expect(svar.kropp).toEqual({
          success: false,
          error: 'IKKE_LENGER_MEDLEM',
          message:
            'Du er ikke lenger medlem av prosjektet, så teamet må trekke pakken og lage en ny.',
        });
      }
      leder = igjen;
    } finally {
      await endreMedlem(leder.id, 'active = 1');
    }
  });

  // Codex av #3416: bare partene gjorde medlemslisten fersk, så fjerningen ble ikke registrert.
  it.each([
    { catenda: 'svarer', status: 409, error: 'IKKE_LENGER_MEDLEM' },
    { catenda: 'svarer ikke', status: 200, error: undefined },
  ])(
    'DL-U17 punkt 6 og 8: er godkjenneren fjernet fra Catenda-prosjektet og listen for gammel, og Catenda $catenda, gir godkjenningen $status',
    async ({ catenda, status, error }) => {
      const pakke = await nyPakke(TO);
      const alder = (timer: number) =>
        eier((r) =>
          r()
            .input('p', o.prosjekt.id)
            .input('t', -timer)
            .query(
              'UPDATE koe.app_membership_sync SET synced_at = DATEADD(hour, @t, SYSUTCDATETIME()) WHERE project_id = @p'
            )
        );
      const aktive = (
        await eier((r) =>
          r().input('p', o.prosjekt.id).query<{
            user_id: string;
            catenda_subject: string;
          }>('SELECT user_id, catenda_subject FROM koe.app_project_memberships WHERE project_id = @p AND active = 1')
        )
      ).recordset;
      // Synkroniseringen løser hvert medlem med identiteten sin.
      await eier((r) =>
        r().input('p', o.prosjekt.id).input('leder', leder.id)
          .query(`INSERT koe.app_identities (id, user_id, provider, issuer, subject)
                  SELECT NEWID(), m.user_id, N'catenda', N'https://api.catenda.com', m.catenda_subject
                    FROM koe.app_project_memberships m
                   WHERE m.project_id = @p AND m.active = 1 AND m.user_id <> @leder
                     AND NOT EXISTS (SELECT 1 FROM koe.app_identities i WHERE i.user_id = m.user_id)`)
      );
      await alder(2);
      const egen = await startServer(o, {
        catenda: {
          ...catendaFra(o.teammedlemmer),
          async medlemmer() {
            if (catenda === 'svarer ikke') throw new Error('Catenda svarte ikke');
            return aktive
              .filter((m) => m.user_id.toLowerCase() !== leder.id.toLowerCase())
              .map((m) => ({ subjekt: m.catenda_subject, navn: 'Testbruker', rolle: 'member' }));
          },
        },
      });
      try {
        const svar = await kall(egen.url, `${sti(pakke)}/handlinger`, {
          bruker: leder,
          prosjektId: o.prosjekt.id,
          metode: 'POST',
          kropp: { handling: 'godkjent' },
        });
        expect([svar.status, svar.kropp.error]).toEqual([status, error]);
      } finally {
        await egen.stopp();
        for (const m of aktive) await endreMedlem(m.user_id, 'active = 1');
        await alder(0);
        const ny = await opprettSesjon(o.datalag.kjoeretid.pool, leder.id);
        leder = { ...leder, token: ny.token, csrf: ny.csrfToken };
      }
    }
  );

  it('kravet 20.10 i #831 punkt 1: en godkjenner i et team for totalentreprenøren avvises, og uten teamet kommer hen fram', async () => {
    const pakke = await nyPakke(EN, o.te.id);
    const svar = await les(o.te, pakke);
    expect(svar.status).toBe(403);
    expect(svar.kropp.message).toMatch(/team for totalentreprenøren/);
    const post = await handle(o.te, pakke, { handling: 'godkjent' });
    expect(post.status).toBe(403);
    // Kontrollsaken: samme bruker og pakke, men Catenda har ikke brukeren i TE-teamet.
    const utenTeam = await startServer(o, {
      catenda: catendaFra({ ...o.teammedlemmer, [o.prosjekt.teTeam]: [] }),
    });
    try {
      const kontroll = await kall(utenTeam.url, sti(pakke), {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
      });
      expect(kontroll.status).toBe(200);
      expect(kontroll.kropp.status).toBe('aapen');
    } finally {
      await utenTeam.stopp();
    }
  });

  it('kravet 20.10 i #831 punkt 1: listen over pakkene har ingen pakke i et prosjekt der aktøren er i et team for totalentreprenøren', async () => {
    const utenTeam = await startServer(o, {
      catenda: catendaFra({ ...o.teammedlemmer, [o.prosjekt.teTeam]: [] }),
    });
    try {
      const pakke = await nyPakke(EN, o.te.id);
      await glemTeamlista(o);
      const liste = (url: string) =>
        kall(url, '/api/godkjenning/pakker', { bruker: o.te, prosjektId: null }).then((s) =>
          (s.kropp.pakker as { pakke_id: string }[]).map((p) => p.pakke_id)
        );
      expect(await liste(server.url)).not.toContain(pakke);
      // Kontrollsaken: samme bruker og pakke, men Catenda har ikke brukeren i TE-teamet.
      await glemTeamlista(o);
      expect(await liste(utenTeam.url)).toContain(pakke);
    } finally {
      await utenTeam.stopp();
    }
  });

  // Kontrollen av rettingene i #3416: ett prosjekt stengte lista for alle prosjektene.
  it('DL-U21: kan løsningen ikke avgjøre tilgangen i ett prosjekt, mangler bare pakkene der, og svaret sier det', async () => {
    const pakke = await nyPakke(TO);
    const nytt = catendaId(randomUUID())!;
    const liste = async () => {
      const { status, kropp } = await kall(server.url, '/api/godkjenning/pakker', {
        bruker: leder,
        prosjektId: null,
      });
      const pakker = (kropp.pakker as { pakke_id: string }[]).map((p) => p.pakke_id);
      return { status, ufullstendig: kropp.ufullstendig, medPakken: pakker.includes(pakke) };
    };
    expect(await liste()).toEqual({ status: 200, ufullstendig: false, medPakken: true });
    await eier((r) =>
      settInn(r, 'catenda_contract_teams', {
        internal_project_id: o.prosjekt.id,
        team_id: nytt,
        contract_role: 'TE',
      })
    );
    const ubesvart = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        async teammedlemmer(prosjekt, team) {
          if (team === nytt) throw new Error('Catenda svarte ikke');
          return catendaFra(o.teammedlemmer).teammedlemmer(prosjekt, team);
        },
      },
    });
    try {
      const svar = await kall(ubesvart.url, '/api/godkjenning/pakker', {
        bruker: leder,
        prosjektId: null,
      });
      expect(svar.status).toBe(200);
      expect(svar.kropp).toMatchObject({ ufullstendig: true, pakker: [] });
    } finally {
      await ubesvart.stopp();
      await eier((r) =>
        r().input('t', nytt).query('DELETE koe.catenda_contract_teams WHERE team_id = @t')
      );
      await glemTeamlista(o);
    }
  });

  it('svarer ikke Catenda om teamet, gir godkjennerinngangen 503 for et medlem', async () => {
    const pakke = await nyPakke(TO);
    const nede = await startServer(o, {
      catenda: {
        medlemmer: () => Promise.reject(new Error('nede')),
        teammedlemmer: () => Promise.reject(new Error('nede')),
      },
    });
    try {
      const svar = await kall(nede.url, sti(pakke), { bruker: o.te, prosjektId: o.prosjekt.id });
      expect(svar.status).toBe(503);
    } finally {
      await nede.stopp();
    }
  });

  /**
   * TEs krav sendt som brev i saken, med leveringsoppdraget, og et sendt vedlegg og et utkast
   * lagt inn av eieren med TEs kontekst.
   */
  async function medBrevOgVedlegg(sakId: string) {
    const krav = await sendKommando(server.url, o, sakId, { versjon: 1 });
    if (krav.status !== 201) throw new Error(`Kravet ble avvist: ${JSON.stringify(krav.kropp)}`);
    const fil = Buffer.from('%PDF-1.4 vedlegg');
    const [bundet, utkast] = [randomUUID(), randomUUID()];
    const te = {
      aktor: o.te.id,
      prosjekt: o.prosjekt.id,
      side: 'TE',
      team: catendaId(o.prosjekt.teTeam)!,
    };
    let eventId = '';
    await iTransaksjon(o.datalag.base.pool, te, async (r) => {
      const h = await r().input('sak', sakId).query<{
        event_id: string;
      }>('SELECT o.event_id FROM koe.leveringsoppdrag o WHERE o.sak_id = @sak');
      eventId = h.recordset[0].event_id;
      for (const [id, binding] of [
        [bundet, eventId],
        [utkast, null],
      ] as const)
        await settInn(r, 'vedlegg', {
          vedlegg_id: id,
          prosjekt_id: o.prosjekt.id,
          sak_id: sakId,
          filnavn: `${id}.pdf`,
          stoerrelse: fil.length,
          innhold_sha256: createHash('sha256').update(fil).digest('hex'),
          innhold: fil,
          lastet_opp_av: o.te.id,
          lastet_opp_side: 'TE',
          lastet_opp_team: catendaId(o.prosjekt.teTeam)!,
          bundet_av_event_id: binding,
        });
    });
    return { bundet, utkast, eventId };
  }

  /** Saken pakken gjelder, lest som saksbehandleren. */
  const sakenTil = async (pakke: string) =>
    (
      await transaksjon(o.datalag.kjoeretid.pool, somBh(), (f) =>
        f()
          .input('p', pakke)
          .query<{ sak_id: string }>('SELECT sak_id FROM koe.godkjenningspakke WHERE pakke_id = @p')
      )
    ).recordset[0].sak_id;

  it('G1: godkjenneren leser saken, de sendte brevene og vedleggene, men ikke et vedleggsutkast', async () => {
    const pakke = await nyPakke(TO);
    const sakId = await sakenTil(pakke);
    const { bundet, utkast, eventId } = await medBrevOgVedlegg(sakId);

    // Kvitteringen for leveringen, lagt inn som kjøreveien (`koe_jobbkjoerer`) med en rett bare testen gir.
    const rett = (setning: string) => o.datalag.base.pool.request().query(setning);
    await rett('GRANT INSERT ON koe.leveringskvittering TO koe_jobbkjoerer');
    try {
      await somJobbkjoerer(
        o,
        `INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id)
         SELECT id, N'dokumentreferanse', prosjekt_id, N'ref', NEWID() FROM koe.leveringsoppdrag
          WHERE sak_id = @sak_id`,
        { sak_id: sakId }
      );
    } finally {
      await rett('REVOKE INSERT ON koe.leveringskvittering TO koe_jobbkjoerer');
    }
    const saken = await les(leder, `${pakke}/saken`);
    expect(saken.status).toBe(200);
    expect((saken.kropp.leveringsoppdrag as { levert: string | null }[])[0].levert).not.toBeNull();
    expect((saken.kropp.journal as unknown[]).length).toBeGreaterThan(0);
    expect((saken.kropp.leveringsoppdrag as { event_id: string }[]).map((x) => x.event_id)).toEqual(
      [eventId]
    );

    const vedlegg = await les(leder, `${pakke}/vedlegg`);
    expect((vedlegg.kropp.vedlegg as { vedlegg_id: string }[]).map((v) => v.vedlegg_id)).toEqual([
      bundet,
    ]);
    const fil = await fetch(`${server.url}${sti(pakke)}/vedlegg/${bundet}`, {
      headers: { Cookie: `__Host-koe_session=${leder.token}`, 'X-Project-ID': o.prosjekt.id },
    });
    expect(fil.status).toBe(200);
    expect((await les(leder, `${pakke}/vedlegg/${utkast}`)).status).toBe(404);

    const forBh = await fetch(`${server.url}/api/kjerne/saker/${sakId}/brev/${eventId}`, {
      headers: { Cookie: `__Host-koe_session=${o.bh.token}`, 'X-Project-ID': o.prosjekt.id },
    });
    expect(forBh.status).toBe(200);
    const brev = await fetch(`${server.url}${sti(pakke)}/brev/${eventId}`, {
      headers: { Cookie: `__Host-koe_session=${leder.token}`, 'X-Project-ID': o.prosjekt.id },
    });
    expect(brev.status).toBe(200);
    expect(brev.headers.get('content-type')).toBe('application/pdf');
  });

  // Kilde: arbeidsvalget 16.11 i #2026 (punkt 2) og GFK-U9: lesingen gir `levert` per vedlegg,
  // og godkjenneren i en åpen pakke i saken leser saken med de samme kvitteringene som brevet.
  it('G1: godkjenneren i en åpen pakke ser at vedlegget i et registrert brev er levert til topicen (#2028)', async () => {
    const pakke = await nyPakke(TO);
    const sakId = await sakenTil(pakke);
    expect((await sendKommando(server.url, o, sakId, { versjon: 1 })).status).toBe(201);
    const opplasting = await fetch(`${server.url}/api/kjerne/saker/${sakId}/vedlegg`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${o.te.token}`,
        'X-CSRF-Token': o.te.csrf,
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/octet-stream',
        'X-Filnavn': 'varsel.pdf',
      },
      body: Buffer.from('%PDF-1.4 varselet'),
    });
    expect(opplasting.status).toBe(201);
    const vedleggId = ((await opplasting.json()) as { vedlegg: { vedlegg_id: string } }).vedlegg
      .vedlegg_id;
    const varsel = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: 2,
        kommando_id: randomUUID(),
        kommando: {
          type: 'varsel',
          varsler: [{ hjemmel: '33.4' }],
          sendt: '2026-10-01',
          korrespondansetype: 'brev',
          sendemaate: 'post',
          beskrivelse: 'Brevet ble sendt utenfor løsningen.',
          dokumentasjon: [vedleggId],
        },
      },
    });
    expect(varsel.status, JSON.stringify(varsel.kropp)).toBe(201);
    const vedleggene = async () =>
      (
        (await les(leder, `${pakke}/saken`)).kropp.leveringsoppdrag as {
          vedlegg: { vedlegg_id: string; levert: string | null }[];
        }[]
      ).flatMap((x) => x.vedlegg);
    expect(await vedleggene()).toEqual([{ vedlegg_id: vedleggId, levert: null }]);

    // Kvitteringene, lagt inn som kjøreveien (`koe_jobbkjoerer`) med en rett bare testen gir.
    const rett = (setning: string) => o.datalag.base.pool.request().query(setning);
    await rett('GRANT INSERT ON koe.vedleggskvittering TO koe_jobbkjoerer');
    try {
      for (const [operasjon, forutsetning] of [
        ['dokument', null],
        ['dokumentreferanse', 'dokument'],
      ])
        await somJobbkjoerer(
          o,
          `INSERT koe.vedleggskvittering
             (vedlegg_id, operasjon, prosjekt_id, leveringsoppdrag_id, catenda_id, forsoek_id, forutsetning)
           SELECT TOP 1 @vedlegg, @operasjon, prosjekt_id, id, N'ref', NEWID(), @forutsetning
             FROM koe.leveringsoppdrag WHERE sak_id = @sak_id ORDER BY opprettet DESC`,
          { sak_id: sakId, vedlegg: vedleggId, operasjon, forutsetning }
        );
    } finally {
      await rett('REVOKE INSERT ON koe.vedleggskvittering TO koe_jobbkjoerer');
    }
    expect(await vedleggene()).toEqual([{ vedlegg_id: vedleggId, levert: expect.any(String) }]);
  });

  // Kilde: MM-U50 og arbeidsvalget 08.12 i #2765: godkjenneren i en åpen pakke i saken får den
  // lagrede PDF-en, med samme vilkår som leveringsoppdraget. Ikke valgt, og med en åpen
  // pakke bare i en annen sak, når godkjenneren den ikke.
  it('G1: godkjenneren i en åpen pakke får den lagrede PDF-en; ikke valgt, og med en åpen pakke bare i en annen sak, når den ikke brevdokumentet', async () => {
    const pakke = await nyPakke(TO);
    const sakId = await sakenTil(pakke);
    const { eventId } = await medBrevOgVedlegg(sakId);
    const lagret = Buffer.from('%PDF-1.7\nPDF-en som ble lastet opp til Catenda\n');
    const rett = (setning: string) => o.datalag.base.pool.request().query(setning);
    await rett('GRANT INSERT ON koe.brevdokument TO koe_jobbkjoerer');
    try {
      await somJobbkjoerer(
        o,
        `INSERT koe.brevdokument (leveringsoppdrag_id, prosjekt_id, pdf, pdf_sha256, forsoek_id)
         SELECT id, prosjekt_id, @pdf, LOWER(CONVERT(nvarchar(64), HASHBYTES('SHA2_256', @pdf), 2)), NEWID()
           FROM koe.leveringsoppdrag WHERE sak_id = @sak_id`,
        { sak_id: sakId, pdf: lagret }
      );
    } finally {
      await rett('REVOKE INSERT ON koe.brevdokument TO koe_jobbkjoerer');
    }
    const oppdragId = (
      (await les(leder, `${pakke}/saken`)).kropp.leveringsoppdrag as { id: string }[]
    )[0].id;
    const brevdokumentet = (aktor: string) =>
      transaksjon(o.datalag.kjoeretid.pool, { aktor, prosjekt: o.prosjekt.id }, (f) =>
        f()
          .input('leveringsoppdrag_id', oppdragId)
          .execute('koe_api.lagret_brevdokument')
          .then((svar) => svar.recordset.length)
      );

    const pdf = await fetch(`${server.url}${sti(pakke)}/brev/${eventId}`, {
      headers: { Cookie: `__Host-koe_session=${leder.token}`, 'X-Project-ID': o.prosjekt.id },
    });
    expect(pdf.status).toBe(200);
    expect(Buffer.compare(Buffer.from(await pdf.arrayBuffer()), lagret)).toBe(0);
    expect(await brevdokumentet(leder.id), 'kontrollsak: valgt, pakken er åpen').toBe(1);
    expect(await brevdokumentet(ikkeValgt.id)).toBe(0);
    // Lederen står også i en åpen pakke i en annen sak; den gir ikke denne sakens brevdokument.
    await nyPakke(TO);
    expect((await handle(leder, pakke, { handling: 'returnert' })).status).toBe(200);
    expect(await brevdokumentet(leder.id)).toBe(0);
  });

  // Kilde: LV-U16: den som leser saken, ser at leveringen er stanset; godkjenneren leser saken
  // gjennom pakken (GFK-U9).
  it('G1: godkjenneren ser at leveringen er stanset når leveringsjobben er parkert (#1046)', async () => {
    const pakke = await nyPakke(TO);
    const sakId = await sakenTil(pakke);
    const krav = await sendKommando(server.url, o, sakId, { versjon: 1 });
    expect(krav.status).toBe(201);
    const stanset = async () =>
      ((await les(leder, `${pakke}/saken`)).kropp.leveringsoppdrag as { stanset: boolean }[]).map(
        (x) => x.stanset
      );
    expect(await stanset()).toEqual([false]);
    await somJobbkjoerer(
      o,
      `UPDATE koe.jobb SET tilstand = N'parkert' WHERE sak_id = @sak_id AND jobbtype = N'levering'`,
      { sak_id: sakId }
    );
    expect(await stanset()).toEqual([true]);
  });

  it('G1: et brev eller vedlegg i en annen sak hentes ikke gjennom stien til pakken, også når godkjenneren er valgt der', async () => {
    const [pakkeA, pakkeB] = [await nyPakke(TO), await nyPakke(TO)];
    const { bundet, eventId } = await medBrevOgVedlegg(await sakenTil(pakkeB));
    const hent = (pakke: string, ressurs: string) =>
      fetch(`${server.url}${sti(pakke)}/${ressurs}`, {
        headers: { Cookie: `__Host-koe_session=${leder.token}`, 'X-Project-ID': o.prosjekt.id },
      }).then((r) => r.status);
    expect(await hent(pakkeA, `vedlegg/${bundet}`)).toBe(404);
    expect(await hent(pakkeA, `brev/${eventId}`)).toBe(404);
    // Kontrollsaken: gjennom pakken for saken der de ligger.
    expect(await hent(pakkeB, `vedlegg/${bundet}`)).toBe(200);
    expect(await hent(pakkeB, `brev/${eventId}`)).toBe(200);
  });

  it('G1: ikke valgt, og etter at pakken er lukket, når godkjenneren ikke saken', async () => {
    const pakke = await nyPakke(TO);
    for (const ressurs of ['saken', 'vedlegg', `brev/${randomUUID()}`])
      expect((await les(ikkeValgt, `${pakke}/${ressurs}`)).status, ressurs).toBe(404);
    expect((await handle(leder, pakke, { handling: 'returnert' })).status).toBe(200);
    for (const ressurs of ['saken', 'vedlegg'])
      expect((await les(leder, `${pakke}/${ressurs}`)).status, ressurs).toBe(404);
  });

  it('G2: listen har de åpne pakkene der aktøren er godkjenneren, på tvers av prosjektene, og ingen lukkede', async () => {
    const aapen = await nyPakke(TO);
    const lukket = await nyPakke(TO);
    expect((await handle(leder, lukket, { handling: 'returnert' })).status).toBe(200);
    const liste = async (bruker: Testbruker) => {
      const svar = await kall(server.url, '/api/godkjenning/pakker', { bruker, prosjektId: null });
      expect(svar.status).toBe(200);
      return svar.kropp.pakker as { pakke_id: string; venter_paa_deg: boolean }[];
    };
    const forLeder = await liste(leder);
    expect(forLeder.find((p) => p.pakke_id === aapen)).toMatchObject({
      pakke_id: aapen,
      prosjekt_id: o.prosjekt.id,
      sak_id: await sakenTil(aapen),
      steg: 1,
      venter_paa_deg: true,
    });
    expect(forLeder.map((p) => p.pakke_id)).not.toContain(lukket);
    expect(await liste(ikkeValgt)).toEqual([]);
    expect(await liste(o.bh)).toEqual([]);
  });

  it('kravet 20.10 i #831 punkt 1: et medlem med leserolle i et team for totalentreprenøren avvises også', async () => {
    const leser = randomUUID();
    const subjekt = randomUUID();
    await eier(async (r) => {
      await settInn(r, 'app_users', { id: leser, name: 'Leser' });
      await settInn(r, 'app_project_memberships', {
        project_id: o.prosjekt.id,
        user_id: leser,
        catenda_subject: catendaId(subjekt),
        display_name: 'Leser',
        role: 'member',
        viewer_override: false,
        active: true,
      });
    });
    const ny = await opprettSesjon(o.datalag.kjoeretid.pool, leser);
    const bruker = { id: leser, subjekt, token: ny.token, csrf: ny.csrfToken };
    o.teammedlemmer[o.prosjekt.teTeam].push(subjekt);
    await glemTeamlista(o);
    try {
      const pakke = await nyPakke(EN, leser);
      await endreMedlem(leser, 'viewer_override = 1');
      const svar = await les(bruker, pakke);
      expect(svar.status).toBe(403);
      expect(svar.kropp.message).toMatch(/team for totalentreprenøren/);
    } finally {
      o.teammedlemmer[o.prosjekt.teTeam].pop();
      await glemTeamlista(o);
    }
  });

  describe.each(GODKJENNERRUTER.map((r) => [`${r.metode} ${r.eksempel('<pakke>')}`, r] as const))(
    '%s',
    (_n, r) => {
      const sti = () => r.eksempel(randomUUID());
      const kropp = r.metode === 'GET' ? undefined : { handling: 'godkjent' };
      it('uten sesjon gir 401, og uten X-Project-ID 403', async () => {
        const uten = await kall(server.url, sti(), {
          bruker: null,
          prosjektId: o.prosjekt.id,
          kropp,
        });
        expect(uten.status).toBe(401);
        const utenProsjekt = await kall(server.url, sti(), {
          bruker: leder,
          prosjektId: null,
          kropp,
        });
        expect(utenProsjekt.status).toBe(403);
      });
      it('et medlem i et team for totalentreprenøren får 403', async () => {
        const svar = await kall(server.url, sti(), {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp,
        });
        expect(svar.status).toBe(403);
        expect(svar.kropp.message).toMatch(/team for totalentreprenøren/);
      });
    }
  );

  it.each(
    GODKJENNERRUTER.filter((r) => r.metode !== 'GET').map(
      (r) => [`${r.metode} ${r.eksempel('<pakke>')}`, r] as const
    )
  )('%s: uten eller med feil CSRF-token gir 403', async (_n, r) => {
    for (const csrf of [null, 'feil']) {
      const svar = await kall(server.url, r.eksempel(randomUUID()), {
        bruker: leder,
        prosjektId: o.prosjekt.id,
        kropp: { handling: 'godkjent' },
        csrf,
      });
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('CSRF validation failed');
    }
  });

  it.each(
    GODKJENNERRUTER.filter((r) => r.metode !== 'GET').map(
      (r) => [`${r.metode} ${r.eksempel('<pakke>')}`, r] as const
    )
  )('%s: et tall som endres når kroppen leses, gir 400 (OV-U58, #3508)', async (_n, r) => {
    const { rawJSON } = JSON as unknown as { rawJSON(tekst: string): unknown };
    const svar = await kall(server.url, r.eksempel(randomUUID()), {
      bruker: leder,
      prosjektId: o.prosjekt.id,
      kropp: { handling: 'godkjent', tall: rawJSON('100.000000000000001') },
      metode: r.metode,
    });
    expect(svar.status).toBe(400);
    expect(svar.kropp.message).toBe('Kroppen har et tall som ikke kan leses nøyaktig.');
  });
});
