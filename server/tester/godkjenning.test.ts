/**
 * Godkjenningspakkene (S-1a, #818) mot en base bygget fra migrasjonene. Forventningene har kilde i:
 * - invarianten om utkast i CLAUDE.md: pakken finnes bare for teamet som laget den,
 *   og uten entydig team finnes den ikke;
 * - GFK-U9: godkjenneren når saken og pakken mens pakken er åpen, også uten team i
 *   konteksten; etterpå bare sin egen handling; ingen interne notater;
 * - GFK-U34 punkt 1 og 3: saksbehandleren velger godkjenneren, som er en annen enn
 *   saksbehandleren og medlem av prosjektet, også når godkjenningen gis;
 * - B-04 punkt 3 og svaret 18.10 i #818: alle i teamet kan trekke pakken, også når alle
 *   steg er godkjent;
 * - det tekniske valget 18.10 i #818: en pakke erstattes bare én gang, og teamet har
 *   høyst én åpen pakke i saken;
 * - #829 punkt 1, 3 og 5: siden i konteksten leses uten avkutting, et brudd på en unik
 *   indeks er en avsluttet pakke og ikke en rå databasefeil, og pakken er godkjent når
 *   hvert steg er det;
 * - #860 punkt 2: bruddet prøves også på de tre unike indeksene (2601), med en rad som
 *   lagres mens prosedyren venter;
 * - kravet i #1780 (6846581663): satsen og datoen for fullmakten leses av saksbehandleren
 *   når pakken lages, fordi godkjenneren ikke leser fristtabellen.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { feilnummer, transaksjon, type Kontekst } from '../datalag.ts';
import { lesFristgrunnlaget, type Brevverdi } from '../fullmakt.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import {
  erGodkjent,
  ventendeGodkjenner,
  type LagretHandling,
  type LagretPakke,
  lagPakke,
  lesPakke,
  PakkeAvsluttet,
  PakkeNektet,
  registrerHandling,
  IkkeLengerMedlem,
  UgyldigPakke,
  type NyPakke,
} from '../godkjenning.ts';
import { lagOppsett, opprettKjernesak, rydd, type Oppsett } from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon, settInn, type Foresp } from './sqlserver_migrert.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)('godkjenningspakkene i SQL Server', () => {
  let o: Oppsett;
  let sakId: string;
  // Lederen er godkjenneren saksbehandleren `bh` velger. Rådgiveren er på byggherresiden i et
  // annet team. Alle er medlem av prosjektet.
  const leder = randomUUID();
  const raadgiver = randomUUID();
  const raadgiverteam = randomBytes(16).toString('hex');
  const EN: Brevverdi = { beloep: 300000, gulv: 300000 };
  const TO: Brevverdi = { beloep: 2000000, gulv: 2000000 };

  const som = (aktor: string, k: Partial<Kontekst> = {}): Kontekst => ({
    aktor,
    prosjekt: o.prosjekt.id,
    side: 'BH',
    team: catendaId(o.prosjekt.bhTeam)!,
    ...k,
  });
  const i = <T>(k: Kontekst, arbeid: Parameters<typeof transaksjon<T>>[2]) =>
    transaksjon(o.datalag.kjoeretid.pool, k, arbeid);
  const eier = <T>(arbeid: Parameters<typeof iTransaksjon<T>>[2]) =>
    iTransaksjon(o.datalag.base.pool, null, arbeid);
  const pakke = (
    verdi: Brevverdi,
    forrige: string | null = null,
    godkjennerId: string = leder
  ): NyPakke => ({
    pakkeId: randomUUID(),
    sakId,
    forrigePakkeId: forrige,
    brev: { svar: [] },
    fullmaktsgrunnlag: { beloep: verdi.beloep },
    verdi,
    godkjennerId,
  });
  const endre = (sql: string) => eier((r) => r().query(sql));

  beforeAll(async () => {
    o = await lagOppsett();
    await eier(async (r) => {
      await settInn(r, 'catenda_contract_teams', {
        internal_project_id: o.prosjekt.id,
        team_id: raadgiverteam,
        contract_role: 'BH',
      });
      for (const id of [leder, raadgiver]) {
        await settInn(r, 'app_users', { id, email: `${id}@test.example`, name: 'Testbruker' });
        await settInn(r, 'app_project_memberships', {
          project_id: o.prosjekt.id,
          user_id: id,
          catenda_subject: randomBytes(16).toString('hex'),
          user_email: `${id}@test.example`,
          display_name: 'Testbruker',
          role: 'member',
          viewer_override: false,
          active: true,
        });
      }
    });
    await eier(async (r) => {
      await settInn(r, 'dagmulktsats', {
        prosjekt_id: o.prosjekt.id,
        fristtype: 'overtakelsesfrist',
        beloep_per_dag: 5000,
      });
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 1,
        navn: 'Overtakelse',
        dato: '2027-06-30',
        dagmulktbelagt: true,
        fristtype: 'overtakelsesfrist',
      });
    });
  }, 240_000);
  // Hver test har sin egen sak, fordi teamet bare kan ha én åpen pakke i saken.
  beforeEach(async () => {
    sakId = await opprettKjernesak(o);
  });
  afterAll(async () => {
    if (o) await rydd(o);
  }, 60_000);

  const nyttMedlem = async (viewer_override: boolean) => {
    const id = randomUUID();
    await eier(async (r) => {
      await settInn(r, 'app_users', { id, email: `${id}@test.example`, name: 'Testbruker' });
      await settInn(r, 'app_project_memberships', {
        project_id: o.prosjekt.id,
        user_id: id,
        catenda_subject: randomBytes(16).toString('hex'),
        user_email: `${id}@test.example`,
        display_name: 'Testbruker',
        role: 'member',
        viewer_override,
        active: true,
      });
    });
    return id;
  };

  // Kilde: vilkåret i #818 og #3197: basen kan ikke prøve teamet og fullmakten (GFK-U34 punkt 3 og
  // 4), så ingen kode i serveren lager en pakke før #818 bygger kontrollen.
  it('ingen kode i serveren lager en godkjenningspakke', () => {
    const mappe = fileURLToPath(new URL('..', import.meta.url));
    const kallere = readdirSync(mappe)
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => /lagPakke|lag_godkjenningspakke/.test(readFileSync(join(mappe, f), 'utf8')));
    expect(kallere).toEqual(['godkjenning.ts']);
  });

  it('en leser kan ikke lage en pakke', async () => {
    const leser = await nyttMedlem(true);
    await expect(i(som(leser), (f) => lagPakke(f, pakke(EN)))).rejects.toThrow(PakkeNektet);
  });

  it('GFK-U34 punkt 1 og 3: godkjenneren er en annen enn saksbehandleren og et medlem av prosjektet uten leserolle', async () => {
    const lag = (godkjenner: string) =>
      i(som(o.bh.id), (f) => lagPakke(f, pakke(EN, null, godkjenner)));
    for (const godkjenner of [o.bh.id, o.utenfor.id, await nyttMedlem(true), randomUUID()])
      await expect(lag(godkjenner)).rejects.toThrow(UgyldigPakke);
    // Kontrollsaken: samme saksbehandler, sak og verdi, med et medlem.
    await lag(leder);
  });

  it('en ugyldig verdi avvises', async () => {
    for (const verdi of [
      { beloep: -1, gulv: -1 },
      { beloep: 300000, gulv: 200000 },
    ])
      await expect(i(som(o.bh.id), (f) => lagPakke(f, pakke(verdi)))).rejects.toThrow(UgyldigPakke);
    // Kontrollsaken: en verdi som ikke er tallfestet, har bare gulvet.
    await i(som(o.bh.id), (f) => lagPakke(f, pakke({ beloep: null, gulv: 200000 })));
  });

  it('pakken finnes bare for teamet som laget den', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    const lest = await i(som(o.bh.id), (f) => lesPakke(f, p.pakkeId));
    expect(lest).toMatchObject({
      pakkeId: p.pakkeId,
      sakId,
      aktorId: o.bh.id,
      kjede: [{ steg: 1, godkjennerId: leder }],
      handlinger: [],
    });
    expect(await i(som(raadgiver, { team: raadgiverteam }), (f) => lesPakke(f, p.pakkeId))).toBe(
      null
    );
    const te = som(o.te.id, { side: 'TE', team: catendaId(o.prosjekt.teTeam)! });
    expect(await i(te, (f) => lesPakke(f, p.pakkeId))).toBe(null);
    expect(await i(som(o.bh.id, { team: undefined }), (f) => lesPakke(f, p.pakkeId))).toBe(null);
  });

  it('uten entydig team, eller på entreprenørsiden, lagres ingen pakke', async () => {
    await expect(
      i(som(o.bh.id, { team: undefined }), (f) => lagPakke(f, pakke(EN)))
    ).rejects.toThrow(PakkeNektet);
    const te = som(o.te.id, { side: 'TE', team: catendaId(o.prosjekt.teTeam)! });
    await expect(i(te, (f) => lagPakke(f, pakke(EN)))).rejects.toThrow(PakkeNektet);
  });

  it('bare den valgte godkjenneren godkjenner, og pakken er da godkjent', async () => {
    const p = pakke(TO);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    await expect(
      i(som(o.bh.id), (f) => registrerHandling(f, p.pakkeId, 'godkjent'))
    ).rejects.toThrow(PakkeNektet);
    await i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'godkjent'));
    const lest = (await i(som(o.bh.id), (f) => lesPakke(f, p.pakkeId)))!;
    expect(erGodkjent(lest)).toBe(true);
    expect(lest.handlinger.map((h) => [h.handling, h.steg, h.aktorId])).toEqual([
      ['godkjent', 1, leder],
    ]);
    await expect(
      i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'returnert'))
    ).rejects.toThrow(PakkeAvsluttet);
  });

  // Godkjenneren har aktøren og prosjektet i konteksten, uten side og team (GFK-U9).
  const godkjenner = (aktor: string, k: Partial<Kontekst> = {}): Kontekst => ({
    aktor,
    prosjekt: o.prosjekt.id,
    ...k,
  });
  /** Radene i saken i `sak_metadata`, `hendelse` og `notat`, slik konteksten ser dem. */
  const synlig = (k: Kontekst) =>
    i(k, async (f) => {
      const r = await f().input('sak_id', sakId)
        .query(`SELECT COUNT(*) AS n FROM koe.sak_metadata WHERE sak_id = @sak_id;
                SELECT COUNT(*) AS n FROM koe.hendelse WHERE sak_id = @sak_id;
                SELECT COUNT(*) AS n FROM koe.notat WHERE sak_id = @sak_id;`);
      return (r.recordsets as unknown as { n: number }[][]).map((rader) => rader[0].n);
    });
  const egneHandlinger = (k: Kontekst, pakkeId: string) =>
    i(k, async (f) => {
      const r = await f()
        .input('pakke_id', pakkeId)
        .query(`SELECT handling FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id`);
      return r.recordset.map((h: { handling: string }) => h.handling);
    });
  const utenMedlemskap = () =>
    endre(`UPDATE koe.app_project_memberships SET active = 0
            WHERE user_id = '${leder}'`);
  const medMedlemskap = () =>
    endre(`UPDATE koe.app_project_memberships SET active = 1
            WHERE user_id = '${leder}'`);

  it('GFK-U9: godkjenneren når saken og pakken mens pakken er åpen, uten medlemskap og team, og ser ingen interne notater', async () => {
    const p = pakke(TO);
    await iTransaksjon(
      o.datalag.base.pool,
      { aktor: o.bh.id, prosjekt: o.prosjekt.id, side: 'BH', team: catendaId(o.prosjekt.bhTeam)! },
      (r) =>
        settInn(r, 'notat', {
          notat_id: randomUUID(),
          sak_id: sakId,
          prosjekt_id: o.prosjekt.id,
          aktor_id: o.bh.id,
          aktor_rolle: 'BH',
          aktor_team_id: catendaId(o.prosjekt.bhTeam)!,
          tekst: 'Internt notat',
        })
    );
    try {
      const [saker, hendelser, notater] = await synlig(som(o.bh.id));
      expect([saker, notater]).toEqual([1, 1]);
      expect(hendelser).toBeGreaterThan(0);
      // Kontrollsaken: uten pakke når lederen ikke saken.
      expect(await synlig(godkjenner(leder))).toEqual([0, 0, 0]);

      await i(som(o.bh.id), (f) => lagPakke(f, p));
      await utenMedlemskap();
      for (const k of [godkjenner(leder), godkjenner(leder, { side: 'BH', team: raadgiverteam })]) {
        expect(await synlig(k)).toEqual([1, hendelser, 0]);
        expect(
          (await i(k, (f) => lesPakke(f, p.pakkeId)))?.kjede.map((s) => s.godkjennerId)
        ).toEqual([leder]);
      }
      // Entreprenørsiden, et annet prosjekt og en som ikke er valgt, når ingenting.
      const ingen = [
        godkjenner(leder, { side: 'TE', team: catendaId(o.prosjekt.teTeam)! }),
        godkjenner(leder, { prosjekt: o.annetProsjekt.id }),
        godkjenner(o.utenfor.id),
      ];
      for (const k of ingen) {
        expect(await synlig(k)).toEqual([0, 0, 0]);
        expect(await i(k, (f) => lesPakke(f, p.pakkeId))).toBe(null);
      }
      await expect(
        i(godkjenner(leder, { side: 'TE', team: catendaId(o.prosjekt.teTeam)! }), (f) =>
          registrerHandling(f, p.pakkeId, 'godkjent')
        )
      ).rejects.toThrow(PakkeNektet);

      // Trekkingen er teamets (B-04 punkt 3).
      await expect(
        i(godkjenner(leder), (f) => registrerHandling(f, p.pakkeId, 'trukket'))
      ).rejects.toThrow(PakkeNektet);
      await medMedlemskap();
      await i(godkjenner(leder, { side: 'BH', team: raadgiverteam }), (f) =>
        registrerHandling(f, p.pakkeId, 'godkjent')
      );
      const lest = (await i(som(o.bh.id), (f) => lesPakke(f, p.pakkeId)))!;
      expect(erGodkjent(lest)).toBe(true);
      expect(lest.handlinger.map((h) => [h.steg, h.aktorId])).toEqual([[1, leder]]);

      // Pakken er lukket: godkjenneren ser bare sin egen handling.
      await utenMedlemskap();
      for (const k of [godkjenner(leder)]) {
        expect(await synlig(k)).toEqual([0, 0, 0]);
        expect(await i(k, (f) => lesPakke(f, p.pakkeId))).toBe(null);
        expect(await egneHandlinger(k, p.pakkeId)).toEqual(['godkjent']);
      }
      expect(await egneHandlinger(godkjenner(o.utenfor.id), p.pakkeId)).toEqual([]);
      expect(
        await egneHandlinger(
          godkjenner(leder, { side: 'TE', team: catendaId(o.prosjekt.teTeam)! }),
          p.pakkeId
        )
      ).toEqual([]);
      await endre(`UPDATE koe.projects SET is_active = 0 WHERE id = '${o.prosjekt.id}'`);
      expect(await egneHandlinger(godkjenner(leder), p.pakkeId)).toEqual([]);
    } finally {
      await endre(`UPDATE koe.projects SET is_active = 1 WHERE id = '${o.prosjekt.id}'`);
      await medMedlemskap();
    }
  });

  it('GFK-U9: godkjenneren i en åpen pakke leser ingen fristtabell, så verdien regnes av saksbehandleren når pakken lages (#1780)', async () => {
    const grunnlaget = (k: Kontekst) => i(k, (f) => lesFristgrunnlaget(f, sakId, KJERNE));
    expect((await grunnlaget(som(o.bh.id))).frister).toEqual(
      new Map([
        [1, { dato: '2027-06-30', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
      ])
    );
    await i(som(o.bh.id), (f) => lagPakke(f, pakke(TO)));
    expect((await synlig(godkjenner(leder)))[0]).toBe(1);
    expect(await grunnlaget(godkjenner(leder))).toEqual({ frister: new Map(), ikkeForstaatt: [] });
  });

  it('GFK-U9: en returnert pakke lukker tilgangen, og en pakke i en annen sak gir ingen tilgang til denne', async () => {
    const annenSak = await opprettKjernesak(o);
    const p = pakke(TO);
    try {
      await i(som(o.bh.id), (f) => lagPakke(f, { ...p, sakId: annenSak }));
      await utenMedlemskap();
      expect(await synlig(godkjenner(leder))).toEqual([0, 0, 0]);
      await medMedlemskap();
      await i(godkjenner(leder), (f) => registrerHandling(f, p.pakkeId, 'returnert'));
      await utenMedlemskap();
      expect(await i(godkjenner(leder), (f) => lesPakke(f, p.pakkeId))).toBe(null);
      expect(await egneHandlinger(godkjenner(leder), p.pakkeId)).toEqual(['returnert']);
    } finally {
      await medMedlemskap();
    }
  });

  it('GFK-U9: en saksbehandler som er godkjenner i et annet teams åpne pakke, kan lage sin egen pakke i saken', async () => {
    await i(som(o.bh.id), (f) => lagPakke(f, pakke(TO)));
    // Lederen er godkjenneren i pakken over og ser den, men den er ikke teamets.
    const egen = pakke(TO, null, raadgiver);
    await i(som(leder, { team: raadgiverteam }), (f) => lagPakke(f, egen));
    expect(
      (await i(som(leder, { team: raadgiverteam }), (f) => lesPakke(f, egen.pakkeId)))?.kjede.map(
        (s) => s.godkjennerId
      )
    ).toEqual([raadgiver]);
  });

  it('GFK-U34 punkt 3: en godkjenner som ikke lenger er medlem eller har fått leserolle, kan verken godkjenne eller returnere, og teamet kan trekke pakken', async () => {
    for (const setning of ['active = 0', 'viewer_override = 1']) {
      const p = { ...pakke(EN), sakId: await opprettKjernesak(o) };
      await i(som(o.bh.id), (f) => lagPakke(f, p));
      try {
        await endre(`UPDATE koe.app_project_memberships SET ${setning} WHERE user_id = '${leder}'`);
        for (const handling of ['godkjent', 'returnert'] as const)
          await expect(
            i(godkjenner(leder), (f) => registrerHandling(f, p.pakkeId, handling)),
            `${handling} ${setning}`
          ).rejects.toThrow(IkkeLengerMedlem);
        await i(som(o.bh.id), (f) => registrerHandling(f, p.pakkeId, 'trukket'));
      } finally {
        await endre(`UPDATE koe.app_project_memberships SET active = 1, viewer_override = 0
                      WHERE user_id = '${leder}'`);
      }
    }
  });

  it('en returnert pakke er avsluttet og kan erstattes; en åpen pakke kan ikke', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    await expect(i(som(o.bh.id), (f) => lagPakke(f, pakke(EN, p.pakkeId)))).rejects.toThrow(
      PakkeAvsluttet
    );
    await i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'returnert', 'Beløpet må ned'));
    await expect(i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'godkjent'))).rejects.toThrow(
      PakkeAvsluttet
    );
    const ny = pakke(EN, p.pakkeId);
    await i(som(o.bh.id), (f) => lagPakke(f, ny));
    expect((await i(som(o.bh.id), (f) => lesPakke(f, ny.pakkeId)))!.forrigePakkeId).toBe(p.pakkeId);
  });

  it('en pakke erstattes bare én gang, og teamet har høyst én åpen pakke i saken', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    await expect(i(som(o.bh.id), (f) => lagPakke(f, pakke(EN)))).rejects.toThrow(
      /åpen pakke i saken/
    );
    await i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'returnert'));
    const ny = pakke(EN, p.pakkeId);
    await i(som(o.bh.id), (f) => lagPakke(f, ny));
    await i(som(o.bh.id), (f) => registrerHandling(f, ny.pakkeId, 'trukket'));
    await expect(i(som(o.bh.id), (f) => lagPakke(f, pakke(EN, p.pakkeId)))).rejects.toThrow(
      /alt erstattet/
    );
    // En pakke som er godkjent i alle steg, er ikke åpen.
    const godkjent = pakke(EN, ny.pakkeId);
    await i(som(o.bh.id), (f) => lagPakke(f, godkjent));
    await i(som(leder), (f) => registrerHandling(f, godkjent.pakkeId, 'godkjent'));
    await i(som(o.bh.id), (f) => lagPakke(f, pakke(EN)));
  });

  it('to pakker som lages samtidig i samme sak, gir én åpen pakke', async () => {
    const utfall = await Promise.allSettled(
      [pakke(EN), pakke(EN), pakke(EN)].map((p) => i(som(o.bh.id), (f) => lagPakke(f, p)))
    );
    expect(utfall.filter((u) => u.status === 'fulfilled')).toHaveLength(1);
    for (const u of utfall.filter((u) => u.status === 'rejected'))
      expect((u as PromiseRejectedResult).reason).toBeInstanceOf(PakkeAvsluttet);
  });

  it('alle i teamet kan trekke pakken, også når alle steg er godkjent (B-04 punkt 3)', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    await expect(
      i(som(raadgiver, { team: raadgiverteam }), (f) => registrerHandling(f, p.pakkeId, 'trukket'))
    ).rejects.toThrow(PakkeNektet);
    await i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'trukket'));
    expect((await i(som(o.bh.id), (f) => lesPakke(f, p.pakkeId)))!.handlinger).toMatchObject([
      { handling: 'trukket', steg: null, aktorId: leder },
    ]);

    const godkjent = pakke(EN, p.pakkeId);
    await i(som(o.bh.id), (f) => lagPakke(f, godkjent));
    await i(som(leder), (f) => registrerHandling(f, godkjent.pakkeId, 'godkjent'));
    await i(som(o.bh.id), (f) => registrerHandling(f, godkjent.pakkeId, 'trukket'));
    const lest = (await i(som(o.bh.id), (f) => lesPakke(f, godkjent.pakkeId)))!;
    expect(lest.handlinger.map((h) => h.handling)).toEqual(['godkjent', 'trukket']);
    expect(erGodkjent(lest)).toBe(false);
  });

  it('GFK-U9: en i et annet team som ikke er valgt, kan ikke godkjenne pakken; godkjenneren kan', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    await expect(
      i(som(raadgiver, { team: raadgiverteam }), (f) => registrerHandling(f, p.pakkeId, 'godkjent'))
    ).rejects.toThrow(PakkeNektet);
    await i(som(leder, { team: raadgiverteam }), (f) =>
      registrerHandling(f, p.pakkeId, 'godkjent')
    );
  });

  // Konteksten settes uten kontrollen i `transaksjon`, som bare godtar TE og BH.
  const medSide = <T>(aktor: string, side: string, arbeid: Parameters<typeof iTransaksjon<T>>[2]) =>
    iTransaksjon(
      o.datalag.kjoeretid.pool,
      { aktor, prosjekt: o.prosjekt.id, side, team: catendaId(o.prosjekt.bhTeam)! },
      arbeid
    );
  const nummer = (arbeid: Promise<unknown>) =>
    arbeid.then(
      () => undefined,
      (feil: unknown) => {
        expect(feil).toBeInstanceOf(PakkeNektet);
        return feilnummer((feil as Error).cause);
      }
    );

  it('en side som bare begynner med BH, avvises av prosedyrene og ikke først av radsikkerheten (#829 punkt 1)', async () => {
    // Lest som `nvarchar(2)` blir `BHX` til `BH` og slipper forbi kontrollen i
    // prosedyren, så blokkpredikatet stopper skrivingen med 33504 i stedet for 51403.
    expect(await nummer(medSide(o.bh.id, 'BHX', (f) => lagPakke(f, pakke(EN))))).toBe(51403);
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    expect(
      await nummer(medSide(leder, 'BHX', (f) => registrerHandling(f, p.pakkeId, 'godkjent')))
    ).toBe(51403);
    const lest = (await i(som(o.bh.id), (f) => lesPakke(f, p.pakkeId)))!;
    expect(lest.handlinger).toEqual([]);
  });

  it('et brudd på en unik nøkkel gir PakkeAvsluttet, ikke en rå databasefeil (#829 punkt 3)', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    const annenSak = await opprettKjernesak(o);
    const feil = await i(som(o.bh.id), (f) => lagPakke(f, { ...p, sakId: annenSak })).then(
      () => undefined,
      (e: unknown) => e
    );
    expect(feil).toBeInstanceOf(PakkeAvsluttet);
    expect(feilnummer((feil as Error).cause)).toBe(2627);
  });

  // Eieren lagrer en rad som prosedyrens kontroller ikke ser, fordi den ikke er lagret
  // ennå. Prosedyren venter på den unike indeksen og møter raden når eieren lagrer.
  const underSamtidigLagring = async (
    aktor: string,
    rad: (r: Foresp) => Promise<unknown>,
    kall: () => Promise<unknown>
  ) => {
    let utfall: Promise<unknown> | undefined;
    const k = { aktor, prosjekt: o.prosjekt.id, side: 'BH', team: catendaId(o.prosjekt.bhTeam)! };
    await iTransaksjon(o.datalag.base.pool, k, async (r) => {
      await rad(r);
      const { spid } = (await r().query<{ spid: number }>('SELECT @@SPID AS spid')).recordset[0];
      utfall = kall().then(
        () => undefined,
        (e: unknown) => e
      );
      for (let forsoek = 0; ; forsoek++) {
        const venter = await o.datalag.base.pool.request().input('spid', spid).query<{
          antall: number;
        }>('SELECT COUNT(*) AS antall FROM sys.dm_exec_requests WHERE blocking_session_id = @spid');
        if (venter.recordset[0].antall > 0) break;
        if (forsoek === 100) throw new Error('Prosedyren ventet aldri på raden');
        await new Promise((ferdig) => setTimeout(ferdig, 50));
      }
    });
    return utfall;
  };
  const handling = (pakkeId: string, rad: Record<string, unknown>) => (r: Foresp) =>
    settInn(r, 'godkjenningshandling', {
      pakke_id: pakkeId,
      loepenr: 99,
      prosjekt_id: o.prosjekt.id,
      aktor_rolle: 'BH',
      aktor_team_id: catendaId(o.prosjekt.bhTeam),
      ...rad,
    });
  const avsluttetMed2601 = (feil: unknown) => {
    expect(feil).toBeInstanceOf(PakkeAvsluttet);
    expect(feilnummer((feil as Error).cause)).toBe(2601);
  };

  it('en pakke som erstattes samtidig, gir PakkeAvsluttet fra godkjenningspakke_erstattet_en_gang (#860 punkt 2)', async () => {
    // Raden lagres i en sak som sorterer før saken prosedyren låser, så låsen på
    // saken i indeksen ikke venter på den.
    const [foer, etter] = [sakId, await opprettKjernesak(o)].sort();
    const p = { ...pakke(EN), sakId: etter };
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    await i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'returnert'));
    const feil = await underSamtidigLagring(
      o.bh.id,
      (r) =>
        settInn(r, 'godkjenningspakke', {
          pakke_id: randomUUID(),
          prosjekt_id: o.prosjekt.id,
          sak_id: foer,
          forrige_pakke_id: p.pakkeId,
          aktor_id: o.bh.id,
          aktor_rolle: 'BH',
          aktor_team_id: catendaId(o.prosjekt.bhTeam),
          brev: '{}',
          fullmaktsgrunnlag: '{}',
          verdi_gulv: 0,
        }),
      () => i(som(o.bh.id), (f) => lagPakke(f, { ...pakke(EN, p.pakkeId), sakId: etter }))
    );
    avsluttetMed2601(feil);
  });

  it('et samtidig godkjent steg gir PakkeAvsluttet fra godkjenningshandling_godkjent (#860 punkt 2)', async () => {
    const p = pakke(TO);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    const feil = await underSamtidigLagring(
      leder,
      handling(p.pakkeId, {
        handling: 'godkjent',
        steg: 1,
        aktor_id: leder,
      }),
      () => i(som(leder), (f) => registrerHandling(f, p.pakkeId, 'godkjent'))
    );
    avsluttetMed2601(feil);
  });

  it('en samtidig returnert pakke gir PakkeAvsluttet fra godkjenningshandling_avsluttet (#860 punkt 2)', async () => {
    const p = pakke(EN);
    await i(som(o.bh.id), (f) => lagPakke(f, p));
    const feil = await underSamtidigLagring(
      leder,
      handling(p.pakkeId, { handling: 'returnert', aktor_id: leder }),
      () => i(som(o.bh.id), (f) => registrerHandling(f, p.pakkeId, 'trukket'))
    );
    avsluttetMed2601(feil);
  });

  // #2800 punkt 1: sidevilkåret for godkjenneren har ett hjem, som i arbeidsvalget 08.12 i #2765.
  it('bare koe_sikkerhet.godkjennerside avgjør sidevilkåret, og ingen modul leser HR-dataene (GFK-U34)', async () => {
    const moduler = (...moenstre: string[]) =>
      eier(async (r) => {
        const navn = new Set<string>();
        for (const m of moenstre) {
          const svar = await r()
            .input('m', m)
            .query<{ navn: string }>(
              `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn
                 FROM sys.sql_modules WHERE definition LIKE @m`
            );
          for (const rad of svar.recordset) navn.add(rad.navn);
        }
        return [...navn].sort();
      });
    expect(
      await moduler(
        "%SESSION[_]CONTEXT(N'koe[_]side') IS NULL%",
        "%SESSION[_]CONTEXT(N'koe[_]side') IS NOT NULL%"
      )
    ).toEqual(['koe_sikkerhet.godkjennerside']);
    expect(
      await moduler('%hr[_]kopi%', '%fersk[_]fullmakt%', '%koe.rolle%', '%entra[_]tenant%')
    ).toEqual([]);
  });
});

// Kilde: #829 punkt 5. Pakken er godkjent når hvert steg har en godkjenning,
// uavhengig av de unike indeksene som hindrer to godkjenninger i samme steg.
describe('erGodkjent', () => {
  const godkjent = (steg: number): LagretHandling => ({
    handling: 'godkjent',
    steg,
    aktorId: randomUUID(),
    begrunnelse: null,
    tidspunkt: new Date(0),
  });
  const pakke = (godkjennere: number, handlinger: LagretHandling[]): LagretPakke => ({
    pakkeId: randomUUID(),
    sakId: randomUUID(),
    forrigePakkeId: null,
    aktorId: randomUUID(),
    brev: {},
    fullmaktsgrunnlag: {},
    opprettet: new Date(0),
    kjede: Array.from({ length: godkjennere }, (_, n) => ({
      steg: n + 1,
      godkjennerId: randomUUID(),
    })),
    handlinger,
  });

  it('godkjent i hvert steg er godkjent', () => {
    expect(erGodkjent(pakke(2, [godkjent(1), godkjent(2)]))).toBe(true);
  });
  it('to godkjenninger i samme steg dekker ikke det andre', () => {
    expect(erGodkjent(pakke(2, [godkjent(1), godkjent(1)]))).toBe(false);
  });
  it('et steg uten godkjenning er ikke godkjent', () => {
    expect(erGodkjent(pakke(2, [godkjent(1)]))).toBe(false);
  });
  it('en trukket pakke er ikke godkjent, også når hvert steg er det', () => {
    const trukket = { ...godkjent(1), handling: 'trukket' as const, steg: null };
    expect(erGodkjent(pakke(1, [godkjent(1), trukket]))).toBe(false);
  });
});

// Kilde: steget i `koe.godkjenningssteg`, som `koe_api.registrer_godkjenningshandling`
// (`TOP 1 ORDER BY steg`) og `koe_api.ventende_pakker` (`MIN(steg)`) leser (#2765).
describe('ventendeGodkjenner', () => {
  const pakke = (kjede: LagretPakke['kjede'], handlinger: LagretHandling[]): LagretPakke => ({
    pakkeId: randomUUID(),
    sakId: randomUUID(),
    forrigePakkeId: null,
    aktorId: randomUUID(),
    brev: {},
    fullmaktsgrunnlag: {},
    opprettet: new Date(0),
    kjede,
    handlinger,
  });
  const godkjentI = (steg: number): LagretHandling => ({
    handling: 'godkjent',
    steg,
    aktorId: randomUUID(),
    begrunnelse: null,
    tidspunkt: new Date(0),
  });
  const [a, b] = [randomUUID(), randomUUID()];

  it('venter på godkjenneren i det laveste steget uten godkjenning, etter stegnummeret og ikke plassen i listen', () => {
    const kjede = [
      { steg: 2, godkjennerId: a },
      { steg: 3, godkjennerId: b },
    ];
    expect(ventendeGodkjenner(pakke(kjede, []))).toBe(a);
    expect(ventendeGodkjenner(pakke(kjede, [godkjentI(2)]))).toBe(b);
    expect(ventendeGodkjenner(pakke(kjede, [godkjentI(1)]))).toBe(a);
  });
  it('venter ikke på noen når hvert steg er godkjent', () => {
    expect(ventendeGodkjenner(pakke([{ steg: 1, godkjennerId: a }], [godkjentI(1)]))).toBe(null);
  });
});
