/**
 * Drift gjør en kontrakt inaktiv og aktiv igjen, og partene leser den så lenge (#3233), over HTTP
 * og mot SQL Server. Forventningene står i DL-U17 punkt 1 og 7–10, DL-U20 og MM-U47 E7: medlemmene
 * leser, ingen sender noe annet enn et innlegg, og brevene som alt er sendt, leveres.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { RUTER } from '../app.ts';
import {
  gjoerKontraktenAktiv,
  gjoerKontraktenInaktiv,
  lesKontraktsstatus,
  VilkaaretMangler,
} from '../kontraktsstatus.ts';
import { erSaksrute, erUtenSak } from '../rutetyper.ts';
import { sha256 } from '../sjekksum.ts';
import { feilFraBasen } from './forbindelse.ts';
import { avvisning, iTransaksjon } from './sqlserver_migrert.ts';
import { opprettKjoeretid, SQLSERVER_TILKOBLING, type Pool } from './sqlserver.ts';
import {
  kall,
  lagOppsett,
  lastOppVedlegg,
  medLaastTekst,
  opprettKjernesak,
  PAABEROPELSE,
  rydd,
  sendMedTekst,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Svar,
} from './testbase.ts';

const INGEN_RETT = 229;
const PDF = new TextEncoder().encode('%PDF-1.7\nTestinnhold\n');
const BEGGE = { bekreftetSkriftligAv: ['TE', 'BH'] } as const;

describe('statusbyttet som blir vranglåsoffer', () => {
  const poolSomFeiler = (nummer: number, ganger: number) => {
    let kall = 0;
    const foresp = {
      input: () => foresp,
      execute: async () => {
        if (++kall <= ganger) throw feilFraBasen(nummer);
        return { recordset: [{ endret: true }] };
      },
    };
    return { pool: { request: () => foresp } as unknown as Pool, antall: () => kall };
  };

  it('prøves på nytt, høyst tre ganger i alt, og en annen feil prøves ikke', async () => {
    const to = poolSomFeiler(1205, 2);
    expect(await gjoerKontraktenInaktiv(to.pool, 'p', BEGGE)).toBe(true);
    const tre = poolSomFeiler(1205, 3);
    expect(await avvisning(gjoerKontraktenInaktiv(tre.pool, 'p', BEGGE))).toBe(1205);
    expect(tre.antall()).toBe(3);
    const annen = poolSomFeiler(52073, 1);
    expect(await avvisning(gjoerKontraktenInaktiv(annen.pool, 'p', BEGGE))).toBe(52073);
    expect(annen.antall()).toBe(1);
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)('en inaktiv kontrakt', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  let drift: { pool: Pool; slett(): Promise<void> };
  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
    drift = await opprettKjoeretid(o.datalag.base, { maks: 2, rolle: 'koe_driftsrolle' });
  }, 240_000);
  afterEach(() => gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'TE' }));
  afterAll(async () => {
    await drift?.slett();
    await server?.stopp();
    if (o) await rydd(o);
  });

  const inaktiv = () => gjoerKontraktenInaktiv(drift.pool, o.prosjekt.id, BEGGE);
  const hent = (sti: string, bruker = o.te) =>
    kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id });
  const post = (sti: string, kropp: unknown, bruker = o.te) =>
    kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id, kropp });
  const send = async (sakId: string, kommando: Record<string, unknown>, versjon: number) =>
    sendMedTekst(server.url, o, sakId, {
      versjon,
      kommando: await medLaastTekst(o, sakId, kommando),
    });
  /** En sak med påberopelsen sendt, og ID-en til brevet. */
  async function sakMedBrev() {
    const sakId = await opprettKjernesak(o);
    const svar = await send(sakId, PAABEROPELSE, 1);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    return { sakId, brevId: svar.kropp.event_id as string };
  }
  const innlegget = (gjelder: string) => ({
    type: 'innlegg',
    gjelder,
    tittel: 'Varselet kom i tide',
    utdypning: 'Vi viser til møtereferatet.',
  });

  it('medlemmene leser saken, brevet, listene og prosjektet, som står som inaktivt (DL-U17 punkt 10)', async () => {
    const { sakId, brevId } = await sakMedBrev();
    expect(await inaktiv()).toBe(true);
    for (const bruker of [o.te, o.bh, o.leser]) {
      const saken = await hent(`/api/kjerne/saker/${sakId}`, bruker);
      expect(saken.status).toBe(200);
      expect(saken.kropp).toMatchObject({ kontrakt_aktiv: false, versjon: 2 });
      expect((await hent(`/api/projects/${o.prosjekt.id}/saker`, bruker)).status).toBe(200);
    }
    expect((await hent(`/api/kjerne/saker/${sakId}/brev/${brevId}`)).status).toBe(200);
    expect((await hent(`/api/projects/${o.prosjekt.id}`)).kropp).toMatchObject({
      is_active: false,
    });
  });

  it('den som ikke er med i et kontraktsteam eller prosjektet, leser fortsatt ingenting (DL-U17 punkt 1)', async () => {
    const { sakId } = await sakMedBrev();
    await inaktiv();
    for (const bruker of [o.utenTeam, o.utenfor])
      expect((await hent(`/api/kjerne/saker/${sakId}`, bruker)).status).toBe(403);
  });

  it('et brev avvises uten at noe lagres, og innlegget sendes av begge parter (MM-U47 E7)', async () => {
    const { sakId, brevId } = await sakMedBrev();
    await inaktiv();
    for (const kommando of [
      { ...PAABEROPELSE, varsler: ['paaberopelsen'] },
      { type: 'trekk', spor: 'forhold' },
    ])
      expect(await send(sakId, kommando, 2)).toMatchObject({
        status: 409,
        kropp: { error: 'KONTRAKT_INAKTIV' },
      });
    const te = await send(sakId, innlegget(brevId), 2);
    expect(te.status, JSON.stringify(te.kropp)).toBe(201);
    const bh = await post(
      `/api/kjerne/saker/${sakId}/kommandoer`,
      {
        kommando_id: randomUUID(),
        expected_version: 3,
        kommando: await medLaastTekst(o, sakId, innlegget(brevId), undefined, 'BH'),
      },
      o.bh
    );
    expect(bh.status, JSON.stringify(bh.kropp)).toBe(201);
  });

  it('et gjentak av et brev som ble sendt før kontrakten ble inaktiv, får kvitteringen (#418)', async () => {
    const sakId = await opprettKjernesak(o);
    const kropp = {
      kommando_id: randomUUID(),
      expected_version: 1,
      kommando: await medLaastTekst(o, sakId, PAABEROPELSE),
    };
    const sti = `/api/kjerne/saker/${sakId}/kommandoer`;
    const foerste = await post(sti, kropp);
    expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
    await inaktiv();
    expect(await post(sti, kropp)).toMatchObject({
      status: 201,
      kropp: { event_id: foerste.kropp.event_id },
    });
  });

  it('en ny sak avvises', async () => {
    await inaktiv();
    const nySak = await post('/api/kjerne/saker', {
      kommando_id: randomUUID(),
      kommando: { type: 'opprett_sak', sakstittel: 'Ny' },
    });
    expect(nySak).toMatchObject({ status: 409, kropp: { error: 'KONTRAKT_INAKTIV' } });
  });

  it('et vedlegg til en ny sak avvises, og innlegget kan ha vedlegg (DL-U17 punkt 10, MM-U47 E7)', async () => {
    const { sakId, brevId } = await sakMedBrev();
    await inaktiv();
    const utenSak = await fetch(`${server.url}/api/kjerne/vedlegg`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${o.te.token}`,
        'X-CSRF-Token': o.te.csrf,
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/octet-stream',
        'X-Filnavn': 'referat.pdf',
      },
      body: PDF,
    });
    expect(utenSak.status).toBe(409);
    expect(await utenSak.json()).toMatchObject({ error: 'KONTRAKT_INAKTIV' });

    const iSaken = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: PDF,
      filnavn: 'referat.pdf',
    });
    expect(iSaken.status, JSON.stringify(iSaken.kropp)).toBe(201);
    const { vedlegg_id } = iSaken.kropp.vedlegg as { vedlegg_id: string };
    const sendt = await sendMedTekst(server.url, o, sakId, {
      versjon: 2,
      kommando: await medLaastTekst(
        o,
        sakId,
        { ...innlegget(brevId), dokumentasjon: [vedlegg_id] },
        new Map([[vedlegg_id, { vedlegg_id, filnavn: 'referat.pdf', innhold_sha256: sha256(PDF) }]])
      ),
    });
    expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
  });

  it('leserollen sender ikke innlegg, og kan ikke settes mens kontrakten er inaktiv (DL-U17 punkt 10)', async () => {
    const { sakId, brevId } = await sakMedBrev();
    await inaktiv();
    const innlegg = await post(
      `/api/kjerne/saker/${sakId}/kommandoer`,
      {
        kommando_id: randomUUID(),
        expected_version: 2,
        kommando: await medLaastTekst(o, sakId, innlegget(brevId)),
      },
      o.leser
    );
    expect(innlegg.status).toBe(403);
    // Bare en admin setter leserollen.
    const settRolle = (rolle: string) =>
      o.datalag.base.pool
        .request()
        .input('p', o.prosjekt.id)
        .input('u', o.bh.id)
        .input('r', rolle)
        .query(
          'UPDATE koe.app_project_memberships SET role = @r WHERE project_id = @p AND user_id = @u'
        );
    await settRolle('admin');
    try {
      const satt = await kall(server.url, `/api/projects/${o.prosjekt.id}/members/${o.te.id}`, {
        bruker: o.bh,
        prosjektId: o.prosjekt.id,
        metode: 'PATCH',
        kropp: { viewer_override: true },
      });
      expect(satt).toMatchObject({ status: 409, kropp: { error: 'KONTRAKT_INAKTIV' } });
    } finally {
      await settRolle('member');
    }
  });

  it('et brev som sendes mens kontrakten blir inaktiv, venter på byttet og avvises uten at noe lagres', async () => {
    const { sakId } = await sakMedBrev();
    const kommando = await medLaastTekst(o, sakId, { type: 'trekk', spor: 'forhold' });
    let sending: Promise<Svar> | undefined;
    let ferdig = false;
    await iTransaksjon(o.datalag.base.pool, null, async (r) => {
      await r()
        .input('p', o.prosjekt.id)
        .query(`UPDATE koe.projects SET is_active = 0 WHERE id = @p`);
      sending = sendMedTekst(server.url, o, sakId, { versjon: 2, kommando }).finally(() => {
        ferdig = true;
      });
      await new Promise((ok) => setTimeout(ok, 1500));
      expect(ferdig, 'kontrollsak: sendingen venter').toBe(false);
    });
    expect(await sending).toMatchObject({ status: 409, kropp: { error: 'KONTRAKT_INAKTIV' } });
    expect((await hent(`/api/kjerne/saker/${sakId}`)).kropp).toMatchObject({ versjon: 2 });
  });

  it('et brev som er under lagring, blir sendt før kontrakten blir inaktiv', async () => {
    const { sakId } = await sakMedBrev();
    const kommando = await medLaastTekst(o, sakId, { type: 'trekk', spor: 'forhold' });
    let sending: Promise<Svar> | undefined;
    let bytte: Promise<boolean> | undefined;
    let ferdig = false;
    // Raden for saken er låst, så sendingen har kontrollert statusen, men er ikke ferdig.
    await iTransaksjon(o.datalag.base.pool, null, async (r) => {
      await r().input('s', sakId).query('UPDATE koe.sak_aapen SET aapen = aapen WHERE sak_id = @s');
      sending = sendMedTekst(server.url, o, sakId, { versjon: 2, kommando });
      await new Promise((ok) => setTimeout(ok, 1500));
      bytte = inaktiv().finally(() => {
        ferdig = true;
      });
      await new Promise((ok) => setTimeout(ok, 1500));
      expect(ferdig, 'byttet venter på sendingen').toBe(false);
    });
    const sendt = await sending!;
    expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
    expect(await bytte).toBe(true);
    expect((await hent(`/api/kjerne/saker/${sakId}`)).kropp).toMatchObject({
      kontrakt_aktiv: false,
      versjon: 3,
    });
  });

  it('en sending som har låst statusen, blir ferdig før kontrakten blir inaktiv, og den neste avvises', async () => {
    const kontekst = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const, team: null };
    const krev = 'EXEC koe_api.krev_aktiv_kontrakt @p';
    let ferdig = false;
    let bytte: Promise<boolean> | undefined;
    await iTransaksjon(o.datalag.base.pool, kontekst, async (r) => {
      await r().input('p', o.prosjekt.id).query(krev);
      bytte = inaktiv().then((endret) => (ferdig = endret));
      await new Promise((ok) => setTimeout(ok, 1500));
      expect(ferdig).toBe(false);
    });
    expect(await bytte).toBe(true);
    expect(
      await avvisning(o.datalag.base.pool.request().input('p', o.prosjekt.id).query(krev))
    ).toBe(51413);
  });

  it('drift ser antallet åpne saker og brev som ikke er levert, og jobbene står i køen (DL-U20)', async () => {
    const foer = await lesKontraktsstatus(drift.pool, o.prosjekt.id);
    const { sakId } = await sakMedBrev();
    const etter = await lesKontraktsstatus(drift.pool, o.prosjekt.id);
    expect(etter).toEqual({
      aktiv: true,
      aapneSaker: foer.aapneSaker + 1,
      svarTilGodkjenning: foer.svarTilGodkjenning,
      brevIkkeLevert: foer.brevIkkeLevert + 1,
    });
    // GR-U5: et trukket forhold avslutter saken.
    const trukket = await send(sakId, { type: 'trekk', spor: 'forhold' }, 2);
    expect(trukket.status, JSON.stringify(trukket.kropp)).toBe(201);
    await inaktiv();
    expect(await lesKontraktsstatus(drift.pool, o.prosjekt.id)).toEqual({
      aktiv: false,
      aapneSaker: foer.aapneSaker,
      svarTilGodkjenning: foer.svarTilGodkjenning,
      brevIkkeLevert: foer.brevIkkeLevert + 2,
    });
  });

  it('krever bekreftelsen fra begge partene for inaktiv, og at en av dem har bedt om aktiv (DL-U20)', async () => {
    await expect(
      gjoerKontraktenInaktiv(drift.pool, o.prosjekt.id, { bekreftetSkriftligAv: ['BH'] })
    ).rejects.toThrow(VilkaaretMangler);
    expect((await lesKontraktsstatus(drift.pool, o.prosjekt.id)).aktiv).toBe(true);
    expect(await inaktiv()).toBe(true);
    expect(await inaktiv(), 'kontrollsak: alt inaktiv').toBe(false);
    expect(await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'BH' })).toBe(true);
  });

  it('bare drift kan bruke operasjonene, og tilgangsloggen har hver endring med driftsidentiteten', async () => {
    const siste = async () =>
      (
        await o.datalag.base.pool
          .request()
          .input('p', o.prosjekt.id)
          .query(
            `SELECT hendelse, IIF(driftsidentitet IS NULL, 0, 1) AS identitet FROM koe.tilgangslogg
              WHERE prosjekt_id = @p AND hendelse LIKE 'kontrakt[_]%aktiv' ORDER BY id`
          )
      ).recordset;
    const foer = (await siste()).length;
    const kjoeretid = o.datalag.kjoeretid.pool;
    expect(await avvisning(gjoerKontraktenInaktiv(kjoeretid, o.prosjekt.id, BEGGE))).toBe(
      INGEN_RETT
    );
    expect(await avvisning(lesKontraktsstatus(kjoeretid, o.prosjekt.id))).toBe(INGEN_RETT);
    await inaktiv();
    await inaktiv();
    await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'TE' });
    expect((await siste()).slice(foer)).toEqual([
      { hendelse: 'kontrakt_inaktiv', identitet: 1 },
      { hendelse: 'kontrakt_aktiv', identitet: 1 },
    ]);
  });

  it('en ny registrering endrer ikke om kontrakten er aktiv', async () => {
    await inaktiv();
    const { recordset } = await o.datalag.base.pool
      .request()
      .input('p', o.prosjekt.id)
      .query(
        `SELECT p.organisasjon_id, c.* FROM koe.projects p
           JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id WHERE p.id = @p`
      );
    const k = recordset[0];
    await drift.pool
      .request()
      .input('prosjekt', o.prosjekt.id)
      .input('navn', 'Nytt navn')
      .input('beskrivelse', null)
      .input('organisasjon', k.organisasjon_id)
      .input('catenda_prosjekt', k.catenda_project_id)
      .input('bibliotek', k.library_id)
      .input('mappe', k.folder_id ?? randomUUID())
      .input('board', k.topic_board_id)
      .input('team', null)
      .execute('koe_drift.registrer_prosjekt');
    expect((await lesKontraktsstatus(drift.pool, o.prosjekt.id)).aktiv).toBe(false);
  });

  it('hver leseinngang for en sak eller et prosjekt svarer likt før og etter at kontrakten blir inaktiv', async () => {
    const { sakId } = await sakMedBrev();
    const ruter = RUTER.filter((r) => r.metode === 'GET' && (erSaksrute(r) || erUtenSak(r)));
    const statuser = async () =>
      Object.fromEntries(
        await Promise.all(
          ruter.map(async (r) => {
            const sti = r.eksempel(erUtenSak(r) ? o.prosjekt.id : sakId);
            return [r.sti.source, (await hent(sti)).status] as const;
          })
        )
      );
    const foer = await statuser();
    await inaktiv();
    expect(await statuser()).toEqual(foer);
  });
});
