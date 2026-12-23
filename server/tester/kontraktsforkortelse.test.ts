/**
 * Forslaget til kontraktsforkortelse, sperrene for den og rettingen av det som er registrert
 * (#3247). Forventningene er resultatene i #3247 og U-7, D-3, D-6, D-7, G-7 og G-12 i BF-54
 * (`docs/domenetabell/brukerforlop/BF-54.md`), med LV-U113, LV-U114 og DL-U19.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { transaksjon } from '../datalag.ts';
import { foreslaaForkortelse, foreslaattForkortelse } from '../kontraktsforkortelse.ts';
import { gjoerKontraktenInaktiv } from '../kontraktsstatus.ts';
import { lesKontraktsoversikt } from '../kontraktsoversikt.ts';
import {
  lesFristtabell,
  lesKontraktsparter,
  Registreringsfeil,
  endreKontraktsteam,
  rettKobling,
  rettKontraktsfrist,
  rettProsjektnavn,
  settKontraktsfrist,
  settKontraktsparter,
  settKontraktssum,
  type Avhengigheter,
  type Kobling,
  type Kontraktsparter,
  type Kontraktsteam,
  type NyFrist,
} from '../registrering.ts';
import { WEBHOOKHENDELSER } from '../webhook.ts';
import { avvisning, iTransaksjon, settInn, type Foresp } from './sqlserver_migrert.ts';
import { opprettKjoeretid, slettAlle, SQLSERVER_TILKOBLING, type Pool } from './sqlserver.ts';
import {
  lagOppsett,
  medLaastTekst,
  opprettKjernesak,
  rydd,
  sendMedTekst,
  startServer,
  type KjorendeServer,
  type Oppsett,
} from './testbase.ts';

const UNIK_BRUDD = 2627;
const HAR_SAKER = 52066;
const BYTTET_UTEN_TEAM = 52067;
const LAAST = 52094;
const I_BRUK = 52095;
const IKKE_BEKREFTET = 52096;
const ENDRET_AV_EN_ANNEN = 52097;

describe('forslaget til kontraktsforkortelse (#3247 resultat 1, U-7)', () => {
  it.each<[string, string, string[], string | null]>([
    ['har forbokstavene og nummer 1', 'Kvernhaugen brannstasjon', [], 'KB1'],
    ['får det neste nummeret når det første er i bruk', 'Kvernhaugen brannstasjon', ['KB1'], 'KB2'],
    ['får det første ledige nummeret', 'Kvernhaugen brannstasjon', ['KB1', 'KB3'], 'KB2'],
    ['har høyst tre bokstaver', 'Lunden skole flerbrukshall rehabilitering', [], 'LSF1'],
    ['hopper over småord', 'Ny flerbrukshall på Lunden', [], 'FL1'],
    ['har de to første bokstavene av ett ord', 'Solenga', [], 'SO1'],
    ['tar med andre bokstav når de er lik BR', 'Bekken rehabilitering', [], 'BER1'],
    ['tar med andre bokstav når de er lik KOE', 'Kanalen omsorgsbolig Ekeberg', [], 'KAOE1'],
    ['tar med tredje bokstav når ett ord gir BR', 'Brannstasjonen', [], 'BRA1'],
    ['tar bokstaven fra det neste ordet når det første er én bokstav', 'E6 Oslo', [], 'EOS1'],
    ['tar bokstaven fra det første ordet som har flere', 'K. O. Ekeberg', [], 'KOEK1'],
    ['mangler når navnet bare gir en dokumentkode', 'P. M.', [], null],
    ['har bare A–Z', 'Østensjø åpen ungdomshall', [], 'OAU1'],
    ['har A for en Å skrevet med to tegn', 'A\u030asen skole', [], 'AS1'],
    ['ser bort fra tall og tegn', '2. byggetrinn, Lunden (fase 3)', [], 'BLF1'],
    ['mangler når navnet ikke har bokstaver', '2027', [], null],
    ['mangler når navnet bare har småord', 'Ny og nye', [], null],
  ])('%s: «%s»', (_, navn, iBruk, forventet) => {
    expect(foreslaattForkortelse(navn, new Set(iBruk))).toBe(forventet);
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)('retting av det som er registrert (#3247)', () => {
  let o: Oppsett;
  let drift: { pool: Pool; slett(): Promise<void> };
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    drift = await opprettKjoeretid(o.datalag.base, { maks: 4, rolle: 'koe_driftsrolle' });
    server = await startServer(o);
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    await slettAlle(drift);
    if (o) await rydd(o);
  }, 60_000);

  const eier = () => o.datalag.base.pool.request();
  let nummer = 0;
  const ledig = () => `N${++nummer}`;

  const parter = (endring: Partial<Kontraktsparter> = {}): Kontraktsparter => ({
    byggherre_navn: 'Byggherren KF',
    totalentreprenor_navn: 'Bygg AS',
    kontraktsforkortelse: ledig(),
    kontraktsnavn: null,
    websak_saksnummer: null,
    byggherre_representant_navn: null,
    byggherre_representant_stilling: null,
    totalentreprenor_representant_navn: null,
    totalentreprenor_representant_stilling: null,
    bh_kopiliste: null,
    te_kopiliste: null,
    bh_opplysninger: null,
    te_opplysninger: null,
    ...endring,
  });
  const lesPartene = async (prosjekt: string) => (await lesKontraktsparter(drift.pool, prosjekt))!;
  const sett = (
    prosjekt: string,
    p: Kontraktsparter,
    lest: Kontraktsparter | null,
    sammeTotalentreprenoer = false
  ) => settKontraktsparter(drift.pool, prosjekt, p, lest, { sammeTotalentreprenoer });
  /** Leser partene og lagrer dem med endringen. */
  const rett = async (prosjekt: string, endring: Partial<Kontraktsparter>, bekreftet = false) => {
    const lest = await lesPartene(prosjekt);
    await sett(prosjekt, { ...lest, ...endring }, lest, bekreftet);
  };
  const nummeret = (kall: Promise<unknown>) =>
    kall.then(
      () => undefined,
      (feil: unknown) => (feil instanceof Registreringsfeil ? feil.nummer : feil)
    );
  const oversikten = async (prosjekt: string) =>
    (await lesKontraktsoversikt(drift.pool)).find((k) => k.prosjekt === prosjekt)!;

  /** En kontrakt med koblingen til Catenda og partene, uten saker. */
  async function kontrakt(p: Kontraktsparter | null = parter()) {
    const prosjekt = `k-${randomUUID()}`;
    await settInn(eier, 'projects', {
      id: prosjekt,
      name: 'Kvernhaugen brannstasjon',
      description: 'Prosjekt Kvernhaugen brannstasjon',
      organisasjon_id: 'org-1',
      is_active: true,
    });
    await settInn(eier, 'catenda_project_configs', {
      internal_project_id: prosjekt,
      catenda_project_id: randomUUID(),
      library_id: randomUUID(),
      folder_id: randomUUID(),
      topic_board_id: randomUUID(),
      is_active: true,
    });
    if (p) await sett(prosjekt, p, null);
    return prosjekt;
  }

  /** Saken og brevet med påberopelsen, sendt over HTTP. */
  async function sendBrevet(sakId?: string) {
    const sak = sakId ?? (await opprettKjernesak(o));
    const kommando = await medLaastTekst(o, sak);
    const svar = await sendMedTekst(server.url, o, sak, {
      versjon: 1,
      kommando,
      kommandoId: randomUUID(),
    });
    return { sak, svar };
  }

  /** Radene i journalen til saken, slik de er lagret. */
  const journalen = (sak: string) =>
    transaksjon(
      o.datalag.base.pool,
      {
        aktor: o.te.id,
        prosjekt: o.prosjekt.id,
        side: 'TE',
        team: catendaId(o.prosjekt.teTeam)!,
      },
      async (f) =>
        (
          await f()
            .input('s', sak)
            .query('SELECT * FROM koe.hendelse WHERE sak_id = @s ORDER BY versjon')
        ).recordset
    );

  /**
   * Holder `foerst` åpen i en transaksjon til `samtidig` venter på den, og lagrer den så. Gir
   * nummeret på feilen fra `samtidig`, eller `undefined`.
   */
  async function mensAapen(
    pool: Pool,
    side: 'TE' | null,
    foerst: (r: Foresp) => Promise<unknown>,
    samtidig: () => Promise<unknown>
  ) {
    let utfall: Promise<unknown> | undefined;
    const kontekst = side && {
      aktor: o.te.id,
      prosjekt: o.prosjekt.id,
      side,
      team: catendaId(o.prosjekt.teTeam)!,
    };
    await iTransaksjon(pool, kontekst, async (r) => {
      await foerst(r);
      const { spid } = (await r().query<{ spid: number }>('SELECT @@SPID AS spid')).recordset[0];
      utfall = nummeret(samtidig());
      for (let forsoek = 0; ; forsoek++) {
        const { recordset } = await eier()
          .input('spid', spid)
          .query('SELECT 1 AS venter FROM sys.dm_exec_requests WHERE blocking_session_id = @spid');
        if (recordset.length) break;
        if (forsoek === 100) throw new Error('Den andre skrivingen ventet aldri');
        await new Promise((ferdig) => setTimeout(ferdig, 50));
      }
    });
    return utfall;
  }

  describe('forkortelsen er unik (resultat 2)', () => {
    it('forslaget hopper over en forkortelse som er i bruk', async () => {
      await kontrakt(parter({ kontraktsforkortelse: 'KB1' }));
      expect(await foreslaaForkortelse(drift.pool, 'Kvernhaugen brannstasjon')).toBe('KB2');
    });

    it('en som er i bruk, avvises med navnet på kontrakten som har den', async () => {
      const p = parter({ kontraktsnavn: 'K201 Totalentreprise' });
      const foerste = await kontrakt(p);
      const andre = await kontrakt(null);
      const feil = await sett(andre, { ...parter(), ...p }, null).catch((x: unknown) => x);
      expect((feil as Registreringsfeil).nummer).toBe(I_BRUK);
      expect((feil as Error).message).toBe(
        `Kontraktsforkortelsen er i bruk av kontrakten «K201 Totalentreprise» med prosjekt-ID-en ${foerste} (52095).`
      );
      expect(await lesKontraktsparter(drift.pool, andre)).toBeNull();
    });

    it.each(['Rehab 100%', '50 %s bygg %d'])(
      'navnet i avvisningen er helt når det har et prosenttegn: «%s»',
      async (kontraktsnavn) => {
        const p = parter({ kontraktsnavn });
        await kontrakt(p);
        const k = await kontrakt(null);
        await expect(sett(k, { ...p, kontraktsnavn: null }, null)).rejects.toThrow(
          `«${kontraktsnavn}»`
        );
      }
    );

    it('en retting til en som er i bruk, avvises', async () => {
      const [a, b] = [await kontrakt(), await kontrakt()];
      const { kontraktsforkortelse } = await lesPartene(a);
      expect(await nummeret(rett(b, { kontraktsforkortelse }))).toBe(I_BRUK);
    });

    it('to samtidige registreringer med samme forkortelse gir én, og den andre venter og avvises', async () => {
      const [a, b] = [await kontrakt(null), await kontrakt(null)];
      const p = parter();
      const feil = await mensAapen(
        drift.pool,
        null,
        (r) =>
          r()
            .input('prosjekt', a)
            .input('byggherre', 'B')
            .input('totalentreprenor', 'T')
            .input('kontraktsforkortelse', p.kontraktsforkortelse)
            .execute('koe_drift.sett_kontraktsparter'),
        () => sett(b, p, null)
      );
      expect(feil).toBe(I_BRUK);
      expect(await lesKontraktsparter(drift.pool, b)).toBeNull();
    });

    it('tabellen avviser den også uten prosedyren', async () => {
      const [a, b] = [await kontrakt(), await kontrakt(null)];
      const { kontraktsforkortelse } = await lesPartene(a);
      expect(
        await avvisning(
          settInn(eier, 'kontraktsparter', {
            prosjekt_id: b,
            byggherre_navn: 'B',
            totalentreprenor_navn: 'T',
            kontraktsforkortelse,
          })
        )
      ).toBe(UNIK_BRUDD);
    });
  });

  describe('rettingen avvises når en annen har endret det samme (resultat 6)', () => {
    it('partene: den andre av to rettinger fra samme lesing avvises, og den første står', async () => {
      const k = await kontrakt(
        parter({
          bh_kopiliste: '[{"navn":"Éva Vik","organisasjon":"Råd AS"}]',
          te_opplysninger: '{"organisasjonsnummer":"987654321","postadresse":{"poststed":"OSLO"}}',
        })
      );
      const lest = await lesPartene(k);
      await sett(k, { ...lest, byggherre_representant_navn: 'Per Vik' }, lest);
      const foer = await lesPartene(k);
      expect(foer).toEqual({ ...lest, byggherre_representant_navn: 'Per Vik' });
      expect(await nummeret(sett(k, { ...lest, websak_saksnummer: '26/1' }, lest))).toBe(
        ENDRET_AV_EN_ANNEN
      );
      expect(await lesPartene(k)).toEqual(foer);
    });

    it.each<[string, Partial<Kontraktsparter>]>([
      ['store og små bokstaver i et navn', { byggherre_navn: 'BYGGHERREN KF' }],
      ['kopilisten', { te_kopiliste: '[{"navn":"Ola Mo","organisasjon":"Bygg AS"}]' }],
      ['opplysningene om en part', { bh_opplysninger: '{"telefon":"21 80 21 80"}' }],
    ])('partene: en endring av %s oppdages', async (_, endring) => {
      const k = await kontrakt();
      const lest = await lesPartene(k);
      await rett(k, endring);
      expect(await nummeret(sett(k, lest, lest))).toBe(ENDRET_AV_EN_ANNEN);
    });

    it('partene: registrert av en annen siden, og en retting uten det som er lest, avvises', async () => {
      const k = await kontrakt();
      expect(await nummeret(sett(k, parter(), null))).toBe(ENDRET_AV_EN_ANNEN);
      const uten = await kontrakt(null);
      expect(await nummeret(sett(uten, parter(), parter()))).toBe(ENDRET_AV_EN_ANNEN);
    });

    it('prosjektets navn', async () => {
      const k = await kontrakt();
      const { navn } = await oversikten(k);
      await rettProsjektnavn(drift.pool, k, 'Første', navn);
      expect(await nummeret(rettProsjektnavn(drift.pool, k, 'Andre', navn))).toBe(
        ENDRET_AV_EN_ANNEN
      );
      expect((await oversikten(k)).navn).toBe('Første');
    });

    it('prosjektets navn kan rettes etter at andre opplysninger er endret', async () => {
      const k = await kontrakt();
      const { navn } = await oversikten(k);
      await rett(k, { kontraktsnavn: 'Ombygging' });
      await rettProsjektnavn(drift.pool, k, 'Nytt navn', navn);
      expect((await oversikten(k)).navn).toBe('Nytt navn');
    });

    it('kontraktssummen, også når den er registrert siden', async () => {
      const k = await kontrakt();
      await settKontraktssum(drift.pool, k, 100, null);
      expect(await nummeret(settKontraktssum(drift.pool, k, 200, null))).toBe(ENDRET_AV_EN_ANNEN);
      await settKontraktssum(drift.pool, k, 300.5, 100);
      expect(await nummeret(settKontraktssum(drift.pool, k, 200, 100))).toBe(ENDRET_AV_EN_ANNEN);
      expect((await lesFristtabell(drift.pool, k)).kontraktssum).toBe(300.5);
    });

    it('en frist', async () => {
      const k = await kontrakt();
      const ny: NyFrist = {
        nummer: 'E.1.2',
        navn: 'Tett bygg',
        dato: '2027-10-01',
        fristtype: 'delfrist',
        dagmulktbelagt: true,
        delensVerdi: 4_000_000,
      };
      const id = await settKontraktsfrist(drift.pool, k, ny, null);
      const [lest] = (await lesFristtabell(drift.pool, k)).frister;
      await rettKontraktsfrist(drift.pool, k, { dato: '2027-11-01' }, lest);
      expect(await nummeret(rettKontraktsfrist(drift.pool, k, { navn: 'Tett tak' }, lest))).toBe(
        ENDRET_AV_EN_ANNEN
      );
      const utenLest = drift.pool
        .request()
        .input('prosjekt', k)
        .input('frist_id', id)
        .input('nummer', null)
        .input('navn', 'Tett tak')
        .input('dato', '2027-10-01')
        .input('dagmulktbelagt', false)
        .input('fristtype', 'delfrist')
        .input('delens_verdi', null)
        .execute('koe_drift.sett_kontraktsfrist');
      expect(await avvisning(utenLest)).toBe(ENDRET_AV_EN_ANNEN);
      expect((await lesFristtabell(drift.pool, k)).frister).toEqual([
        { ...lest, dato: '2027-11-01' },
      ]);
    });
  });

  describe('prosjektets navn i brevene (resultat 5)', () => {
    it('rettes i en inaktiv kontrakt, som fortsatt er inaktiv, og bare navnet er endret', async () => {
      const k = await kontrakt();
      await gjoerKontraktenInaktiv(drift.pool, k, { bekreftetSkriftligAv: ['TE', 'BH'] });
      const foer = await oversikten(k);
      await rettProsjektnavn(drift.pool, k, 'Kvernhaugen beredskapssenter', foer.navn);
      expect(foer.aktiv).toBe(false);
      expect(await oversikten(k)).toEqual({ ...foer, navn: 'Kvernhaugen beredskapssenter' });
      const { recordset } = await eier()
        .input('k', k)
        .query('SELECT description FROM koe.projects WHERE id = @k');
      expect(recordset[0].description).toBe('Prosjekt Kvernhaugen beredskapssenter');
    });

    it.each(['Kvern\nhaugen', 'Kvernhaugen\t', ' Kvernhaugen', 'Kvernhaugen '])(
      'navnet i brevhodet står på én linje, så %j avvises',
      async (navn) => {
        const k = await kontrakt();
        const { navn: lest } = await oversikten(k);
        expect(await nummeret(rettProsjektnavn(drift.pool, k, navn, lest))).toBe(52065);
        expect((await oversikten(k)).navn).toBe(lest);
      }
    );

    it('et tomt navn og en kontrakt som ikke er registrert, avvises', async () => {
      const k = await kontrakt();
      expect(await nummeret(rettProsjektnavn(drift.pool, k, ' ', 'Kvernhaugen brannstasjon'))).toBe(
        52065
      );
      expect(await nummeret(rettProsjektnavn(drift.pool, `${k} `, 'A', 'B'))).toBe(52073);
    });
  });

  describe('koblingen til Catenda (G-12)', () => {
    let iCatenda: string[] = [];
    /** Hvilket Catenda-prosjekt hvert board hører til. */
    const boardene = new Map<string, string>();
    /** Kjøres når Catenda har opprettet boardet, før koblingen lagres. */
    let naarBoardetErOpprettet: () => Promise<unknown> = async () => undefined;
    const avhengigheter = (): Avhengigheter => ({
      pool: async () => drift.pool,
      catenda: () => ({
        oauth: {
          samling: async () => iCatenda.map((id) => ({ user: { id, type: 'team', name: 'Team' } })),
          boardetsProsjekt: async (board: string) => boardene.get(catendaId(board)!) ?? null,
          boardetsTyperOgStatuser: async () => ({ typer: [], statuser: [] }),
          boardeneIProsjektet: async () => [],
          opprettBoard: async (prosjekt: string) => {
            const id = randomUUID();
            boardene.set(catendaId(id)!, catendaId(prosjekt)!);
            await naarBoardetErOpprettet();
            return id;
          },
          opprettType: async () => undefined,
          opprettStatus: async () => undefined,
          bibliotekFinnes: async () => true,
          mappenFinnes: async () => true,
          webhookene: async () =>
            Object.values(WEBHOOKHENDELSER).map((hendelse, id) => ({
              id: String(id),
              hendelse,
              aktiv: true,
            })),
        } as never,
        token: async () => 'token',
      }),
      webhookadresse: () => 'https://termino.example/webhook',
      skriv: () => undefined,
    });
    const koblingen = async (prosjekt: string, endring: Partial<Kobling> = {}) => {
      const lest = await oversikten(prosjekt);
      const kobling: Kobling = {
        catendaProsjekt: lest.catendaProsjekt!,
        bibliotek: lest.bibliotek!,
        mappe: null,
        board: null,
        team: null,
        ...endring,
      };
      return { lest, kobling };
    };

    it('mappen rettes i en inaktiv kontrakt uten at navnet, statusen eller resten av koblingen endres', async () => {
      const k = await kontrakt();
      await gjoerKontraktenInaktiv(drift.pool, k, { bekreftetSkriftligAv: ['TE', 'BH'] });
      const mappe = randomUUID();
      const { lest, kobling } = await koblingen(k, { mappe });
      expect(await rettKobling(avhengigheter(), k, kobling, lest)).toEqual({
        board: lest.board,
        webhookfeil: null,
      });
      expect(await oversikten(k)).toEqual({
        ...lest,
        mappe,
        webhookerKontrollert: expect.any(Date),
        mangler: lest.mangler.filter((m) => m !== 'webhooker'),
      });
    });

    it('en inaktiv kobling blir ikke aktiv', async () => {
      const k = await kontrakt();
      await eier()
        .input('k', k)
        .query(
          'UPDATE koe.catenda_project_configs SET is_active = 0 WHERE internal_project_id = @k'
        );
      const { lest, kobling } = await koblingen(k, { mappe: randomUUID() });
      await rettKobling(avhengigheter(), k, kobling, lest);
      expect((await oversikten(k)).aktiv).toBe(false);
    });

    it('et nytt Catenda-prosjekt krever teamene på nytt, og får dem', async () => {
      const k = await kontrakt();
      const [bh, te] = [catendaId(randomUUID())!, catendaId(randomUUID())!];
      const nytt = { catendaProsjekt: randomUUID(), bibliotek: randomUUID(), mappe: randomUUID() };
      const { lest, kobling } = await koblingen(k, nytt);
      expect(await nummeret(rettKobling(avhengigheter(), k, kobling, lest))).toBe(BYTTET_UTEN_TEAM);
      iCatenda = [bh, te];
      const team = { bh: [bh], te: [te], enTotalentreprenoer: true };
      await rettKobling(avhengigheter(), k, { ...kobling, team }, lest);
      expect(await oversikten(k)).toMatchObject({
        ...nytt,
        board: null,
        team: [
          { team_id: bh, contract_role: 'BH' },
          { team_id: te, contract_role: 'TE' },
        ],
      });
    });

    it('avvises når en annen har endret den siden den ble lest (resultat 6)', async () => {
      const k = await kontrakt();
      const { lest, kobling } = await koblingen(k, { mappe: randomUUID() });
      await rettKobling(avhengigheter(), k, kobling, lest);
      const andre = { ...kobling, mappe: randomUUID() };
      expect(await nummeret(rettKobling(avhengigheter(), k, andre, lest))).toBe(ENDRET_AV_EN_ANNEN);
      expect((await oversikten(k)).mappe).toBe(kobling.mappe);
    });

    it('teamene: avvises når en annen har endret dem siden, og en retting uten team går (resultat 6)', async () => {
      const k = await kontrakt();
      const [bh, te, nytt] = [randomUUID(), randomUUID(), randomUUID()].map((t) => catendaId(t)!);
      iCatenda = [bh, te, nytt];
      const team = { bh: [bh], te: [te], enTotalentreprenoer: true };
      const foerst = await koblingen(k, { team });
      await rettKobling(avhengigheter(), k, foerst.kobling, foerst.lest);

      const { lest, kobling } = await koblingen(k, { mappe: randomUUID(), team });
      await endreKontraktsteam(avhengigheter(), k, { ...team, bh: [bh, nytt] }, lest.team);
      expect(await nummeret(rettKobling(avhengigheter(), k, kobling, lest))).toBe(
        ENDRET_AV_EN_ANNEN
      );
      const naa = await oversikten(k);
      expect(naa.team).toHaveLength(3);
      expect(naa.mappe).toBe(lest.mappe);

      await rettKobling(avhengigheter(), k, { ...kobling, team: null }, lest);
      expect(await oversikten(k)).toMatchObject({ team: naa.team, mappe: kobling.mappe });

      await endreKontraktsteam(avhengigheter(), k, team, naa.team);
      expect(await nummeret(rettKobling(avhengigheter(), k, kobling, naa))).toBe(
        ENDRET_AV_EN_ANNEN
      );
      expect((await oversikten(k)).team).toHaveLength(2);
    });

    // #3302: teamet den andre la til, skal ikke forsvinne, og et team den andre fjernet, skal ikke komme tilbake.
    it.each([
      ['lagt til et team', true],
      ['fjernet et team', false],
    ])('teamene endres ikke når en annen har %s siden de ble lest (#3302)', async (_, lagtTil) => {
      const k = await kontrakt();
      const [bh, te, nytt, andre] = Array.from({ length: 4 }, () => catendaId(randomUUID())!);
      iCatenda = [bh, te, nytt, andre];
      const lagre = (bhTeam: string[], lest: Kontraktsteam[]) =>
        endreKontraktsteam(
          avhengigheter(),
          k,
          { bh: bhTeam, te: [te], enTotalentreprenoer: true },
          lest
        );
      await lagre(lagtTil ? [bh] : [bh, nytt], []);
      const { team: lest } = await oversikten(k);
      await lagre(lagtTil ? [bh, nytt] : [bh], lest);
      const { team: naa } = await oversikten(k);

      const avvist = lagtTil ? [bh, andre] : [bh, nytt, andre];
      expect(await nummeret(lagre(avvist, lest))).toBe(ENDRET_AV_EN_ANNEN);
      expect(await nummeret(lagre(avvist, []))).toBe(ENDRET_AV_EN_ANNEN);
      expect((await oversikten(k)).team).toEqual(naa);
      await lagre(
        [...naa.filter((t) => t.contract_role === 'BH').map((t) => t.team_id), andre],
        naa
      );
      expect((await oversikten(k)).team).toHaveLength(naa.length + 1);
    });

    it('endres den mens boardet opprettes, avvises lagringen med boardet som finnes', async () => {
      const k = await kontrakt();
      const { lest, kobling } = await koblingen(k, { board: { opprett: 'Endringsmeldinger' } });
      const mappe = randomUUID();
      naarBoardetErOpprettet = () =>
        eier()
          .input('k', k)
          .input('m', mappe)
          .query(
            'UPDATE koe.catenda_project_configs SET folder_id = @m WHERE internal_project_id = @k'
          );
      const feil = await rettKobling(avhengigheter(), k, kobling, lest).catch((x: unknown) => x);
      naarBoardetErOpprettet = async () => undefined;
      expect((feil as Registreringsfeil).nummer).toBe(ENDRET_AV_EN_ANNEN);
      expect((feil as Error).message).toMatch(
        /^Boardet «Endringsmeldinger» er opprettet, men koblingen er ikke rettet: /
      );
      expect(await oversikten(k)).toMatchObject({ mappe, board: lest.board });
    });

    it('et annet navn på et nytt board avvises (T-8)', async () => {
      const k = await kontrakt();
      const { lest, kobling } = await koblingen(k, { board: { opprett: 'Andre saker' } });
      await expect(rettKobling(avhengigheter(), k, kobling, lest)).rejects.toThrow(
        /Et nytt board må hete «Endringsmeldinger»/
      );
    });

    it('Catenda-prosjektet kan ikke byttes når kontrakten har saker (U-10)', async () => {
      await opprettKjernesak(o);
      const nytt = { catendaProsjekt: randomUUID(), bibliotek: randomUUID(), mappe: randomUUID() };
      const { lest, kobling } = await koblingen(o.prosjekt.id, nytt);
      expect(await nummeret(rettKobling(avhengigheter(), o.prosjekt.id, kobling, lest))).toBe(
        HAR_SAKER
      );
    });
  });

  // Testene under deler kontrakten i oppsettet, og går fra ingen brev til et sendt brev.
  describe('kontrakten med saker og brev', () => {
    it('et nytt navn på totalentreprenøren krever bekreftelsen når kontrakten har saker (resultat 4, DL-U19)', async () => {
      const uten = await kontrakt();
      await rett(uten, { totalentreprenor_navn: 'Nytt navn AS' });
      expect((await lesPartene(uten)).totalentreprenor_navn).toBe('Nytt navn AS');

      const k = o.prosjekt.id;
      await opprettKjernesak(o);
      const foer = await lesPartene(k);
      for (const navn of ['Nytt navn AS', foer.totalentreprenor_navn.toUpperCase()])
        expect(await nummeret(rett(k, { totalentreprenor_navn: navn }))).toBe(IKKE_BEKREFTET);
      expect(await lesPartene(k)).toEqual(foer);
      await rett(k, { byggherre_navn: 'Byggherren KF' });
      await rett(k, { totalentreprenor_navn: 'Nytt navn AS' }, true);
      expect(await lesPartene(k)).toEqual({
        ...foer,
        byggherre_navn: 'Byggherren KF',
        totalentreprenor_navn: 'Nytt navn AS',
      });
    });

    it('forkortelsen kan rettes når kontrakten har saker, men ikke brev (resultat 3, LV-U113)', async () => {
      const k = o.prosjekt.id;
      expect(await oversikten(k)).toMatchObject({ harBrev: false });
      const kode = ledig();
      await rett(k, { kontraktsforkortelse: kode });
      expect((await lesPartene(k)).kontraktsforkortelse).toBe(kode);
    });

    it('registrert korrespondanse låser den ikke, for det er ikke et brev sendt fra løsningen', async () => {
      const k = o.prosjekt.id;
      const sak = await opprettKjernesak(o);
      await iTransaksjon(
        o.datalag.base.pool,
        { aktor: o.te.id, prosjekt: k, side: 'TE', team: catendaId(o.prosjekt.teTeam)! },
        (r) => settInn(r, 'hendelse', dokument(sak, { beskrivelse: 'Sendt utenfor løsningen' }))
      );
      expect(await oversikten(k)).toMatchObject({ harBrev: false });
      await rett(k, { kontraktsforkortelse: ledig() });
    });

    it('en retting mens det første brevet skrives, venter på brevet og avvises (LV-U113)', async () => {
      const k = o.prosjekt.id;
      const sak = await opprettKjernesak(o);
      const lest = await lesPartene(k);
      const kode = ledig();
      const feil = await mensAapen(
        o.datalag.base.pool,
        'TE',
        async (r) => {
          const svar = await r()
            .input('aktor', o.te.id)
            .input('prosjekt', k)
            .input('med_brevhode', true)
            .execute('koe_api.kontraktsparter');
          expect(svar.recordset[0].kontraktsforkortelse).toBe(lest.kontraktsforkortelse);
          await settInn(r, 'hendelse', dokument(sak, { brevtekst: [] }));
        },
        () => sett(k, { ...lest, kontraktsforkortelse: kode }, lest)
      );
      expect(feil).toBe(LAAST);
      expect(await lesPartene(k)).toEqual(lest);
    });

    it('etter et sendt brev avvises den, også uten prosedyren, og resten kan rettes (resultat 3)', async () => {
      const k = o.prosjekt.id;
      const { svar } = await sendBrevet();
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      expect(await oversikten(k)).toMatchObject({ harBrev: true });
      const foer = await lesPartene(k);
      expect(await nummeret(rett(k, { kontraktsforkortelse: ledig() }))).toBe(LAAST);
      expect(
        await avvisning(
          eier()
            .input('k', k)
            .query(
              "UPDATE koe.kontraktsparter SET kontraktsforkortelse = N'X9' WHERE prosjekt_id = @k"
            )
        )
      ).toBe(LAAST);
      expect(await lesPartene(k)).toEqual(foer);
      await rett(k, { kontraktsnavn: 'Ombygging' });
    });

    it('et sendt brev er uendret etter hver retting (resultat 7, D-7)', async () => {
      const k = o.prosjekt.id;
      const { sak } = await sendBrevet();
      const foer = await journalen(sak);
      const brevet = JSON.parse(foer.at(-1)!.data as string);
      expect(brevet.brevhode.prosjektnavn).toBe('Testmiljøet');

      await rett(
        k,
        {
          byggherre_navn: 'Etter',
          totalentreprenor_navn: 'Etter AS',
          kontraktsnavn: 'Etter',
          websak_saksnummer: '26/9',
          byggherre_representant_navn: 'Etter Vik',
          te_opplysninger: '{"epost":"etter@te.example"}',
        },
        true
      );
      await rettProsjektnavn(drift.pool, k, 'Etter rettingen', 'Testmiljøet');
      await settKontraktssum(drift.pool, k, 100, null);

      expect(await journalen(sak)).toEqual(foer);
      const nytt = await sendBrevet();
      const nyttBrev = JSON.parse((await journalen(nytt.sak)).at(-1)!.data as string);
      expect(nyttBrev.brevhode).toMatchObject({
        prosjektnavn: 'Etter rettingen',
        avsender: { organisasjon: 'Etter AS' },
      });
    });
  });

  /** Et dokument i journalen, skrevet av eieren. */
  const dokument = (sak: string, data: object) => ({
    event_id: randomUUID(),
    sak_id: sak,
    prosjekt_id: o.prosjekt.id,
    event_type: 'dokument_registrert',
    versjon: 2,
    tidsstempel: new Date(),
    aktor_id: o.te.id,
    aktor_rolle: 'TE',
    aktor_team_id: catendaId(o.prosjekt.teTeam)!,
    refererer_til_event_id: null,
    format: 1,
    data: JSON.stringify(data),
    transaksjon: { sql: 'CURRENT_TRANSACTION_ID()' },
    skriving: { sql: "CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)" },
  });
});
