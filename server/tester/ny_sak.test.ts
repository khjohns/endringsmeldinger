/**
 * Saken og den første påberopelsen i én handling over `POST /api/kjerne/saker` med
 * `ny_sak_id`, mot testbasen i SQL Server (#1487). Tilgangen for inngangen prøves i
 * `register.test.ts`; her står det handlingen selv avgjør.
 *
 * Kildene: saken opprettes når den første påberopelsen sendes, og ikke før (KT-U11);
 * jobben for topicen legges inn i samme transaksjon (KT-U3); brevteksten har
 * saksnummeret, så ID-en er bestemt før sendingen (LV-U4, kravet i #1487); tittelen er
 * én verdi (LV-U43); samme kommando-ID med samme innhold gir kvitteringen, og med et
 * annet innhold avvises den (invariant 4, #418).
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { opprettelse } from '../../kjerne/kommandoer/opprettelse.ts';
import { forhaandsvis, forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import type { Brevhode, Journalrad, Sakskode, Vedlegg } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import {
  DOKUMENTET_I_NY_SAK,
  dokumentetINySak,
  medVarseletI,
} from '../../src/lib/kontroll/nysak.ts';
import { catendaId } from '../autorisasjon.ts';
import { STOERSTE_VEDLEGG, VEDLEGG_FOER_SAKEN } from '../vedlegg.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon } from './sqlserver_migrert.ts';
import {
  PAABEROPELSE,
  kall,
  type KjorendeServer,
  lagOppsett,
  medByttetTeam,
  opprettKjernesak,
  type Oppsett,
  rydd,
  sendKommando,
  startServer,
  type Testbruker,
  brevgrunnlagFor,
  KONTRAKTSFORKORTELSE,
} from './testbase.ts';

const SAKER = '/api/kjerne/saker';
const TITTEL = 'Endret fundamentering';
const INNHOLD: Record<string, unknown> = { ...PAABEROPELSE.innhold };
const KRAV = { ...PAABEROPELSE, innhold: INNHOLD };

/** Det neste nummeret for KOE i prosjektet, som en ny sak får; lest før hver test (LV-U46). */
let neste: Sakskode;
let brevhode: Brevhode;

/** Den låste teksten kjernen gir for påberopelsen i en sak som ennå ikke finnes (LV-U2). */
function brevfeltene(
  sakId: string,
  aktoer: string,
  tittel = TITTEL,
  krav: Record<string, unknown> = KRAV,
  vedlegg: ReadonlyMap<string, Vedlegg> = new Map(),
  kontraktsforkortelse: string | null = KONTRAKTSFORKORTELSE,
  varsel?: Record<string, unknown>
) {
  const ny = opprettelse({ type: 'opprett_sak', sakstittel: tittel }, 'TE');
  if (!ny.godtatt) throw new Error('Opprettelsen ble avvist.');
  const opprettet: Journalrad = {
    event_id: randomUUID(),
    sak_id: sakId,
    event_type: 'sak_opprettet',
    versjon: 1,
    tidsstempel: new Date().toISOString(),
    aktor_id: aktoer,
    aktor_rolle: 'TE',
    aktor_team_id: null,
    refererer_til_event_id: null,
    format: ny.format,
    data: ny.data,
  };
  const vis = (kommando: Record<string, unknown>, journal: Journalrad[]) => {
    const vist = forhaandsvis(
      kommando,
      {
        sakId,
        aktoerId: aktoer,
        part: 'TE',
        teamId: null,
        sakskode: neste,
        brevhode,
        kontraktsforkortelse,
        kontraktsfrister: [],
        endringsordren: undefined,
        tidspunkt: () => new Date(),
        nyId: randomUUID,
      },
      journal,
      KJERNE,
      vedlegg
    );
    if (!vist.godtatt)
      throw new Error(`Forhåndsvisningen avviste: ${JSON.stringify(vist.avvisning)}`);
    return vist.hendelser[0];
  };
  if (!varsel) return forhaandsvistBrev(vis(krav, [opprettet]));
  // Klienten kjenner ikke ID-en dokumentet får, som i `kravMotNySak`.
  const dokumentet = {
    ...vis(dokumentetINySak(varsel), [opprettet]),
    event_id: DOKUMENTET_I_NY_SAK,
  };
  return forhaandsvistBrev(vis(medVarseletI(krav, dokumentet), [opprettet, dokumentet]));
}

describe.skipIf(!SQLSERVER_TILKOBLING)(
  'saken og den første påberopelsen i én handling (#1487)',
  () => {
    let o: Oppsett;
    let server: KjorendeServer;

    beforeAll(async () => {
      o = await lagOppsett();
      server = await startServer(o);
    });
    beforeEach(async () => {
      const grunnlag = await brevgrunnlagFor(o, randomUUID());
      neste = { kode: grunnlag.kode, loepenummer: grunnlag.loepenummer };
      brevhode = grunnlag.brevhode;
    });
    afterAll(async () => {
      await server?.stopp();
      if (o) await rydd(o);
    });

    const kropp = (sakId = randomUUID(), endring: Record<string, unknown> = {}) => ({
      kommando_id: randomUUID(),
      ny_sak_id: sakId,
      tittel: TITTEL,
      paaberopelse: KRAV,
      ...brevfeltene(sakId, o.te.id),
      ...endring,
    });

    const send = (k: unknown, bruker: Testbruker = o.te) =>
      kall(server.url, SAKER, { bruker, prosjektId: o.prosjekt.id, kropp: k });

    /** Sakene, hendelsene, kvitteringene og jobbene i prosjektet, lest med konteksten satt. */
    const antall = () =>
      iTransaksjon(
        o.datalag.base.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
        async (r) => {
          const svar = await r().query<Record<string, number>>(
            `SELECT (SELECT COUNT(*) FROM koe.sak_metadata) AS saker,
                  (SELECT COUNT(*) FROM koe.hendelse) AS hendelser,
                  (SELECT COUNT(*) FROM koe.kvittering) AS kvitteringer,
                  (SELECT COUNT(*) FROM koe.jobb) AS jobber`
          );
          return svar.recordset[0];
        }
      );

    const lagret = (sakId: string) =>
      iTransaksjon(
        o.datalag.base.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
        async (r) => {
          const les = (tekst: string) => r().input('sak_id', sql.NVarChar(36), sakId).query(tekst);
          return {
            hendelser: (
              await les(
                `SELECT event_id, event_type, versjon, tidsstempel, aktor_rolle, data
                 FROM koe.hendelse WHERE sak_id = @sak_id ORDER BY versjon`
              )
            ).recordset,
            kvitteringer: (
              await les('SELECT kommando_id, event_id FROM koe.kvittering WHERE sak_id = @sak_id')
            ).recordset,
            jobber: (await les('SELECT jobbtype, tittel FROM koe.jobb WHERE sak_id = @sak_id'))
              .recordset,
            kode: (await les('SELECT kode, loepenummer FROM koe.sak_kode WHERE sak_id = @sak_id'))
              .recordset,
          };
        }
      );

    it('TE oppretter saken med klientens ID og påberopelsen som versjon 2, med jobben og én kvittering (KT-U11, KT-U3)', async () => {
      const sakId = randomUUID();
      const k = kropp(sakId);
      const svar = await send(k);
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      expect(svar.kropp).toMatchObject({ success: true, sak_id: sakId, versjon: 2 });

      const { hendelser, kvitteringer, jobber, kode } = await lagret(sakId);
      expect(hendelser.map((h) => [h.event_type, h.versjon, h.aktor_rolle])).toEqual([
        ['sak_opprettet', 1, 'TE'],
        ['dokument_registrert', 2, 'TE'],
      ]);
      // Samme klokke for begge radene, gitt av basen for skrivingen.
      expect(hendelser[0].tidsstempel).toEqual(hendelser[1].tidsstempel);
      // Tittelen er én verdi i begge radene (LV-U43).
      expect(JSON.parse(hendelser[0].data).sakstittel).toBe(TITTEL);
      // LV-U43: navnet står én gang, i sakstittelen, og brevet er frosset med tittelen (MM-U3 (opphevet av MM-U50)),
      // med koden saken fikk da brevet ble sendt (LV-U27, LV-U46).
      expect(JSON.parse(hendelser[1].data).krav[0]).not.toHaveProperty('tittel');
      expect(kode).toEqual([{ kode: 'koe', loepenummer: expect.any(Number) }]);
      expect(JSON.parse(hendelser[1].data).brevtittel).toBe(
        `Påberopelse av irregulær endring i sak KOE-${kode[0].loepenummer}`
      );
      // Kvitteringen gjelder påberopelsen, så kommando-ID-en har én (#418).
      expect(kvitteringer).toEqual([{ kommando_id: k.kommando_id, event_id: svar.kropp.event_id }]);
      // Topicen lages av jobben, brevet leveres etter den, og så skrives kommentaren (KT-U3, LV-U9, #1444).
      expect(jobber.map((j) => j.jobbtype).sort()).toEqual([
        'brevkommentar',
        'catenda_topic',
        'levering',
      ]);
      expect(jobber.find((j) => j.jobbtype === 'catenda_topic')?.tittel).toBe(TITTEL);
    });

    it('avviser kjernen påberopelsen, finnes ingen sak, ingen hendelse, ingen kvittering og ingen jobb, og ID-en er ledig (KT-U11)', async () => {
      const sakId = randomUUID();
      const foer = await antall();
      const svar = await send(kropp(sakId, { brevtekst: ['Annen tekst'] }));
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
      expect(svar.kropp.error).toBe('REGELBRUDD');
      expect(await antall()).toEqual(foer);

      const igjen = await send(kropp(sakId));
      expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
    });

    it('BH avvises med FEIL_PART, og ingenting skrives (KT-U12 punkt 2)', async () => {
      const foer = await antall();
      const svar = await send(kropp(), o.bh);
      expect(svar.status).toBe(400);
      expect(svar.kropp).toMatchObject({ error: 'REGELBRUDD', rule: 'FEIL_PART' });
      expect(await antall()).toEqual(foer);
    });

    // Kilde: forventet resultat 2 i #3380.
    it('er brukeren flyttet til byggherrens team etter at saken er lagret, gir et nytt forsøk samme svar (#3380)', async () => {
      const k = kropp();
      const foerste = await send(k);
      expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
      const etter = await antall();
      const { teTeam, bhTeam } = o.prosjekt;
      const igjen = await medByttetTeam(o, o.te.subjekt, [teTeam, bhTeam], () => send(k));
      expect([igjen.status, igjen.kropp]).toEqual([201, foerste.kropp]);
      expect(await antall()).toEqual(etter);
    });

    it('samme kommando-ID med samme innhold gir samme svar uten ny sak; med et annet innhold avvises den (#418)', async () => {
      const k = kropp();
      const foerste = await send(k);
      expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
      const etter = await antall();

      const igjen = await send(k);
      expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
      expect(igjen.kropp).toEqual(foerste.kropp);
      expect(await antall()).toEqual(etter);

      const annenSak = randomUUID();
      for (const endret of [
        { ...k, tittel: 'Annen tittel', ...brevfeltene(k.ny_sak_id, o.te.id, 'Annen tittel') },
        // Samme brevtekst, så bare saks-ID-en skiller kommandoene.
        { ...k, ny_sak_id: annenSak },
        { ...k, merking: 'K999-KOE-1-01' },
      ]) {
        const avvist = await send(endret);
        expect(avvist.status, JSON.stringify(avvist.kropp)).toBe(422);
        expect(avvist.kropp.error).toBe('KOMMANDO_ID_BRUKT');
      }
      expect(await antall()).toEqual(etter);
    });

    it('en brukt saks-ID avvises med SAK_ID_BRUKT, og ingenting skrives (#1487)', async () => {
      const sakId = randomUUID();
      expect((await send(kropp(sakId))).status).toBe(201);
      const foer = await antall();
      const svar = await send(kropp(sakId));
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(409);
      expect(svar.kropp.error).toBe('SAK_ID_BRUKT');
      expect(await antall()).toEqual(foer);
    });

    it.each([
      ['et ukjent felt', { aktor_id: 'x' }, 'Ukjente felt: aktor_id.'],
      [
        'et ukjent felt i varselet',
        { varsel: { aktor_id: 'x' } },
        'Ukjente felt i varsel: aktor_id.',
      ],
      ['en saks-ID som ikke er en UUID', { ny_sak_id: 'SAK-1' }, 'ny_sak_id mangler'],
      [
        'en saks-ID med store bokstaver',
        { ny_sak_id: randomUUID().toUpperCase() },
        'ny_sak_id mangler',
      ],
      ['ingen tittel', { tittel: undefined }, 'tittel mangler'],
      ['en tittel med bare mellomrom', { tittel: '   ' }, 'tittel mangler'],
      // Kjernen trimmer sakstittelen og ville gitt to verdier for én tittel (LV-U43).
      [
        'en tittel med mellomrom i kanten',
        { tittel: ` ${TITTEL} ` },
        'tittel begynner eller slutter',
      ],
      [
        'en annen kommando enn kravet om forholdet',
        { paaberopelse: { ...KRAV, spor: 'vederlag' } },
        'paaberopelse må være',
      ],
      [
        'tittelen i innholdet',
        { paaberopelse: { ...KRAV, innhold: { ...INNHOLD, tittel: TITTEL } } },
        'paaberopelse.innhold må være',
      ],
      [
        'brevteksten i påberopelsen',
        { paaberopelse: { ...KRAV, brevtekst: [] } },
        'paaberopelse har ikke brevtekst',
      ],
    ])('avviser %s med 400 før noe skrives', async (_navn, endring, melding) => {
      const foer = await antall();
      const svar = await send(kropp(undefined, endring));
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
      expect(String(svar.kropp.message)).toContain(melding);
      expect(await antall()).toEqual(foer);
    });

    describe('saken den nye kommer fra (GR-U40 punkt 9 og 10, VS-U146 punkt 20, #3671)', () => {
      const les = (sakId: string, bruker: Testbruker = o.te) =>
        kall(server.url, `${SAKER}/${sakId}`, { bruker, prosjektId: o.prosjekt.id });

      /** En sak der påberopelsen er sendt, og så trukket når `trukket` er satt. */
      async function gammelSak(trukket = true): Promise<string> {
        const sakId = await opprettKjernesak(o);
        const kommandoer = [PAABEROPELSE, ...(trukket ? [{ type: 'trekk', spor: 'forhold' }] : [])];
        for (const [i, kommando] of kommandoer.entries()) {
          const svar = await sendKommando(server.url, o, sakId, { versjon: i + 1, kommando });
          expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
        }
        await lesNeste();
        return sakId;
      }

      async function lesNeste() {
        const { kode, loepenummer } = await brevgrunnlagFor(o, randomUUID());
        neste = { kode, loepenummer };
      }

      async function nySakFra(fra: string, endring: Record<string, unknown> = {}) {
        const k = kropp(randomUUID(), { opprettet_fra_sak: fra, ...endring });
        const svar = await send(k);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
        await lesNeste();
        return { k, svar };
      }

      it('lagres i den nye saken, og den gamle får henvisningsraden med relasjonen i samme transaksjon', async () => {
        const gammel = await gammelSak();
        const { k } = await nySakFra(gammel);
        const ny = k.ny_sak_id;

        // Brevet er det totalentreprenøren så, uten et ord om den gamle saken.
        expect((await lagret(ny)).hendelser.map((h) => [h.event_type, h.versjon])).toEqual([
          ['sak_opprettet', 1],
          ['dokument_registrert', 2],
        ]);
        const { rader, relasjoner } = await iTransaksjon(
          o.datalag.base.pool,
          { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
          async (r) => {
            const med = () =>
              r().input('ny', sql.NVarChar(36), ny).input('gammel', sql.NVarChar(36), gammel);
            return {
              rader: (
                await med().query(
                  `SELECT sak_id, event_id, event_type, versjon, aktor_rolle, data,
                          CAST(transaksjon AS nvarchar(20)) AS transaksjon
                     FROM koe.hendelse WHERE sak_id IN (@ny, @gammel) ORDER BY versjon`
                )
              ).recordset,
              relasjoner: (
                await med().query(
                  'SELECT sak_id, fra_sak_id, art FROM koe.sakrelasjon WHERE sak_id IN (@ny, @gammel)'
                )
              ).recordset,
            };
          }
        );
        const opprettet = rader.find((r) => r.sak_id === ny && r.versjon === 1)!;
        expect(JSON.parse(opprettet.data)).toEqual({
          sakstittel: TITTEL,
          sakstype: 'krav_om_endringsordre',
          opprettet_fra_sak: gammel,
        });
        const henvisning = rader.filter((r) => r.sak_id === gammel).at(-1)!;
        expect(henvisning).toMatchObject({
          event_type: 'henvisning_fra_sak',
          versjon: 4,
          aktor_rolle: 'TE',
          transaksjon: opprettet.transaksjon,
        });
        expect(JSON.parse(henvisning.data)).toEqual({
          art: 'ny_sak_opprettet',
          fra_sak: ny,
          fra_hendelse: opprettet.event_id.toLowerCase(),
        });
        expect(relasjoner).toEqual([{ sak_id: gammel, fra_sak_id: ny, art: 'ny_sak_opprettet' }]);
      });

      it('begge partene ser den andre saken fra begge, og trekket i den gamle slik det er når saken leses', async () => {
        const gammel = await gammelSak(false);
        const gammelKode = (await lagret(gammel)).kode[0];
        const { k } = await nySakFra(gammel);
        const nyKode = (await lagret(k.ny_sak_id)).kode[0];
        const fra = {
          sak_id: gammel,
          sakskode: gammelKode,
          sakstittel: 'Skiva',
          forstaatt: true,
          avslutning: null,
        };
        for (const bruker of [o.te, o.bh]) {
          expect((await les(k.ny_sak_id, bruker)).kropp).toMatchObject({
            opprettet_fra: fra,
            nye_saker: [],
          });
          expect((await les(gammel, bruker)).kropp).toMatchObject({
            opprettet_fra: null,
            nye_saker: [
              { sak_id: k.ny_sak_id, sakskode: nyKode, sakstittel: TITTEL, avslutning: null },
            ],
          });
        }

        const trekk = await sendKommando(server.url, o, gammel, {
          versjon: 3,
          kommando: { type: 'trekk', spor: 'forhold' },
        });
        expect(trekk.status, JSON.stringify(trekk.kropp)).toBe(201);
        expect((await les(k.ny_sak_id, o.bh)).kropp.opprettet_fra).toEqual({
          ...fra,
          avslutning: {
            betegnelse: 'paaberopelsen_trukket',
            dato: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
          },
        });
      });

      it('en avsluttet sak kan tas opp i flere nye saker, og den viser alle i rekkefølgen de ble opprettet', async () => {
        const gammel = await gammelSak();
        const nye = [await nySakFra(gammel), await nySakFra(gammel), await nySakFra(gammel)].map(
          ({ k }) => k.ny_sak_id
        );
        const { nye_saker } = (await les(gammel)).kropp;
        expect((nye_saker as { sak_id: string }[]).map((s) => s.sak_id)).toEqual(nye);
      });

      it('kontrollsak: uten feltet er saken ikke knyttet til noen', async () => {
        const k = kropp();
        expect((await send(k)).status).toBe(201);
        expect((await les(k.ny_sak_id)).kropp).toMatchObject({
          opprettet_fra: null,
          nye_saker: [],
        });
        const [opprettet] = (await lagret(k.ny_sak_id)).hendelser;
        expect(JSON.parse(opprettet.data)).not.toHaveProperty('opprettet_fra_sak');
      });

      it('en ukjent sak og en sak i et annet prosjekt gir samme avslag, og ingenting skrives (RV-07)', async () => {
        const fremmed = await opprettKjernesak(o, o.annetProsjekt);
        const foer = await antall();
        const svarene = [];
        for (const fra of [randomUUID(), fremmed])
          svarene.push(await send(kropp(randomUUID(), { opprettet_fra_sak: fra })));
        expect(svarene[0].status).toBe(403);
        expect(svarene[0].kropp.error).toBe('FORBIDDEN');
        expect(svarene[1].status).toBe(svarene[0].status);
        expect(svarene[1].kropp).toEqual(svarene[0].kropp);
        expect(await antall()).toEqual(foer);
      });

      it.each([
        ['en tekst som ikke er en UUID', 'KOE-1', 403],
        ['et tall', 17, 400],
        ['et objekt', { id: randomUUID() }, 400],
        ['en liste', [randomUUID()], 400],
        ['null', null, 400],
      ])('%s avvises, og ingenting skrives', async (_hva, verdi, status) => {
        const foer = await antall();
        const svar = await send(kropp(randomUUID(), { opprettet_fra_sak: verdi }));
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(status);
        expect(await antall()).toEqual(foer);
      });

      it('saken kan ikke komme fra seg selv', async () => {
        const gammel = await gammelSak();
        const svar = await send(
          kropp(randomUUID(), { ny_sak_id: gammel, opprettet_fra_sak: gammel })
        );
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
      });

      it('et nytt forsøk gir ingen ny henvisningsrad, og en annen sak under samme kommando-ID avvises (#418)', async () => {
        const gammel = await gammelSak();
        const annen = await gammelSak();
        const { k, svar } = await nySakFra(gammel);
        const foer = await antall();
        const igjen = await send(k);
        expect(igjen.status).toBe(201);
        expect(igjen.kropp).toEqual(svar.kropp);
        const endret = await send({ ...k, opprettet_fra_sak: annen });
        expect(endret.status).toBe(422);
        expect(endret.kropp.error).toBe('KOMMANDO_ID_BRUKT');
        expect(await antall()).toEqual(foer);
      });

      it('avviser kjernen påberopelsen, får den gamle saken ingen henvisningsrad', async () => {
        const gammel = await gammelSak();
        const foer = await antall();
        const svar = await send(
          kropp(randomUUID(), { opprettet_fra_sak: gammel, brevtekst: ['En annen tekst.'] })
        );
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(await antall()).toEqual(foer);
      });

      it('byggherren kan ikke opprette en sak fra en annen (KT-U12 punkt 2)', async () => {
        const gammel = await gammelSak();
        const foer = await antall();
        const svar = await send(kropp(randomUUID(), { opprettet_fra_sak: gammel }), o.bh);
        expect(svar.kropp.rule, JSON.stringify(svar.kropp)).toBe('FEIL_PART');
        expect(await antall()).toEqual(foer);
      });

      it('en sak i prosjektet som TS-kjernen ikke har skrevet, finnes ikke', async () => {
        const fremmed = await opprettKjernesak(o, o.prosjekt, null);
        const foer = await antall();
        const svar = await send(kropp(randomUUID(), { opprettet_fra_sak: fremmed }));
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(404);
        expect(await antall()).toEqual(foer);
      });
    });

    describe('vedleggene lastet opp før saken, og varselet etter punkt 32.2 (#1037)', () => {
      const PDF = Buffer.from('%PDF-1.4\n%%EOF\n');
      const UTEN_SAK = '/api/kjerne/vedlegg';
      const kontekst = () => ({
        aktor: o.te.id,
        prosjekt: o.prosjekt.id,
        side: 'TE' as const,
        team: catendaId(o.prosjekt.teTeam)!,
      });

      async function lastOpp(bruker: Testbruker = o.te, filnavn = 'varsel.pdf', innhold = PDF) {
        const svar = await fetch(`${server.url}${UTEN_SAK}`, {
          method: 'POST',
          headers: {
            Cookie: `__Host-koe_session=${bruker.token}`,
            'X-CSRF-Token': bruker.csrf,
            'X-Project-ID': o.prosjekt.id,
            'Content-Type': 'application/octet-stream',
            'X-Filnavn': encodeURIComponent(filnavn),
          },
          body: new Uint8Array(innhold),
        });
        const kropp = (await svar.json()) as Record<string, unknown> & { vedlegg?: Vedlegg };
        // Kjernen får bare feltene den leser, som serveren gir den (`lesVedleggUtenSak`).
        const v = kropp.vedlegg;
        return {
          status: svar.status,
          kropp,
          vedlegg: v && {
            vedlegg_id: v.vedlegg_id,
            filnavn: v.filnavn,
            innhold_sha256: v.innhold_sha256,
          },
        };
      }

      /** Vedleggene uten sak og vedleggene i saken, lest i teamets kontekst. */
      const vedleggene = (sakId: string) =>
        iTransaksjon(o.datalag.base.pool, kontekst(), async (r) => ({
          utenSak: (
            await r().query<{ id: string }>(
              'SELECT LOWER(CONVERT(nvarchar(36), vedlegg_id)) AS id FROM koe.vedlegg_uten_sak'
            )
          ).recordset.map((v) => v.id),
          iSaken: (
            await r()
              .input('sak_id', sql.NVarChar(36), sakId)
              .query<{ id: string; bundet: string | null }>(
                `SELECT LOWER(CONVERT(nvarchar(36), vedlegg_id)) AS id,
                      LOWER(CONVERT(nvarchar(36), bundet_av_event_id)) AS bundet
                 FROM koe.vedlegg WHERE sak_id = @sak_id`
              )
          ).recordset,
        }));

      /** Kroppen med påberopelsen, vedleggene og eventuelt varselet, med brevteksten for dem. */
      function medVedlegg(
        vedlegg: Vedlegg[],
        varsel?: {
          sendt: string;
          korrespondansetype: 'brev' | 'e_post';
          sendemaate?: 'post';
          beskrivelse?: string;
          dokumentasjon: string[];
        },
        sakId = randomUUID()
      ) {
        const krav = { ...KRAV, dokumentasjon: vedlegg.map((v) => v.vedlegg_id) };
        const oppslag = new Map(vedlegg.map((v) => [v.vedlegg_id, v]));
        return kropp(sakId, {
          paaberopelse: krav,
          ...brevfeltene(sakId, o.te.id, TITTEL, krav, oppslag, undefined, varsel),
          ...(varsel ? { varsel } : {}),
        });
      }

      /** E-posten totalentreprenøren varslet med, som dokument. */
      const epost = (v: Vedlegg, sendt = iDag()) => ({
        sendt,
        korrespondansetype: 'e_post' as const,
        beskrivelse: 'E-posten til byggelederen.',
        dokumentasjon: [v.vedlegg_id],
      });

      const iDag = () => new Date().toISOString().slice(0, 10);

      it('en e-post som varsel lagres som dokument før påberopelsen, som bygger på varselet i det (VS-U146 punkt 10, KT-U11, #1037)', async () => {
        const opplastet = await lastOpp();
        expect(opplastet.status, JSON.stringify(opplastet.kropp)).toBe(201);
        const v = opplastet.vedlegg!;
        const sendt = '2026-10-01';
        const k = medVedlegg([v], epost(v, sendt));
        const svar = await send(k);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);

        const { hendelser, kvitteringer, kode } = await lagret(k.ny_sak_id);
        expect(hendelser.map((h) => [h.event_type, h.versjon])).toEqual([
          ['sak_opprettet', 1],
          ['dokument_lagt_til', 2],
          ['dokument_registrert', 3],
        ]);
        const [, dokumentet, paaberopelsen] = hendelser;
        const data = JSON.parse(dokumentet.data);
        expect(data).toMatchObject({ sendt, korrespondansetype: 'e_post', dokumentasjon: [v] });
        // Dokumentet er ikke et brev og får ikke nummer, så påberopelsen er det første brevet.
        expect(data).not.toHaveProperty('brevtekst');
        expect(JSON.parse(paaberopelsen.data)).toMatchObject({
          brevnummer: 1,
          krav: [
            {
              varsler: [
                {
                  id: data.innhold[0].varsel_id,
                  hjemmel: '32.2',
                  henvisning: { dokument: dokumentet.event_id.toLowerCase(), dato: sendt },
                },
              ],
            },
          ],
        });
        expect(kode).toHaveLength(1);
        // Svaret og kvitteringen gjelder påberopelsen, og versjonen er sakens (#1507).
        expect(svar.kropp).toMatchObject({
          sak_id: k.ny_sak_id,
          event_id: paaberopelsen.event_id.toLowerCase(),
          versjon: 3,
        });
        // Dokumentet har sin egen kvittering, under en annen kommando-ID (#418).
        expect(kvitteringer).toHaveLength(2);
        expect(kvitteringer).toContainEqual({
          kommando_id: k.kommando_id,
          event_id: svar.kropp.event_id,
        });

        const { utenSak, iSaken } = await vedleggene(k.ny_sak_id);
        expect(utenSak).not.toContain(v.vedlegg_id);
        expect(iSaken).toEqual([{ id: v.vedlegg_id, bundet: dokumentet.event_id.toLowerCase() }]);

        // Samme kommando-ID gir samme svar, uten ny sak, hendelse eller kvittering (#418).
        const foer = await antall();
        const igjen = await send(k);
        expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
        expect(igjen.kropp).toEqual(svar.kropp);
        expect(await antall()).toEqual(foer);

        // Uten varselet er det et annet innhold under samme kommando-ID (#418).
        const utenVarsel = await send({ ...k, varsel: undefined });
        expect(utenVarsel.status, JSON.stringify(utenVarsel.kropp)).toBe(422);
        expect(utenVarsel.kropp.error).toBe('KOMMANDO_ID_BRUKT');
        expect(await antall()).toEqual(foer);
      });

      it('med et dokument og en sak den nye kommer fra, får den gamle saken henvisningsraden (GR-U40 punkt 9, #3671)', async () => {
        const gammel = await opprettKjernesak(o);
        const v = (await lastOpp()).vedlegg!;
        const k = { ...medVedlegg([v], epost(v, '2026-10-01')), opprettet_fra_sak: gammel };
        const svar = await send(k);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
        expect(svar.kropp.versjon).toBe(3);
        const { hendelser } = await lagret(gammel);
        expect(hendelser.map((h) => h.event_type)).toEqual(['sak_opprettet', 'henvisning_fra_sak']);
        expect(JSON.parse(hendelser[1].data)).toMatchObject({
          art: 'ny_sak_opprettet',
          fra_sak: k.ny_sak_id,
        });
      });

      it('dokumentet leveres til mappen med koden påberopelsen gir saken, og har ingen egen PDF (#3027, LV-U11)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const k = medVedlegg([v], epost(v));
        const svar = await send(k);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
        const rader = await iTransaksjon(o.datalag.base.pool, kontekst(), (r) =>
          r()
            .input('sak_id', sql.NVarChar(36), k.ny_sak_id)
            .query<{ innhold: string }>(
              `SELECT o.innhold FROM koe.leveringsoppdrag o
                 JOIN koe.hendelse h ON h.event_id = o.event_id
                WHERE o.sak_id = @sak_id ORDER BY h.versjon`
            )
        );
        const [dokumentet, brevet] = rader.recordset.map((x) => JSON.parse(x.innhold));
        expect(brevet.maal.mapper.sak).toMatch(/^KOE-\d{3}$/);
        expect(dokumentet.maal.mapper).toEqual(brevet.maal.mapper);
        expect(dokumentet).toMatchObject({ dokument: null, brev: { brevtekst: null } });
      });

      it('er e-posten sendt etter i dag, avvises den, og ingen sak, hendelse, kvittering eller jobb finnes, og vedlegget ligger fortsatt uten sak (KT-U11)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const k = medVedlegg([v], epost(v));
        const foer = await antall();
        const imorgen = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
        const svar = await send({ ...k, varsel: epost(v, imorgen) });
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(svar.kropp).toMatchObject({ error: 'REGELBRUDD', rule: 'DATO_ETTER_BREVET' });
        expect(await antall()).toEqual(foer);
        const { utenSak, iSaken } = await vedleggene(k.ny_sak_id);
        expect(utenSak).toContain(v.vedlegg_id);
        expect(iSaken).toEqual([]);
      });

      it('avviser kjernen påberopelsen etter at dokumentet er skrevet, rulles også dokumentet og saken tilbake (KT-U11)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const k = medVedlegg([v], epost(v));
        const foer = await antall();
        const svar = await send({ ...k, brevtekst: ['Annen tekst'] });
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(svar.kropp).toMatchObject({ error: 'REGELBRUDD', rule: 'ANNEN_BREVTEKST' });
        expect(await antall()).toEqual(foer);
        expect((await vedleggene(k.ny_sak_id)).utenSak).toContain(v.vedlegg_id);

        const igjen = await send(k);
        expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
      });

      it('BH kan ikke opprette saken med et dokument, og ingenting skrives (KT-U12 punkt 2)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const foer = await antall();
        const svar = await send(medVedlegg([v], epost(v)), o.bh);
        expect(svar.kropp.rule, JSON.stringify(svar.kropp)).toBe('FEIL_PART');
        expect(await antall()).toEqual(foer);
      });

      it('et dokument uten fil gir 400 før noe skrives (OV-U153)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const k = medVedlegg([v], epost(v));
        const foer = await antall();
        const svar = await send({ ...k, varsel: { ...epost(v), dokumentasjon: [] } });
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(String(svar.kropp.message)).toContain('varsel.dokumentasjon mangler');
        expect(await antall()).toEqual(foer);
      });

      it('klienten kan ikke oppgi hvilket varsel påberopelsen bygger på, for ID-ene finnes ikke før saken (VS-U146 punkt 10)', async () => {
        const foer = await antall();
        const svar = await send(
          kropp(randomUUID(), { paaberopelse: { ...KRAV, varsler: ['paaberopelsen'] } })
        );
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(String(svar.kropp.message)).toContain('paaberopelse har ikke varsler');
        expect(await antall()).toEqual(foer);
      });

      it('avviser kjernen påberopelsen, flyttes ikke vedlegget, og det kan brukes i en ny opprettelse (KT-U11)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const k = medVedlegg([v]);
        const foer = await antall();
        const svar = await send({ ...k, brevtekst: ['Annen tekst'] });
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(svar.kropp.error).toBe('REGELBRUDD');
        expect(await antall()).toEqual(foer);
        expect((await vedleggene(k.ny_sak_id)).utenSak).toContain(v.vedlegg_id);

        const igjen = await send(k);
        expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
        expect((await vedleggene(k.ny_sak_id)).utenSak).not.toContain(v.vedlegg_id);
      });

      it('et vedlegg som ikke er lastet opp uten sak, gir VEDLEGG_FINNES_IKKE, og ingenting skrives (#1037)', async () => {
        const ukjent: Vedlegg = {
          vedlegg_id: randomUUID(),
          filnavn: 'ukjent.pdf',
          innhold_sha256: '0'.repeat(64),
        };
        const foer = await antall();
        const svar = await send(medVedlegg([ukjent]));
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(svar.kropp).toMatchObject({ error: 'REGELBRUDD', rule: 'VEDLEGG_FINNES_IKKE' });
        expect(await antall()).toEqual(foer);
      });

      it('et dokument i varselet som ikke står ved påberopelsen, gir 400 før noe skrives (svar 2 i #1487)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const annet = (await lastOpp(o.te, 'annet.pdf')).vedlegg!;
        const k = { ...medVedlegg([v], epost(v)), varsel: epost(annet) };
        const foer = await antall();
        const svar = await send(k);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(String(svar.kropp.message)).toContain('står ikke i paaberopelse.dokumentasjon');
        expect(await antall()).toEqual(foer);
        const { utenSak } = await vedleggene(k.ny_sak_id);
        expect(utenSak).toEqual(expect.arrayContaining([v.vedlegg_id, annet.vedlegg_id]));
      });

      it('BH kan ikke laste opp et vedlegg uten sak (KT-U10)', async () => {
        const svar = await lastOpp(o.bh);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(403);
      });

      it('BH avvises før kroppen leses: en fil over 15 MiB gir 403 og ikke 413 (KT-U10, #815 punkt 1)', async () => {
        const svar = await lastOpp(o.bh, 'stor.pdf', Buffer.alloc(STOERSTE_VEDLEGG + 1, 0x41));
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(403);
        expect(svar.kropp.error).toBe('FORBIDDEN');
      });

      it('TE sletter et vedlegg uten sak, og en ny sletting gir 404 (#1037)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const slett = () =>
          kall(server.url, `${UTEN_SAK}/${v.vedlegg_id}`, {
            bruker: o.te,
            prosjektId: o.prosjekt.id,
            metode: 'DELETE',
          });
        const svar = await slett();
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
        expect((await vedleggene(randomUUID())).utenSak).not.toContain(v.vedlegg_id);
        const igjen = await slett();
        expect(igjen.status).toBe(404);
        expect(igjen.kropp.error).toBe('VEDLEGG_FINNES_IKKE');
      });

      it('BH sletter ikke et vedlegg uten sak: 403 som for opplastingen, og vedlegget står (KT-U10)', async () => {
        const v = (await lastOpp()).vedlegg!;
        const svar = await kall(server.url, `${UTEN_SAK}/${v.vedlegg_id}`, {
          bruker: o.bh,
          prosjektId: o.prosjekt.id,
          metode: 'DELETE',
        });
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(403);
        expect(svar.kropp.error).toBe('FORBIDDEN');
        expect((await vedleggene(randomUUID())).utenSak).toContain(v.vedlegg_id);
      });
    });
  }
);

describe('vedleggene før saken uten entydig team (#1037)', () => {
  // Uten team finnes det ikke noe utkast å lese eller skrive (CLAUDE.md), så slettingen
  // svarer 403 før basen spørres; et datalag som kaster, viser at den ikke spørres. For
  // opplastingen avviser `lesFil` uten team før kroppen leses.
  const slett = VEDLEGG_FOER_SAKEN.find((r) => r.metode === 'DELETE')!;
  const avh = {
    get datalag(): never {
      throw new Error('Basen spørres ikke uten team.');
    },
  } as unknown as Parameters<typeof slett.behandle>[1];

  it('slettingen svarer 403 MANGLER_TEAM', async () => {
    const [status, kropp] = (await slett.behandle(
      {
        bruker: { id: randomUUID() },
        prosjekt: { prosjektId: 'p' },
        side: { rolle: 'TE', teamId: null },
        kropp: {},
        ressurs: randomUUID(),
        fil: null,
      } as unknown as Parameters<typeof slett.behandle>[0],
      avh
    )) as [number, Record<string, unknown>];
    expect(status).toBe(403);
    expect(kropp.error).toBe('MANGLER_TEAM');
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)(
  'et prosjekt uten kontraktsforkortelse (S2 A i #1497)',
  () => {
    // Kilde: arbeidsvalget S2 A i #1497. Uten forkortelsen kan brevet ikke merkes etter
    // LV-U44, og sendingen avvises med en melding om at forkortelsen mangler.
    let o: Oppsett;
    let server: KjorendeServer;

    beforeAll(async () => {
      o = await lagOppsett(undefined, { utenKontraktsforkortelse: true });
      server = await startServer(o);
    });
    beforeEach(async () => {
      const grunnlag = await brevgrunnlagFor(o, randomUUID());
      neste = { kode: grunnlag.kode, loepenummer: grunnlag.loepenummer };
      brevhode = grunnlag.brevhode;
    });
    afterAll(async () => {
      await server?.stopp();
      if (o) await rydd(o);
    });

    const hendelser = () =>
      iTransaksjon(
        o.datalag.base.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
        async (r) =>
          (await r().query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.hendelse')).recordset[0].n
      );

    it('opprettelsen med påberopelsen avvises med KONTRAKTSFORKORTELSE_MANGLER, og ingenting skrives', async () => {
      const sakId = randomUUID();
      const foer = await hendelser();
      const svar = await kall(server.url, SAKER, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: {
          kommando_id: randomUUID(),
          ny_sak_id: sakId,
          tittel: TITTEL,
          paaberopelse: KRAV,
          ...brevfeltene(sakId, o.te.id, TITTEL, KRAV, new Map(), o.kontraktsforkortelse),
        },
      });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(409);
      expect(svar.kropp.error).toBe('KONTRAKTSFORKORTELSE_MANGLER');
      expect(await hendelser()).toBe(foer);
    });

    it('et brev i en sak som finnes, avvises med KONTRAKTSFORKORTELSE_MANGLER, og ingenting skrives', async () => {
      const sakId = await opprettKjernesak(o);
      const foer = await hendelser();
      const svar = await sendKommando(server.url, o, sakId, { versjon: 1 });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(409);
      expect(svar.kropp.error).toBe('KONTRAKTSFORKORTELSE_MANGLER');
      expect(await hendelser()).toBe(foer);
    });
  }
);
