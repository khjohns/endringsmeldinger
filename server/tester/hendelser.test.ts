/**
 * Behandlingen av innboksen fra webhooken mot testbasen i SQL Server (W-1b.1 og W-1b.2, #819),
 * med forsøkene som venter (#963) og kommentarene tilbake til topicen.
 * Forventningene har kilde i KT-U6 (en topic fra TE gir bare opprettelsen, med topicens
 * tittel), KT-U7 (en topic fra BH gir ingen sak), arbeidsvalget i #819 (endringsordre,
 * forsering og ukjent type gir ingen sak), #741 punkt 17 (ingen ny sak av en topic som
 * hører til en sak eller er laget av integrasjonen), kravene i #819 om normalisert
 * topic-ID, og INT-04 (uten entydig forfatter eller side ingen sak). Kroppen er ikke
 * signert, så forfatteren, typen og tittelen kommer fra topicen i Catenda, og en kropp som
 * avviker, lager ingen sak og ingen brukerrad (orkestratorens kontroll av #957).
 */

import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { catendaId, medlemslistensAlder } from '../autorisasjon.ts';
import {
  CatendaUtilgjengelig,
  TOPICTYPE,
  UsikkertCatendautfall,
  type Innboksoppslag,
  type Kommentar,
  type Topic,
} from '../catenda.ts';
import { fornyArbeidslease, slippArbeidslease, taInnbokslease } from '../arbeidslease.ts';
import {
  behandleEnHendelse,
  FORSOEK_UTEN_TOPIC,
  skrivEnKommentar,
  type Jobbavhengigheter,
} from '../jobber.ts';
import {
  CommitIkkeSendt,
  FristUtloept,
  sql,
  TransaksjonAvbrutt,
  transaksjon,
  type Forbindelse,
  type Pool,
} from '../datalag.ts';
import { enGang, feilFraBasen, tidsavbrudd } from './forbindelse.ts';
import {
  behandle,
  nesteInnkommende,
  registrerBehandling,
  tegnITittelen,
  type Innkommende,
} from '../hendelser.ts';
import { lesJournal } from '../lager.ts';
import { FORSOEK_VED_UAVKLART, hentemerke, synkroniserMedlemskap } from '../medlemskap.ts';
import { avvisning, basensKlokkeEtter, nyeHentemerker } from './sqlserver_migrert.ts';
import { mottaHendelse } from '../webhook.ts';
import {
  catendaFra,
  glemTeamlista,
  lagOppsett,
  rydd,
  somJobbkjoerer,
  type Oppsett,
} from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';

const INTEGRASJONEN = randomUUID().replaceAll('-', '');
const INTEGRASJONENS_EPOST = 'integrasjonen@test.example';

interface Utfall {
  utfall: string;
  prosjekt_id: string | null;
  sak_id: string | null;
  catenda_topic_id: string | null;
  melding?: string | null;
}

describe.skipIf(!SQLSERVER_TILKOBLING)('behandlingen av innboksen fra webhooken (#819)', () => {
  let o: Oppsett;
  let board: string;
  let annetBoard: string;
  let innboks: Innboksoppslag;
  let avh: Jobbavhengigheter;
  const logg = { info() {}, warn() {}, error() {} };
  /** Topicene slik Catenda har dem, med boardet og topicen i `catendaId()`-formen. */
  const iCatenda = new Map<string, Topic>();
  const noekkel = (board: string, topic: string) => `${catendaId(board)}/${catendaId(topic)}`;
  /** Nummeret topicen har i Catenda, ulikt for hver topic, så feil topics nummer oppdages. */
  const nummerFor = (topic: string) => parseInt(catendaId(topic)!.slice(0, 7), 16) + 1;
  /** Kommentarene på topicene i Catenda, med samme nøkkel. */
  const kommentarer = new Map<string, Kommentar[]>();
  const kommentarerPaa = (topic: string) => kommentarer.get(noekkel(board, topic)) ?? [];

  beforeAll(async () => {
    o = await lagOppsett();
    const team = catendaFra(o.teammedlemmer);
    innboks = {
      ...team,
      medlemmer: async () =>
        [o.te, o.bh, o.utenTeam].map((b) => ({
          subjekt: catendaId(b.subjekt)!,
          navn: 'Testbruker',
          rolle: 'member' as const,
        })),
      integrasjonensBruker: async () => INTEGRASJONEN,
      integrasjonensEpost: async () => INTEGRASJONENS_EPOST,
      topic: async (b, t) => iCatenda.get(noekkel(b, t)) ?? null,
      kommentarer: async (b, t) => kommentarer.get(noekkel(b, t)) ?? [],
      opprettKommentar: async (b, t, tekst) => {
        const id = randomUUID();
        const ny = { id, tekst, forfatter: INTEGRASJONENS_EPOST };
        kommentarer.set(noekkel(b, t), [...(kommentarer.get(noekkel(b, t)) ?? []), ny]);
        return id;
      },
    };
    avh = {
      datalag: o.datalag.kjoeretid.pool,
      catenda: {
        finnTopic: async () => null,
        opprettTopic: async () => ({ guid: 'ingen', nummer: null }),
      },
      dokumenter: {} as Jobbavhengigheter['dokumenter'],
      innboks,
      saksadresse: (p, sak) => `https://app.example.no/${p}/${sak}/kjerne`,
      logg,
    };
    const boardFor = async (prosjekt: string) =>
      (
        await o.datalag.base.pool
          .request()
          .input('p', prosjekt)
          .query<{ board: string }>(
            `SELECT LOWER(CONVERT(nvarchar(36), topic_board_id)) AS board
               FROM koe.catenda_project_configs WHERE internal_project_id = @p`
          )
      ).recordset[0].board;
    board = await boardFor(o.prosjekt.id);
    annetBoard = await boardFor(o.annetProsjekt.id);
    // Identiteten fra Catenda er brukeren i oppsettet, som etter innloggingen.
    for (const b of [o.te, o.bh, o.utenTeam])
      await o.datalag.base.pool
        .request()
        .input('u', b.id)
        .input('s', catendaId(b.subjekt))
        .query(
          `INSERT koe.app_identities (id, user_id, provider, issuer, subject)
           VALUES (NEWID(), @u, N'catenda', N'https://api.catenda.com', @s)`
        );
  }, 120_000);

  // Behandlingen tar den eldste hendelsen, så en test som feiler før utfallet er lagret,
  // ville ellers gitt neste test sin hendelse (#3269).
  afterEach(async () => {
    const { recordset } = await somEier<{ id: string }>(
      `SELECT CONVERT(nvarchar(20), i.id) AS id FROM koe.innkommende_hendelse i
        WHERE NOT EXISTS (SELECT 1 FROM koe.innkommende_behandling b
                           WHERE b.innkommende_hendelse_id = i.id)`,
      {}
    );
    for (const { id } of recordset)
      await registrerBehandling(avh.datalag, { id } as Innkommende, {
        utfall: 'avvist',
        melding: 'Uten utfall da testen var ferdig',
      });
  });

  afterAll(async () => {
    if (o) await rydd(o);
  });

  /**
   * Kroppen for en ny topic, med topicen slik Catenda har den på boardet. `iKroppen`
   * overstyrer bare kroppen, som en forfalsket hendelse.
   */
  const kropp = (
    topic: string,
    {
      forfatter = catendaId(o.te.subjekt) as string | null,
      type = TOPICTYPE,
      boardId = board,
      tittel = 'Rystelser fra spuntingen',
      iKroppen = {} as { forfatter?: string; type?: string; tittel?: string },
    } = {}
  ) => {
    iCatenda.set(noekkel(boardId, topic), { tittel, type, forfatter, nummer: nummerFor(topic) });
    return {
      createdBy: {
        id: iKroppen.forfatter ?? forfatter,
        type: 'user',
        email: 'forfatter@test.example',
        name: 'Forfatter',
      },
      event: { id: randomUUID(), type: 'issue.created' },
      issue: {
        id: topic,
        boardId,
        title: iKroppen.tittel ?? tittel,
        type: iKroppen.type ?? type,
      },
      project: { id: catendaId(o.prosjekt.catendaProsjekt) },
    };
  };

  const brukerrader = async () =>
    (
      await somEier<{ id: string; name: string; subject: string | null }>(
        `SELECT LOWER(CONVERT(nvarchar(36), u.id)) AS id, u.name, i.subject
           FROM koe.app_users u LEFT JOIN koe.app_identities i ON i.user_id = u.id
          ORDER BY u.id, i.subject`,
        {}
      )
    ).recordset;

  /** Mottar hendelsen som webhooken og behandler den eldste i innboksen. */
  const behandleKropp = async (k: ReturnType<typeof kropp>, hendelsestype = 'issue.created') => {
    const hendelseId = randomUUID();
    await mottaHendelse(avh.datalag, { id: hendelseId, type: hendelsestype }, JSON.stringify(k));
    expect(await behandleEnHendelse(avh)).toBe(true);
    const rad = (
      await somEier<Utfall>(
        `SELECT b.utfall, b.prosjekt_id, b.sak_id, b.catenda_topic_id, b.melding
           FROM koe.innkommende_behandling b
           JOIN koe.innkommende_hendelse i ON i.id = b.innkommende_hendelse_id
          WHERE i.hendelse_id = @h`,
        { h: hendelseId }
      )
    ).recordset;
    expect(rad).toHaveLength(1);
    return rad[0];
  };

  /** Mottar hendelsen som webhooken og gir ID-en i innboksen. */
  const motta = async (k: ReturnType<typeof kropp>, hendelsestype = 'issue.created') => {
    const hendelseId = randomUUID();
    await mottaHendelse(avh.datalag, { id: hendelseId, type: hendelsestype }, JSON.stringify(k));
    return (
      await somEier<{ id: string }>(
        'SELECT CONVERT(nvarchar(20), id) AS id FROM koe.innkommende_hendelse WHERE hendelse_id = @h',
        { h: hendelseId }
      )
    ).recordset[0].id;
  };
  const utfallFor = async (id: string) =>
    (
      await somEier<Utfall>(
        `SELECT utfall, prosjekt_id, sak_id, catenda_topic_id FROM koe.innkommende_behandling
          WHERE innkommende_hendelse_id = @id`,
        { id }
      )
    ).recordset;
  const forsoekFor = async (id: string, steg = 'behandling') =>
    (
      await somEier<{ antall: number }>(
        `SELECT COUNT(*) AS antall FROM koe.innkommende_forsoek
          WHERE innkommende_hendelse_id = @id AND steg = @steg`,
        { id, steg }
      )
    ).recordset[0].antall;
  const uventedeForsoek = async (id: string) =>
    (
      await somEier<{ melding: string }>(
        'SELECT melding FROM koe.innkommende_forsoek WHERE innkommende_hendelse_id = @id AND uventet = 1',
        { id }
      )
    ).recordset;
  /** Løkka `timer` timer fram, forbi ventetiden etter forsøkene så langt. */
  const senere = (timer: number, fra = avh): Jobbavhengigheter => ({
    ...fra,
    klokke: () => new Date(Date.now() + timer * 3_600_000),
  });

  const somEier = <T>(setning: string, parametre: Record<string, unknown>) => {
    const r = o.datalag.base.pool.request();
    for (const [navn, verdi] of Object.entries(parametre)) r.input(navn, verdi);
    return r.query<T>(setning);
  };

  const loepUtInnboksleasen = () =>
    somEier('UPDATE koe.arbeidslease SET utloeper = DATEADD(second, -1, SYSUTCDATETIME())', {});

  const sakerForTopic = async (topic: string) =>
    (
      await somJobbkjoerer<{
        sak_id: string;
        catenda_board_id: string;
        catenda_topic_nummer: number;
      }>(
        o,
        'SELECT sak_id, catenda_board_id, catenda_topic_nummer FROM koe.sak_catenda_topic WHERE catenda_topic_id = @t',
        { t: topic }
      )
    ).recordset;

  it('KT-U6: en topic fra TE gir en sak med topicens tittel, koblet til topicen, og ingen ny topic', async () => {
    const topic = randomUUID();
    const utfall = await behandleKropp(kropp(topic));
    expect(utfall).toMatchObject({
      utfall: 'sak_opprettet',
      prosjekt_id: o.prosjekt.id,
      catenda_topic_id: topic,
    });
    // Med topicens nummer fra Catenda, som lenken til saken bruker (U-15 i BF-44).
    expect(await sakerForTopic(topic)).toEqual([
      { sak_id: utfall.sak_id, catenda_board_id: board, catenda_topic_nummer: nummerFor(topic) },
    ]);
    const [hendelse] = await transaksjon(
      avh.datalag,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      (foresp) => lesJournal(foresp, utfall.sak_id!, false)
    );
    expect(hendelse).toMatchObject({
      event_type: 'sak_opprettet',
      aktor_id: o.te.id,
      aktor_rolle: 'TE',
      data: { sakstittel: 'Rystelser fra spuntingen', sakstype: 'krav_om_endringsordre' },
    });
    const jobber = await somJobbkjoerer<{ n: number }>(
      o,
      'SELECT COUNT(*) AS n FROM koe.jobb WHERE sak_id = @s',
      { s: utfall.sak_id }
    );
    expect(jobber.recordset[0].n).toBe(0);
  });

  it('#819: topic-ID-en normaliseres, så samme topic med store bokstaver og uten bindestreker gir ingen sak til (#741 punkt 17)', async () => {
    const topic = randomUUID();
    expect((await behandleKropp(kropp(topic.toUpperCase()))).utfall).toBe('sak_opprettet');
    const igjen = await behandleKropp(kropp(topic.replaceAll('-', '')));
    expect(igjen).toMatchObject({ utfall: 'topic_har_sak', sak_id: null, catenda_topic_id: topic });
    expect(await sakerForTopic(topic)).toHaveLength(1);
  });

  it('KT-U7: en topic fra BH gir ingen sak, og utfallet står i innboksen', async () => {
    const topic = randomUUID();
    const utfall = await behandleKropp(kropp(topic, { forfatter: catendaId(o.bh.subjekt) }));
    expect(utfall).toMatchObject({
      utfall: 'topic_fra_bh',
      prosjekt_id: o.prosjekt.id,
      sak_id: null,
    });
    expect(await sakerForTopic(topic)).toEqual([]);
  });

  it.each(['Endringsordre', 'Forsering', 'Noe annet'])(
    'arbeidsvalget i #819: en topic av typen «%s» gir ingen sak',
    async (type) => {
      const topic = randomUUID();
      expect((await behandleKropp(kropp(topic, { type }))).utfall).toBe('sakstype_ikke_stoettet');
      expect(await sakerForTopic(topic)).toEqual([]);
    }
  );

  it('#741 punkt 17: en topic integrasjonen har laget, gir ingen sak', async () => {
    const topic = randomUUID();
    const utfall = await behandleKropp(kropp(topic, { forfatter: INTEGRASJONEN }));
    expect(utfall.utfall).toBe('laget_av_integrasjonen');
    expect(await sakerForTopic(topic)).toEqual([]);
  });

  it.each<[string, () => string | null, string]>([
    ['en topic uten forfatter i Catenda', () => null, 'ukjent_forfatter'],
    ['et medlem uten kontraktsteam', () => catendaId(o.utenTeam.subjekt), 'ukjent_side'],
    ['en Catenda-bruker uten medlemskap', () => randomUUID().replaceAll('-', ''), 'ukjent_side'],
  ])('INT-04: %s gir ingen sak og ingen ny brukerrad', async (_, forfatter, forventet) => {
    const topic = randomUUID();
    const foer = await brukerrader();
    expect((await behandleKropp(kropp(topic, { forfatter: forfatter() }))).utfall).toBe(forventet);
    expect(await sakerForTopic(topic)).toEqual([]);
    expect(await brukerrader()).toEqual(foer);
  });

  it.each<[string, () => Parameters<typeof kropp>[1], string]>([
    [
      'en forfatter i kroppen som er et TE-medlem, når topicen er laget av en som ikke er medlem',
      () => ({
        forfatter: randomUUID().replaceAll('-', ''),
        iKroppen: { forfatter: catendaId(o.te.subjekt)! },
      }),
      'ukjent_side',
    ],
    [
      'en forfatter i kroppen fra TE, når topicen er laget av BH',
      () => ({
        forfatter: catendaId(o.bh.subjekt),
        iKroppen: { forfatter: catendaId(o.te.subjekt)! },
      }),
      'topic_fra_bh',
    ],
    [
      'typen krav om endringsordre i kroppen, når topicen er en endringsordre',
      () => ({ type: 'Endringsordre', iKroppen: { type: TOPICTYPE } }),
      'sakstype_ikke_stoettet',
    ],
  ])(
    'en forfalsket kropp med %s gir ingen sak og ingen endret brukerrad',
    async (_, valg, forventet) => {
      const topic = randomUUID();
      const foer = await brukerrader();
      expect((await behandleKropp(kropp(topic, valg()))).utfall).toBe(forventet);
      expect(await sakerForTopic(topic)).toEqual([]);
      expect(await brukerrader()).toEqual(foer);
    }
  );

  it('sakstittelen er topicens tittel i Catenda, ikke tittelen i kroppen', async () => {
    const topic = randomUUID();
    const foer = await brukerrader();
    const utfall = await behandleKropp(
      kropp(topic, { tittel: 'Tittelen i Catenda', iKroppen: { tittel: 'Valgt tittel' } })
    );
    expect(utfall.utfall).toBe('sak_opprettet');
    const [hendelse] = await transaksjon(
      avh.datalag,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      (foresp) => lesJournal(foresp, utfall.sak_id!, false)
    );
    expect(hendelse.data).toMatchObject({ sakstittel: 'Tittelen i Catenda' });
    expect(await brukerrader()).toEqual(foer);
  });

  it('#963: en topic Catenda ikke finner på boardet, prøves igjen og gir ugyldig_hendelse først etter FORSOEK_UTEN_TOPIC forsøk', async () => {
    const topic = randomUUID();
    const k = kropp(topic);
    iCatenda.delete(noekkel(board, topic));
    const id = await motta(k);
    for (let i = 1; i < FORSOEK_UTEN_TOPIC; i++) {
      expect(await behandleEnHendelse(senere(i))).toBe(true);
      expect(await utfallFor(id)).toEqual([]);
    }
    expect(await forsoekFor(id)).toBe(FORSOEK_UTEN_TOPIC - 1);
    expect(await behandleEnHendelse(senere(FORSOEK_UTEN_TOPIC))).toBe(true);
    expect(await utfallFor(id)).toEqual([
      expect.objectContaining({
        utfall: 'ugyldig_hendelse',
        sak_id: null,
        catenda_topic_id: topic,
      }),
    ]);
    expect(await sakerForTopic(topic)).toEqual([]);
  });

  it('#963: forsøk der Catenda var nede, teller ikke mot FORSOEK_UTEN_TOPIC; den første 404 etterpå gir ikke ugyldig_hendelse', async () => {
    const topic = randomUUID();
    const k = kropp(topic);
    const funnet = iCatenda.get(noekkel(board, topic))!;
    iCatenda.delete(noekkel(board, topic));
    const id = await motta(k);
    const nede = (timer: number) => ({
      ...senere(timer),
      innboks: {
        ...innboks,
        topic: async () => {
          throw new CatendaUtilgjengelig('nede');
        },
      },
    });
    for (let i = 1; i < FORSOEK_UTEN_TOPIC; i++)
      expect(await behandleEnHendelse(nede(i))).toBe(true);
    expect(await behandleEnHendelse(senere(FORSOEK_UTEN_TOPIC))).toBe(true);
    expect(await utfallFor(id)).toEqual([]);
    iCatenda.set(noekkel(board, topic), funnet);
    expect(await behandleEnHendelse(senere(FORSOEK_UTEN_TOPIC + 1))).toBe(true);
    expect((await utfallFor(id))[0]?.utfall).toBe('sak_opprettet');
  });

  it('#963: en topic Catenda finner ved et senere forsøk, gir saken', async () => {
    const topic = randomUUID();
    const k = kropp(topic);
    const funnet = iCatenda.get(noekkel(board, topic))!;
    iCatenda.delete(noekkel(board, topic));
    const id = await motta(k);
    expect(await behandleEnHendelse(avh)).toBe(true);
    iCatenda.set(noekkel(board, topic), funnet);
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect((await utfallFor(id))[0]?.utfall).toBe('sak_opprettet');
  });

  it('#963: når topicoppslaget i Catenda feiler, lagres forsøket, hendelsen venter, og et senere forsøk behandler den', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const nede = {
      ...avh,
      innboks: {
        ...innboks,
        topic: async () => {
          throw new CatendaUtilgjengelig('nede');
        },
      },
    };
    expect(await behandleEnHendelse(nede)).toBe(true);
    expect(await utfallFor(id)).toEqual([]);
    expect(await forsoekFor(id)).toBe(1);
    expect(await nesteInnkommende(avh.datalag)).toBeNull();
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await sakerForTopic(topic)).toHaveLength(1);
  });

  it('#963: én hendelse som feiler forbigående, stenger ikke innboksen; neste hendelse behandles i samme runde', async () => {
    const [feiler, virker] = [randomUUID(), randomUUID()];
    const forste = await motta(kropp(feiler));
    const andre = await motta(kropp(virker));
    const delvisNede = {
      ...avh,
      innboks: {
        ...innboks,
        topic: async (b: string, t: string) => {
          if (catendaId(t) === catendaId(feiler)) throw new CatendaUtilgjengelig('nede');
          return innboks.topic(b, t);
        },
      },
    };
    while (await behandleEnHendelse(delvisNede));
    expect(await utfallFor(forste)).toEqual([]);
    expect((await utfallFor(andre))[0]?.utfall).toBe('sak_opprettet');
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect((await utfallFor(forste))[0]?.utfall).toBe('sak_opprettet');
  });

  // Kilde: #2858, del B (punkt 5 i kartleggingen i #2800) og arbeidsvalget 08.12 i #2765: et
  // prosjekt er aktivt når raden i koe.projects og koblingen er aktive. Er bare koblingen
  // aktiv, finner webhooken prosjektet (#1210), og utfallet sier at prosjektet ikke er aktivt.
  it('#2858: en topic i et prosjekt som ikke er aktivt, med aktiv kobling, gir prosjekt_ikke_aktivt og ingen sak', async () => {
    const settAktivt = (aktivt: number) =>
      somEier('UPDATE koe.projects SET is_active = @a WHERE id = @p', {
        a: aktivt,
        p: o.prosjekt.id,
      });
    const topic = randomUUID();
    await settAktivt(0);
    try {
      expect(await behandleKropp(kropp(topic))).toMatchObject({
        utfall: 'prosjekt_ikke_aktivt',
        prosjekt_id: o.prosjekt.id,
        sak_id: null,
      });
    } finally {
      await settAktivt(1);
    }
    expect(await sakerForTopic(topic)).toEqual([]);
    // Kontrollsak: samme forfatter i det aktive prosjektet gir saken.
    expect((await behandleKropp(kropp(randomUUID()))).utfall).toBe('sak_opprettet');
  });

  it('#3233: blir kontrakten inaktiv mens topicen hentes, gir hendelsen prosjekt_ikke_aktivt og ingen sak', async () => {
    const settAktivt = (aktivt: number) =>
      somEier('UPDATE koe.projects SET is_active = @a WHERE id = @p', {
        a: aktivt,
        p: o.prosjekt.id,
      });
    const topic = randomUUID();
    const hendelse = await motta(kropp(topic));
    try {
      const underveis = {
        ...avh,
        innboks: {
          ...innboks,
          topic: async (b: string, t: string) => {
            const hentet = await innboks.topic(b, t);
            await settAktivt(0);
            return hentet;
          },
        },
      };
      expect(await behandleEnHendelse(underveis)).toBe(true);
    } finally {
      await settAktivt(1);
    }
    expect((await utfallFor(hendelse))[0]).toMatchObject({
      utfall: 'prosjekt_ikke_aktivt',
      sak_id: null,
    });
    expect(await sakerForTopic(topic)).toEqual([]);
  });

  it('en topic på et annet board enn prosjektets gir ingen sak', async () => {
    const topic = randomUUID();
    expect((await behandleKropp(kropp(topic, { boardId: randomUUID() }))).utfall).toBe(
      'ukjent_prosjekt'
    );
    expect(await sakerForTopic(topic)).toEqual([]);
  });

  it('en tom tittel avvises av kjernen og gir ingen sak', async () => {
    const topic = randomUUID();
    expect((await behandleKropp(kropp(topic, { tittel: '  ' }))).utfall).toBe('avvist');
    expect(await sakerForTopic(topic)).toEqual([]);
  });

  it('en annen hendelsestype enn en ny topic, også en endret topic uten avvist tittel, behandles ikke (W-1b.1, #1138)', async () => {
    expect((await behandleKropp(kropp(randomUUID()), 'issue.modified')).utfall).toBe(
      'ikke_behandlet_type'
    );
  });

  it('et nytt forsøk etter et avbrudd før utfallet er lagret, gir samme sak fra kvitteringen', async () => {
    const topic = randomUUID();
    await mottaHendelse(
      avh.datalag,
      { id: randomUUID(), type: 'issue.created' },
      JSON.stringify(kropp(topic))
    );
    const rad = (await nesteInnkommende(avh.datalag))!;
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    const andre = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    expect(andre).toEqual(foerste);
    expect(await behandleEnHendelse(avh)).toBe(true);
    expect(await sakerForTopic(topic)).toEqual([
      { sak_id: foerste.sakId, catenda_board_id: board, catenda_topic_nummer: nummerFor(topic) },
    ]);
  });

  it('#963: et nytt forsøk etter en lagret sak gir saken fra kvitteringen, også når forfatteren ikke lenger er i et kontraktsteam', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const rad = (await nesteInnkommende(avh.datalag))!;
    // Saken lagres, men utfallet gjør det ikke, som når registrerBehandling feiler.
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    const utenTeam = {
      ...avh,
      innboks: { ...innboks, teammedlemmer: async () => new Set<string>() },
    };
    expect(await behandle({ datalag: avh.datalag, catenda: utenTeam.innboks }, rad)).toEqual(
      foerste
    );
    expect(await behandleEnHendelse(senere(1, utenTeam))).toBe(true);
    expect(await utfallFor(id)).toEqual([
      expect.objectContaining({ utfall: 'sak_opprettet', sak_id: foerste.sakId }),
    ]);
    expect(await sakerForTopic(topic)).toEqual([
      { sak_id: foerste.sakId, catenda_board_id: board, catenda_topic_nummer: nummerFor(topic) },
    ]);
    // Kontrollsak: uten kvittering gir samme forfatter nå ingen side.
    await glemTeamlista(o);
    const kontroll = await motta(kropp(randomUUID()));
    expect(await behandleEnHendelse(senere(2, utenTeam))).toBe(true);
    expect(await utfallFor(kontroll)).toEqual([expect.objectContaining({ utfall: 'ukjent_side' })]);
  });

  it('#1106: et nytt forsøk etter en lagret sak gir saken fra kvitteringen, også når prosjektet har mistet TE-teamet', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const rad = (await nesteInnkommende(avh.datalag))!;
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    const teamene = (
      await somEier<{ team_id: string; contract_role: string }>(
        `SELECT team_id, contract_role FROM koe.catenda_contract_teams
          WHERE internal_project_id = @p AND contract_role = N'TE'`,
        { p: o.prosjekt.id }
      )
    ).recordset;
    expect(teamene.length, 'forutsetning: prosjektet har et TE-team').toBeGreaterThan(0);
    await somEier(
      `DELETE koe.catenda_contract_teams WHERE internal_project_id = @p AND contract_role = N'TE'`,
      { p: o.prosjekt.id }
    );
    try {
      expect(await behandle({ datalag: avh.datalag, catenda: innboks }, rad)).toEqual(foerste);
      expect(await behandleEnHendelse(senere(1))).toBe(true);
      expect(await utfallFor(id)).toEqual([
        expect.objectContaining({ utfall: 'sak_opprettet', sak_id: foerste.sakId }),
      ]);
      // Kontrollsak: uten kvittering gir samme forfatter nå ingen side.
      const kontroll = await motta(kropp(randomUUID()));
      expect(await behandleEnHendelse(senere(2))).toBe(true);
      expect(await utfallFor(kontroll)).toEqual([
        expect.objectContaining({ utfall: 'ukjent_side' }),
      ]);
    } finally {
      for (const t of teamene)
        await somEier(
          `INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role)
           VALUES (@p, @t, @r)`,
          { p: o.prosjekt.id, t: t.team_id, r: t.contract_role }
        );
    }
  });

  /**
   * Innboksoppslagene med `nye` lagt til i Catenda etter siste synkronisering, og
   * `iTeTeamet` av dem i TE-teamet. `hentinger` teller kallene på medlemslisten.
   */
  const medNyeMedlemmer = (nye: string[], iTeTeamet: string[]) => {
    const teller = { hentinger: 0 };
    const oppslag: Innboksoppslag = {
      ...innboks,
      medlemmer: async (c) => {
        teller.hentinger++;
        return [
          ...(await innboks.medlemmer(c)),
          ...nye.map((s) => ({
            subjekt: s,
            navn: 'Testbruker',
            rolle: 'member' as const,
          })),
        ];
      },
      teammedlemmer: async (c, team) => {
        const medlemmer = (await innboks.teammedlemmer(c, team))!;
        return team === catendaId(o.prosjekt.teTeam)
          ? new Set([...medlemmer, ...iTeTeamet])
          : medlemmer;
      },
    };
    return { teller, avh: { ...avh, innboks: oppslag } };
  };
  /** Alderen tilgangskontrollen selv leser, så en liste fra en annen kobling ikke teller som fersk. */
  const listensAlder = async () => {
    const alder = await medlemslistensAlder(avh.datalag, o.prosjekt.id);
    if (!alder) throw new Error('Prosjektet har ingen medlemsliste fra den aktive koblingen');
    return alder.alderSekunder;
  };
  const harMedlemskap = async (subjekt: string) =>
    (
      await somEier<{ antall: number }>(
        `SELECT COUNT(*) AS antall FROM koe.app_project_memberships
          WHERE project_id = @p AND catenda_subject = @s AND active = 1`,
        { p: o.prosjekt.id, s: subjekt }
      )
    ).recordset[0].antall > 0;

  it('#963: en TE-forfatter som er lagt til i Catenda etter siste synkronisering mens listen er fersk, får saken, og listen hentes én gang', async () => {
    const [iTeamet, utenTeam] = [randomUUID(), randomUUID()].map((u) => u.replaceAll('-', ''));
    const { teller, avh: medNye } = medNyeMedlemmer([iTeamet, utenTeam], [iTeamet]);
    await somEier(
      `UPDATE koe.app_membership_sync
          SET synced_at = DATEADD(second, -5, CAST(DATETRUNC(millisecond, SYSUTCDATETIME()) AS datetime2(3)))
        WHERE project_id = @p`,
      { p: o.prosjekt.id }
    );
    expect(await listensAlder()).toBeLessThan(60);
    expect(await harMedlemskap(iTeamet)).toBe(false);

    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: iTeamet }));
    expect(await behandleEnHendelse(medNye)).toBe(true);
    const [utfall] = await utfallFor(id);
    expect(utfall).toEqual(expect.objectContaining({ utfall: 'sak_opprettet' }));
    expect(await sakerForTopic(topic)).toEqual([
      { sak_id: utfall.sak_id, catenda_board_id: board, catenda_topic_nummer: nummerFor(topic) },
    ]);
    const logg = await somEier<{ hendelse: string; korrelasjon: string }>(
      `SELECT l.hendelse, LOWER(CONVERT(char(36), l.korrelasjons_id)) AS korrelasjon
         FROM koe.tilgangslogg l JOIN koe.app_identities i ON i.user_id = l.aktor_id
        WHERE l.prosjekt_id = @p AND i.provider = 'catenda' AND i.subject = @subjekt`,
      { p: o.prosjekt.id, subjekt: iTeamet }
    );
    // Synkroniseringen og medlemmene den endret, med samme korrelasjon (#1804, punkt 2).
    expect(logg.recordset).toContainEqual({
      hendelse: 'medlemssynk',
      korrelasjon: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(logg.recordset.map((rad) => rad.hendelse)).toContain('medlem_aktivert');
    expect(new Set(logg.recordset.map((rad) => rad.korrelasjon)).size).toBe(1);
    expect(teller.hentinger).toBe(1);

    // Kontrollsak: et nytt medlem uten kontraktsteam får medlemskapet, men ingen side.
    const kontroll = await motta(kropp(randomUUID(), { forfatter: utenTeam }));
    expect(await behandleEnHendelse(medNye)).toBe(true);
    expect(await utfallFor(kontroll)).toEqual([expect.objectContaining({ utfall: 'ukjent_side' })]);
    expect(await harMedlemskap(utenTeam)).toBe(true);
  });

  it('#1129: skrev en annen synkronisering mens behandlingen hentet listen, hentes listen på nytt, og den nye TE-forfatteren får saken', async () => {
    const iTeamet = randomUUID().replaceAll('-', '');
    const { teller, avh: medNye } = medNyeMedlemmer([iTeamet], [iTeamet]);
    const hentMedNye = medNye.innboks.medlemmer;
    const samtidig = {
      ...medNye,
      innboks: {
        ...medNye.innboks,
        medlemmer: async (c: string) => {
          if (teller.hentinger === 0)
            // Listen fra før forfatteren ble lagt til, skrevet mens behandlingen henter.
            expect(
              (
                await synkroniserMedlemskap(avh.datalag, {
                  prosjekt: o.prosjekt.id,
                  catendaProsjekt: c,
                  hentet: (await hentemerke(avh.datalag)).hentet,
                  merker: await nyeHentemerker(avh.datalag),
                  medlemmer: await innboks.medlemmer(c),
                })
              ).skrevet
            ).toBe(true);
          return hentMedNye(c);
        },
      },
    };
    const id = await motta(kropp(randomUUID(), { forfatter: iTeamet }));
    expect(await behandleEnHendelse(samtidig)).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
    expect(teller.hentinger).toBe(2);
    expect(await harMedlemskap(iTeamet)).toBe(true);
  });

  it('#1129: overlapper hver henting med en annen synkronisering, lagres ikke noe utfall, og et senere forsøk gir saken', async () => {
    const iTeamet = randomUUID().replaceAll('-', '');
    const { teller, avh: medNye } = medNyeMedlemmer([iTeamet], [iTeamet]);
    const hentMedNye = medNye.innboks.medlemmer;
    const alltidSamtidig = {
      ...medNye,
      innboks: {
        ...medNye.innboks,
        medlemmer: async (c: string) => {
          await synkroniserMedlemskap(avh.datalag, {
            prosjekt: o.prosjekt.id,
            catendaProsjekt: c,
            hentet: (await hentemerke(avh.datalag)).hentet,
            merker: await nyeHentemerker(avh.datalag),
            medlemmer: await innboks.medlemmer(c),
          });
          return hentMedNye(c);
        },
      },
    };
    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: iTeamet }));
    expect(await behandleEnHendelse(alltidSamtidig)).toBe(true);
    expect(teller.hentinger).toBe(1 + FORSOEK_VED_UAVKLART);
    expect(await utfallFor(id)).toEqual([]);
    expect(await uventedeForsoek(id)).toEqual([]);
    expect(await sakerForTopic(topic)).toEqual([]);
    expect(await behandleEnHendelse(senere(1, medNye))).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
  });

  it('#963: når den lagrede listen er for gammel, skrives listen behandlingen alt har hentet, og Catenda kalles én gang', async () => {
    await somEier(
      `UPDATE koe.app_membership_sync SET synced_at = DATEADD(hour, -2, SYSUTCDATETIME())
        WHERE project_id = @p`,
      { p: o.prosjekt.id }
    );
    const { teller, avh: gammel } = medNyeMedlemmer([], []);
    const id = await motta(kropp(randomUUID()));
    expect(await behandleEnHendelse(gammel)).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
    expect(teller.hentinger).toBe(1);
    expect(await listensAlder()).toBeLessThan(60);
  });

  it('når Catenda ikke svarer, lagres ikke noe utfall, og et senere forsøk behandler hendelsen', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const nede = {
      ...avh,
      innboks: {
        ...innboks,
        teammedlemmer: async () => {
          throw new CatendaUtilgjengelig('nede');
        },
      },
    };
    await glemTeamlista(o);
    expect(await behandleEnHendelse(nede)).toBe(true);
    expect(await uventedeForsoek(id)).toEqual([]);
    expect(await sakerForTopic(topic)).toEqual([]);
    await glemTeamlista(o);
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await sakerForTopic(topic)).toHaveLength(1);
    expect(await behandleEnHendelse(senere(2))).toBe(false);
  });

  // #1009: datalaget vet at ingenting er committet, så et nytt forsøk med samme kommando-ID
  // er trygt. Feilen kastes fra oppslaget i Catenda, som når den kommer fra transaksjonen.
  it.each<[string, () => Error]>([
    ['FristUtloept', () => new FristUtloept('fristen')],
    ['CommitIkkeSendt', () => new CommitIkkeSendt('ikke sendt')],
    ['TransaksjonAvbrutt uten feil fra basen', () => new TransaksjonAvbrutt('rullet tilbake')],
    [
      'TransaksjonAvbrutt etter en vranglås (1205)',
      () => new TransaksjonAvbrutt('rullet tilbake', { cause: feilFraBasen(1205) }),
    ],
  ])('#1009: %s lagrer forsøket uten utfall, og et senere forsøk gir saken', async (_, feil) => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const avbrutt = {
      ...avh,
      innboks: {
        ...innboks,
        topic: async () => {
          throw feil();
        },
      },
    };
    expect(await behandleEnHendelse(avbrutt)).toBe(true);
    expect(await utfallFor(id)).toEqual([]);
    expect(await forsoekFor(id)).toBe(1);
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
  });

  /**
   * Parameteren har et annet navn i basen enn i kallet, som når basen er migrert og den gamle
   * versjonen fortsatt kjører. Gir funksjonen som setter prosedyren tilbake.
   */
  const nyParameter = async (prosedyre: string, parameter: string) => {
    const { definisjon } = (
      await somEier<{ definisjon: string }>(
        'SELECT definition AS definisjon FROM sys.sql_modules WHERE object_id = OBJECT_ID(@p)',
        { p: prosedyre }
      )
    ).recordset[0];
    const endre = (tekst: string) =>
      o.datalag.base.pool
        .request()
        .batch(tekst.replace(/CREATE\s+(OR\s+ALTER\s+)?PROCEDURE/i, 'ALTER PROCEDURE'));
    await endre(definisjon.replaceAll(parameter, `${parameter}_ny`));
    return () => endre(definisjon);
  };

  // Kilde: forventet resultat 1 og 4 i #3407.
  it('#3407: avviser basen kallet fordi prosedyren er endret, blir topicen en sak når versjonen passer, og andre hendelser behandles imens', async () => {
    const [topic, fraBh] = [randomUUID(), randomUUID()];
    const id = await motta(kropp(topic));
    const andre = await motta(kropp(fraBh, { type: 'Endringsordre' }));
    const settTilbake = await nyParameter('koe_api.catenda_identitet', '@navn');
    try {
      while (await behandleEnHendelse(avh));
      expect(await utfallFor(id)).toEqual([]);
      expect(await utfallFor(andre)).toEqual([
        expect.objectContaining({ utfall: 'sakstype_ikke_stoettet' }),
      ]);
    } finally {
      await settTilbake();
    }
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
    expect(await sakerForTopic(topic)).toHaveLength(1);
  });

  it('#1009 og #3407: TransaksjonAvbrutt etter en feil fra basen som ikke går over (547), lagres som et uventet forsøk og gir ikke noe utfall', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const avbrutt = {
      ...avh,
      innboks: {
        ...innboks,
        topic: async () => {
          throw new TransaksjonAvbrutt('rullet tilbake', { cause: feilFraBasen(547) });
        },
      },
    };
    expect(await behandleEnHendelse(avbrutt)).toBe(true);
    expect(await utfallFor(id)).toEqual([]);
    expect(await uventedeForsoek(id)).toEqual([{ melding: 'Uventet feil i behandlingen' }]);
  });

  /** Så mange uventede feil før hendelsen får utfallet `feilet`, som for en levering (#1791). */
  const FORSOEK = 24;
  /** Oppslaget av topicen feiler uventet, som en feil i vår egen kode. */
  const medFeil = (iLoggen: unknown[] = []): Jobbavhengigheter => ({
    ...avh,
    innboks: {
      ...innboks,
      topic: async () => {
        throw new TypeError('Rystelser fra spuntingen');
      },
    },
    logg: { ...logg, error: (...linje: unknown[]) => void iLoggen.push(...linje) },
  });
  /** Prøver til hendelsen har utfallet `feilet`. */
  const brukOppForsoekene = async (id: string, iLoggen: unknown[] = []) => {
    for (let i = 1; i < FORSOEK; i++) {
      expect(await behandleEnHendelse(senere(i, medFeil(iLoggen)))).toBe(true);
      expect(await utfallFor(id)).toEqual([]);
    }
    expect(iLoggen).toEqual([]);
    expect(await behandleEnHendelse(senere(FORSOEK, medFeil(iLoggen)))).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'feilet' })]);
  };
  const startPaaNytt = (id: string) =>
    o.datalag.base.pool
      .request()
      .input('innkommende_hendelse_id', id)
      .execute('koe_api.start_innkommende_paa_nytt');
  const IKKE_FEILET = 54004;

  // Kilde: forventet resultat 2 i #3407, og svar A 11.11 i #1791 om antallet.
  it('#3407: en uventet feil som varer, gir utfallet feilet ved forsøk 24 og en feil i loggen, og prøves ikke igjen', async () => {
    const id = await motta(kropp(randomUUID()));
    const iLoggen: unknown[] = [];
    await brukOppForsoekene(id, iLoggen);
    expect(iLoggen).toHaveLength(1);
    expect(JSON.stringify(iLoggen)).toContain('har brukt opp forsøkene og venter på driften');
    expect(JSON.stringify(iLoggen)).not.toContain('Rystelser');
    expect(await uventedeForsoek(id)).toHaveLength(FORSOEK - 1);
    expect(await behandleEnHendelse(senere(100))).toBe(false);
  });

  // Kilde: forventet resultat 2 i #3407. Et avbrudd i Catenda er ikke en uventet feil.
  it('#3407: forsøk der Catenda var nede, teller ikke mot de 24', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const nede = {
      ...avh,
      innboks: {
        ...innboks,
        topic: async () => {
          throw new CatendaUtilgjengelig('nede');
        },
      },
    };
    for (let i = 1; i <= FORSOEK; i++) expect(await behandleEnHendelse(senere(i, nede))).toBe(true);
    expect(await behandleEnHendelse(senere(FORSOEK + 1, medFeil()))).toBe(true);
    expect(await utfallFor(id)).toEqual([]);
    expect(await behandleEnHendelse(senere(FORSOEK + 2))).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
  });

  // Kilde: forventet resultat 3 i #3407.
  it('#3407: driften starter en hendelse med utfallet feilet på nytt, og topicen får én sak', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    expect(await avvisning(startPaaNytt(id))).toBe(IKKE_FEILET);
    await brukOppForsoekene(id);
    // To starter samtidig gir én: den andre venter på låsen til den første er lagret.
    const foerste = new sql.Transaction(o.datalag.base.pool);
    await foerste.begin();
    await foerste
      .request()
      .input('innkommende_hendelse_id', id)
      .execute('koe_api.start_innkommende_paa_nytt');
    const andre = avvisning(startPaaNytt(id));
    await expect
      .poll(async () => {
        const svar = await somEier<{ antall: number }>(
          `SELECT COUNT(*) AS antall FROM sys.dm_exec_requests
            WHERE database_id = DB_ID() AND blocking_session_id <> 0`,
          {}
        );
        return svar.recordset[0].antall;
      })
      .toBe(1);
    await foerste.commit();
    expect(await andre).toBe(IKKE_FEILET);
    expect(await behandleEnHendelse(avh)).toBe(true);
    expect(await behandleEnHendelse(senere(100))).toBe(false);
    expect(await sakerForTopic(topic)).toHaveLength(1);
    expect(await avvisning(startPaaNytt(id))).toBe(IKKE_FEILET);
  });

  it('#3407: feiler hendelsen også etter en ny start, kan driften starte den igjen, med ID-en til den gamle eller den nye raden', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const nyeste = async () =>
      (
        await somEier<{ id: string }>(
          'SELECT CONVERT(nvarchar(20), MAX(id)) AS id FROM koe.innkommende_hendelse',
          {}
        )
      ).recordset[0].id;
    await brukOppForsoekene(id);
    await startPaaNytt(id);
    const andre = await nyeste();
    await brukOppForsoekene(andre);
    await startPaaNytt(andre);
    const tredje = await nyeste();
    expect(await behandleEnHendelse(avh)).toBe(true);
    expect(await utfallFor(tredje)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
    expect(await sakerForTopic(topic)).toHaveLength(1);
  });

  // Kilde: forventet resultat 3 i #3407. Saken er lagret, men utfallet lar seg ikke registrere.
  it('#3407: er saken lagret før forsøkene ble brukt opp, finner en ny start den i kvitteringen', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    await somEier(
      `ALTER TABLE koe.innkommende_behandling WITH NOCHECK
         ADD CONSTRAINT proeve_uten_sak CHECK (utfall <> N'sak_opprettet')`,
      {}
    );
    try {
      for (let i = 1; i <= FORSOEK; i++) expect(await behandleEnHendelse(senere(i))).toBe(true);
      expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'feilet' })]);
      expect(await sakerForTopic(topic)).toHaveLength(1);
    } finally {
      await somEier('ALTER TABLE koe.innkommende_behandling DROP CONSTRAINT proeve_uten_sak', {});
    }
    while (await skrivEnKommentar(avh));
    expect(kommentarerPaa(topic)).toEqual([]);
    await startPaaNytt(id);
    expect(await behandleEnHendelse(avh)).toBe(true);
    const { recordset } = await somEier<{ utfall: string; sak_id: string }>(
      `SELECT b.utfall, b.sak_id FROM koe.innkommende_behandling b
         JOIN koe.innkommende_hendelse i ON i.id = b.innkommende_hendelse_id
        WHERE i.opprinnelig_id = @id`,
      { id }
    );
    const saker = await sakerForTopic(topic);
    expect(saker).toHaveLength(1);
    expect(recordset).toEqual([{ utfall: 'sak_opprettet', sak_id: saker[0].sak_id }]);
  });

  /**
   * Svaret på første COMMIT i poolen går tapt etter at serveren har committet, som ved et
   * tidsavbrudd (`UsikkertUtfall`). Lånene etter det får forbindelsen urørt.
   */
  const tapSvaretPaaFoersteCommit = (pool: Pool) => {
    const utlaan = pool as unknown as { acquire: (...a: unknown[]) => Promise<Forbindelse> };
    const ekte = utlaan.acquire;
    let tapt = false;
    utlaan.acquire = (...a) => {
      // Et lån med tilbakekall er en forespørsel utenfor en transaksjon.
      if (typeof a.at(-1) === 'function') return ekte.apply(pool, a);
      return ekte.apply(pool, a).then((f) => {
        enGang(f, 'commitTransaction', (commit) => (cb, ...rest) => {
          if (tapt) return commit(cb, ...rest);
          tapt = true;
          utlaan.acquire = ekte;
          return commit(() => cb(tidsavbrudd()), ...rest);
        });
        return f;
      });
    };
    return () => (utlaan.acquire = ekte);
  };

  it('etter et usikkert utfall av COMMIT for saken lagres ikke noe utfall, og et senere forsøk får saken fra kvitteringen (code-review av #957)', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const tilbake = tapSvaretPaaFoersteCommit(avh.datalag);
    try {
      expect(await behandleEnHendelse(avh)).toBe(true);
    } finally {
      tilbake();
    }
    // Saken er lagret, men utfallet er ikke det.
    const lagret = await sakerForTopic(topic);
    expect(lagret).toHaveLength(1);
    expect(await utfallFor(id)).toEqual([]);
    expect(await forsoekFor(id)).toBe(1);
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await utfallFor(id)).toEqual([
      expect.objectContaining({ utfall: 'sak_opprettet', sak_id: lagret[0].sak_id }),
    ]);
    expect(await sakerForTopic(topic)).toEqual(lagret);
  });

  /** Skriver kommentarene for alle utfallene som venter på en, som løkka. */
  const skrivKommentarene = async (fra = avh) => {
    while (await skrivEnKommentar(fra));
  };
  const kvitteringFor = async (id: string) =>
    (
      await somEier<{ kommentar_id: string }>(
        'SELECT kommentar_id FROM koe.topic_kommentar WHERE innkommende_hendelse_id = @id',
        { id }
      )
    ).recordset;
  const BH_KOMMENTAR =
    '**Saken er ikke opprettet i Termino**\nBare totalentreprenøren kan opprette en KOE-sak.';
  const SAKEN_ER_OPPRETTET = /^\*\*\[Saken i Termino\]\([^)]+\) er opprettet\*\*\n/;

  it('arbeidsvalget under OV-U127 i #819: når saken er lagret, får topicen én kommentar med saksnummeret og lenken (KT-U6)', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    await skrivKommentarene();
    expect(kommentarerPaa(topic)).toEqual([]);
    expect(await behandleEnHendelse(avh)).toBe(true);
    const [{ sak_id }] = await utfallFor(id);
    await skrivKommentarene();
    const [kommentar, ...flere] = kommentarerPaa(topic);
    expect(flere).toEqual([]);
    expect(kommentar.tekst).toBe(
      `**[Saken i Termino](https://app.example.no/${o.prosjekt.id}/${sak_id}/kjerne) er opprettet**\n` +
        'Denne saken i Catenda er ikke et varsel eller krav i Termino. Varsler og krav sendes fra saken i Termino.'
    );
    expect(await kvitteringFor(id)).toEqual([{ kommentar_id: kommentar.id }]);
    await skrivKommentarene(senere(1));
    expect(kommentarerPaa(topic)).toHaveLength(1);
  });

  it('KT-U7: en topic fra BH får én kommentar om at bare TE kan opprette en KOE-sak, også når hendelsen kommer to ganger', async () => {
    const topic = randomUUID();
    const k = kropp(topic, { forfatter: catendaId(o.bh.subjekt) });
    const ider = [await motta(k), await motta(k)];
    while (await behandleEnHendelse(avh));
    for (const id of ider) expect((await utfallFor(id))[0]?.utfall).toBe('topic_fra_bh');
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([BH_KOMMENTAR]);
    const [id] = kommentarerPaa(topic).map((k) => k.id);
    for (const h of ider) expect(await kvitteringFor(h)).toEqual([{ kommentar_id: id }]);
  });

  /**
   * To instanser av serveren. Den som leser kommentarene på topicen, venter til den andre har
   * lest dem, eller til den andre ikke gjør det innen `ventetid`.
   */
  const toInstanser = async (ventetid = 400) => {
    let lest = 0;
    const instans = (): Jobbavhengigheter => ({
      ...avh,
      innboks: {
        ...innboks,
        kommentarer: async (b: string, t: string) => {
          const funnet = await innboks.kommentarer(b, t);
          lest++;
          const frist = Date.now() + ventetid;
          while (lest < 2 && Date.now() < frist) await new Promise((ok) => setTimeout(ok, 10));
          return funnet;
        },
      },
    });
    await Promise.all([skrivEnKommentar(instans()), skrivEnKommentar(instans())]);
  };

  // Forventningen står i #3409 og #972: topicen får én kommentar for hvert utfall.
  it.each([
    { tilfelle: 'samme hendelse', antall: 1 },
    { tilfelle: 'hver sin hendelse for samme topic', antall: 2 },
  ])('#3409: to instanser med $tilfelle gir én kommentar på topicen', async ({ antall }) => {
    await skrivKommentarene();
    const topic = randomUUID();
    const k = kropp(topic, { forfatter: catendaId(o.bh.subjekt) });
    const ider: string[] = [];
    for (let i = 0; i < antall; i++) ider.push(await motta(k));
    while (await behandleEnHendelse(avh));
    await toInstanser();
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((x) => x.tekst)).toEqual([BH_KOMMENTAR]);
    const [skrevet] = kommentarerPaa(topic).map((x) => x.id);
    for (const id of ider) expect(await kvitteringFor(id)).toEqual([{ kommentar_id: skrevet }]);
  });

  it('#3409: er leasen ute når kommentarene er lest, skrives ingen kommentar, og et nytt forsøk skriver den', async () => {
    await skrivKommentarene();
    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: catendaId(o.bh.subjekt) }));
    expect(await behandleEnHendelse(avh)).toBe(true);
    await skrivEnKommentar({
      ...avh,
      innboks: {
        ...innboks,
        kommentarer: async (b, t) => {
          const lest = await innboks.kommentarer(b, t);
          await loepUtInnboksleasen();
          return lest;
        },
      },
    });
    expect(kommentarerPaa(topic)).toEqual([]);
    expect(await forsoekFor(id, 'kommentar')).toBe(1);
    await skrivKommentarene(senere(1));
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([BH_KOMMENTAR]);
  });

  it('arbeidsvalget under OV-U127 i #819: en topic av typen forsering får kommentaren om at typen ikke kan behandles ennå', async () => {
    const topic = randomUUID();
    expect((await behandleKropp(kropp(topic, { type: 'Forsering' }))).utfall).toBe(
      'sakstype_ikke_stoettet'
    );
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([
      '**Saken er ikke opprettet i Termino**\nTermino kan ikke behandle saker av denne typen ennå.',
    ]);
  });

  const TEGNKOMMENTAR =
    '**Saken er ikke opprettet i Termino**\nTittelen har tegn som PDF-en av brevet ikke kan vise: ' +
    '«报» (U+62A5) og «告» (U+544A). Endre tittelen, så opprettes saken i Termino.';

  it('arbeidsvalgene 22.10 i #1138: en tittel med tegn PDF-en ikke kan vise, gir ingen sak og én kommentar med tegnene; endringen av tittelen gir saken', async () => {
    const topic = randomUUID();
    const avvist = await behandleKropp(kropp(topic, { tittel: 'Rapport 报告 fra 报' }));
    expect(avvist).toMatchObject({
      utfall: 'tittel_kan_ikke_vises',
      prosjekt_id: o.prosjekt.id,
      sak_id: null,
      catenda_topic_id: topic,
    });
    expect(await sakerForTopic(topic)).toEqual([]);
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([TEGNKOMMENTAR]);

    // En endring som ikke retter tittelen, gir samme utfall og ingen kommentar til.
    expect(
      (
        await behandleKropp(
          kropp(topic, { tittel: 'Rapport 报告 fra 报 (oppdatert)' }),
          'issue.modified'
        )
      ).utfall
    ).toBe('tittel_kan_ikke_vises');
    await skrivKommentarene();
    expect(kommentarerPaa(topic)).toHaveLength(1);

    const rettet = await behandleKropp(
      kropp(topic, { tittel: 'Rapport fra leverandøren' }),
      'issue.modified'
    );
    expect(rettet).toMatchObject({ utfall: 'sak_opprettet', catenda_topic_id: topic });
    expect(await sakerForTopic(topic)).toEqual([
      { sak_id: rettet.sak_id, catenda_board_id: board, catenda_topic_nummer: nummerFor(topic) },
    ]);
    const [hendelse] = await transaksjon(
      avh.datalag,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      (foresp) => lesJournal(foresp, rettet.sak_id!, false)
    );
    expect(JSON.stringify(hendelse)).toContain('Rapport fra leverandøren');
    // Etter saken behandles en endring ikke, heller ikke en ny tittel med slike tegn.
    expect(
      (await behandleKropp(kropp(topic, { tittel: 'Rapport 报告' }), 'issue.modified')).utfall
    ).toBe('ikke_behandlet_type');
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([
      TEGNKOMMENTAR,
      expect.stringMatching(SAKEN_ER_OPPRETTET),
    ]);
  });

  // Kilde: svar A 23.12 i #3407, med teksten.
  it('#3407: når forsøkene er brukt opp, får topicen én kommentar om at saken ikke er opprettet, og kommentaren om saken etter en ny start', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    expect(await behandleEnHendelse(senere(1, medFeil()))).toBe(true);
    await skrivKommentarene();
    expect(kommentarerPaa(topic)).toEqual([]);
    for (let i = 2; i <= FORSOEK; i++) await behandleEnHendelse(senere(i, medFeil()));
    await skrivKommentarene();
    await skrivKommentarene();
    const teknisk =
      '**Saken er ikke opprettet i Termino**\nDet skyldes en teknisk feil. ' +
      'Totalentreprenøren kan opprette saken i Termino. ' +
      'Denne saken i Catenda er ikke et varsel eller krav i Termino.';
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([teknisk]);
    expect(await kvitteringFor(id)).toHaveLength(1);
    await startPaaNytt(id);
    expect(await behandleEnHendelse(avh)).toBe(true);
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([
      teknisk,
      expect.stringMatching(SAKEN_ER_OPPRETTET),
    ]);
  });

  it('#3407: gir en ny start saken før kommentaren om den tekniske feilen er skrevet, skrives bare kommentaren om saken', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    await brukOppForsoekene(id);
    await startPaaNytt(id);
    expect(await behandleEnHendelse(avh)).toBe(true);
    await skrivKommentarene();
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([
      expect.stringMatching(SAKEN_ER_OPPRETTET),
    ]);
  });

  // Kilde: #3436 resultat 2 og KT-U12 punkt 4. To instanser kjører samtidig under et revisjonsbytte.
  it('#3436: behandler en instans hendelsen, venter den andre, og topicen får én sak og én kommentar', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    let annen: boolean | undefined;
    const foerste = {
      ...avh,
      innboks: {
        ...innboks,
        medlemmer: async (p: string) => {
          annen = await behandleEnHendelse(avh);
          return innboks.medlemmer(p);
        },
      },
    };
    expect(await behandleEnHendelse(foerste)).toBe(true);
    expect(annen).toBe(false);
    expect(await behandleEnHendelse(avh)).toBe(false);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
    await skrivKommentarene();
    expect(await sakerForTopic(topic)).toHaveLength(1);
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([
      expect.stringMatching(SAKEN_ER_OPPRETTET),
    ]);
  });

  // Kilde: invariant 7 i hovedplanen: bare en gyldig lease skriver. Uten kontrollen kunne `feilet`
  // fra forsøk 24 stå over saken en annen instans oppretter (#3407).
  it('#3436: er leasen ute når det siste forsøket feiler uventet, lagres ikke utfallet feilet', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    for (let i = 1; i < FORSOEK; i++) await behandleEnHendelse(senere(i, medFeil()));
    expect(
      await behandleEnHendelse(
        senere(FORSOEK, {
          ...avh,
          innboks: {
            ...innboks,
            topic: async () => {
              await loepUtInnboksleasen();
              throw new Error('uventet');
            },
          },
        })
      )
    ).toBe(true);
    expect(await utfallFor(id)).toEqual([]);
    // Forsøket er lagret, så hendelsen venter og stenger ikke innboksen for de andre (#963).
    expect(await forsoekFor(id)).toBe(FORSOEK);
    expect(await behandleEnHendelse(avh)).toBe(false);
    expect(await behandleEnHendelse(senere(FORSOEK))).toBe(true);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
  });

  it('#3436: er leasen ute før saken lagres, lagres den ikke, og neste forsøk gir saken', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    await behandleEnHendelse({
      ...avh,
      innboks: {
        ...innboks,
        medlemmer: async (p) => {
          await loepUtInnboksleasen();
          return innboks.medlemmer(p);
        },
      },
    });
    expect(await sakerForTopic(topic)).toEqual([]);
    expect(await utfallFor(id)).toEqual([]);
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await sakerForTopic(topic)).toHaveLength(1);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'sak_opprettet' })]);
  });

  it('#3436: leasen på innboksen forlenges fra nå, og en utløpt eller sluppet lease fornyes ikke', async () => {
    const LEASEN_GJELDER_IKKE = 54001;
    const lease = (await taInnbokslease(avh.datalag, 60))!;
    try {
      expect(await taInnbokslease(avh.datalag, 60)).toBeNull();
      await fornyArbeidslease(avh.datalag, lease, 600);
      const { recordset } = await somEier<{ igjen: number }>(
        'SELECT DATEDIFF(second, SYSUTCDATETIME(), utloeper) AS igjen FROM koe.arbeidslease WHERE lease = @l',
        { l: lease }
      );
      expect(recordset[0].igjen).toBeGreaterThan(590);
      await somEier(
        'UPDATE koe.arbeidslease SET utloeper = DATEADD(second, -1, SYSUTCDATETIME()) WHERE lease = @l',
        { l: lease }
      );
      expect(await avvisning(fornyArbeidslease(avh.datalag, lease, 600))).toBe(LEASEN_GJELDER_IKKE);
    } finally {
      await slippArbeidslease(avh.datalag, lease);
    }
    expect(await avvisning(fornyArbeidslease(avh.datalag, lease, 600))).toBe(LEASEN_GJELDER_IKKE);
  });

  // Kilde: #3436 resultat 2: én instans har innboksen om gangen.
  it('#3436: fornyes leasen på innboksen idet den går ut, får ingen annen den', async () => {
    const lease = (await taInnbokslease(avh.datalag, 1))!;
    const fornyelse = o.datalag.base.pool.transaction();
    await fornyelse.begin();
    let annen: Promise<string | null>;
    try {
      await fornyelse
        .request()
        .input('lease', sql.UniqueIdentifier, lease)
        .input('leasetid_sekunder', sql.Int, 600)
        .execute('koe_api.forny_arbeidslease');
      await new Promise((ok) => setTimeout(ok, 1_100));
      annen = taInnbokslease(avh.datalag, 60);
      await new Promise((ok) => setTimeout(ok, 300));
    } finally {
      await fornyelse.commit();
    }
    try {
      expect(await annen).toBeNull();
      await fornyArbeidslease(avh.datalag, lease, 60);
    } finally {
      await somEier('DELETE koe.arbeidslease', {});
    }
  });

  // Kilde: svar A 23.12 i #3407 gjelder en topic som ikke ble en sak.
  it.each<[string, (topic: string) => Promise<string>]>([
    [
      'topicen alt har en sak, også når topicboardet er byttet',
      async (topic) => {
        expect((await behandleKropp(kropp(topic))).utfall).toBe('sak_opprettet');
        const id = await motta(kropp(topic));
        const settBoard = (b: string) =>
          somEier(
            'UPDATE koe.catenda_project_configs SET topic_board_id = @b WHERE internal_project_id = @p',
            { b, p: o.prosjekt.id }
          );
        await settBoard(randomUUID());
        try {
          await brukOppForsoekene(id);
        } finally {
          await settBoard(board);
        }
        return id;
      },
    ],
    [
      'hendelsen er en endring av en topic som ikke skal behandles',
      async (topic) => {
        const id = await motta(kropp(topic), 'issue.modified');
        const settTilbake = await nyParameter('koe_api.tittel_avvist_for_topic', '@prosjekt_id');
        try {
          for (let i = 1; i <= FORSOEK; i++) await behandleEnHendelse(senere(i));
        } finally {
          await settTilbake();
        }
        return id;
      },
    ],
  ])('#3407: utfallet feilet gir ingen kommentar når %s', async (_, feilet) => {
    const topic = randomUUID();
    const id = await feilet(topic);
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'feilet' })]);
    await skrivKommentarene();
    expect(await kvitteringFor(id)).toEqual([]);
    expect(kommentarerPaa(topic).filter((k) => k.tekst.includes('teknisk feil'))).toEqual([]);
  });

  it('#1138: er tittelen rettet og saken opprettet før kommentaren om tegnene er skrevet, skrives bare kommentaren om saken', async () => {
    const topic = randomUUID();
    expect((await behandleKropp(kropp(topic, { tittel: 'Rapport 报告' }))).utfall).toBe(
      'tittel_kan_ikke_vises'
    );
    const rettet = await behandleKropp(kropp(topic, { tittel: 'Rapport' }), 'issue.modified');
    expect(rettet.utfall).toBe('sak_opprettet');
    await skrivKommentarene();
    const tekster = kommentarerPaa(topic).map((k) => k.tekst);
    expect(tekster).toHaveLength(1);
    expect(tekster[0]).toMatch(SAKEN_ER_OPPRETTET);
  });

  it('#1138: en topic fra BH med tegn i tittelen gir topic_fra_bh, så siden avgjøres før tittelen', async () => {
    const topic = randomUUID();
    const k = kropp(topic, { forfatter: catendaId(o.bh.subjekt), tittel: 'Rapport 报告' });
    expect((await behandleKropp(k)).utfall).toBe('topic_fra_bh');
    expect((await behandleKropp(k, 'issue.modified')).utfall).toBe('ikke_behandlet_type');
  });

  it.each<[string, () => string | null]>([
    ['laget av integrasjonen', () => INTEGRASJONEN],
    ['uten forfatter', () => null],
    ['fra et medlem uten kontraktsteam', () => catendaId(o.utenTeam.subjekt)],
  ])(
    'en topic %s får ingen kommentar; ingen vedtak sier at den skal ha en',
    async (_, forfatter) => {
      const topic = randomUUID();
      await behandleKropp(kropp(topic, { forfatter: forfatter() }));
      await skrivKommentarene();
      expect(kommentarerPaa(topic)).toEqual([]);
    }
  );

  it('et tapt svar etter at kommentaren er skrevet, gir ingen kommentar til ved neste forsøk', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: catendaId(o.bh.subjekt) }));
    expect(await behandleEnHendelse(avh)).toBe(true);
    const tapt = {
      ...avh,
      innboks: {
        ...innboks,
        opprettKommentar: async (b: string, t: string, tekst: string) => {
          await innboks.opprettKommentar(b, t, tekst);
          throw new UsikkertCatendautfall('tapt svar');
        },
      },
    };
    await skrivKommentarene(tapt);
    expect(kommentarerPaa(topic)).toHaveLength(1);
    expect(await kvitteringFor(id)).toEqual([]);
    expect(await forsoekFor(id, 'kommentar')).toBe(1);
    await skrivKommentarene(senere(1));
    expect(kommentarerPaa(topic).map((k) => k.tekst)).toEqual([BH_KOMMENTAR]);
    expect(await kvitteringFor(id)).toEqual([{ kommentar_id: kommentarerPaa(topic)[0].id }]);
  });

  it.each([
    ['et kontrolltegn', '\u0001', 'U+0001'],
    ['en enslig surrogat', '\uD800', 'U+D800'],
    ['et ikke-tegn', '\uFFFE', 'U+FFFE'],
    ['et tegn for privat bruk', '\uE000', 'U+E000'],
    ['et formattegn', '\u0600', 'U+0600'],
    ['et ideogram som NFC endrer', '\uF900', 'U+F900'],
  ])(
    '#1162: med %s i tittelen gir et tapt svar ingen kommentar til, også når Catenda normaliserer teksten',
    async (_, tegn, kode) => {
      const topic = randomUUID();
      const id = await motta(kropp(topic, { tittel: `Rapport${tegn}fra leverandøren` }));
      expect(await behandleEnHendelse(avh)).toBe(true);
      expect((await utfallFor(id))[0]?.utfall).toBe('tittel_kan_ikke_vises');
      const fjernet = (tekst: string) => tekst.normalize('NFKC').replace(/\p{C}/gu, '');
      const normaliserende = {
        ...innboks,
        opprettKommentar: (b: string, t: string, tekst: string) =>
          innboks.opprettKommentar(b, t, fjernet(tekst)),
      };
      const tapt = {
        ...avh,
        innboks: {
          ...normaliserende,
          opprettKommentar: async (b: string, t: string, tekst: string) => {
            await normaliserende.opprettKommentar(b, t, tekst);
            throw new UsikkertCatendautfall('tapt svar');
          },
        },
      };
      await skrivKommentarene(tapt);
      expect(await kvitteringFor(id)).toEqual([]);
      await skrivKommentarene({ ...senere(1), innboks: normaliserende });
      const [kommentar, ...flere] = kommentarerPaa(topic);
      expect(flere).toEqual([]);
      expect(kommentar.tekst).toContain(`(${kode})`);
      expect(await kvitteringFor(id)).toEqual([{ kommentar_id: kommentar.id }]);
    }
  );

  it('#972: en kommentar med samme tekst fra en annen forfatter kvitteres ikke, og topicen får appens kommentar', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: catendaId(o.bh.subjekt) }));
    expect(await behandleEnHendelse(avh)).toBe(true);
    const noekkelen = noekkel(board, topic);
    const forut = { id: randomUUID(), tekst: BH_KOMMENTAR, forfatter: 'annen@test.example' };
    kommentarer.set(noekkelen, [forut]);
    await skrivKommentarene();
    const [foerst, appens, ...flere] = kommentarerPaa(topic);
    expect(foerst).toEqual(forut);
    expect(flere).toEqual([]);
    expect(appens).toMatchObject({ tekst: BH_KOMMENTAR, forfatter: INTEGRASJONENS_EPOST });
    expect(await kvitteringFor(id)).toEqual([{ kommentar_id: appens.id }]);
  });

  it('#972: uten e-post for integrasjonen kvitteres ingen kommentar som står der, heller ikke en uten forfatter, og topicen får en ny', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: catendaId(o.bh.subjekt) }));
    expect(await behandleEnHendelse(avh)).toBe(true);
    const egen = { id: randomUUID(), tekst: BH_KOMMENTAR, forfatter: INTEGRASJONENS_EPOST };
    const utenForfatter = { id: randomUUID(), tekst: BH_KOMMENTAR, forfatter: null };
    kommentarer.set(noekkel(board, topic), [utenForfatter, egen]);
    const utenEpost = {
      ...avh,
      innboks: { ...innboks, integrasjonensEpost: async () => null },
    };
    await skrivKommentarene(utenEpost);
    const [, , ny, ...flere] = kommentarerPaa(topic);
    expect(flere).toEqual([]);
    expect(await kvitteringFor(id)).toEqual([{ kommentar_id: ny.id }]);
  });

  // Kilde: punkt 8 i #972. Løkka skriver kommentaren på boardet med utfallet, så basen godtar
  // bare topicboardet til prosjektet med utfallet.
  it.each<[string, () => { prosjektId?: string; boardId: string }]>([
    ['boardet til et annet prosjekt', () => ({ prosjektId: o.prosjekt.id, boardId: annetBoard })],
    ['et board ingen kobling har', () => ({ prosjektId: o.prosjekt.id, boardId: randomUUID() })],
    ['et board uten prosjekt', () => ({ boardId: board })],
    ['et board som ikke er en UUID', () => ({ prosjektId: o.prosjekt.id, boardId: 'board' })],
  ])('#972 punkt 8: registrer_behandling avviser %s, og utfallet lagres ikke', async (_, valg) => {
    const id = await motta(kropp(randomUUID()));
    const behandling = { utfall: 'topic_fra_bh' as const, topicId: randomUUID(), ...valg() };
    await expect(
      registrerBehandling(avh.datalag, { id } as Innkommende, behandling)
    ).rejects.toMatchObject({
      number: 54003,
    });
    expect(await utfallFor(id)).toEqual([]);
    // Kontrollsaken skiller seg bare i boardet.
    await registrerBehandling(avh.datalag, { id } as Innkommende, {
      ...behandling,
      prosjektId: o.prosjekt.id,
      boardId: board,
    });
    expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'topic_fra_bh' })]);
  });

  it('#972 punkt 8: er topicboardet byttet etter oppslaget, lagres et forsøk, og et senere forsøk gir ukjent_prosjekt', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic, { forfatter: catendaId(o.bh.subjekt) }));
    const settBoard = (b: string) =>
      somEier(
        'UPDATE koe.catenda_project_configs SET topic_board_id = @b WHERE internal_project_id = @p',
        {
          b,
          p: o.prosjekt.id,
        }
      );
    const byttet = {
      ...avh,
      innboks: {
        ...innboks,
        topic: async (b: string, t: string) => {
          await settBoard(randomUUID());
          return innboks.topic(b, t);
        },
      },
    };
    try {
      expect(await behandleEnHendelse(byttet)).toBe(true);
      expect(await utfallFor(id)).toEqual([]);
      expect(await forsoekFor(id)).toBe(1);
      expect(await behandleEnHendelse(senere(1))).toBe(true);
      expect(await utfallFor(id)).toEqual([expect.objectContaining({ utfall: 'ukjent_prosjekt' })]);
    } finally {
      await settBoard(board);
    }
  });

  // Kilde: #1210 og idempotensen i behandlingen (#963): et nytt forsøk etter en lagret sak
  // gir saken fra kvitteringen, også når topicboardet er byttet.
  it('#1210: et nytt forsøk etter en lagret sak gir saken fra kvitteringen når topicboardet er byttet', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const rad = (await nesteInnkommende(avh.datalag))!;
    // Saken lagres, men utfallet gjør det ikke, som når registrerBehandling feiler.
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    const settBoard = (b: string) =>
      somEier(
        'UPDATE koe.catenda_project_configs SET topic_board_id = @b WHERE internal_project_id = @p',
        { b, p: o.prosjekt.id }
      );
    await settBoard(randomUUID());
    try {
      expect(await behandle({ datalag: avh.datalag, catenda: innboks }, rad)).toEqual(foerste);
      expect(await behandleEnHendelse(senere(1))).toBe(true);
      expect(await utfallFor(id)).toEqual([
        expect.objectContaining({ utfall: 'sak_opprettet', sak_id: foerste.sakId }),
      ]);
      // Kontrollsak: en topic på det gamle boardet uten sak har ingen topickobling.
      const kontroll = await motta(kropp(randomUUID()));
      expect(await behandleEnHendelse(senere(2))).toBe(true);
      expect(await utfallFor(kontroll)).toEqual([
        expect.objectContaining({ utfall: 'ukjent_prosjekt' }),
      ]);
    } finally {
      await settBoard(board);
    }
  });

  // Kilde: punkt 8 i #972 og #1210. Når saken finnes, lagres et annet utfall uten boardet, så
  // basen godtar det etter et byttet topicboard, og topicen får ingen kommentar.
  it('#1210: en hendelse for en topic med sak, laget av integrasjonen, får et utfall også når topicboardet er byttet', async () => {
    const topic = randomUUID();
    await motta(kropp(topic));
    expect(await behandleEnHendelse(avh)).toBe(true);
    expect(await sakerForTopic(topic)).toHaveLength(1);
    const settBoard = (b: string) =>
      somEier(
        'UPDATE koe.catenda_project_configs SET topic_board_id = @b WHERE internal_project_id = @p',
        { b, p: o.prosjekt.id }
      );
    await settBoard(randomUUID());
    try {
      const id = await motta(kropp(topic, { forfatter: INTEGRASJONEN }));
      expect(await behandleEnHendelse(senere(1))).toBe(true);
      expect(await utfallFor(id)).toEqual([
        expect.objectContaining({
          utfall: 'laget_av_integrasjonen',
          prosjekt_id: o.prosjekt.id,
          sak_id: null,
        }),
      ]);
      expect(await forsoekFor(id)).toBe(0);
    } finally {
      await settBoard(board);
    }
  });

  /**
   * Triggeren på koblingen deaktiverer medlemskapene og setter `synced_at` til basens klokke;
   * testene som endrer koblingen, setter medlemskapene tilbake. Under last kan klokka stå
   * stille, og da skrives ikke neste medlemsliste (#3269).
   */
  const gjenopprettMedlemskapene = async () => {
    await somEier(
      'UPDATE koe.app_project_memberships SET active = 1, deactivated_at = NULL WHERE project_id = @p',
      { p: o.prosjekt.id }
    );
    const { recordset } = await somEier<{ synced_at: Date }>(
      'SELECT synced_at FROM koe.app_membership_sync WHERE project_id = @p',
      { p: o.prosjekt.id }
    );
    await basensKlokkeEtter(o.datalag.base.pool, recordset[0].synced_at);
  };

  // Kilde: #1210 og idempotensen i behandlingen (#963): et nytt forsøk etter en lagret sak
  // gir saken fra kvitteringen og kommentaren med lenken, også når koblingen er deaktivert.
  it('#1210: et nytt forsøk etter en lagret sak gir saken fra kvitteringen når koblingen er deaktivert', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const rad = (await nesteInnkommende(avh.datalag))!;
    // Saken lagres, men utfallet gjør det ikke, som når registrerBehandling feiler.
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    const aktiv = (verdi: 0 | 1) =>
      somEier(
        'UPDATE koe.catenda_project_configs SET is_active = @v WHERE internal_project_id = @p',
        { v: verdi, p: o.prosjekt.id }
      );
    await aktiv(0);
    try {
      expect(await behandle({ datalag: avh.datalag, catenda: innboks }, rad)).toEqual(foerste);
      expect(await behandleEnHendelse(senere(1))).toBe(true);
      expect(await utfallFor(id)).toEqual([
        expect.objectContaining({
          utfall: 'sak_opprettet',
          prosjekt_id: o.prosjekt.id,
          sak_id: foerste.sakId,
        }),
      ]);
      await skrivKommentarene(senere(1));
      const tekster = kommentarerPaa(topic).map((k) => k.tekst);
      expect(tekster).toHaveLength(1);
      expect(tekster[0]).toMatch(SAKEN_ER_OPPRETTET);
      // Kontrollsaker: en ny hendelse for topicen med saken, og en topic uten sak, har ingen
      // kvittering, og en deaktivert kobling gir ikke noe prosjekt.
      const nyHendelse = await motta(kropp(topic));
      const utenSak = await motta(kropp(randomUUID()));
      expect(await behandleEnHendelse(senere(2))).toBe(true);
      expect(await behandleEnHendelse(senere(2))).toBe(true);
      for (const kontroll of [nyHendelse, utenSak])
        expect(await utfallFor(kontroll)).toEqual([
          expect.objectContaining({ utfall: 'ukjent_prosjekt', sak_id: null }),
        ]);
    } finally {
      await aktiv(1);
      await gjenopprettMedlemskapene();
    }
  });

  // Kilde: #1210 og idempotensen i behandlingen (#963): et nytt forsøk etter en lagret sak gir
  // saken fra kvitteringen også når forfatteren ikke lenger er medlem i Catenda-prosjektet.
  it('#1210: et nytt forsøk etter en lagret sak gir saken fra kvitteringen når forfatteren ikke lenger er medlem i Catenda-prosjektet', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const rad = (await nesteInnkommende(avh.datalag))!;
    // Saken lagres, men utfallet gjør det ikke, som når registrerBehandling feiler.
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    // Forfatteren er tatt ut av Catenda-prosjektet før neste forsøk.
    const utenForfatteren: Innboksoppslag = {
      ...innboks,
      medlemmer: async (p) =>
        (await innboks.medlemmer(p)).filter((m) => m.subjekt !== catendaId(o.te.subjekt)),
    };
    expect(await behandle({ datalag: avh.datalag, catenda: utenForfatteren }, rad)).toEqual(
      foerste
    );
    expect(await behandleEnHendelse({ ...senere(1), innboks: utenForfatteren })).toBe(true);
    expect(await utfallFor(id)).toEqual([
      expect.objectContaining({ utfall: 'sak_opprettet', sak_id: foerste.sakId }),
    ]);
    // Kontrollsak: en ny topic fra forfatteren gir ukjent_side.
    const kontroll = await motta(kropp(randomUUID()));
    expect(await behandleEnHendelse({ ...senere(2), innboks: utenForfatteren })).toBe(true);
    expect(await utfallFor(kontroll)).toEqual([
      expect.objectContaining({ utfall: 'ukjent_side', sak_id: null }),
    ]);
  });

  // Kilde: prosjektgrensen i CLAUDE.md og #1210: kvitteringen gir prosjektet bare når det er
  // koblet til Catenda-prosjektet fra webhooken.
  it('#1210: et nytt forsøk gir ikke saken fra kvitteringen når prosjektet er koblet til et annet Catenda-prosjekt', async () => {
    const topic = randomUUID();
    const id = await motta(kropp(topic));
    const rad = (await nesteInnkommende(avh.datalag))!;
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    const settCatendaProsjekt = (c: string) =>
      somEier(
        'UPDATE koe.catenda_project_configs SET catenda_project_id = @c WHERE internal_project_id = @p',
        { c, p: o.prosjekt.id }
      );
    const opprinnelig = (
      await somEier<{ c: string }>(
        'SELECT CONVERT(nvarchar(36), catenda_project_id) AS c FROM koe.catenda_project_configs WHERE internal_project_id = @p',
        { p: o.prosjekt.id }
      )
    ).recordset[0].c;
    await settCatendaProsjekt(randomUUID());
    try {
      expect(await behandle({ datalag: avh.datalag, catenda: innboks }, rad)).toEqual({
        utfall: 'ukjent_prosjekt',
        topicId: topic,
      });
    } finally {
      await settCatendaProsjekt(opprinnelig);
      await gjenopprettMedlemskapene();
    }
    // Kontrollsak: med koblingen tilbake gir samme forsøk saken.
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await utfallFor(id)).toEqual([
      expect.objectContaining({ utfall: 'sak_opprettet', sak_id: foerste.sakId }),
    ]);
  });

  // Kilde: #1210 (funnet fra reviewet av #2310) og idempotensen i behandlingen (#963): et nytt
  // forsøk på endringen som opprettet saken etter en tittelavvisning, gir saken fra
  // kvitteringen, ikke ikke_behandlet_type.
  it('#1210: et nytt forsøk på issue.modified etter en lagret sak med rettet tittel gir saken fra kvitteringen', async () => {
    const topic = randomUUID();
    expect((await behandleKropp(kropp(topic, { tittel: 'Rapport 报告' }))).utfall).toBe(
      'tittel_kan_ikke_vises'
    );
    const id = await motta(kropp(topic, { tittel: 'Rapport' }), 'issue.modified');
    const rad = (await nesteInnkommende(avh.datalag))!;
    expect(rad.id).toBe(id);
    // Saken lagres, men utfallet gjør det ikke, som når registrerBehandling feiler.
    const foerste = await behandle({ datalag: avh.datalag, catenda: innboks }, rad);
    expect(foerste.utfall).toBe('sak_opprettet');
    expect(await behandle({ datalag: avh.datalag, catenda: innboks }, rad)).toEqual(foerste);
    expect(await behandleEnHendelse(senere(1))).toBe(true);
    expect(await utfallFor(id)).toEqual([
      expect.objectContaining({ utfall: 'sak_opprettet', sak_id: foerste.sakId }),
    ]);
    // Kontrollsak: en ny endring av samme topic etter saken behandles ikke.
    const senereEndring = await motta(kropp(topic, { tittel: 'Rapport 2' }), 'issue.modified');
    expect(await behandleEnHendelse(senere(2))).toBe(true);
    expect(await utfallFor(senereEndring)).toEqual([
      expect.objectContaining({ utfall: 'ikke_behandlet_type', sak_id: null }),
    ]);
  });

  // Kilde: punkt 8 i #972 og idempotensen i `registrer_behandling` (#963). En sak som alt er
  // opprettet, har topicen på boardet i topickoblingen, også når topicboardet er byttet.
  it('#972 punkt 8: etter et byttet topicboard godtas boardet i sakens topickobling, og en hendelse med utfall gir ingen feil', async () => {
    const topic = randomUUID();
    const foerst = await motta(kropp(topic));
    expect(await behandleEnHendelse(avh)).toBe(true);
    const [{ sak_id: sakId }] = await utfallFor(foerst);
    expect(sakId).toBeTruthy();
    const settBoard = (b: string) =>
      somEier(
        'UPDATE koe.catenda_project_configs SET topic_board_id = @b WHERE internal_project_id = @p',
        { b, p: o.prosjekt.id }
      );
    const sak = {
      utfall: 'sak_opprettet' as const,
      prosjektId: o.prosjekt.id,
      sakId: sakId!,
      topicId: topic,
      boardId: board,
    };
    await settBoard(randomUUID());
    try {
      // Hendelsen har et utfall, så et board ingen kobling har, gir ingen feil og ingen rad.
      await registrerBehandling(avh.datalag, { id: foerst } as Innkommende, {
        ...sak,
        boardId: randomUUID(),
      });
      expect(await utfallFor(foerst)).toHaveLength(1);
      // Hvert avvik skiller seg fra den godtatte saken i ett felt.
      const annen = await motta(kropp(randomUUID()));
      for (const avvik of [
        { topicId: randomUUID() },
        { boardId: randomUUID() },
        { sakId: randomUUID() },
        { prosjektId: o.annetProsjekt.id },
      ])
        await expect(
          registrerBehandling(avh.datalag, { id: annen } as Innkommende, { ...sak, ...avvik })
        ).rejects.toMatchObject({ number: 54003 });
      expect(await utfallFor(annen)).toEqual([]);
      await registrerBehandling(avh.datalag, { id: annen } as Innkommende, sak);
      expect(await utfallFor(annen)).toEqual([
        expect.objectContaining({ utfall: 'sak_opprettet', sak_id: sakId }),
      ]);
    } finally {
      await settBoard(board);
    }
  });

  it('uten oppslagene for innboksen behandler løkka den ikke', async () => {
    await mottaHendelse(
      avh.datalag,
      { id: randomUUID(), type: 'issue.created' },
      JSON.stringify(kropp(randomUUID()))
    );
    expect(await behandleEnHendelse({ ...avh, innboks: undefined })).toBe(false);
    expect(await behandleEnHendelse(avh)).toBe(true);
  });
});

describe('tegnITittelen (#1138)', () => {
  it('en tittel som kan vises, gir ingen melding', () => {
    expect(tegnITittelen('Rystelser fra spuntingen – § 33.8')).toBeNull();
  });

  it('et usynlig tegn nevnes med kodepunktet, ikke selve tegnet', () => {
    expect(tegnITittelen('Rystelser\u200Bfra')).toBe(
      'Tittelen har tegn som PDF-en av brevet ikke kan vise: et usynlig tegn (U+200B).'
    );
  });

  it.each([
    ['et kontrolltegn (C0)', 'Rystelser\u0001fra', 'et kontrolltegn (U+0001)'],
    ['et kontrolltegn (C1)', 'Rystelser\u009Ffra', 'et kontrolltegn (U+009F)'],
    ['en enslig surrogat', 'Rystelser\uD800fra', 'en enslig surrogat (U+D800)'],
    ['et ikke-tegn', 'Rystelser\uFFFEfra', 'et ikke-tegn (U+FFFE)'],
    ['et ikke-tegn i blokken U+FDD0–U+FDEF', 'Rystelser\uFDD0fra', 'et ikke-tegn (U+FDD0)'],
    ['et tegn for privat bruk', 'Rystelser\uE000fra', 'et privat tegn (U+E000)'],
    ['et ikke-tildelt tegn', 'Rystelser\u0378fra', 'et ikke-tildelt tegn (U+0378)'],
    ['et formattegn', 'Rystelser\u0600fra', 'et spesialtegn (U+0600)'],
    ['et ideogram som NFC endrer', 'Rystelser\uF900fra', 'et spesialtegn (U+F900)'],
    ['et ideografisk mellomrom', 'Rystelser\u3000fra', 'et mellomrom (U+3000)'],
    ['en linjeskiller', 'Rystelser\u2028fra', 'et linjeskift (U+2028)'],
    ['en avsnittsskiller', 'Rystelser\u2029fra', 'et avsnittsskift (U+2029)'],
    ['et romertall som NFKC endrer', 'Fase \u2161', 'et spesialtegn (U+2161)'],
  ])('#1162: %s nevnes med kodepunktet, ikke selve tegnet', (_, tittel, nevnt) => {
    const melding = tegnITittelen(tittel)!;
    expect(melding).toBe(`Tittelen har tegn som PDF-en av brevet ikke kan vise: ${nevnt}.`);
    expect(melding).toBe(melding.normalize('NFKC'));
    expect(melding).not.toMatch(/\p{C}/u);
  });

  it('høyst ti tegn nevnes, resten telles, så meldingen får plass i 400 tegn', () => {
    const tittel = '一二三四五六七八九十百千';
    const melding = tegnITittelen(tittel)!;
    expect(melding).toMatch(/«十» \(U\+5341\) og 2 til\.$/);
    expect(melding).not.toContain('百');
    expect(melding.length).toBeLessThan(400);
  });

  it('#1162: med de lengste navnene og kodepunktene får meldingen også plass i 400 tegn', () => {
    const tittel = String.fromCodePoint(...Array.from({ length: 12 }, (_, i) => 0xe1000 + i));
    const melding = tegnITittelen(tittel)!;
    expect(melding).toMatch(/et ikke-tildelt tegn \(U\+E1009\) og 2 til\.$/);
    expect(melding.length).toBeLessThan(400);
  });
});
