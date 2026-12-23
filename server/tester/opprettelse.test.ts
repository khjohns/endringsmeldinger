/**
 * Inngangen `POST /api/kjerne/saker` mot testbasen i SQL Server, over HTTP (#370).
 * Tilgangen prøves for hver inngang i `register.test.ts`; her står det inngangen
 * selv avgjør.
 *
 * Forventningene har kilde i vedtakene og kravene: bare TE oppretter en KOE-sak
 * (KT-U12 punkt 2, #696 krav 1), saksnummeret lages av basen (DL-U6), svaret har formen
 * klienten venter, `{ sak_id, versjon }` (#689), og aktørfeltene, `event_id`,
 * tidsstempelet og prosjektet settes av serveren (sikkerhetsinvariantene i
 * CLAUDE.md). En sak fra kjøretiden står aldri uten `sak_opprettet` (#696 krav 2).
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { UgyldigKontekst } from '../datalag.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { avvisning, iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  PAABEROPELSE,
  kall,
  type KjorendeServer,
  lagOppsett,
  medByttetTeam,
  medLaastTekst,
  type Oppsett,
  rydd,
  sendKommando,
  somJobbkjoerer,
  startServer,
  type Testbruker,
} from './testbase.ts';

const SAKER = '/api/kjerne/saker';
const OPPRETT = { type: 'opprett_sak', sakstittel: 'Endret fundamentering' };

const VEDERLAGSKRAV = {
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 1000 }] },
};

describe.skipIf(!SQLSERVER_TILKOBLING)('opprettelsen av en sak over HTTP (#370)', () => {
  let o: Oppsett;
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const opprett = (kropp: unknown, bruker: Testbruker = o.te, prosjektId = o.prosjekt.id) =>
    kall(server.url, SAKER, {
      bruker,
      prosjektId,
      kropp: { kommando_id: randomUUID(), ...(kropp as object) },
    });

  /** Sakene i prosjektet og radene i journalen, lest av eieren med konteksten satt. */
  const antall = () =>
    iTransaksjon(
      o.datalag.base.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
      async (r) => {
        const svar = await r().query<{ saker: number; hendelser: number }>(
          `SELECT (SELECT COUNT(*) FROM koe.sak_metadata) AS saker,
                  (SELECT COUNT(*) FROM koe.hendelse) AS hendelser`
        );
        return svar.recordset[0];
      }
    );

  const journalen = (sakId: string) =>
    iTransaksjon(
      o.datalag.base.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
      async (r) => {
        const svar = await r()
          .input('sak_id', sql.NVarChar(36), sakId)
          .query(
            `SELECT h.event_type, h.versjon, h.aktor_id, h.aktor_rolle, h.aktor_team_id,
                    h.format, h.data, h.prosjekt_id, m.sakstype, m.created_by
               FROM koe.hendelse h JOIN koe.sak_metadata m ON m.sak_id = h.sak_id
              WHERE h.sak_id = @sak_id ORDER BY h.versjon`
          );
        return svar.recordset;
      }
    );

  it('TE oppretter saken: svaret er { sak_id, versjon }, og journalen har sak_opprettet som versjon 1', async () => {
    const svar = await opprett({ kommando: OPPRETT });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(Object.keys(svar.kropp).sort()).toEqual(['sak_id', 'success', 'versjon']);
    expect(svar.kropp.versjon).toBe(1);
    const sakId = svar.kropp.sak_id as string;
    expect(sakId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

    const [rad, ...resten] = await journalen(sakId);
    expect(resten).toEqual([]);
    expect(rad).toMatchObject({
      event_type: 'sak_opprettet',
      versjon: 1,
      aktor_rolle: 'TE',
      aktor_team_id: catendaId(o.prosjekt.teTeam),
      format: 5,
      prosjekt_id: o.prosjekt.id,
      sakstype: 'krav_om_endringsordre',
    });
    expect(String(rad.aktor_id).toLowerCase()).toBe(o.te.id);
    expect(String(rad.created_by).toLowerCase()).toBe(o.te.id);
    expect(JSON.parse(rad.data)).toEqual({
      sakstittel: OPPRETT.sakstittel,
      sakstype: 'krav_om_endringsordre',
    });

    // Saken leses og tar imot et påberopelse med versjonen svaret ga, med den
    // låste teksten skjemaet viser (LV-U2).
    const lest = await kall(server.url, `${SAKER}/${sakId}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(lest.status).toBe(200);
    expect(lest.kropp.versjon).toBe(1);
    const krav = await sendKommando(server.url, o, sakId, {
      versjon: svar.kropp.versjon as number,
    });
    expect(krav.status, JSON.stringify(krav.kropp)).toBe(201);
    expect(krav.kropp.versjon).toBe(2);
  });

  // Kilde: invariant 4 i 2.3 i hovedplanen og kravet fra reviewet av #742 i #418.
  it('samme kommando-ID to ganger gir én sak og samme sak_id; med et annet innhold avvises den (#418)', async () => {
    const kropp = { kommando_id: randomUUID(), kommando: OPPRETT };
    const foer = await antall();
    const [a, b] = [await opprett(kropp), await opprett(kropp)];
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(b.kropp).toEqual(a.kropp);
    expect(await antall()).toEqual({ saker: foer.saker + 1, hendelser: foer.hendelser + 1 });

    const endret = await opprett({ ...kropp, kommando: { ...OPPRETT, sakstittel: 'Annen' } });
    expect(endret.status, JSON.stringify(endret.kropp)).toBe(422);
    expect(endret.kropp.error).toBe('KOMMANDO_ID_BRUKT');
    expect(await antall()).toEqual({ saker: foer.saker + 1, hendelser: foer.hendelser + 1 });
  });

  // Kilde: avgjørelse 2 i #764 (invariant 4: samme kvittering).
  it('et gjentak av et krav får det første svaret, også når saken har fått en ny hendelse siden (#792 punkt 2)', async () => {
    const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
    const send = (expected_version: number, kommando_id: string, kommando: unknown) =>
      kall(server.url, `${SAKER}/${sakId}/kommandoer`, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: { expected_version, kommando_id, kommando },
      });
    const paaberopelseId = randomUUID();
    const forhold = await medLaastTekst(o, sakId);
    const foerste = await send(1, paaberopelseId, forhold);
    expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
    const vederlag = await send(2, randomUUID(), await medLaastTekst(o, sakId, VEDERLAGSKRAV));
    expect(vederlag.status, JSON.stringify(vederlag.kropp)).toBe(201);
    expect(vederlag.kropp.versjon).toBe(3);

    const igjen = await send(1, paaberopelseId, forhold);
    expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
    expect(igjen.kropp).toEqual(foerste.kropp);
    expect(igjen.kropp.versjon).toBe(2);
  });

  it('to opprettelser gir to saksnumre (DL-U6)', async () => {
    const [a, b] = [await opprett({ kommando: OPPRETT }), await opprett({ kommando: OPPRETT })];
    expect(a.kropp.sak_id).not.toBe(b.kropp.sak_id);
  });

  it('BH avvises av kjernen med FEIL_PART, og ingenting skrives (KT-U12 punkt 2, #696)', async () => {
    const for_ = await antall();
    const svar = await opprett({ kommando: OPPRETT }, o.bh);
    expect(svar.status).toBe(400);
    expect(svar.kropp).toMatchObject({ error: 'REGELBRUDD', rule: 'FEIL_PART' });
    expect(svar.kropp.message).toBe('Bare totalentreprenøren kan opprette en KOE-sak.');
    expect(await antall()).toEqual(for_);
  });

  it.each([
    ['TE', () => o.te],
    ['BH', () => o.bh],
  ])(
    'en EO-sak avvises av kjernen for %s selv om koe.sakstype har koden for den, og ingenting skrives (MM-U2, #2996)',
    async (_, bruker) => {
      const for_ = await antall();
      const svar = await opprett({ kommando: { ...OPPRETT, sakstype: 'endringsordre' } }, bruker());
      expect(svar.status).toBe(400);
      expect(svar.kropp).toMatchObject({ error: 'UGYLDIG_FORM', rule: 'UGYLDIG_FORM' });
      expect(svar.kropp.message).toContain('sakstype');
      expect(await antall()).toEqual(for_);
    }
  );

  // Kilde: forventet resultat 2 i #3380: brukeren som sendte, får samme svar også etter å ha
  // byttet side. En ny sak fra den nye siden avvises fortsatt (kontrollsak).
  it('er brukeren flyttet til byggherrens team etter at saken er lagret, gir et nytt forsøk samme svar (#3380)', async () => {
    const kropp = { kommando_id: randomUUID(), kommando: OPPRETT };
    const foerste = await opprett(kropp);
    expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
    const foer = await antall();
    const { teTeam, bhTeam } = o.prosjekt;
    const [igjen, ny] = await medByttetTeam(o, o.te.subjekt, [teTeam, bhTeam], async () => [
      await opprett(kropp),
      await opprett({ ...kropp, kommando_id: randomUUID() }),
    ]);
    expect([igjen.status, igjen.kropp]).toEqual([201, foerste.kropp]);
    expect([ny.status, ny.kropp.rule]).toEqual([400, 'FEIL_PART']);
    expect(await antall()).toEqual(foer);
  });

  it('et medlem uten kontraktsteam, et annet prosjekt og manglende X-Project-ID avvises, og ingenting skrives', async () => {
    const for_ = await antall();
    for (const [bruker, prosjektId, feil] of [
      [o.utenTeam, o.prosjekt.id, 'CONTRACT_ROLE_REQUIRED'],
      [o.te, o.annetProsjekt.id, 'FORBIDDEN'],
      [o.utenfor, o.prosjekt.id, 'FORBIDDEN'],
      [o.te, null, 'FORBIDDEN'],
    ] as const) {
      const svar = await opprett({ kommando: OPPRETT }, bruker, prosjektId as string);
      expect(svar.status, JSON.stringify({ prosjektId, feil })).toBe(403);
      expect(svar.kropp.error).toBe(feil);
    }
    expect(await antall()).toEqual(for_);
  });

  it('CSRF håndheves: uten eller med feil token avvises opprettelsen', async () => {
    for (const csrf of [null, 'feil']) {
      const svar = await kall(server.url, SAKER, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: { kommando_id: randomUUID(), kommando: OPPRETT },
        csrf,
      });
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('CSRF validation failed');
    }
  });

  it.each([
    ['aktor_id', () => o.bh.id],
    ['aktor_rolle', () => 'BH'],
    ['aktor_team_id', () => catendaId(o.prosjekt.bhTeam)],
    ['event_id', () => randomUUID()],
    ['tidsstempel', () => '2026-01-01T00:00:00.000Z'],
    ['sak_id', () => randomUUID()],
    ['prosjekt_id', () => o.prosjekt.id],
    ['ukjent', () => 'x'],
  ])('%s ved siden av kommandoen avvises, og ingenting skrives', async (felt, verdi) => {
    const for_ = await antall();
    const svar = await opprett({ kommando: OPPRETT, [felt]: verdi() });
    // En sak_id som ikke er i prosjektet, stopper prosjektgrensen før feltet leses.
    if (felt === 'sak_id') expect(svar.status).toBe(403);
    else {
      expect(svar.status).toBe(400);
      expect(svar.kropp).toMatchObject({
        error: 'UGYLDIG_FORESPOERSEL',
        message: `Ukjente felt: ${felt}.`,
      });
    }
    expect(await antall()).toEqual(for_);
  });

  it.each([
    ['aktor_id', () => o.bh.id],
    ['aktor_rolle', () => 'BH'],
    ['event_id', () => randomUUID()],
    ['tidsstempel', () => '2026-01-01T00:00:00.000Z'],
    ['prosjekt_id', () => o.annetProsjekt.id],
    ['sakstype', () => 'forsering'],
    // #3283: utgaven av kjernen kommer fra serveren.
    ['projeksjonsversjon', () => 1],
    ['regelversjon', () => 1],
  ])('%s i kommandoen avvises av kjernen som ukjent felt', async (felt, verdi) => {
    const svar = await opprett({ kommando: { ...OPPRETT, [felt]: verdi() } });
    // En prosjekt_id i kommandoen er ikke kroppens, og prøves ikke av prosjektgrensen.
    expect(svar.status).toBe(400);
    expect(svar.kropp).toMatchObject({ error: 'UGYLDIG_FORM', rule: 'UGYLDIG_FORM' });
    expect(svar.kropp.message).toContain(felt);
  });

  it.each([
    ['uten kommando', {}, 'UGYLDIG_FORESPOERSEL', 'kommando er påkrevd.'],
    [
      'med en tom tittel',
      { kommando: { ...OPPRETT, sakstittel: '  ' } },
      'UGYLDIG_FORM',
      '$.sakstittel: saken må ha en tittel',
    ],
    ['med en annen kommando', { kommando: PAABEROPELSE }, 'UGYLDIG_FORM', '$.type'],
  ])('%s avvises med en melding som sier hva', async (_n, kropp, feil, melding) => {
    const svar = await opprett(kropp);
    expect(svar.status).toBe(400);
    expect(svar.kropp.error).toBe(feil);
    expect(svar.kropp.message).toContain(melding);
  });

  // Kilde: invariant 4 i 2.3 i hovedplanen og #792 punkt 1: et annet forsøk med samme
  // kommando-ID holder låsen og kan ennå committe, så utfallet er usikkert (#816).
  it.each([
    ['opprettelsen', async () => ({ sti: SAKER, kropp: { kommando: OPPRETT } })],
    [
      'brevet',
      async () => {
        const svar = await opprett({ kommando: OPPRETT });
        return {
          sti: `${SAKER}/${svar.kropp.sak_id}/kommandoer`,
          kropp: { expected_version: 1, kommando: PAABEROPELSE },
        };
      },
    ],
  ] as const)(
    'når låsen på kommando-ID-en ikke gis for %s, svarer inngangen 503 UTFALL_USIKKERT (51408)',
    async (_, forespoersel) => {
      const { sti, kropp } = await forespoersel();
      const kommando_id = randomUUID();
      const kontekst = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null };
      const svar = await iTransaksjon(o.datalag.kjoeretid.pool, kontekst, async (r) => {
        // Et annet forsøk med samme nøkkel holder låsen til transaksjonen er ferdig.
        await r()
          .input('kommando_id', sql.NVarChar(4000), kommando_id)
          .input('kommando_sha256', sql.NVarChar(4000), 'a'.repeat(64))
          .output('sak_id', sql.NVarChar(36))
          .output('event_id', sql.NVarChar(36))
          .output('versjon', sql.Int)
          .execute('koe_api.kvittering');
        return kall(server.url, sti, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: { ...kropp, kommando_id },
        });
      });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(503);
      expect(svar.kropp.error).toBe('UTFALL_USIKKERT');
    },
    30_000
  );

  /** En server der `nyId` eller vekkingen av jobbkjøreren kaster én gang. */
  async function medFeil(feil: Error, hvor: 'nyId' | 'vekkJobbkjoereren') {
    let kastet = false;
    const enGang = () => {
      if (!kastet) {
        kastet = true;
        throw feil;
      }
    };
    return startServer(
      o,
      hvor === 'nyId'
        ? {
            nyId: () => {
              enGang();
              return randomUUID();
            },
          }
        : { vekkJobbkjoereren: enGang }
    );
  }

  // Kilde: forventet resultat 1 og 2 i #3380: det er lagret, og brukeren får vite det.
  it('en feil etter at saken er lagret gir 201, og et nytt forsøk med samme ID får samme svar (#3380)', async () => {
    const feilende = await medFeil(new Error('Jobbkjøreren svarer ikke'), 'vekkJobbkjoereren');
    try {
      const kommando_id = randomUUID();
      const foer = await antall();
      const ny = () =>
        kall(feilende.url, SAKER, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: { kommando_id, kommando: OPPRETT },
        });
      const svar = await ny();
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      const igjen = await ny();
      expect([igjen.status, igjen.kropp]).toEqual([201, svar.kropp]);
      expect((await antall()).saker).toBe(foer.saker + 1);
    } finally {
      await feilende.stopp();
    }
  });

  describe('vekkingen av jobbkjøreren når et brev sendes i en sak som finnes (#3379)', () => {
    /**
     * Sender `brev` i en ny sak. `rekkefoelge` er skrivingen av brevet, hver bekreftet COMMIT etter
     * den og hver vekking, i den rekkefølgen de skjer. `klare` er antall klare leveringer i saken
     * etterpå.
     */
    async function send(
      brev: (sakId: string) => Promise<Record<string, unknown>>,
      vekkingen: () => void = () => {}
    ) {
      const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
      const klare = async () =>
        (
          await somJobbkjoerer<{ n: number }>(
            o,
            `SELECT COUNT(*) AS n FROM koe.jobb
              WHERE sak_id = @sak AND jobbtype = N'levering' AND tilstand = N'venter'
                AND neste_forsoek <= SYSUTCDATETIME()`,
            { sak: sakId }
          )
        ).recordset[0].n;
      const rekkefoelge: ('skriver' | 'COMMIT' | 'vekker')[] = [];
      const egen = await startServer(o, {
        vekkJobbkjoereren: () => {
          rekkefoelge.push('vekker');
          vekkingen();
        },
      });
      const foresp = sql.Request.prototype as unknown as {
        execute: (prosedyre: string) => Promise<unknown>;
      };
      const tx = sql.Transaction.prototype as unknown as { commit: () => Promise<void> };
      const ekte = { execute: foresp.execute, commit: tx.commit };
      const spioner = [
        vi.spyOn(foresp, 'execute').mockImplementation(function (this: unknown, prosedyre) {
          if (prosedyre === 'koe_api.skriv_hendelse') rekkefoelge.push('skriver');
          return ekte.execute.call(this, prosedyre);
        }),
        vi.spyOn(tx, 'commit').mockImplementation(async function (this: unknown) {
          await ekte.commit.call(this);
          if (rekkefoelge.includes('skriver')) rekkefoelge.push('COMMIT');
        }),
      ];
      try {
        const svar = await kall(egen.url, `${SAKER}/${sakId}/kommandoer`, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: { kommando_id: randomUUID(), ...(await brev(sakId)) },
        });
        return { svar, rekkefoelge, klare: await klare() };
      } finally {
        for (const spion of spioner) spion.mockRestore();
        await egen.stopp();
      }
    }
    const gyldig = async (sakId: string) => ({
      expected_version: 1,
      kommando: await medLaastTekst(o, sakId),
    });

    // Kilde: forventet resultat 1 i #3379.
    it('et sendt brev vekker jobbkjøreren én gang, etter at leveringen er lagret', async () => {
      const { svar, rekkefoelge, klare } = await send(gyldig);
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      expect(rekkefoelge).toEqual(['skriver', 'COMMIT', 'vekker']);
      expect(klare).toBe(1);
    });

    // Kilde: forventet resultat 2 i #3379.
    it('feiler vekkingen, er svaret 201, og leveringen ligger klar til neste runde', async () => {
      const { svar, rekkefoelge, klare } = await send(gyldig, () => {
        throw new Error('Jobbkjøreren svarer ikke');
      });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      expect(rekkefoelge).toContain('vekker');
      expect(klare).toBe(1);
    });

    // Kilde: forventet resultat 3 i #3379.
    it.each<[string, number, (sakId: string) => Promise<Record<string, unknown>>]>([
      [
        'saken er endret siden den ble åpnet',
        409,
        async (sakId) => ({ ...(await gyldig(sakId)), expected_version: 0 }),
      ],
      [
        'kjernen avviser brevet',
        400,
        async () => ({ expected_version: 1, kommando: { type: 'ukjent' } }),
      ],
    ])('et brev som ikke lagres fordi %s, vekker ikke jobbkjøreren', async (_n, status, brev) => {
      const { svar, rekkefoelge, klare } = await send(brev);
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(status);
      expect(rekkefoelge).not.toContain('vekker');
      expect(klare).toBe(0);
    });
  });

  // Kilde: forventet resultat 1–3 i #3380. Lesingen av saken får tidsavbrudd, som på en base
  // uten planene (#3373): i `koe_api.stansede_leveringer`, og for gjentaket også i journalen.
  it('får lesingen av saken tidsavbrudd etter at brevet er lagret, er svaret 201, også for et gjentak (#3380)', async () => {
    const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
    const kropp = {
      expected_version: 1,
      kommando_id: randomUUID(),
      kommando: await medLaastTekst(o, sakId),
    };
    const som = { bruker: o.te, prosjektId: o.prosjekt.id };
    const send = () => kall(server.url, `${SAKER}/${sakId}/kommandoer`, { ...som, kropp });
    const tidsavbrudd = () =>
      Promise.reject(
        Object.assign(new sql.RequestError('Timeout: Request failed'), { code: 'ETIMEOUT' })
      );
    type Kall = (setning: string) => Promise<unknown>;
    const foresp = sql.Request.prototype as unknown as { execute: Kall; query: Kall };
    /** Tidsavbrudd i hvert kall `metode` der teksten har `treff`. */
    const stopp = (metode: 'execute' | 'query', treff: string) => {
      const ekte = foresp[metode];
      return vi.spyOn(foresp, metode).mockImplementation(function (this: unknown, setning) {
        return setning.includes(treff) ? tidsavbrudd() : ekte.call(this, setning);
      });
    };
    const spioner = [stopp('execute', 'koe_api.stansede_leveringer')];
    const foer = await antall();
    try {
      const svar = await send();
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      expect(svar.kropp).toEqual({ success: true, event_id: expect.any(String), versjon: 2 });
      spioner.push(stopp('query', 'FROM koe.hendelse'));
      const igjen = await send();
      expect([igjen.status, igjen.kropp]).toEqual([201, svar.kropp]);
      // Kontrollsak: feilen er framkalt, så saken kan ikke leses.
      expect((await kall(server.url, `${SAKER}/${sakId}`, som)).status).toBe(500);
    } finally {
      for (const spion of spioner) spion.mockRestore();
    }
    expect((await antall()).hendelser).toBe(foer.hendelser + 1);
  });

  // Kilde: oppdragsgiver 19.10, svar 3 i #764 (#877 #893-1): en kjent programfeil gir 500 med en
  // feilkode, og UTFALL_USIKKERT bare når det er uvisst om noe ble lagret. Feilen kastes inne i
  // transaksjonen, før COMMIT, så ingenting er lagret, og et nytt forsøk lagrer brevet én gang.
  it('en programfeil under skrivingen av brevet gir 500 INTERNAL_ERROR, og ingenting er lagret (#893-1)', async () => {
    const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
    const feilende = await medFeil(new Error('Uventet'), 'nyId');
    try {
      const kropp = {
        expected_version: 1,
        kommando_id: randomUUID(),
        kommando: await medLaastTekst(o, sakId),
      };
      const send = () =>
        kall(feilende.url, `${SAKER}/${sakId}/kommandoer`, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp,
        });
      const foer = await antall();
      const svar = await send();
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(500);
      expect(svar.kropp.error).toBe('INTERNAL_ERROR');
      expect((await antall()).hendelser).toBe(foer.hendelser);
      const igjen = await send();
      expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
      expect(igjen.kropp.versjon).toBe(2);
    } finally {
      await feilende.stopp();
    }
  });

  // Kilde: oppdragsgiver 19.10 i #816 p1: UTFALL_USIKKERT for hver feil etter at skrivingen kan
  // ha begynt, også når svaret ikke kan skrives etter COMMIT (reservesvaret i ruteren).
  it.each([
    ['opprettelsen', 'sak_id'],
    ['et brev', 'event_id'],
  ])(
    'kan ikke svaret på %s skrives etter COMMIT, er svaret 503 UTFALL_USIKKERT, og et nytt forsøk med samme ID gir én hendelse (#816 p1)',
    async (_, kjennetegn) => {
      const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
      const [sti, kropp] =
        kjennetegn === 'sak_id'
          ? [SAKER, { kommando_id: randomUUID(), kommando: OPPRETT }]
          : [
              `${SAKER}/${sakId}/kommandoer`,
              {
                expected_version: 1,
                kommando_id: randomUUID(),
                kommando: await medLaastTekst(o, sakId),
              },
            ];
      const send = () => kall(server.url, sti, { bruker: o.te, prosjektId: o.prosjekt.id, kropp });
      const ekte = JSON.stringify;
      let kastet = false;
      const spion = vi.spyOn(JSON, 'stringify').mockImplementation((verdi, ...resten) => {
        if (!kastet && verdi && typeof verdi === 'object' && kjennetegn in verdi) {
          kastet = true;
          throw new TypeError('Svaret kan ikke serialiseres');
        }
        return ekte(verdi, ...resten);
      });
      const foer = await antall();
      try {
        const svar = await send();
        expect(kastet).toBe(true);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(503);
        expect(svar.kropp.error).toBe('UTFALL_USIKKERT');
      } finally {
        spion.mockRestore();
      }
      expect((await antall()).hendelser, 'første forsøk er lagret').toBe(foer.hendelser + 1);
      const igjen = await send();
      expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
      expect((await antall()).hendelser).toBe(foer.hendelser + 1);
    }
  );

  // Kilde: oppdragsgiver 19.10 i #816 p4: -999 fra `sp_getapplock` gir 51407, som serveren
  // gjør til 500. Basen kan ikke fås til å gi -999, så kallet på `koe_api.kvittering`, som tar
  // låsen, kaster 51407 i stedet, for opprettelsen og for brevet (#877 #893-3).
  it.each(['opprettelsen', 'brevet'] as const)(
    '51407 fra låsen gir 500 med en sikker kode for %s, ikke UTFALL_USIKKERT (#816 p4)',
    async (hva) => {
      const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
      const [sti, kropp] =
        hva === 'opprettelsen'
          ? [SAKER, { kommando_id: randomUUID(), kommando: OPPRETT }]
          : [
              `${SAKER}/${sakId}/kommandoer`,
              {
                expected_version: 1,
                kommando_id: randomUUID(),
                kommando: await medLaastTekst(o, sakId),
              },
            ];
      const ekte = sql.Request.prototype.execute;
      let kastet = false;
      const spion = vi.spyOn(sql.Request.prototype, 'execute').mockImplementation(function (
        this: InstanceType<typeof sql.Request>,
        prosedyre: string
      ) {
        if (prosedyre === 'koe_api.kvittering' && !kastet) {
          kastet = true;
          return Promise.reject(
            Object.assign(new Error('Kallet på låsen for kvitteringen feilet'), { number: 51407 })
          );
        }
        return (ekte as (p: string) => Promise<unknown>).call(this, prosedyre);
      } as typeof ekte);
      const foer = await antall();
      try {
        const svar = await kall(server.url, sti, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp,
        });
        expect(kastet).toBe(true);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(500);
        expect(svar.kropp.error).toBe('INTERNAL_ERROR');
      } finally {
        spion.mockRestore();
      }
      expect(await antall()).toEqual(foer);
    }
  );

  // Kilde: #816 p1 «en sikker kode før» skrivingen. `UgyldigKontekst` kastes av `kontroller()`
  // før en forbindelse er lånt (datalag.ts). En gyldig sesjon gir alltid en gyldig kontekst, så
  // over HTTP kastes feilen her inne i skrivingen; svaret er det samme (#893-3).
  it('en ugyldig kontekst gir 500 med en sikker kode, ikke UTFALL_USIKKERT (#816 p1)', async () => {
    const sakId = (await opprett({ kommando: OPPRETT })).kropp.sak_id as string;
    const feilende = await medFeil(
      new UgyldigKontekst('Teamet er ikke 32 små heksadesimale tegn.'),
      'nyId'
    );
    try {
      const svar = await kall(feilende.url, `${SAKER}/${sakId}/kommandoer`, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: {
          expected_version: 1,
          kommando_id: randomUUID(),
          kommando: await medLaastTekst(o, sakId),
        },
      });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(500);
      expect(svar.kropp.error).toBe('INTERNAL_ERROR');
    } finally {
      await feilende.stopp();
    }
  });

  describe('en sak fra kjøretiden står aldri uten sak_opprettet (#696 krav 2)', () => {
    it('kjøretiden kan ikke legge inn en sak uten opprett_sak (229)', async () => {
      const kontekst = {
        aktor: o.te.id,
        prosjekt: o.prosjekt.id,
        side: 'TE',
        team: catendaId(o.prosjekt.teTeam),
      };
      expect(
        await avvisning(
          iTransaksjon(o.datalag.kjoeretid.pool, kontekst, (r) =>
            settInn(r, 'sak_metadata', {
              sak_id: randomUUID(),
              prosjekt_id: o.prosjekt.id,
              sakstype: 'krav_om_endringsordre',
              created_by: o.te.id,
            })
          )
        )
      ).toBe(229);
    });

    it('et påberopelse til en sak uten sak_opprettet gir 404, ikke en skrivefeil', async () => {
      // Bare saksraden, lagt inn av eieren: det kjøretiden ikke kan lage.
      const sakId = randomUUID();
      await iTransaksjon(
        o.datalag.base.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
        (r) =>
          settInn(r, 'sak_metadata', {
            sak_id: sakId,
            prosjekt_id: o.prosjekt.id,
            sakstype: 'krav_om_endringsordre',
            created_by: o.te.id,
          })
      );
      for (const expected_version of [0, 1]) {
        const svar = await kall(server.url, `${SAKER}/${sakId}/kommandoer`, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: { expected_version, kommando_id: randomUUID(), kommando: PAABEROPELSE },
        });
        expect(svar.status).toBe(404);
        expect(svar.kropp.error).toBe('SAK_FINNES_IKKE');
      }
      expect(await journalen(sakId)).toEqual([]);
    });
  });
});
