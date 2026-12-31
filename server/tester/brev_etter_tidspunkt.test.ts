/**
 * Listen over brevene som går tapt når basen gjenopprettes til et tidspunkt (#3364), mot SQL Server.
 * Forventningene står i resultatene i #3364: hvert brev etter tidspunktet, i alle kontraktene, med det
 * som trengs for å finne det i Catenda, uten navn på personer og uten innholdet i brevet.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import {
  dokumentlenkeFraMiljoe,
  type Dokumentleverandoer,
  type Innboksoppslag,
} from '../catenda.ts';
import { kjoerEnJobb } from '../jobber.ts';
import { sha256 } from '../sjekksum.ts';
import { avvisning, iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  koble,
  kobleTilServer,
  opprettKjoeretid,
  SQLSERVER_TILKOBLING,
  type Pool,
} from './sqlserver.ts';
import {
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
  somJobbkjoerer,
  startServer,
  varselIDokument,
} from './testbase.ts';

const INGEN_RETT = 229;
const UGYLDIG_TIDSPUNKT = 52110;
const FRAMTIDIG = 52111;
const BREVET = new TextEncoder().encode('%PDF-1.7\nBrevet\n');

type Rad = Record<string, unknown>;

/** Biblioteket i minnet, som gir hvert dokument en ID. */
const bibliotek = (): Dokumentleverandoer => ({
  finnMappe: async (m) => m.folder_id,
  opprettMappe: async () => null,
  finnDokument: async () => null,
  hentDokument: async () => null,
  lastOppDokument: async () => randomUUID().replaceAll('-', ''),
  dokumentreferanser: async () => [],
  opprettDokumentreferanse: async () => randomUUID(),
});

describe.skipIf(!SQLSERVER_TILKOBLING)('brevene etter et tidspunkt (#3364)', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  /** Tidspunktet basen gjenopprettes til, i hele sekunder. */
  const grense = new Date(Math.floor(Date.now() / 1000 - 3600) * 1000);
  const form = (t: Date) => t.toISOString().slice(0, 19);
  const etter = (ms: number) => new Date(grense.getTime() + ms);

  async function liste(tidspunkt = form(grense), pool: Pool = o.datalag.base.pool) {
    const svar = await pool
      .request()
      .input('tidspunkt', tidspunkt)
      .execute('koe_drift.brev_etter_tidspunkt');
    const [brev, kontrakter] = svar.recordsets as unknown as Rad[][];
    return { brev, kontrakter };
  }

  const leverAlt = async () => {
    while (
      await kjoerEnJobb({
        datalag: o.datalag.kjoeretid.pool,
        catenda: {
          finnTopic: async () => null,
          opprettTopic: async () => ({ guid: `topic-${randomUUID()}`, nummer: 7 }),
        },
        dokumenter: bibliotek(),
        innboks: {
          integrasjonensEpost: async () => 'integrasjonen@test.example',
          kommentarer: async () => [],
          opprettKommentar: async () => randomUUID(),
        } as unknown as Innboksoppslag,
        saksadresse: (p, s) => `https://termino.example.no/${p}/${s}`,
        dokumentlenke: dokumentlenkeFraMiljoe({ CATENDA_NETTADRESSE: 'https://hub.example.no' })!,
        logg: { info() {}, warn() {}, error() {} },
      })
    );
  };

  /** Uten `datetime`, som runder av til nærmeste 1/300 sekund. */
  const tekst = (t: Date) => t.toISOString().slice(0, 23);

  /** Flytter tiden saken og brevene i den er lagret, fordi basen stempler den med sin egen klokke. */
  const flytt = (sakId: string, saken: Date, brevene: Date) =>
    somJobbkjoerer(
      o,
      `UPDATE koe.jobb SET opprettet = @saken WHERE sak_id = @sak AND jobbtype = N'catenda_topic';
       UPDATE koe.leveringsoppdrag SET opprettet = @brevene WHERE sak_id = @sak`,
      { sak: sakId, saken: tekst(saken), brevene: tekst(brevene) }
    );

  /** Åpner oppdragene for endring mens `endre` kjører, for tilstander serveren ikke skriver selv. */
  async function medEndring(endre: () => Promise<unknown>) {
    const base = o.datalag.base.pool;
    await base.request().batch(
      `DISABLE TRIGGER koe.leveringsoppdrag_uforanderlig ON koe.leveringsoppdrag;
         GRANT UPDATE ON koe.leveringsoppdrag TO koe_jobbkjoerer;`
    );
    await endre();
    await base.request().batch(
      `REVOKE UPDATE ON koe.leveringsoppdrag TO koe_jobbkjoerer;
         ENABLE TRIGGER koe.leveringsoppdrag_uforanderlig ON koe.leveringsoppdrag;`
    );
  }

  /** En sak med ett sendt brev i kontrakten. */
  async function sakMedBrev(oppsett: Oppsett) {
    const sakId = await opprettKjernesak(oppsett);
    const svar = await sendKommando(server.url, oppsett, sakId, { versjon: 1 });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    return { sakId, brevId: svar.kropp.event_id as string };
  }

  type Sak = Awaited<ReturnType<typeof sakMedBrev>>;
  let foer: Sak, levert: Sak, foerIAndre: Sak, sistIAndre: Sak, etterIAndre: Sak;
  let registrert: string;

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  beforeAll(async () => {
    const annet = { ...o, prosjekt: o.annetProsjekt, te: o.utenfor };
    foer = await sakMedBrev(o);
    levert = await sakMedBrev(o);
    foerIAndre = await sakMedBrev(annet);
    await leverAlt();
    const vedlegget = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId: levert.sakId,
      innhold: new TextEncoder().encode('%PDF-1.7\nVarselet\n'),
      filnavn: 'varsel.pdf',
    });
    const { vedlegg_id } = vedlegget.kropp.vedlegg as { vedlegg_id: string };
    const varsel = await kall(server.url, `/api/kjerne/saker/${levert.sakId}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: 2,
        kommando_id: randomUUID(),
        kommando: varselIDokument([vedlegg_id]),
      },
    });
    expect(varsel.status, JSON.stringify(varsel.kropp)).toBe(201);
    registrert = varsel.kropp.event_id as string;
    await leverAlt();
    sistIAndre = await sakMedBrev(annet);
    etterIAndre = await sakMedBrev(annet);

    await medEndring(async () => {
      await flytt(foer.sakId, etter(-60_000), etter(-60_000));
      await flytt(levert.sakId, etter(-3_600_000), etter(1));
      await flytt(foerIAndre.sakId, etter(-60_000), etter(-60_000));
      await flytt(sistIAndre.sakId, etter(-3_600_000), etter(0));
      await flytt(etterIAndre.sakId, etter(1), etter(1000));
    });
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const brevId = (r: Rad) => r.event_id;

  it('gir brevene rett etter tidspunktet i begge kontraktene, og ikke brevene fra mer enn et minutt før', async () => {
    const { brev } = await liste();
    expect(
      brev
        .filter((b) => b.gaar_tapt === 'ja')
        .map(brevId)
        .sort()
    ).toEqual([levert.brevId, registrert, etterIAndre.brevId].sort());
    expect(brev.map(brevId)).not.toContain(foer.brevId);
    expect(brev.map(brevId)).not.toContain(foerIAndre.brevId);
  });

  it('et brev fra det siste minuttet før tidspunktet er merket «kanskje»', async () => {
    const { brev } = await liste();
    expect(brev.filter((b) => b.gaar_tapt !== 'ja')).toMatchObject([
      { event_id: sistIAndre.brevId, gaar_tapt: 'kanskje' },
    ]);
    const settEttSekundTidligere = await liste(form(etter(-1000)));
    expect(settEttSekundTidligere.brev.map(brevId)).toContain(foer.brevId);
  });

  it('viser kontrakten, saken, siden, tidspunktet og brevet i Catenda, og ingenting annet', async () => {
    const { brev } = await liste();
    const { recordset } = await o.datalag.base.pool
      .request()
      .input('id', o.prosjekt.id)
      .query<{ name: string }>('SELECT name FROM koe.projects WHERE id = @id');
    const lagret = (
      await somJobbkjoerer<{ topic: string; dokument: string; innhold: string }>(
        o,
        `SELECT t.catenda_topic_id AS topic, k.catenda_id AS dokument, l.innhold
           FROM koe.leveringsoppdrag l
           JOIN koe.sak_catenda_topic t ON t.sak_id = l.sak_id
           JOIN koe.leveringskvittering k ON k.leveringsoppdrag_id = l.id AND k.operasjon = N'dokument'
          WHERE l.event_id = @id`,
        { id: levert.brevId }
      )
    ).recordset[0];
    const innhold = JSON.parse(lagret.innhold) as { brev: { tidsstempel: string } };
    const raden = brev.find((b) => b.event_id === levert.brevId);
    expect(raden).toEqual({
      kontrakt: recordset[0].name,
      prosjekt_id: o.prosjekt.id,
      brev: 'K201-KOE-002-01.pdf',
      side: 'TE',
      skrevet_utc: innhold.brev.tidsstempel,
      levering: 'levert',
      gaar_tapt: 'ja',
      catenda_topic_nummer: 7,
      catenda_topic_id: lagret.topic,
      catenda_dokument_id: lagret.dokument,
      catenda_project_id: o.prosjekt.catendaProsjekt,
      sak_id: levert.sakId,
      event_id: levert.brevId,
    });
  });

  it('merker brevet som ikke er levert til Catenda', async () => {
    const { brev } = await liste();
    expect(brev.find((b) => b.event_id === etterIAndre.brevId)).toMatchObject({
      brev: 'K202-KOE-003-01.pdf',
      levering: 'ikke levert',
      catenda_dokument_id: null,
    });
  });

  it('gir vedlegget i Catenda for et dokument en part har lagt til (LV-U11)', async () => {
    const { brev } = await liste();
    const { recordset } = await somJobbkjoerer<{ catenda_id: string }>(
      o,
      `SELECT v.catenda_id FROM koe.vedleggskvittering v
         JOIN koe.leveringsoppdrag l ON l.id = v.leveringsoppdrag_id
        WHERE l.event_id = @id AND v.operasjon = N'dokument'`,
      { id: registrert }
    );
    expect(brev.find((b) => b.event_id === registrert)).toMatchObject({
      brev: 'dokument',
      levering: 'levert',
      catenda_dokument_id: recordset[0].catenda_id,
    });
  });

  it('teller brevene og de nye sakene per kontrakt, også saken fra en topic, men ikke notater', async () => {
    const tellingen = async () => {
      const { kontrakter } = await liste();
      return Object.fromEntries(
        kontrakter.map((k) => [k.prosjekt_id, [k.brev, k.brev_ikke_levert, k.nye_saker]])
      );
    };
    expect(await tellingen()).toEqual({
      [o.prosjekt.id]: [2, 0, 0],
      [o.annetProsjekt.id]: [2, 2, 1],
    });
    const base = o.datalag.base.pool;
    await base
      .request()
      .input('prosjekt', o.prosjekt.id)
      .input('sak', foer.sakId)
      .batch(
        `INSERT koe.innkommende_hendelse (kilde, hendelse_id, hendelsestype, kropp)
         VALUES (N'catenda', N'${randomUUID()}', N'issue.created', N'{}');
         INSERT koe.innkommende_behandling (innkommende_hendelse_id, utfall, prosjekt_id, sak_id)
         VALUES (SCOPE_IDENTITY(), N'sak_opprettet', @prosjekt, @sak);`
      );
    const team = catendaId(o.prosjekt.teTeam)!;
    const kontekst = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const, team };
    await iTransaksjon(base, kontekst, (r) =>
      settInn(r, 'notat', {
        notat_id: randomUUID(),
        sak_id: levert.sakId,
        prosjekt_id: o.prosjekt.id,
        aktor_id: o.te.id,
        aktor_rolle: 'TE',
        aktor_team_id: team,
        tekst: 'Internt',
      })
    );
    expect(await tellingen()).toEqual({
      [o.prosjekt.id]: [2, 0, 1],
      [o.annetProsjekt.id]: [2, 2, 1],
    });
  });

  // Etter tellingen: setter inn flere rader. Kilde for siden: OV-U150 punkt 2.
  it('et dokument har siden til hver avsender og vedlegget fra et tidligere dokument, og en retting uten vedlegg bare telles', async () => {
    const sakId = await opprettKjernesak(o);
    const lastet = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: BREVET,
      filnavn: 'Ola Nordmann.pdf',
    });
    const { vedlegg_id } = lastet.kropp.vedlegg as { vedlegg_id: string };
    let versjon = 1;
    const send = async (kommando: Rad) => {
      const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: { expected_version: versjon++, kommando_id: randomUUID(), kommando },
      });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      await leverAlt();
      return svar.kropp.event_id as string;
    };
    const svaret = { avsender: 'BH', art: 'svar', spor: 'forhold' };
    const dokumentet = { ...varselIDokument([vedlegg_id]), innhold: [svaret] };
    const foerste = await send(dokumentet);
    const andre = await send({
      ...dokumentet,
      innhold: [{ avsender: 'TE', art: 'annet' }, svaret],
      beskrivelse: 'Rettet.',
      retter: foerste,
    });
    const fjernet = await send({ type: 'ikke_i_saken', retter: andre });

    const krav = await sendMedTekst(server.url, o, sakId, {
      versjon,
      kommando: await medLaastTekst(
        o,
        sakId,
        { ...PAABEROPELSE, dokumentasjon: [vedlegg_id] },
        new Map([
          [vedlegg_id, { vedlegg_id, filnavn: 'Ola Nordmann.pdf', innhold_sha256: sha256(BREVET) }],
        ])
      ),
    });
    expect(krav.status, JSON.stringify(krav.kropp)).toBe(201);

    const { brev, kontrakter } = await liste();
    // Vedlegget er levert med dokumentet, men brevet selv er ikke det.
    expect(brev.find((r) => r.event_id === krav.kropp.event_id)).toMatchObject({
      side: 'TE',
      levering: 'ikke levert',
      catenda_dokument_id: null,
    });
    const [a, b] = [foerste, andre].map((id) => brev.find((r) => r.event_id === id)!);
    expect(a.catenda_dokument_id).toMatch(/^[0-9a-f]{32}$/);
    expect([a.side, b.side]).toEqual(['BH', 'BH, TE']);
    for (const rad of [a, b])
      expect(rad).toMatchObject({
        brev: 'dokument',
        levering: 'levert',
        catenda_dokument_id: a.catenda_dokument_id,
      });
    expect(brev.map(brevId)).not.toContain(fjernet);
    expect(kontrakter.find((k) => k.prosjekt_id === o.prosjekt.id)).toMatchObject({
      brev: 5,
      brev_ikke_levert: 1,
      rettinger_uten_brev: 1,
    });
    expect(JSON.stringify({ brev, kontrakter })).not.toMatch(/Nordmann|Rettet|Skiva/);
  });

  // DL-U22, til B-17 er passert (#3648). `dokument` er slik `main` før #3645 skriver det.
  it.each([
    [
      'et registrert brev fra motparten har siden til byggherren',
      { spor: 'forhold', avsender: 'BH' },
      'BH',
    ],
    [
      'et eget varsel uten avsender i dokumentet har siden til den som la det til',
      { utsagn: [{ id: 'v-1', art: 'varsel', hjemmel: '33.4' }] },
      'TE',
    ],
  ])('formen fra forrige versjon: %s', async (_, egne, side) => {
    const sakId = await opprettKjernesak(o);
    const lastet = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: BREVET,
      filnavn: 'brevet.pdf',
    });
    const vedlegget = lastet.kropp.vedlegg as { vedlegg_id: string };
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: 1,
        kommando_id: randomUUID(),
        kommando: varselIDokument([vedlegget.vedlegg_id]),
      },
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    await leverAlt();
    const raden = async () =>
      (await liste()).brev.find((r) => r.event_id === svar.kropp.event_id) as Rad;
    const somNy = await raden();
    expect(somNy).toMatchObject({ brev: 'dokument', side: 'TE', levering: 'levert' });

    const dokument = {
      ...egne,
      beskrivelse: 'Brevet ble sendt utenfor løsningen.',
      opplysninger: [{ id: 'o-1', hva: 'sendt', dato: '2026-10-01' }],
      korrespondansetype: 'brev',
      sendemaate: 'post',
      dokumentasjon: [{ ...vedlegget, filnavn: 'brevet.pdf', innhold_sha256: sha256(BREVET) }],
    };
    await medEndring(() =>
      somJobbkjoerer(
        o,
        `UPDATE koe.leveringsoppdrag
            SET innhold = JSON_MODIFY(innhold, '$.brev.dokument', JSON_QUERY(@dokument))
          WHERE event_id = @id`,
        { id: svar.kropp.event_id, dokument: JSON.stringify(dokument) }
      )
    );
    expect(await raden()).toEqual({ ...somNy, brev: 'registrert brev', side });
  });

  it.each([
    '2027-01-31',
    '2026-01-31T13:45:00+01:00',
    '2026-01-31 13:45:00',
    '2026-02-30T13:45:00',
    null,
  ])('avviser tidspunktet %s, så en annen form ikke leses som UTC', async (tidspunkt) => {
    expect(await avvisning(liste(tidspunkt as string))).toBe(UGYLDIG_TIDSPUNKT);
  });

  it('avviser et tidspunkt etter klokka i basen, i stedet for å gi en tom liste', async () => {
    expect(await avvisning(liste(form(new Date(Date.now() + 60_000))))).toBe(FRAMTIDIG);
  });

  it('verken kjøretiden eller driftsrollen kan kjøre den', async () => {
    expect(await avvisning(liste(form(grense), o.datalag.kjoeretid.pool))).toBe(INGEN_RETT);
    const drift = await opprettKjoeretid(o.datalag.base, { maks: 1, rolle: 'koe_driftsrolle' });
    try {
      expect(await avvisning(liste(form(grense), drift.pool))).toBe(INGEN_RETT);
    } finally {
      await drift.slett();
    }
  });

  // Sist i fila: basen har et annet navn og er skrivebeskyttet mens testen går.
  it('gir den samme listen fra en base som har byttet navn og er skrivebeskyttet', async () => {
    const forventet = await liste();
    const { navn } = o.datalag.base;
    const nytt = `${navn}_feilen`;
    const master = await kobleTilServer(30_000);
    const alene = (database: string, setninger: string) =>
      master.request().batch(
        `ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
         ${setninger}`
      );
    await server.stopp();
    try {
      await alene(
        navn,
        `ALTER DATABASE [${navn}] MODIFY NAME = [${nytt}];
         ALTER DATABASE [${nytt}] SET READ_ONLY;
         ALTER DATABASE [${nytt}] SET MULTI_USER;`
      );
      const pool = await koble(nytt, 1);
      try {
        expect(await liste(form(grense), pool)).toEqual(forventet);
      } finally {
        await pool.close();
      }
    } finally {
      await alene(
        nytt,
        `ALTER DATABASE [${nytt}] SET READ_WRITE;
         ALTER DATABASE [${nytt}] MODIFY NAME = [${navn}];
         ALTER DATABASE [${navn}] SET MULTI_USER;`
      );
      await master.close();
    }
  });
});
