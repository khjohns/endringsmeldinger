/**
 * En ny KOE som bestrider et utsagn i en endringsordre, gjennom den ekte serveren mot SQL Server (#3506).
 *
 * Kildene: totalentreprenøren bestrider i brevet med den første påberopelsen (EO-U55); et utsagn kan bare
 * bestrides av én KOE om gangen (EO-U49 punkt 38), og en ny endringsordre erstatter det bestridte utsagnet
 * (EO-U49 punkt 39, EO-U59 regel 1). Beløpene er eksempelet i #3506. En sak i et annet prosjekt avvises
 * som en som ikke finnes (RV-07). Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { opprettelse } from '../../kjerne/kommandoer/opprettelse.ts';
import { forhaandsvis, forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import { KLAR_OVER } from '../../kjerne/tester/brevsak.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import type { Journalrad } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { endringsordrekroppen, lesSakene, somByggherren } from './endringsordrekropp.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon } from './sqlserver_migrert.ts';
import {
  brevgrunnlagFor,
  kall,
  type KjorendeServer,
  lagOppsett,
  lastOppVedlegg,
  medLaastTekst,
  opprettKjernesak,
  type Oppsett,
  PAABEROPELSE,
  rydd,
  sendKommando,
  sendMedTekst,
  startServer,
  varselIDokument,
  varmOpp,
} from './testbase.ts';

const TITTEL = 'Posten i endringsordren';
type Data = Record<string, unknown>;

describe.skipIf(!SQLSERVER_TILKOBLING)('bestridelsen av en endringsordre (#3506)', () => {
  let o: Oppsett;
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  beforeAll(async () => {
    await varmOpp(o, server.url);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const post = (sti: string, bruker: Oppsett['te'], kropp: unknown) =>
    kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id, kropp });
  const journalen = async (sakId: string) => (await lesSakene(o, [sakId])).get(sakId)!.journal;

  /** Byggherren sender en endringsordre. Svaret har saken og ID-ene til postene og avslagene. */
  async function utsted(sakene: string[], mer: Data) {
    const kropp = await endringsordrekroppen(o, sakene, mer);
    const svar = await post('/api/kjerne/endringsordrer', o.bh, kropp);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const brevet = (await journalen(kropp.ny_sak_id)).at(-1)!;
    const utsagn = (brevet.data.utsagn as { id: string; art: string }[])
      .filter((u) => u.art !== 'endringsordre')
      .map((u) => u.id);
    return { eo: kropp.ny_sak_id, utsagn };
  }
  /** Endringsordren i #3506, med en post på 180 000 kr. */
  const medPosten = () =>
    utsted([], {
      poster: [
        {
          spor: 'vederlag',
          gjelder: [],
          omtale: 'Flyttingen av teknisk rom.',
          oppgjoersform: 'tilbud',
          beloep: 180_000,
        },
      ],
    });

  const bestridelse = (eo: string, utsagn: string[]): Data => ({
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'endring',
      underkategori: 'endringsordre',
      endringsordre: 'Endringsordren om teknisk rom',
    },
    bestrider: { endringsordre: eo, utsagn },
  });

  /** Brevet totalentreprenøren ser, med EO-saken og de andre sakene lest på forhånd. */
  async function brevet(sakId: string, krav: Data, journal: Journalrad[], andre: string[] = []) {
    const eo = (krav.bestrider as { endringsordre: string } | undefined)?.endringsordre;
    const lest = eo ? (await lesSakene(o, [eo])).get(eo)! : undefined;
    const saker = await lesSakene(o, andre);
    const g = await brevgrunnlagFor(o, sakId);
    const vist = forhaandsvis(
      krav,
      {
        sakId,
        aktoerId: o.te.id,
        part: 'TE',
        teamId: null,
        sakskode: { kode: g.kode, loepenummer: g.loepenummer },
        kontraktsforkortelse: g.kontraktsforkortelse,
        brevhode: g.brevhode,
        kontraktsfrister: [],
        tidspunkt: () => new Date(),
        nyId: randomUUID,
        endringsordren: lest && {
          sakId: eo!,
          sakskode: lest.sakskode!,
          journal: lest.journal,
          saker,
        },
      },
      journal,
      KJERNE
    );
    if (!vist.godtatt) throw new Error(JSON.stringify(vist.avvisning));
    return forhaandsvistBrev(vist.hendelser[0]!);
  }

  /** Kroppen som oppretter KOE-en med bestridelsen. Uten `vis` mangler brevet klienten så. */
  async function nyKoe(krav: Data, { andre = [] as string[], vis = true, mer = {} as Data } = {}) {
    const sakId = randomUUID();
    const ny = opprettelse({ type: 'opprett_sak', sakstittel: TITTEL }, 'TE');
    if (!ny.godtatt) throw new Error('Opprettelsen ble avvist.');
    const opprettet: Journalrad = {
      event_id: randomUUID(),
      sak_id: sakId,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: new Date().toISOString(),
      aktor_id: o.te.id,
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: ny.format,
      data: ny.data,
    };
    return {
      kommando_id: randomUUID(),
      ny_sak_id: sakId,
      tittel: TITTEL,
      paaberopelse: krav,
      ...(vis ? await brevet(sakId, krav, [opprettet], andre) : {}),
      ...mer,
    };
  }
  const opprett = (kropp: Data) => post('/api/kjerne/saker', o.te, kropp);

  const vederlagskrav = (bestrider: string): Data => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Flyttingen', oppgjoersform: 'tilbud', beloep: 300_000, bestrider },
      ],
    },
  });
  /** Totalentreprenøren krever 300 000 kr for posten i saken, som bare har bestridelsen. */
  async function krev(sakId: string, post: string) {
    const svar = await sendKommando(server.url, o, sakId, {
      versjon: 2,
      kommando: vederlagskrav(post),
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
  }

  /** Henvisningsradene i saken, med relasjonene basen har for dem. */
  async function henvisningene(sakId: string) {
    const rader = (await journalen(sakId)).filter((r) => r.event_type === 'henvisning_fra_sak');
    const relasjoner = await iTransaksjon(
      o.datalag.base.pool,
      somByggherren(o),
      async (r) =>
        (
          await r()
            .input('sak', sql.NVarChar(36), sakId)
            .query<Data>(`SELECT art, fra_sak_id FROM koe.sakrelasjon WHERE sak_id = @sak`)
        ).recordset
    );
    expect(relasjoner).toHaveLength(rader.length);
    expect(relasjoner).toEqual(
      expect.arrayContaining(rader.map((r) => ({ art: r.data.art, fra_sak_id: r.data.fra_sak })))
    );
    return rader.map((r) => r.data);
  }

  it('oppretter saken, skriver henvisningen med utsagnet i EO-saken, og en ny endringsordre kan erstatte posten', async () => {
    const { eo, utsagn } = await medPosten();
    const kropp = await nyKoe(bestridelse(eo, utsagn));
    const svar = await opprett(kropp);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const koe = kropp.ny_sak_id;
    const henvisning = {
      art: 'bestridt_i_krav_om_endringsordre',
      fra_sak: koe,
      fra_hendelse: svar.kropp.event_id,
      utsagn,
    };
    expect(await henvisningene(eo)).toEqual([henvisning]);
    // Et gjentak gir kvitteringen og skriver ikke en henvisning til (#418).
    expect((await opprett(kropp)).kropp).toEqual(svar.kropp);
    expect(await henvisningene(eo)).toEqual([henvisning]);

    await krev(koe, utsagn[0]!);
    const krav = utledJournal(await journalen(koe), KJERNE).spor.vederlag.gjeldendeKrav!;
    const ny = await utsted([koe], {
      poster: [
        {
          spor: 'vederlag',
          gjelder: [kravposterI(krav)[0]!.id],
          oppgjoersform: 'tilbud',
          beloep: 240_000,
        },
      ],
    });
    expect((await journalen(ny.eo)).at(-1)!.data.utsagn).toContainEqual(
      expect.objectContaining({ art: 'post', beloep: 240_000, erstatter: utsagn })
    );
    // Posten er gjort opp, så bare den nye kan bestrides (EO-U49 punkt 40).
    expect(await opprett(await nyKoe(bestridelse(eo, utsagn), { vis: false }))).toMatchObject({
      status: 400,
      kropp: { rule: 'UTSAGNET_ER_GJORT_OPP' },
    });
  });

  it('lagrer at endringsordren var uten pålegg, og byggherren må svare på om den neste pålegger en endring (EO-U87, #3699)', async () => {
    const svikt = await opprettKjernesak(o);
    const paaberopt = await sendKommando(server.url, o, svikt, {
      versjon: 1,
      kommando: {
        ...PAABEROPELSE,
        innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
      },
    });
    expect(paaberopt.status, JSON.stringify(paaberopt.kropp)).toBe(201);
    const posten = { spor: 'vederlag', gjelder: [], omtale: 'Ventingen.', oppgjoersform: 'tilbud' };
    const { eo, utsagn } = await utsted([svikt], {
      paalegger_endring: false,
      poster: [{ ...posten, beloep: 150_000 }],
    });
    const kropp = await nyKoe(bestridelse(eo, utsagn));
    expect((await opprett(kropp)).status).toBe(201);
    const koe = kropp.ny_sak_id;
    expect((await journalen(koe)).at(-1)!.data.utsagn).toContainEqual(
      expect.objectContaining({
        art: 'bestridelse_av_utsagn',
        endringsordre: eo,
        uten_paalegg: true,
      })
    );
    const utstedt = (k: unknown) => post('/api/kjerne/endringsordrer', o.bh, k);
    const ny = await endringsordrekroppen(o, [koe], {
      paalegger_endring: false,
      poster: [{ ...posten, beloep: 200_000 }],
    });
    const avvist = await utstedt({
      ...ny,
      kommando: { ...ny.kommando, paalegger_endring: undefined },
    });
    expect(avvist).toMatchObject({ status: 400, kropp: { rule: 'PAALEGGET_ER_IKKE_BESVART' } });
    const sendt = await utstedt({ ...ny, kommando_id: randomUUID() });
    expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
  });

  it('er det krevd noe for posten, kan en annen KOE ikke bestride den, og skriver ingenting (EO-U49 punkt 38, EO-U99)', async () => {
    const { eo, utsagn } = await medPosten();
    const foerste = await nyKoe(bestridelse(eo, utsagn));
    expect((await opprett(foerste)).status).toBe(201);
    await krev(foerste.ny_sak_id, utsagn[0]!);
    const foer = await journalen(eo);
    const kropp = await nyKoe(bestridelse(eo, utsagn), { vis: false });
    expect(await opprett(kropp)).toMatchObject({
      status: 400,
      kropp: { rule: 'UTSAGNET_ER_BESTRIDT' },
    });
    expect(await journalen(eo)).toEqual(foer);
    const ny = await kall(server.url, `/api/kjerne/saker/${kropp.ny_sak_id}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(ny.status).toBe(403);
  });

  it('kreves det noe for den samme posten i tre saker samtidig, lagres bare det ene kravet (EO-U49 punkt 38, EO-U99)', async () => {
    const { eo, utsagn } = await medPosten();
    const sakene: { id: string; kommando: Data }[] = [];
    for (let i = 0; i < 3; i++) {
      const andre = sakene.map((s) => s.id);
      const kropp = await nyKoe(bestridelse(eo, utsagn), { andre });
      expect((await opprett(kropp)).status).toBe(201);
      const kommando = await medLaastTekst(o, kropp.ny_sak_id, vederlagskrav(utsagn[0]!));
      sakene.push({ id: kropp.ny_sak_id, kommando });
    }
    expect(await henvisningene(eo)).toHaveLength(3);
    const svar = await Promise.all(
      sakene.map(({ id, kommando }) => sendMedTekst(server.url, o, id, { versjon: 2, kommando }))
    );
    expect(svar.map((s) => s.status).sort(), JSON.stringify(svar.map((s) => s.kropp))).toEqual([
      201, 400, 400,
    ]);
    for (const s of svar.filter((s) => s.status === 400))
      expect(s.kropp.rule).toBe('UTSAGNET_ER_BESTRIDT');
  });

  /** Venter til `n` forespørsler venter på en lås i basen. */
  const venter = (n: number) =>
    vi.waitFor(
      async () => {
        const { recordset } = await o.datalag.base.pool.request().query<{ n: number }>(
          `SELECT COUNT(*) AS n FROM sys.dm_tran_locks
            WHERE resource_database_id = DB_ID() AND request_status = N'WAIT'`
        );
        expect(recordset[0]!.n).toBe(n);
      },
      { timeout: 8000, interval: 25 }
    );

  it('har den ene saken alt fått nummeret sitt, venter bestridelsene på hverandre, og begge lagres (EO-U99)', async () => {
    const { eo, utsagn } = await medPosten();
    const sakId = await opprettKjernesak(o);
    const lastet = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: new TextEncoder().encode('%PDF-1.4\n%%EOF\n'),
      filnavn: 'brevet.pdf',
    });
    const { vedlegg_id: vedlegg } = lastet.kropp.vedlegg as { vedlegg_id: string };
    const dokumentet = await sendMedTekst(server.url, o, sakId, {
      versjon: 1,
      kommando: varselIDokument([vedlegg]),
    });
    expect(dokumentet.status, JSON.stringify(dokumentet.kropp)).toBe(201);
    const innlegg = await sendKommando(server.url, o, sakId, {
      versjon: 2,
      kommando: {
        type: 'innlegg',
        tittel: 'Teknisk rom',
        utdypning: 'Brevet gjelder teknisk rom.',
        gjelder: dokumentet.kropp.event_id,
      },
    });
    expect(innlegg.status, JSON.stringify(innlegg.kropp)).toBe(201);
    expect((await brevgrunnlagFor(o, sakId)).tildelt).toBe(true);

    const krav = bestridelse(eo, utsagn);
    const iSaken = { ...krav, ...(await brevet(sakId, krav, await journalen(sakId))) };
    const ny = await nyKoe(krav);
    let sendt: ReturnType<typeof opprett>[] = [];
    await iTransaksjon(o.datalag.base.pool, somByggherren(o), async (r) => {
      await r().input('sak_id', eo).execute('koe_api.laas_journalen');
      sendt = [sendMedTekst(server.url, o, sakId, { versjon: 3, kommando: iSaken }), opprett(ny)];
      await venter(2);
    });
    const svar = await Promise.all(sendt);
    expect(
      svar.map((s) => s.status),
      JSON.stringify(svar.map((s) => s.kropp))
    ).toEqual([201, 201]);
    expect(await henvisningene(eo)).toHaveLength(2);
  });

  it('en ny sak som bestrider en post, venter på godkjenningene i prosjektet, og en ny sak uten bestridelse gjør ikke det (GFK-U43)', async () => {
    const { eo, utsagn } = await medPosten();
    let sendt: ReturnType<typeof opprett> | undefined;
    await iTransaksjon(o.datalag.base.pool, somByggherren(o), async (r) => {
      await r().execute('koe_api.laas_godkjenningene');
      const uten = await opprett(await nyKoe({ ...PAABEROPELSE }));
      expect(uten.status, JSON.stringify(uten.kropp)).toBe(201);
      sendt = opprett(await nyKoe(bestridelse(eo, utsagn)));
      await venter(1);
      // Løpenumrene er ikke låst av den som venter, så de to låsene tas i fast rekkefølge.
      await brevgrunnlagFor(o, randomUUID());
      await venter(1);
    });
    const svar = (await sendt)!;
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
  });

  it('påberopelsen i en sak som alt er opprettet, kan bestride utsagnet', async () => {
    const { eo, utsagn } = await medPosten();
    const sakId = await opprettKjernesak(o);
    const krav = bestridelse(eo, utsagn);
    const kommando = { ...krav, ...(await brevet(sakId, krav, await journalen(sakId))) };
    const svar = await sendMedTekst(server.url, o, sakId, { versjon: 1, kommando });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(await henvisningene(eo)).toMatchObject([
      { fra_sak: sakId, fra_hendelse: svar.kropp.event_id, utsagn },
    ]);
  });

  it('et avslag i endringsordren bestrides med kravet i saken endringsordren omfatter', async () => {
    const omfattet = await opprettKjernesak(o);
    for (const [versjon, kommando] of [
      [1, PAABEROPELSE],
      [
        2,
        {
          type: 'krav',
          spor: 'vederlag',
          innhold: {
            kravposter: [{ beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 50_000 }],
          },
        },
      ],
    ] as [number, Data][]) {
      const svar = await sendKommando(server.url, o, omfattet, { versjon, kommando });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    }
    const krav = utledJournal(await journalen(omfattet), KJERNE).spor.vederlag.gjeldendeKrav!;
    const { eo, utsagn } = await utsted([omfattet], {
      avslag: [{ gjelder: kravposterI(krav)[0]!.id }],
    });
    const svar = await opprett(await nyKoe(bestridelse(eo, utsagn), { andre: [omfattet] }));
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(await henvisningene(eo)).toMatchObject([{ utsagn }]);
  });

  it('kommer KOE-en også fra en annen sak, får begge sakene hver sin henvisning (GR-U40 punkt 9)', async () => {
    const gammel = await opprettKjernesak(o);
    expect((await sendKommando(server.url, o, gammel, { versjon: 1 })).status).toBe(201);
    const { eo, utsagn } = await medPosten();
    const kropp = await nyKoe(bestridelse(eo, utsagn), { mer: { opprettet_fra_sak: gammel } });
    const svar = await opprett(kropp);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(await henvisningene(gammel)).toMatchObject([
      { art: 'ny_sak_opprettet', fra_sak: kropp.ny_sak_id },
    ]);
    expect(await henvisningene(eo)).toMatchObject([
      { art: 'bestridt_i_krav_om_endringsordre', fra_sak: kropp.ny_sak_id },
    ]);
  });

  it('en EO-sak i et annet prosjekt får samme svar som en som ikke finnes, fra begge inngangene (RV-07)', async () => {
    const fremmed = await opprettKjernesak(o, o.annetProsjekt);
    const sakId = await opprettKjernesak(o);
    const svarene = [];
    for (const eo of [fremmed, randomUUID()]) {
      const krav = bestridelse(eo, [randomUUID()]);
      svarene.push(
        await opprett(await nyKoe(krav, { vis: false })),
        await sendMedTekst(server.url, o, sakId, { versjon: 1, kommando: krav })
      );
    }
    for (const svar of svarene) {
      expect(svar.status).toBe(403);
      expect(svar.kropp).toEqual(svarene[0]!.kropp);
    }
    expect(await journalen(sakId)).toHaveLength(1);
  });

  it('en KOE-sak, eller saken selv, er ikke en endringsordre som kan bestrides', async () => {
    const koe = await opprettKjernesak(o);
    expect((await sendKommando(server.url, o, koe, { versjon: 1 })).status).toBe(201);
    const utenBrev = await opprettKjernesak(o);
    const sakId = await opprettKjernesak(o);
    for (const annen of [koe, utenBrev, sakId]) {
      const svar = await sendMedTekst(server.url, o, sakId, {
        versjon: 1,
        kommando: bestridelse(annen, [randomUUID()]),
      });
      expect(svar).toMatchObject({ status: 400, kropp: { rule: 'ENDRINGSORDREN_FINNES_IKKE' } });
    }
  });
});
