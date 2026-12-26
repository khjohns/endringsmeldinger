/**
 * Sakens kode og løpenummer i `koe.sak_kode`, mot testbasen i SQL Server (#1497).
 *
 * Kildene:
 * - LV-U88 punkt 7: saken får koden fra sitt første brev, KOE-nn når totalentreprenøren
 *   oppretter saken og EO-nn når byggherren gjør det, med løpenummer per kode (#2730);
 * - KT-U12 punkt 2: bare totalentreprenøren oppretter en KOE-sak, og bare byggherren en EO-sak;
 * - arbeidsvalgene 15.12 i #1423 og #2996: koden følger sakstypen gjennom `koe.sakstype`,
 *   `krav_om_endringsordre` gir `koe` og `endringsordre` gir `eo`, og kodesettet er
 *   oppslagstabellen `koe.kodeliste`;
 * - LV-U46: saken får koden og løpenummeret når det første brevet sendes, nummeret er
 *   det neste ubrukte for koden i prosjektet, et brev med et nummer en annen sak har
 *   fått, sendes ikke, og nummerrekken har ingen hull;
 * - LV-U47: registrert korrespondanse gir ikke saken en kode, og til det første brevet
 *   er sendt fra løsningen, har saken ingen kode;
 * - arbeidsvalget N2 04.11 i #1497: tabellen skrives én gang.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { sql, transaksjon, type Kontekst } from '../datalag.ts';
import { kontraktsteamSomJson } from '../kommandoer.ts';
import type { Sakslinje } from '../../kjerne/utledning/visning.ts';
import { avvisning, avvisningMedMelding } from './sqlserver_migrert.ts';
import {
  kall,
  type KjorendeServer,
  lagOppsett,
  lesKontraktsteam,
  opprettKjernesak,
  type Oppsett,
  medLaastTekst,
  rydd,
  sendKommando,
  sendMedTekst,
  startServer,
  varmOpp,
} from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';

const heks = () => randomBytes(32).toString('hex');

/**
 * Skriver et brev, som har brevteksten, eller et dokument en part har lagt til, som ikke har den
 * (MM-U50), med `koe_api.skriv_hendelse` i transaksjonen.
 */
async function skrivI(
  f: () => sql.Request,
  sakId: string,
  forventet: number,
  { brev, loepenummer }: { brev: boolean; loepenummer: number | null }
) {
  const tid = await f().output('tidspunkt', sql.DateTime2(3)).execute('koe_api.skrivetidspunkt');
  await f()
    .input('sak_id', sql.NVarChar(4000), sakId)
    .input('forventet_versjon', sql.Int, forventet)
    .input('event_id', sql.NVarChar(4000), randomUUID())
    .input('event_type', sql.NVarChar(4000), brev ? 'dokument_registrert' : 'dokument_lagt_til')
    .input('tidsstempel', sql.DateTime2(3), tid.output.tidspunkt as Date)
    .input('format', sql.Int, 1)
    .input('projeksjonsversjon', sql.Int, 1)
    .input('regelversjon', sql.Int, 1)
    .input(
      'data',
      sql.NVarChar(sql.MAX),
      JSON.stringify(brev ? { brevtekst: [] } : { beskrivelse: 'Brev sendt utenfor løsningen' })
    )
    .input('oppdrag_id', sql.NVarChar(4000), randomUUID())
    .input('dokumentnoekkel', sql.NVarChar(4000), `brev-${randomUUID()}`)
    .input('oppdrag', sql.NVarChar(sql.MAX), '{}')
    .input('oppdrag_sha256', sql.NVarChar(4000), heks())
    .input('kommando_id', sql.NVarChar(4000), randomUUID())
    .input('kommando_sha256', sql.NVarChar(4000), heks())
    .input('loepenummer', sql.Int, loepenummer)
    .execute('koe_api.skriv_hendelse');
}

describe.skipIf(!SQLSERVER_TILKOBLING)('sakens kode og løpenummer (#1497)', () => {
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

  const kontekst = (side: 'TE' | 'BH'): Kontekst =>
    side === 'TE'
      ? { aktor: o.te.id, prosjekt: o.prosjekt.id, side, team: catendaId(o.prosjekt.teTeam)! }
      : { aktor: o.bh.id, prosjekt: o.prosjekt.id, side, team: catendaId(o.prosjekt.bhTeam)! };

  /** Radene i `koe.sak_kode` i prosjektet, lest av eieren med konteksten satt. */
  const koder = () =>
    transaksjon(o.datalag.base.pool, kontekst('TE'), async (f) => {
      const svar = await f().query<{ sak_id: string; kode: string; loepenummer: number }>(
        'SELECT sak_id, kode, loepenummer FROM koe.sak_kode ORDER BY kode, loepenummer'
      );
      return svar.recordset;
    });
  const kodenTil = async (sakId: string) => {
    const rad = (await koder()).find((k) => k.sak_id === sakId);
    return rad ? { kode: rad.kode, loepenummer: rad.loepenummer } : null;
  };
  const nesteFor = async (kode: string) =>
    1 + Math.max(0, ...(await koder()).filter((k) => k.kode === kode).map((k) => k.loepenummer));

  /** `skrivI` i sin egen transaksjon, som kjøretiden. */
  const skriv = (
    side: 'TE' | 'BH',
    sakId: string,
    forventet: number,
    dokumentet: { brev: boolean; loepenummer: number | null }
  ) =>
    transaksjon(o.datalag.kjoeretid.pool, kontekst(side), (f) =>
      skrivI(f, sakId, forventet, dokumentet)
    );

  /**
   * En sak med sakstypen, skrevet med `koe_api.opprett_sak` som kjøretiden. Kjernen oppretter
   * bare en KOE-sak, og bare for totalentreprenøren (KT-U12 punkt 2), så en annen sak lages i
   * basen.
   */
  const opprettIBasen = async (side: 'TE' | 'BH', sakstype: string) => {
    const kontraktsteam = kontraktsteamSomJson(await lesKontraktsteam(o, o.prosjekt));
    return transaksjon(o.datalag.kjoeretid.pool, kontekst(side), async (f) => {
      await f().output('tidspunkt', sql.DateTime2(3)).execute('koe_api.skrivetidspunkt');
      const svar = await f()
        .input('format', sql.Int, 1)
        .input('projeksjonsversjon', sql.Int, 1)
        .input('regelversjon', sql.Int, 1)
        .input('data', sql.NVarChar(sql.MAX), JSON.stringify({ sakstittel: 'Sakstypen', sakstype }))
        .input('kommando_id', sql.NVarChar(4000), randomUUID())
        .input('kommando_sha256', sql.NVarChar(4000), heks())
        .input('catenda_board_id', sql.NVarChar(100), null)
        .input('catenda_topic_id', sql.NVarChar(100), null)
        .input('catenda_topic_nummer', sql.Int, null)
        .input('kontraktsteam', sql.NVarChar(sql.MAX), kontraktsteam)
        .output('sak_id', sql.NVarChar(36))
        .output('event_id', sql.NVarChar(36))
        .output('tidsstempel', sql.DateTime2(3))
        .execute('koe_api.opprett_sak');
      return (svar.output as { sak_id: string }).sak_id;
    });
  };

  const lista = async () => {
    const svar = await kall(server.url, `/api/projects/${o.prosjekt.id}/saker`, {
      bruker: o.bh,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return (svar.kropp as { saker: Sakslinje[] }).saker;
  };

  it('TEs første brev fra løsningen gir saken KOE og det neste løpenummeret, og senere brev endrer det ikke (LV-U44, LV-U46)', async () => {
    const foerste = await opprettKjernesak(o);
    const andre = await opprettKjernesak(o);
    const neste = await nesteFor('koe');
    for (const sak of [foerste, andre]) {
      const svar = await sendKommando(server.url, o, sak, { versjon: 1 });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    }
    expect(await kodenTil(foerste)).toEqual({ kode: 'koe', loepenummer: neste });
    expect(await kodenTil(andre)).toEqual({ kode: 'koe', loepenummer: neste + 1 });
    const igjen = await sendKommando(server.url, o, foerste, {
      versjon: 2,
      kommando: {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 }],
        },
      },
    });
    expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
    expect(await kodenTil(foerste)).toEqual({ kode: 'koe', loepenummer: neste });
  });

  it('brevkontrollen leser nummeret sakens første brev vil få, og etter brevet koden saken fikk; for en ny sak får TE neste KOE-nummer og BH neste EO-nummer (LV-U46, LV-U44)', async () => {
    const les = (sti: string, bruker = o.te) =>
      kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id });
    const neste = await nesteFor('koe');
    const forNySak = await les('/api/kjerne/sakskode');
    expect(forNySak.status, JSON.stringify(forNySak.kropp)).toBe(200);
    expect(forNySak.kropp).toMatchObject({ kode: 'koe', loepenummer: neste, tildelt: false });
    // Kilde: KT-U10 (TE oppretter KOE-saken) og EO-U49 punkt 1 (BH utsteder endringsordren i en
    // ny EO-sak): BH får nummeret EO-saken vil få, som brevet med endringsordren har.
    const forEo = await les('/api/kjerne/sakskode', o.bh);
    expect(forEo.status, JSON.stringify(forEo.kropp)).toBe(200);
    expect(forEo.kropp).toMatchObject({
      kode: 'eo',
      loepenummer: await nesteFor('eo'),
      tildelt: false,
    });

    const sak = await opprettKjernesak(o);
    const foer = await les(`/api/kjerne/saker/${sak}/sakskode`);
    expect(foer.kropp).toMatchObject({ kode: 'koe', loepenummer: neste, tildelt: false });
    // Lesingen holder ikke av nummeret; en annen sak kan få det før brevet sendes.
    expect(await kodenTil(sak)).toBeNull();
    expect((await sendKommando(server.url, o, sak, { versjon: 1 })).status).toBe(201);
    const etter = await les(`/api/kjerne/saker/${sak}/sakskode`);
    expect(etter.kropp).toMatchObject({ kode: 'koe', loepenummer: neste, tildelt: true });
    // Kontrollsak: BH leser samme kode for saken, ikke et EO-nummer.
    const forBh = await les(`/api/kjerne/saker/${sak}/sakskode`, o.bh);
    expect(forBh.kropp).toMatchObject({ kode: 'koe', loepenummer: neste, tildelt: true });
  });

  // Kilde: U-5 i BF-46 og svar C 25.11 i #2340: brevkontrollen bruker klokka i basen, den
  // klokka serveren daterer brevet med.
  it('lesingen av saken og av koden gir klokka i basen, og brevet som skrives etter, har samme dato eller en senere (U-5 i BF-46)', async () => {
    const les = (sti: string) => kall(server.url, sti, { bruker: o.te, prosjektId: o.prosjekt.id });
    const klokka = (k: unknown) => Date.parse((k as { klokka_i_basen: string }).klokka_i_basen);
    const sak = await opprettKjernesak(o);
    const lest = klokka((await les(`/api/kjerne/saker/${sak}`)).kropp);
    expect(Number.isNaN(lest)).toBe(false);
    const forNySak = klokka((await les('/api/kjerne/sakskode')).kropp);
    const forSaken = klokka((await les(`/api/kjerne/saker/${sak}/sakskode`)).kropp);
    expect(forNySak).toBeGreaterThanOrEqual(lest);
    expect(forSaken).toBeGreaterThanOrEqual(forNySak);
    expect((await sendKommando(server.url, o, sak, { versjon: 1 })).status).toBe(201);
    const etter = (await les(`/api/kjerne/saker/${sak}`)).kropp as {
      klokka_i_basen: string;
      journal: { tidsstempel: string }[];
    };
    const brevet = Date.parse(etter.journal.at(-1)!.tidsstempel);
    expect(brevet).toBeGreaterThanOrEqual(forSaken);
    expect(klokka(etter)).toBeGreaterThanOrEqual(brevet);
  });

  it('en sak uten brev fra løsningen har ingen kode, og sakslisten gir koden og løpenummeret videre (LV-U47)', async () => {
    const uten = await opprettKjernesak(o);
    const med = await opprettKjernesak(o);
    const svar = await sendKommando(server.url, o, med, { versjon: 1 });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const kode = await kodenTil(med);
    expect(kode?.kode).toBe('koe');
    const linjer = await lista();
    const linje = (sakId: string) => linjer.find((l) => l.sak_id === sakId)!;
    expect(await kodenTil(uten)).toBeNull();
    expect([linje(uten).kode, linje(uten).loepenummer]).toEqual([null, null]);
    expect([linje(med).kode, linje(med).loepenummer]).toEqual(['koe', kode!.loepenummer]);
  });

  it('leserollen får tildelt sakskode gjennom lesingen av saken (#2210)', async () => {
    const sak = await opprettKjernesak(o);
    const sti = `/api/kjerne/saker/${sak}`;
    const les = () => kall(server.url, sti, { bruker: o.leser, prosjektId: o.prosjekt.id });
    const foer = await les();
    expect(foer.status).toBe(200);
    expect(foer.kropp).toMatchObject({ sakskode: null, kan_foreslaa_sakskode: false });
    expect((await sendKommando(server.url, o, sak, { versjon: 1 })).status).toBe(201);
    const etter = await les();
    expect(etter.status).toBe(200);
    expect(etter.kropp).toMatchObject({
      part: null,
      sakskode: await kodenTil(sak),
      kan_foreslaa_sakskode: false,
    });
    expect((etter.kropp as { sakskode: unknown }).sakskode).not.toBeNull();
    expect(
      (await kall(server.url, `${sti}/sakskode`, { bruker: o.leser, prosjektId: o.prosjekt.id }))
        .status
    ).toBe(403);
  });

  it('kontraktspartene kan få forslag til koden bare før sakens første brev (#2210)', async () => {
    const sak = await opprettKjernesak(o);
    const les = (bruker: typeof o.te) =>
      kall(server.url, `/api/kjerne/saker/${sak}`, { bruker, prosjektId: o.prosjekt.id });
    for (const bruker of [o.te, o.bh])
      expect((await les(bruker)).kropp).toMatchObject({
        sakskode: null,
        kan_foreslaa_sakskode: true,
      });
    expect((await sendKommando(server.url, o, sak, { versjon: 1 })).status).toBe(201);
    for (const bruker of [o.te, o.bh])
      expect((await les(bruker)).kropp).toMatchObject({
        sakskode: await kodenTil(sak),
        kan_foreslaa_sakskode: false,
      });
  });

  it('registrert korrespondanse gir ikke saken en kode, og løpenummeret avvises for den (LV-U47)', async () => {
    const sak = await opprettKjernesak(o);
    const neste = await nesteFor('koe');
    expect(await avvisning(skriv('TE', sak, 1, { brev: false, loepenummer: neste }))).toBe(51422);
    await skriv('TE', sak, 1, { brev: false, loepenummer: null });
    expect(await kodenTil(sak)).toBeNull();
    await skriv('TE', sak, 2, { brev: true, loepenummer: neste });
    expect(await kodenTil(sak)).toEqual({ kode: 'koe', loepenummer: neste });
  });

  it('byggherrens første brev i en sak totalentreprenøren opprettet, gir saken KOE, også i forslaget før brevet (LV-U88 punkt 7, #2730)', async () => {
    // Et KOE-nummer er tatt i en annen sak, så nummeret for EO er et annet enn for KOE.
    await skriv('TE', await opprettKjernesak(o), 1, {
      brev: true,
      loepenummer: await nesteFor('koe'),
    });
    const sak = await opprettKjernesak(o);
    const nesteKoe = await nesteFor('koe');
    const nesteEo = await nesteFor('eo');
    expect(nesteKoe).not.toBe(nesteEo);
    for (const bruker of [o.te, o.bh]) {
      const forslag = await kall(server.url, `/api/kjerne/saker/${sak}/sakskode`, {
        bruker,
        prosjektId: o.prosjekt.id,
      });
      expect(forslag.kropp).toMatchObject({ kode: 'koe', loepenummer: nesteKoe, tildelt: false });
    }
    expect(await avvisning(skriv('BH', sak, 1, { brev: true, loepenummer: nesteEo }))).toBe(51411);
    expect(await kodenTil(sak)).toBeNull();
    await skriv('BH', sak, 1, { brev: true, loepenummer: nesteKoe });
    expect(await kodenTil(sak)).toEqual({ kode: 'koe', loepenummer: nesteKoe });
    expect(await nesteFor('eo')).toBe(nesteEo);
  });

  it('en EO-sak byggherren opprettet, får EO med egen rekke, også når totalentreprenøren sender det første brevet (LV-U88 punkt 7, #2730, #2996)', async () => {
    const sak = await opprettIBasen('BH', 'endringsordre');
    const nesteKoe = await nesteFor('koe');
    const nesteEo = await nesteFor('eo');
    for (const side of ['TE', 'BH'] as const) {
      const forslag = await transaksjon(
        o.datalag.kjoeretid.pool,
        kontekst(side),
        async (f) =>
          (await f().input('sak_id', sql.NVarChar(36), sak).execute('koe_api.sakskode'))
            .recordset[0]
      );
      expect(forslag).toMatchObject({ kode: 'eo', loepenummer: nesteEo, tildelt: false });
    }
    await skriv('TE', sak, 1, { brev: true, loepenummer: nesteEo });
    expect(await kodenTil(sak)).toEqual({ kode: 'eo', loepenummer: nesteEo });
    expect(await nesteFor('koe')).toBe(nesteKoe);
  });

  it('et løpenummer som ikke er det neste for koden, avvises, og ingenting skrives (LV-U46)', async () => {
    const sak = await opprettKjernesak(o);
    const neste = await nesteFor('koe');
    for (const feil of [neste - 1, neste + 1])
      expect(await avvisning(skriv('TE', sak, 1, { brev: true, loepenummer: feil }))).toBe(51411);
    expect(await avvisning(skriv('TE', sak, 1, { brev: true, loepenummer: null }))).toBe(51422);
    expect(await kodenTil(sak)).toBeNull();
    // Versjonen er fortsatt 1: ingen av forsøkene skrev brevet.
    await skriv('TE', sak, 1, { brev: true, loepenummer: neste });
    expect(await kodenTil(sak)).toEqual({ kode: 'koe', loepenummer: neste });
    // Saken har koden; et nytt brev fra løsningen får ikke et nytt nummer.
    expect(await avvisning(skriv('TE', sak, 2, { brev: true, loepenummer: neste + 1 }))).toBe(
      51422
    );
  });

  it('sakens kode endres og slettes ikke, heller ikke av eieren (N2)', async () => {
    const sak = await opprettKjernesak(o);
    await skriv('TE', sak, 1, { brev: true, loepenummer: await nesteFor('koe') });
    for (const setning of [
      'UPDATE koe.sak_kode SET loepenummer = loepenummer + 1000 WHERE sak_id = @sak_id',
      'DELETE koe.sak_kode WHERE sak_id = @sak_id',
    ])
      expect(
        await avvisning(
          transaksjon(o.datalag.base.pool, kontekst('TE'), (f) =>
            f().input('sak_id', sql.NVarChar(36), sak).query(setning)
          )
        )
      ).toBe(51001);
  });

  /** Koden `koe_api.sakskode` foreslår for saken, lest som kjøretiden. */
  const forslaget = (side: 'TE' | 'BH', sakId: string, sakstype: string | null = null) =>
    transaksjon(
      o.datalag.kjoeretid.pool,
      kontekst(side),
      async (f) =>
        (
          await f()
            .input('sak_id', sql.NVarChar(36), sakId)
            .input('sakstype', sql.NVarChar(40), sakstype)
            .execute<{ kode: string; loepenummer: number }>('koe_api.sakskode')
        ).recordset[0]
    );
  /** Setninger kjørt av eieren, med konteksten satt. */
  const someier = (setning: string, sakId: string | null = null) =>
    transaksjon(o.datalag.base.pool, kontekst('TE'), (f) =>
      f().input('sak_id', sql.NVarChar(36), sakId).query(setning)
    );

  it('koden leses av sakstypen, ikke av siden som opprettet saken: en KOE-sak byggherren har opprettet i basen, får KOE (#2996)', async () => {
    // Kjernen avviser at byggherren oppretter en KOE-sak (KT-U12 punkt 2); basen avgjør det ikke.
    const sak = await opprettIBasen('BH', 'krav_om_endringsordre');
    const neste = await nesteFor('koe');
    expect(await forslaget('BH', sak)).toMatchObject({ kode: 'koe', loepenummer: neste });
    await skriv('BH', sak, 1, { brev: true, loepenummer: neste });
    expect(await kodenTil(sak)).toEqual({ kode: 'koe', loepenummer: neste });
  });

  it('en sak med en sakstype som ikke står i koe.sakstype, får ingen kode: forslaget og det første brevet avvises, og ingenting skrives (#2996)', async () => {
    const sak = await opprettIBasen('TE', 'ukjent_sakstype');
    expect(await avvisning(forslaget('TE', sak))).toBe(51422);
    for (const loepenummer of [await nesteFor('koe'), await nesteFor('eo')])
      expect(await avvisning(skriv('TE', sak, 1, { brev: true, loepenummer }))).toBe(51422);
    expect(await kodenTil(sak)).toBeNull();
    // Et registrert brev gir ingen kode, og skrives som før (LV-U47).
    await skriv('TE', sak, 1, { brev: false, loepenummer: null });
  });

  it('for en sak som ikke er lagret, gir sakstypen koden, uten sakstype avvises forslaget, og for en lagret sak gjelder sakens egen (#2996)', async () => {
    expect(await forslaget('TE', randomUUID(), 'krav_om_endringsordre')).toMatchObject({
      kode: 'koe',
      loepenummer: await nesteFor('koe'),
    });
    expect(await forslaget('TE', randomUUID(), 'endringsordre')).toMatchObject({
      kode: 'eo',
      loepenummer: await nesteFor('eo'),
    });
    expect(await avvisning(forslaget('TE', randomUUID()))).toBe(51403);
    const sak = await opprettKjernesak(o);
    expect(await forslaget('TE', sak, 'krav_om_endringsordre')).toMatchObject({ kode: 'koe' });
    expect(await forslaget('TE', sak, 'endringsordre')).toMatchObject({ kode: 'koe' });
  });

  it('en ny kode og sakstype lagt til som rader gir sakene sin egen rekke fra 1, og rekkene for KOE og EO er uendret (#2996, #1782)', async () => {
    const [nesteKoe, nesteEo] = [await nesteFor('koe'), await nesteFor('eo')];
    await someier(
      "INSERT koe.kodeliste (kode) VALUES (N'zz'); INSERT koe.sakstype (sakstype, kode) VALUES (N'proevesak', N'zz')"
    );
    const [en, to] = [
      await opprettIBasen('TE', 'proevesak'),
      await opprettIBasen('TE', 'proevesak'),
    ];
    await skriv('TE', en, 1, { brev: true, loepenummer: 1 });
    await skriv('TE', to, 1, { brev: true, loepenummer: 2 });
    expect([await kodenTil(en), await kodenTil(to)]).toEqual([
      { kode: 'zz', loepenummer: 1 },
      { kode: 'zz', loepenummer: 2 },
    ]);
    expect([await nesteFor('koe'), await nesteFor('eo')]).toEqual([nesteKoe, nesteEo]);
  });

  it('basen avviser en kode som ikke står i kodelisten, også med store bokstaver og fra eieren (#2996)', async () => {
    const sak = await opprettKjernesak(o);
    const feil = await avvisningMedMelding(
      someier(
        "INSERT koe.sak_kode (sak_id, prosjekt_id, kode, loepenummer) SELECT sak_id, prosjekt_id, N'xx', 1 FROM koe.sak_metadata WHERE sak_id = @sak_id",
        sak
      )
    );
    expect(feil?.nummer).toBe(547);
    expect(feil?.melding).toMatch(/sak_kode_kodeliste/);
    // Fremmednøkkelen sammenlikner med kolonnens sortering; formen holder koden med små bokstaver.
    const storeBokstaver = await avvisningMedMelding(
      someier(
        "INSERT koe.sak_kode (sak_id, prosjekt_id, kode, loepenummer) SELECT sak_id, prosjekt_id, N'KOE', 1 FROM koe.sak_metadata WHERE sak_id = @sak_id",
        sak
      )
    );
    expect(storeBokstaver?.melding).toMatch(/sak_kode_kode_form/);
    expect(
      (
        await avvisningMedMelding(
          someier("INSERT koe.sakstype (sakstype, kode) VALUES (N'ny', N'xx')")
        )
      )?.melding
    ).toMatch(/sakstype_kodeliste/);
  });

  it('ingen prosedyre, funksjon eller trigger i katalogen har en sakskode som literal, så koden har bare kilden koe.sakstype (#2996)', async () => {
    const moduler = await transaksjon(o.datalag.base.pool, kontekst('TE'), async (f) =>
      (
        await f().query<{ navn: string }>(
          `SELECT CONCAT(OBJECT_SCHEMA_NAME(object_id), N'.', OBJECT_NAME(object_id)) AS navn
             FROM sys.sql_modules
            WHERE definition LIKE N'%N''koe''%' OR definition LIKE N'%N''eo''%'
               OR definition LIKE N'%@oppretter%'`
        )
      ).recordset.map((r) => r.navn)
    );
    expect(moduler).toEqual([]);
  });

  it('kodelisten og sakstypene endres og slettes ikke, heller ikke av eieren (#2996)', async () => {
    for (const setning of [
      "UPDATE koe.kodeliste SET kode = N'kx' WHERE kode = N'koe'",
      "DELETE koe.kodeliste WHERE kode = N'eo'",
      "UPDATE koe.sakstype SET kode = N'eo' WHERE sakstype = N'krav_om_endringsordre'",
      "DELETE koe.sakstype WHERE sakstype = N'endringsordre'",
    ])
      expect(await avvisning(someier(setning))).toBe(51001);
  });

  it('første brev i to saker samtidig med samme nummer i teksten: det ene sendes, det andre sendes først med det nye nummeret, uten hull og uten dobbelt nummer (LV-U46)', async () => {
    const saker = [await opprettKjernesak(o), await opprettKjernesak(o)];
    const neste = await nesteFor('koe');
    // Begge tekstene leses før noen av dem sendes, så begge har nummeret brevkontrollen
    // viste før noen av dem var sendt. Leses de i hver sin kjede, kan det første brevet
    // være sendt før det andre leser, og da får begge 201 (#1609).
    const kommandoer = await Promise.all(saker.map((sak) => medLaastTekst(o, sak)));
    for (const k of kommandoer) expect(k.brevtittel).toContain(`KOE-${neste}`);
    const svar = await Promise.all(
      saker.map((sak, i) =>
        sendMedTekst(server.url, o, sak, { versjon: 1, kommando: kommandoer[i] })
      )
    );
    expect(svar.map((s) => s.status).sort()).toEqual([201, 400]);
    const taperen = saker[svar.findIndex((s) => s.status === 400)];
    expect(svar.find((s) => s.status === 400)!.kropp.rule).toBe('ANNEN_BREVTEKST');
    expect(await kodenTil(taperen), 'brevet med det tatte nummeret er ikke sendt').toBeNull();
    // Avsenderen ser brevet med det nye nummeret og godkjenner det på nytt.
    const igjen = await sendKommando(server.url, o, taperen, { versjon: 1 });
    expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
    const numre = await Promise.all(saker.map(async (s) => (await kodenTil(s))!.loepenummer));
    expect(numre.sort((a, b) => a - b)).toEqual([neste, neste + 1]);
    const rekke = (await koder()).filter((k) => k.kode === 'koe').map((k) => k.loepenummer);
    expect(rekke).toEqual(rekke.map((_, i) => i + 1));
  });
});

// Kilde: #3359. En transaksjon som er vranglåsoffer, kjøres på nytt av `transaksjon`, så antallet
// kall av arbeidet viser om basen valgte et offer.
describe.skipIf(!SQLSERVER_TILKOBLING)(
  'samtidige første brev i en kontrakt uten løpenumre (#3359)',
  () => {
    let o: Oppsett;
    beforeEach(async () => {
      o = await lagOppsett();
      ferdige = 0;
    }, 60_000);
    afterEach(async () => {
      if (o) await rydd(o);
    });

    let ferdige = 0;
    /** Transaksjonene som var ferdige mens den første ennå var åpen. */
    let ferdigeFoerCommit = 0;
    /** Venter til hver av de `antall` transaksjonene står og venter på en lås eller er ferdig. */
    const venter = async (antall: number) => {
      let n = 0;
      for (let i = 0; i < 100 && n < antall; i++) {
        if (i) await new Promise((ok) => setTimeout(ok, 20));
        const svar = await o.datalag.base.pool.request().query<{ n: number }>(
          `SELECT COUNT(*) AS n FROM sys.dm_exec_requests
            WHERE blocking_session_id <> 0 AND database_id = DB_ID()`
        );
        n = svar.recordset[0].n + ferdige;
      }
      expect(n).toBe(antall);
    };

    type Avsnitt = (f: () => sql.Request) => Promise<number>;
    const neste =
      (sakId: string, sakstype: string | null = null): Avsnitt =>
      async (f) =>
        (
          await f()
            .input('sak_id', sql.NVarChar(36), sakId)
            .input('sakstype', sql.NVarChar(40), sakstype)
            .execute<{ loepenummer: number }>('koe_api.sakskode')
        ).recordset[0].loepenummer;
    const sendFoerste =
      (sakId: string): Avsnitt =>
      async (f) => {
        const loepenummer = await neste(sakId)(f);
        await skrivI(f, sakId, 1, { brev: true, loepenummer });
        return loepenummer;
      };

    const kontekst = (): Kontekst => ({
      aktor: o.te.id,
      prosjekt: o.prosjekt.id,
      side: 'TE',
      team: catendaId(o.prosjekt.teTeam)!,
    });

    /** Kjører `arbeid` i en transaksjon og gir svaret og antallet ganger det ble kjørt. */
    const iTransaksjonen = async (arbeid: Avsnitt) => {
      let kall = 0;
      const svar = await transaksjon(o.datalag.kjoeretid.pool, kontekst(), (f) => {
        kall++;
        return arbeid(f);
      });
      ferdige++;
      return { svar, kall };
    };

    /**
     * Det første brevet skrives mens `foer` venter, og `etter` begynner før det er lagret. `foer`
     * og `etter` får da hver sin lås i området når låsen er på radene.
     */
    const samtidig = async (foer: () => Avsnitt, etter: () => Avsnitt) => {
      const sak = await opprettKjernesak(o);
      const [a, b] = [foer(), etter()];
      const venterne: ReturnType<typeof iTransaksjonen>[] = [];
      const foerst = await iTransaksjonen(async (f) => {
        const loepenummer = await neste(sak)(f);
        venterne.push(iTransaksjonen(a));
        await venter(1);
        await skrivI(f, sak, 1, { brev: true, loepenummer });
        venterne.push(iTransaksjonen(b));
        await venter(2);
        ferdigeFoerCommit = ferdige;
        return loepenummer;
      });
      return [foerst, ...(await Promise.all(venterne))];
    };

    it('tre saker med samme kode får numrene 1, 2 og 3, og ingen blir vranglåsoffer', async () => {
      const [b, c] = [await opprettKjernesak(o), await opprettKjernesak(o)];
      const utfall = await samtidig(
        () => sendFoerste(b),
        () => sendFoerste(c)
      );
      expect(utfall.map((u) => u.kall)).toEqual([1, 1, 1]);
      expect(utfall.map((u) => u.svar).sort()).toEqual([1, 2, 3]);
    });

    // Kilde: LV-U46. Brevkontrollen viser nummeret saken har, også når brevet lagres imens.
    it('sakskoden for saken leses mens det første brevet i den lagres: svaret er nummeret saken fikk', async () => {
      const sak = await opprettKjernesak(o);
      let lest: Promise<unknown> | undefined;
      await iTransaksjonen(async (f) => {
        const loepenummer = await neste(sak)(f);
        lest = transaksjon(
          o.datalag.kjoeretid.pool,
          kontekst(),
          async (g) =>
            (await g().input('sak_id', sql.NVarChar(36), sak).execute('koe_api.sakskode')).recordset
        );
        await venter(1);
        await skrivI(f, sak, 1, { brev: true, loepenummer });
        return loepenummer;
      });
      expect(await lest).toEqual([{ kode: 'koe', loepenummer: 1, tildelt: true }]);
    });

    it('en EO-sak venter ikke på to KOE-saker, ingen blir vranglåsoffer, og hver kode har sin egen rekke', async () => {
      const koe = await opprettKjernesak(o);
      const utfall = await samtidig(
        () => neste(randomUUID(), 'endringsordre'),
        () => sendFoerste(koe)
      );
      expect(ferdigeFoerCommit, 'EO-saken venter ikke på KOE-rekken').toBe(1);
      expect(utfall).toEqual([
        { svar: 1, kall: 1 },
        { svar: 1, kall: 1 },
        { svar: 2, kall: 1 },
      ]);
    });
  }
);
