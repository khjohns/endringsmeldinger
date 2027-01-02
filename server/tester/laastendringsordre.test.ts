/**
 * Serveren leser og låser EO-saken når et krav eller en aksept sendes i en KOE som bestrider en post i
 * den, og gir kjernen sakene som har bestridt den (#3325, gjennom den ekte serveren mot SQL Server).
 *
 * Kildene: vurderingen i #3325 med forløpet F7, og svaret fra oppdragsgiver 1.1.2027 (modell 2 med svar A).
 * De fleste prøvene leser det `lag` får, og sperren i kjernen prøves med kravet sendt over HTTP (EO-U92).
 * En sak i et annet prosjekt finnes ikke (RV-07). Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { forhaandsvis, forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import type { Journalrad } from '../../kjerne/typer.ts';
import { virksommeBestridelser } from '../../kjerne/utledning/bestridelsen.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../autorisasjon.ts';
import { skrivHendelse, type Skrivegrunnlag } from '../kommandoer.ts';
import { kjernekontekst, skriveutfall } from '../saker.ts';
import { endringsordrekroppen, lesSakene, somByggherren } from './endringsordrekropp.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon } from './sqlserver_migrert.ts';
import {
  brevgrunnlagFor,
  byggherrensBrev,
  kall,
  type KjorendeServer,
  lagOppsett,
  medLaastTekst,
  opprettKjernesak,
  type Oppsett,
  PAABEROPELSE,
  rydd,
  sendKommando,
  sendMedTekst,
  startServer,
  varmOpp,
} from './testbase.ts';

type Data = Record<string, unknown>;
type Plass = 'foran' | 'etter';

describe.skipIf(!SQLSERVER_TILKOBLING)('EO-saken låses ved krav og aksept (#3325)', () => {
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

  const somTotalentreprenoeren = () => ({
    aktor: o.te.id,
    prosjekt: o.prosjekt.id,
    side: 'TE' as const,
    team: catendaId(o.prosjekt.teTeam)!,
  });
  const journalen = async (sakId: string) => (await lesSakene(o, [sakId])).get(sakId)!.journal;
  const utledningen = async (sakId: string) => utledJournal(await journalen(sakId), KJERNE);

  async function utstedelsen(sakene: string[], mer: Data) {
    const kropp = await endringsordrekroppen(o, sakene, mer);
    const sendt = () =>
      kall(server.url, '/api/kjerne/endringsordrer', {
        bruker: o.bh,
        prosjektId: o.prosjekt.id,
        kropp,
      });
    return { eo: kropp.ny_sak_id, sendt };
  }

  const vederlagspost = (beloep: number, mer: Data = {}): Data => ({
    spor: 'vederlag',
    gjelder: [],
    omtale: 'Flyttingen av teknisk rom.',
    oppgjoersform: 'tilbud',
    beloep,
    ...mer,
  });

  /** Endringsordren med postene V1 på 180 000 og V2 på 50 000 kr. */
  async function medPostene() {
    const { eo, sendt } = await utstedelsen([], {
      poster: [vederlagspost(180_000), vederlagspost(50_000)],
    });
    const svar = await sendt();
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const utsagn = (await journalen(eo)).at(-1)!.data.utsagn as { id: string; art: string }[];
    const [v1, v2] = utsagn.filter((u) => u.art === 'post').map((u) => u.id);
    return { eo, v1: v1!, v2: v2! };
  }

  /** En ny sak med en saks-ID foran eller etter `eo` i låserekkefølgen. */
  async function nySak(eo: string, plass?: Plass): Promise<string> {
    for (;;) {
      const sakId = await opprettKjernesak(o);
      if (!plass || sakId < eo === (plass === 'foran')) return sakId;
    }
  }

  /** Påberopelsen som bestrider `post`, med brevet totalentreprenøren ser. */
  async function bestridelsen(sakId: string, eo: string, post: string): Promise<Data> {
    const krav = {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'endring',
        underkategori: 'endringsordre',
        endringsordre: 'Endringsordren om teknisk rom',
      },
      bestrider: { endringsordre: eo, utsagn: [post] },
    };
    const lest = (await lesSakene(o, [eo])).get(eo)!;
    const andre = lest.journal.flatMap((r) =>
      r.event_type === 'henvisning_fra_sak' ? [r.data.fra_sak as string] : []
    );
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
        tidspunkt: () => new Date(g.klokkaIBasen),
        nyId: randomUUID,
        endringsordren: {
          sakId: eo,
          sakskode: lest.sakskode!,
          journal: lest.journal,
          saker: await lesSakene(o, andre),
        },
      },
      await journalen(sakId),
      KJERNE
    );
    if (!vist.godtatt) throw new Error(JSON.stringify(vist.avvisning));
    return { ...krav, ...forhaandsvistBrev(vist.hendelser[0]!) };
  }

  const vederlagskrav = (beloep: number, bestrider?: string): Data => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          beskrivelse: 'Flyttingen',
          oppgjoersform: 'tilbud',
          beloep,
          ...(bestrider ? { bestrider } : {}),
        },
      ],
    },
  });

  async function sender(sakId: string, kommando: Data) {
    const versjon = (await journalen(sakId)).length;
    const svar = await sendKommando(server.url, o, sakId, { versjon, kommando });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
  }

  /** En KOE som bestrider `post`. */
  async function koe(eo: string, post: string, plass?: Plass): Promise<string> {
    const sakId = await nySak(eo, plass);
    const kommando = await bestridelsen(sakId, eo, post);
    const svar = await sendMedTekst(server.url, o, sakId, { versjon: 1, kommando });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    return sakId;
  }

  /** Byggherrens svar på forholdet, skrevet uten godkjenningen, som prøves for seg. */
  async function byggherrenSvarer(sakId: string) {
    const u = await utledningen(sakId);
    const svaret = {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: u.spor.forhold.gjeldendeKrav!.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
          resultat: {},
          utdypninger: {},
        },
      ],
    };
    const kommando = { ...svaret, ...(await byggherrensBrev(o, o.bh, sakId, svaret)) };
    const utfall = await skrivHendelse(
      o.datalag.kjoeretid.pool,
      somByggherren(o),
      sakId,
      u.journal.length,
      { id: randomUUID(), sha256: 'a'.repeat(64) },
      (g) =>
        skriveutfall(kjernekontekst(g, somByggherren(o), sakId, randomUUID), g, kommando, {
          kjerne: KJERNE,
          nyId: randomUUID,
        })
    );
    if (!utfall.skriv) throw new Error(JSON.stringify(utfall.avvisning));
    return (await utledningen(sakId)).spor.forhold.sisteSvar!.id;
  }

  /** Det kjernen får ved et krav eller en aksept i saken. Ingenting skrives. */
  async function grunnlaget(sakId: string, kravEllerAksept = true): Promise<Skrivegrunnlag> {
    const versjon = (await journalen(sakId)).length;
    const utfall = await skrivHendelse<Skrivegrunnlag>(
      o.datalag.kjoeretid.pool,
      somTotalentreprenoeren(),
      sakId,
      versjon,
      { id: randomUUID(), sha256: 'b'.repeat(64) },
      (g) => ({ skriv: false, avvisning: g }),
      { kravEllerAksept, dageneStaar: true }
    );
    if (utfall.skriv !== false) throw new Error('Ingenting skulle skrives.');
    return utfall.avvisning;
  }
  const bestriderNaa = (journal: Journalrad[]) =>
    virksommeBestridelser(utledJournal(journal, KJERNE)).map((b) => b.id);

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
      { timeout: 5000, interval: 25 }
    );
  /** Kjører `arbeid` mens en annen transaksjon holder låsen på journalen til `sakId`. */
  const mensLaast = <T>(
    sakId: string,
    arbeid: (laas: (annen: string) => Promise<unknown>) => Promise<T>
  ) =>
    iTransaksjon(o.datalag.base.pool, somByggherren(o), async (r) => {
      const laas = (id: string) =>
        r()
          .input('sak_id', sql.NVarChar(36), id)
          .query('SET LOCK_TIMEOUT 0; EXEC koe_api.laas_journalen @sak_id; SET LOCK_TIMEOUT -1;');
      await laas(sakId);
      return arbeid(laas);
    });

  it('F7: kravet i den eldre saken venter på bestridelsen som er sendt samtidig, og kjernen får saken som bestrider posten nå', async () => {
    const { eo, v1 } = await medPostene();
    const eldre = await koe(eo, v1);
    await sender(eldre, vederlagskrav(300_000, v1));
    await sender(eldre, { type: 'trekk', spor: 'vederlag' });
    expect(bestriderNaa(await journalen(eldre))).toEqual([]);
    const nyere = await nySak(eo);
    const kommando = await bestridelsen(nyere, eo, v1);

    let bestridelse!: ReturnType<typeof sendMedTekst>;
    let kravet!: ReturnType<typeof grunnlaget>;
    await mensLaast(eo, async () => {
      // Låsekøen er i rekkefølge, så bestridelsen får EO-saken først.
      bestridelse = sendMedTekst(server.url, o, nyere, { versjon: 1, kommando });
      await venter(1);
      kravet = grunnlaget(eldre);
      await venter(2);
    });
    expect((await bestridelse).status).toBe(201);
    const { endringsordren } = await kravet;
    expect(endringsordren?.sakId).toBe(eo);
    expect(endringsordren?.sakskode).toMatchObject({ kode: 'eo' });
    expect([...endringsordren!.saker.keys()].sort()).toEqual([eldre, nyere].sort());
    expect(bestriderNaa(endringsordren!.saker.get(nyere)!.journal)).toEqual([v1]);
    expect(bestriderNaa(endringsordren!.saker.get(eldre)!.journal)).toEqual([]);
  });

  it.each(['foran', 'etter'] as const)(
    'kravet i en sak %s EO-saken låser de to i stigende saks-ID, så den som holder den første, også får den andre',
    async (plass) => {
      const { eo, v1 } = await medPostene();
      const sakId = await koe(eo, v1, plass);
      const [foerst, sist] = [eo, sakId].sort();
      const kommando = await medLaastTekst(o, sakId, vederlagskrav(300_000, v1));
      const sendt = await mensLaast(foerst!, async (laas) => {
        const svar = sendMedTekst(server.url, o, sakId, { versjon: 2, kommando });
        await venter(1);
        // Uten ventetid: holdt kravet låsen, ville det gitt 1222.
        await laas(sist!);
        return { svar };
      });
      const svar = await sendt.svar;
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    }
  );

  it('aksepten venter på EO-saken, og lagres når den er fri', async () => {
    const { eo, v1 } = await medPostene();
    const sakId = await koe(eo, v1);
    const svaret = await byggherrenSvarer(sakId);
    const kommando = await medLaastTekst(o, sakId, {
      type: 'aksept',
      spor: 'forhold',
      svar: svaret,
      regelversjon: KJERNE.regler.versjon,
    });
    const sendt = await mensLaast(eo, async () => {
      const svar = sendMedTekst(server.url, o, sakId, { versjon: 3, kommando });
      await venter(1);
      return { svar };
    });
    const svar = await sendt.svar;
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
  });

  it.each([
    ['alene', false],
    ['i samme brev som trekket av kravet', true],
  ])(
    'trekket av bestridelsen %s venter på EO-saken, og posten kan så bestrides i en ny sak (EO-U95)',
    async (_, medKrav) => {
      const { eo, v1 } = await medPostene();
      const sakId = await koe(eo, v1);
      if (medKrav) await sender(sakId, vederlagskrav(300_000, v1));
      const kommando = await medLaastTekst(
        o,
        sakId,
        medKrav
          ? { type: 'trekk', spor: 'vederlag', trekker_bestridelsen: [v1] }
          : { type: 'trekk_av_bestridelse', utsagn: [v1] }
      );
      const versjon = (await journalen(sakId)).length;
      const sendt = await mensLaast(eo, async () => {
        const svar = sendMedTekst(server.url, o, sakId, { versjon, kommando });
        await venter(1);
        return { svar };
      });
      const svar = await sendt.svar;
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      expect(bestriderNaa(await journalen(sakId))).toEqual([]);
      expect(bestriderNaa(await journalen(await koe(eo, v1)))).toEqual([v1]);
    }
  );

  it('trekket og byggherrens svar i en sak som bestrider, venter ikke på EO-saken', async () => {
    const { eo, v1 } = await medPostene();
    const sakId = await koe(eo, v1);
    await sender(sakId, vederlagskrav(300_000, v1));
    await mensLaast(eo, async () => {
      await byggherrenSvarer(sakId);
      await sender(sakId, { type: 'trekk', spor: 'vederlag' });
    });
    expect((await grunnlaget(sakId, false)).endringsordren).toBeUndefined();
  });

  /** Kallene til basen mens `arbeid` går. */
  async function kalleneTil(arbeid: () => Promise<unknown>): Promise<string[]> {
    const kall: string[] = [];
    const spioner = (['query', 'execute'] as const).map((metode) => {
      const ekte = sql.Request.prototype[metode] as (...a: unknown[]) => unknown;
      return vi.spyOn(sql.Request.prototype, metode).mockImplementation(function (
        this: unknown,
        ...a: unknown[]
      ) {
        kall.push(String(a[0]));
        return ekte.apply(this, a) as never;
      });
    });
    try {
      await arbeid();
    } finally {
      for (const s of spioner) s.mockRestore();
    }
    return kall;
  }

  it('et krav i en sak som ikke bestrider noe, leser ikke mer og tar ingen ny lås', async () => {
    const sakId = await opprettKjernesak(o);
    await sender(sakId, PAABEROPELSE);
    const med = await kalleneTil(() => grunnlaget(sakId, true));
    expect(med.length).toBeGreaterThan(5);
    expect(med).toEqual(await kalleneTil(() => grunnlaget(sakId, false)));
    expect((await grunnlaget(sakId)).endringsordren).toBeUndefined();
  });

  it('en annen sak løsningen ikke forstår, følger med til kjernen, og kravet lagres som før', async () => {
    const { eo, v1, v2 } = await medPostene();
    const sakId = await koe(eo, v1);
    const annen = await koe(eo, v2);
    await medUforstaattRad(annen);
    expect((await utledningen(annen)).forstaatt).toBe(false);
    const { endringsordren } = await grunnlaget(sakId);
    expect(endringsordren!.saker.get(annen)!.journal).toEqual(await journalen(annen));
    await sender(sakId, vederlagskrav(300_000, v1));
  });

  /** EO-saken med 10 dager, og en KOE som har bestridt dem og trukket kravet. */
  async function medTrukketFristkrav() {
    const { eo, sendt } = await utstedelsen([], {
      poster: [
        {
          spor: 'frist',
          gjelder: [],
          omtale: 'Flyttingen av teknisk rom.',
          frister: [{ navn: 'Tett bygg', dager: 10 }],
        },
      ],
    });
    const svar = await sendt();
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const f1 = ((await journalen(eo)).at(-1)!.data.utsagn as { id: string; art: string }[]).find(
      (u) => u.art === 'post'
    )!.id;
    const sakId = await koe(eo, f1);
    await sender(sakId, fristkravet(20));
    await sender(sakId, { type: 'trekk', spor: 'frist' });
    return { eo, f1, sakId };
  }
  const fristkravet = (dager: number): Data => ({
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Tett bygg', dager }] },
    utdypning: 'Flyttingen forsinker arbeidet.',
  });

  it('F3: kravet i den eldre saken avvises når en annen sak har bestridt posten etter at brevet ble laget', async () => {
    const { eo, f1, sakId } = await medTrukketFristkrav();
    const kommando = await medLaastTekst(o, sakId, fristkravet(16));
    const nyere = await koe(eo, f1);
    const foer = await journalen(sakId);
    const sendes = () => sendMedTekst(server.url, o, sakId, { versjon: foer.length, kommando });
    expect(await sendes()).toMatchObject({
      status: 400,
      kropp: { error: 'REGELBRUDD', rule: 'UTSAGNET_ER_BESTRIDT' },
    });
    expect(await journalen(sakId)).toEqual(foer);

    await medUforstaattRad(nyere);
    expect(await sendes()).toMatchObject({ status: 400, kropp: { rule: 'SAK_IKKE_FORSTAATT' } });
    expect(await journalen(sakId)).toEqual(foer);
  });

  it('FF-08: kravet i den eldre saken lagres når ingen annen sak har bestridt posten', async () => {
    const { sakId } = await medTrukketFristkrav();
    await sender(sakId, fristkravet(16));
    expect((await utledningen(sakId)).spor.frist.gjeldendeKrav).not.toBeNull();
  });

  it('et krav i en sak løsningen ikke forstår, avvises som før', async () => {
    const { eo, v1 } = await medPostene();
    const sakId = await koe(eo, v1);
    const kommando = await medLaastTekst(o, sakId, vederlagskrav(300_000, v1));
    await medUforstaattRad(sakId);
    const foer = await journalen(sakId);
    const svar = await sendMedTekst(server.url, o, sakId, { versjon: foer.length, kommando });
    expect(svar).toMatchObject({ status: 400, kropp: { rule: 'SAK_IKKE_FORSTAATT' } });
    expect(await journalen(sakId)).toEqual(foer);
  });

  /** Skriver brevet fra totalentreprenøren, endret av `endre`. */
  async function skriverEndret(
    sakId: string,
    kommando: Data,
    endre: (rad: Journalrad) => void,
    endringsordren?: Skrivegrunnlag['endringsordren']
  ) {
    const k = somTotalentreprenoeren();
    const utfall = await skrivHendelse(
      o.datalag.kjoeretid.pool,
      k,
      sakId,
      (await journalen(sakId)).length,
      { id: randomUUID(), sha256: 'c'.repeat(64) },
      (g) => {
        const u = skriveutfall(
          kjernekontekst({ ...g, endringsordren }, k, sakId, randomUUID),
          g,
          kommando,
          { kjerne: KJERNE, nyId: randomUUID }
        );
        if (!u.skriv) return u;
        endre(u.rad);
        return { ...u, henvisninger: [] };
      }
    );
    if (!utfall.skriv) throw new Error(JSON.stringify(utfall.avvisning));
  }

  async function medUforstaattRad(sakId: string) {
    const innlegg = await medLaastTekst(o, sakId, {
      type: 'innlegg',
      tittel: 'Teknisk rom',
      utdypning: 'Innlegget gjelder teknisk rom.',
      gjelder: (await journalen(sakId)).at(-1)!.event_id,
    });
    await skriverEndret(sakId, innlegg, (rad) => {
      rad.data.fra_en_nyere_versjon = true;
    });
  }

  it('viser saken til en EO-sak i et annet prosjekt, avvises kravet som om EO-saken ikke finnes (RV-07)', async () => {
    const { eo, v1 } = await medPostene();
    const fremmed = await opprettKjernesak(o, o.annetProsjekt);
    const svarene = [];
    for (const annen of [fremmed, randomUUID()]) {
      const sakId = await opprettKjernesak(o);
      const lest = (await lesSakene(o, [eo])).get(eo)!;
      await skriverEndret(
        sakId,
        await bestridelsen(sakId, eo, v1),
        (rad) => {
          const utsagn = rad.data.utsagn as { art: string; endringsordre: string }[];
          utsagn.find((u) => u.art === 'bestridelse_av_utsagn')!.endringsordre = annen;
        },
        { sakId: eo, sakskode: lest.sakskode!, journal: lest.journal, saker: new Map() }
      );
      expect((await utledningen(sakId)).bestridelsen?.endringsordre).toBe(annen);
      const kommando = vederlagskrav(300_000, v1);
      const svar = await sendMedTekst(server.url, o, sakId, { versjon: 2, kommando });
      expect(svar.status).toBe(404);
      expect(await journalen(sakId)).toHaveLength(2);
      svarene.push(svar.kropp);
    }
    expect(svarene[0]).toEqual(svarene[1]);
  });

  it('kravet, en ny bestridelse og en ny endringsordre samtidig gir ingen vranglås', async () => {
    const logget = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      for (const plass of ['foran', 'etter', 'foran', 'etter'] as const) {
        const { eo, v1, v2 } = await medPostene();
        const sakId = await koe(eo, v1, plass);
        await sender(sakId, vederlagskrav(300_000, v1));
        const krav = kravposterI((await utledningen(sakId)).spor.vederlag.gjeldendeKrav!)[0]!.id;
        const nyere = await nySak(eo, plass === 'foran' ? 'etter' : 'foran');
        const nytt = vederlagskrav(280_000, v1);
        ((nytt.innhold as Data).kravposter as Data[])[0]!.id = krav;
        const [kommando, bestrider, ordre] = [
          await medLaastTekst(o, sakId, nytt),
          await bestridelsen(nyere, eo, v2),
          await utstedelsen([sakId], {
            poster: [
              {
                spor: 'vederlag',
                gjelder: [krav],
                oppgjoersform: 'tilbud',
                beloep: 240_000,
                erstatter: [v1],
              },
            ],
          }),
        ];
        const [kravet, bestridt, ordren] = await Promise.all([
          sendMedTekst(server.url, o, sakId, { versjon: 3, kommando }),
          sendMedTekst(server.url, o, nyere, { versjon: 1, kommando: bestrider }),
          ordre.sendt(),
        ]);
        expect(bestridt.status, JSON.stringify(bestridt.kropp)).toBe(201);
        // Kravet og endringsordren bygger på samme versjon, så bare den første lagres.
        expect([kravet.status, ordren.status].sort()).toEqual([201, 409]);
      }
      expect(logget.mock.calls.filter(([linje]) => String(linje).includes('vranglås'))).toEqual([]);
    } finally {
      logget.mockRestore();
    }
  });
});
