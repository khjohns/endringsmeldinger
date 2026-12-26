/**
 * Leveringen av brevet til Catenda mot testbasen i SQL Server (L-1b, #371 del 1).
 * Forventningene har kilde i LV-U1, B-03, invariant 6 og 7 i hovedplanen (2.3) og
 * arbeidsvalgene 18.10 i #371: brevet er levert når dokumentet ligger i biblioteket og
 * referansen står på topicen, og etter et tapt svar avstemmes det mot navnet.
 * Akseptkriteriene står i PR-en, med nummeret (L) i testnavnet.
 */

import type { Loggmottaker } from '../logg.ts';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  CatendaAvvisning,
  CatendaUtilgjengelig,
  merkEndring,
  sammenlignbarDokumentId,
  UsikkertCatendautfall,
  VarigCatendaavvik,
  type Brevdokument,
  type Dokumentleverandoer,
  type Innboksoppslag,
  type Dokumentmaal,
  type Topicoppretter,
} from '../catenda.ts';
import { transaksjon, type Pool } from '../datalag.ts';
import { kjoerEnJobb, LEASETID_S, PAUSE_FOER_NY_REGISTRERING_MS } from '../jobber.ts';
import { lesSaken, lesSakensMaal } from '../lager.ts';
import { gjengirTro } from '../../kjerne/frosset/brevtekst.ts';
import type { Avsnitt } from '../../kjerne/typer.ts';
import * as brevpdf from '../brevpdf.ts';
import { brevprofil, lesBrevPdf } from '../brevpdf.ts';
import {
  brevdokument,
  gjengiOppdrag,
  KontraktsforkortelseMangler,
  lagOppdrag,
  merkingI,
  UgjengivbartBrev,
  vedleggsnavn,
} from '../levering.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import type { Journalrad } from '../../kjerne/typer.ts';
import { brevmerking } from '../../kjerne/format/brevet.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { avvisning } from './sqlserver_migrert.ts';
import {
  kall,
  type KjorendeServer,
  lagOppsett,
  opprettKjernesak,
  PAABEROPELSE,
  type Oppsett,
  rydd,
  sendKommando,
  somJobbkjoerer,
  startServer,
} from './testbase.ts';
import { harIdentifikator } from '../pdfa.ts';
import { sha256 } from '../sjekksum.ts';
import { svarMedPoster } from './blankettbrev.ts';

const LEASE_UGYLDIG = 54001;
const UFORANDERLIG = 51001;
const INGEN_RETT = 229;
const FREMMEDNOEKKEL = 547;
const BRUTT_SJEKK = 547;

interface Kvittering {
  operasjon: string;
  catenda_id: string;
  forsoek_id: string;
}

/** Catenda i minnet: biblioteket som navn → dokument, og referansene per topic. */
class FalskCatenda implements Dokumentleverandoer {
  bibliotek = new Map<string, { id: string; innhold: Uint8Array; maal: Dokumentmaal }>();
  referanser = new Map<string, { id: string; dokumentId: string }[]>();
  opplastinger = 0;
  nyeReferanser = 0;
  nyDokumentId = () => randomUUID().replaceAll('-', '');
  /** Kalles før hver operasjon; kaster den, gjør operasjonen ingenting. */
  foer: Partial<Record<keyof Dokumentleverandoer, () => void>> = {};
  /** Kalles etter at endringen er gjort; kaster den, er svaret tapt. */
  etter: Partial<Record<keyof Dokumentleverandoer, () => void>> = {};

  /** Mappene som `forelder/navn` → ID, som Catenda lager dem rett under forelderen. */
  mapper = new Map<string, string>();
  nyeMapper = 0;

  async finnDokument(maal: Dokumentmaal, navn: string) {
    this.foer.finnDokument?.();
    const dokument = this.bibliotek.get(navn);
    return dokument?.maal.folder_id === maal.folder_id ? dokument.id : null;
  }
  async hentDokument(_maal: Dokumentmaal, id: string) {
    this.foer.hentDokument?.();
    return [...this.bibliotek.values()].find((d) => d.id === id)!.innhold;
  }
  async finnMappe(maal: Dokumentmaal, navn: string) {
    this.foer.finnMappe?.();
    return this.mapper.get(`${maal.folder_id}/${navn}`) ?? null;
  }
  /** Catenda svarer 409 på et navn som er tatt i forelderen (prøvd live 21.12, #3027). */
  async opprettMappe(maal: Dokumentmaal, navn: string) {
    const noekkel = `${maal.folder_id}/${navn}`;
    const finnes = this.mapper.has(noekkel);
    this.endring(this.foer.opprettMappe, finnes);
    if (finnes) return null;
    this.nyeMapper++;
    this.mapper.set(noekkel, randomUUID());
    this.etter.opprettMappe?.();
    return this.mapper.get(noekkel)!;
  }
  /**
   * Som `forespoersel`: en endring Catenda avviser (`CatendaAvvisning`, også 409 for et navn
   * som finnes), setter ikke flagget.
   */
  private endring(foer?: () => void, avvist = false) {
    try {
      foer?.();
    } catch (feil) {
      if (!(feil instanceof CatendaAvvisning)) merkEndring();
      throw feil;
    }
    if (!avvist) merkEndring();
  }

  async lastOppDokument(maal: Dokumentmaal, dokument: Brevdokument) {
    const finnes = this.bibliotek.has(dokument.navn);
    this.endring(this.foer.lastOppDokument, finnes);
    if (finnes) return null;
    this.opplastinger++;
    const id = this.nyDokumentId();
    this.bibliotek.set(dokument.navn, {
      id,
      innhold: dokument.innhold,
      maal,
    });
    this.etter.lastOppDokument?.();
    return id;
  }
  async dokumentreferanser(_board: string, topic: string) {
    this.foer.dokumentreferanser?.();
    return (this.referanser.get(topic) ?? []).map((r) => ({
      ...r,
      dokumentId: sammenlignbarDokumentId(r.dokumentId),
    }));
  }
  async opprettDokumentreferanse(_board: string, topic: string, dokumentId: string) {
    this.endring(this.foer.opprettDokumentreferanse);
    this.nyeReferanser++;
    const id = randomUUID();
    this.referanser.set(topic, [...(this.referanser.get(topic) ?? []), { id, dokumentId }]);
    this.etter.opprettDokumentreferanse?.();
    return id;
  }
}

describe.skipIf(!SQLSERVER_TILKOBLING)('leveringen av brevet til Catenda (#371)', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  let catenda: FalskCatenda;
  const logg: Loggmottaker = { info() {}, warn() {}, error() {} };

  const somKjoerer = <T>(setning: string, parametre: Record<string, unknown> = {}) =>
    somJobbkjoerer<T>(o, setning, parametre);
  /** Jobbene for kommentarene prøves i `brevkommentar.test.ts` og hentes ikke her. */
  const utenKommentarene = () =>
    somKjoerer(
      `UPDATE koe.jobb SET tilstand = N'parkert' WHERE jobbtype = N'brevkommentar' AND tilstand = N'venter'`
    );
  const kjoer = async (
    topic = { guid: `topic-${randomUUID()}`, nummer: null as number | null }
  ) => {
    await utenKommentarene();
    return kjoerEnJobb({
      datalag: o.datalag.kjoeretid.pool,
      catenda: { finnTopic: async () => null, opprettTopic: async () => topic },
      dokumenter: catenda,
      innboks: {} as Innboksoppslag,
      saksadresse: () => 'x',
      logg,
    });
  };
  const leveringen = async (sakId: string) =>
    (
      await somKjoerer<{
        jobb_id: string;
        tilstand: string;
        catenda_project_id: string;
        oppdrag: string;
      }>(
        `SELECT LOWER(CONVERT(nvarchar(36), j.jobb_id)) AS jobb_id, j.tilstand,
                LOWER(CONVERT(nvarchar(36), j.catenda_project_id)) AS catenda_project_id,
                LOWER(CONVERT(nvarchar(36), o.id)) AS oppdrag
           FROM koe.jobb j JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
          WHERE j.sak_id = @sak AND j.jobbtype = N'levering'`,
        { sak: sakId }
      )
    ).recordset;
  const forsoekene = async (sakId: string) =>
    (
      await somKjoerer<{ utfall: string; melding: string | null }>(
        `SELECT f.utfall, f.melding FROM koe.jobbforsoek f JOIN koe.jobb j ON j.jobb_id = f.jobb_id
          WHERE j.sak_id = @sak AND j.jobbtype = N'levering' ORDER BY f.avsluttet, f.utfall`,
        { sak: sakId }
      )
    ).recordset.map((f) => [f.utfall, f.melding]);
  // `SYSUTCDATETIME()` i SQL Server på Linux tikker i steg på omtrent 33 ms, så
  // forsøk rett etter hverandre kan få samme `avsluttet`. Rekkefølgen leses derfor av
  // hvilke forsøk som er nye etter hvert steg, ikke av tidspunktet (#856).
  const forsoeksloggen = (sakId: string) => {
    const kjente = new Set<string>();
    return async () => {
      const nye = (
        await somKjoerer<{ forsoek_id: string; utfall: string; melding: string | null }>(
          `SELECT LOWER(CONVERT(nvarchar(36), f.forsoek_id)) AS forsoek_id, f.utfall, f.melding
             FROM koe.jobbforsoek f JOIN koe.jobb j ON j.jobb_id = f.jobb_id
            WHERE j.sak_id = @sak AND j.jobbtype = N'levering'`,
          { sak: sakId }
        )
      ).recordset.filter((f) => !kjente.has(f.forsoek_id));
      for (const f of nye) kjente.add(f.forsoek_id);
      return nye.map((f) => [f.utfall, f.melding]);
    };
  };
  const kvitteringene = async (sakId: string) =>
    (
      await somKjoerer<Kvittering>(
        `SELECT k.operasjon, k.catenda_id, LOWER(CONVERT(nvarchar(36), k.forsoek_id)) AS forsoek_id
           FROM koe.leveringskvittering k JOIN koe.leveringsoppdrag o ON o.id = k.leveringsoppdrag_id
          WHERE o.sak_id = @sak ORDER BY k.operasjon`,
        { sak: sakId }
      )
    ).recordset;
  const brevdokumentene = async (sakId: string) =>
    (
      await somKjoerer<{ pdf_sha256: string; pdf: Buffer }>(
        `SELECT d.pdf_sha256, d.pdf FROM koe.brevdokument d
           JOIN koe.leveringsoppdrag o ON o.id = d.leveringsoppdrag_id WHERE o.sak_id = @sak`,
        { sak: sakId }
      )
    ).recordset.map((d) => ({ pdf_sha256: d.pdf_sha256, pdf: new Uint8Array(d.pdf) }));
  const hentLease = async () => {
    await utenKommentarene();
    const svar = await o.datalag.kjoeretid.pool
      .request()
      .input('leasetid_sekunder', sql.Int, LEASETID_S)
      .execute<{ lease: string }>('koe_api.hent_jobb');
    return svar.recordset[0].lease;
  };
  const lagre = (lease: string, pdf: Uint8Array, sum = sha256(pdf)) =>
    o.datalag.kjoeretid.pool
      .request()
      .input('lease', sql.UniqueIdentifier, lease)
      .input('pdf', sql.VarBinary(sql.MAX), Buffer.from(pdf))
      .input('pdf_sha256', sql.NVarChar(64), sum)
      .execute<{ pdf: Buffer }>('koe_api.lagre_brevdokument');
  const provIgjenNaa = (sakId: string) =>
    somKjoerer(
      `UPDATE koe.jobb SET neste_forsoek = DATETRUNC(millisecond, SYSUTCDATETIME())
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
  const startPaaNytt = async (sakId: string) => {
    const { jobb_id } = (await leveringen(sakId)).find((j) => j.tilstand === 'parkert')!;
    await o.datalag.base.pool
      .request()
      .input('jobb_id', sql.UniqueIdentifier, jobb_id)
      .execute('koe_api.start_jobb_paa_nytt');
  };

  /** Brevet med kravet om forhold, med den låste teksten klienten viste (LV-U2). */
  async function sendBrev(sakId: string) {
    const svar = await sendKommando(server.url, o, sakId, { versjon: 1 });
    if (svar.status !== 201 && svar.status !== 200)
      throw new Error(`Brevet ble avvist: ${svar.status}`);
  }

  /** Saken med topicen kvittert og brevet sendt, med leveringsjobben klar. */
  async function sakMedBrev(): Promise<string> {
    const sakId = await opprettKjernesak(o);
    expect(await kjoer()).toBe(true);
    await sendBrev(sakId);
    return sakId;
  }

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });
  beforeEach(async () => {
    catenda = new FalskCatenda();
    await somKjoerer(
      `UPDATE koe.jobb SET tilstand = N'parkert', lease = NULL, lease_startet = NULL, lease_utloeper = NULL
        WHERE tilstand = N'venter'`
    );
  });

  it('L1: brevet får leveringsjobben i samme transaksjon som oppdraget, med Catenda-prosjektet fra målet (LV-U1)', async () => {
    const sakId = await opprettKjernesak(o);
    await sendBrev(sakId);
    const jobber = await leveringen(sakId);
    expect(jobber).toEqual([
      expect.objectContaining({
        tilstand: 'venter',
        catenda_project_id: o.prosjekt.catendaProsjekt,
      }),
    ]);
  });

  it('L1: oppdraget fryser målet uten topicens nummer, også når topicen har nummer (#1991)', async () => {
    const sakId = await opprettKjernesak(o);
    const topic = `topic-${randomUUID()}`;
    expect(await kjoer({ guid: topic, nummer: 726 })).toBe(true);
    const leser = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
    const sakensMaal = await lesSakensMaal(o.datalag.kjoeretid.pool, leser, sakId);
    expect(sakensMaal).toMatchObject({ topic_id: topic, topic_nummer: 726 });
    // Prosjektet og topicen fra oppsettet; biblioteket og mappene fra koblingen i basen.
    const forventet = {
      catenda_project_id: o.prosjekt.catendaProsjekt,
      library_id: sakensMaal!.library_id,
      folder_id: sakensMaal!.folder_id,
      board_id: sakensMaal!.board_id,
      topic_id: topic,
    };
    await sendBrev(sakId);
    const { oppdrag, journal } = await lesSaken(o.datalag.kjoeretid.pool, leser, sakId);
    expect(oppdrag).toHaveLength(1);
    // Sakens første brev fra løsningen gir saken koden (LV-U88), og mappene fryses med den (#3027).
    const kode = /-(KOE-\d{3})-\d{2}$/.exec(String(journal.at(-1)!.data.merking))![1];
    expect(oppdrag[0].innhold.maal).toEqual({
      ...forventet,
      mapper: { sakstype: 'Krav om endringsordre', sak: kode },
    });
  });

  it('L1: leveringen hentes ikke før saken har topic (LV-U9), og den teller ikke som forsøk', async () => {
    const sakId = await opprettKjernesak(o);
    // Topicjobben parkeres, så saken står uten topic.
    await somKjoerer(`UPDATE koe.jobb SET tilstand = N'parkert' WHERE sak_id = @sak`, {
      sak: sakId,
    });
    await sendBrev(sakId);
    expect(await kjoer()).toBe(false);
    expect(await forsoekene(sakId)).toEqual([]);
    expect(catenda.opplastinger).toBe(0);
  });

  it('L2: kjøreren laster opp brevet med merkingen som navn og dokumentnøkkelen i metadataene, setter referansen og kvitterer hver operasjon (B-03, LV-U44, #3437)', async () => {
    const sakId = await sakMedBrev();
    const leser = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
    expect((await lesSaken(o.datalag.kjoeretid.pool, leser, sakId)).oppdrag[0].levert).toBeNull();
    expect(await kjoer()).toBe(true);

    const [[navn, dokument]] = [...catenda.bibliotek];
    const { journal, oppdrag: oppdragene } = await lesSaken(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      sakId
    );
    const brev = journal.at(-1)!;
    const oppdrag = oppdragene.find((x) => x.event_id === brev.event_id)!;
    // Sakens første brev, med løpenummeret saken fikk i prosjektet (LV-U44, LV-U48).
    const merking = /^(K201-KOE-\d{3}-01)\.pdf$/.exec(navn)?.[1];
    expect(merking, navn).toBeDefined();
    expect(harIdentifikator(dokument.innhold, brev.event_id)).toBe(true);
    const { brevtekst } = oppdrag.innhold.brev as { brevtekst: Avsnitt[] };
    expect(gjengirTro(lesBrevPdf(dokument.innhold), brevtekst)).toBe(true);
    expect(lesBrevPdf(dokument.innhold)).toMatch(new RegExp(`\\nBrev\\n${merking}\\n`));
    expect(await brevdokumentene(sakId)).toEqual([
      { pdf_sha256: sha256(dokument.innhold), pdf: dokument.innhold },
    ]);
    expect(dokument.maal).toMatchObject({ catenda_project_id: o.prosjekt.catendaProsjekt });

    const [referanse] = [...catenda.referanser.values()].flat();
    expect(referanse.dokumentId).toBe(dokument.id);
    expect(await kvitteringene(sakId)).toEqual([
      expect.objectContaining({ operasjon: 'dokument', catenda_id: dokument.id }),
      expect.objectContaining({ operasjon: 'dokumentreferanse', catenda_id: referanse.id }),
    ]);
    expect(await forsoekene(sakId)).toEqual([['utfoert', null]]);
    expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
    expect(await kjoer()).toBe(false);

    // Kilde: oppdragsgiver 18.10 (#764): «levert» er tidspunktet i kvitteringen for
    // dokumentreferansen, og leses av medlemmet under radsikkerheten.
    const [{ kvittert }] = (
      await somKjoerer<{ kvittert: Date }>(
        `SELECT k.kvittert FROM koe.leveringskvittering k
           JOIN koe.leveringsoppdrag o ON o.id = k.leveringsoppdrag_id
          WHERE o.sak_id = @sak AND k.operasjon = N'dokumentreferanse'`,
        { sak: sakId }
      )
    ).recordset;
    expect(oppdrag.levert).toBe(kvittert.toISOString());
  });

  // Kilde: B-03 og #876 punkt 4: leveringen avstemmes mot navnet, så et tapt svar gir et
  // nytt forsøk, ikke parkering.
  it('L2: et brev i køen leveres når kontrakten er blitt inaktiv (LV-U86 punkt 1 og 4, LV-U87 punkt 5, #3233)', async () => {
    const sakId = await sakMedBrev();
    const settAktivt = (aktivt: number) =>
      o.datalag.base.pool
        .request()
        .input('a', aktivt)
        .input('p', o.prosjekt.id)
        .query('UPDATE koe.projects SET is_active = @a WHERE id = @p');
    await settAktivt(0);
    try {
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
    } finally {
      await settAktivt(1);
    }
  });

  it('L3: et tapt svar ved opplastingen prøves igjen, og neste forsøk finner dokumentet på navnet (invariant 7, B-03)', async () => {
    const sakId = await sakMedBrev();
    const nyeForsoek = forsoeksloggen(sakId);
    catenda.etter.lastOppDokument = () => {
      throw new UsikkertCatendautfall('Catenda svarte ikke');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('venter');
    expect(await nyeForsoek()).toEqual([['feilet', 'Catenda svarte ikke']]);

    catenda.etter = {};
    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect(catenda.opplastinger).toBe(1);
    expect(await nyeForsoek()).toEqual([['utfoert', null]]);
    expect((await kvitteringene(sakId)).map((k) => k.operasjon)).toEqual([
      'dokument',
      'dokumentreferanse',
    ]);
  });

  // Kilde: #876: Catenda lover ikke at dokument-ID-en er en UUID, så referansen finnes
  // igjen også når den ikke er det.
  it.each([
    ['en UUID', () => randomUUID()],
    ['ingen UUID', () => `dok-${randomUUID()}`],
  ])(
    'L3: et tapt svar ved referansen prøves igjen, og neste forsøk lager ingen referanse til (dokument-ID-en er %s)',
    async (_n, nyDokumentId) => {
      const sakId = await sakMedBrev();
      catenda.nyDokumentId = nyDokumentId;
      catenda.etter.opprettDokumentreferanse = () => {
        throw new UsikkertCatendautfall('Catenda svarte ikke');
      };
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId))[0].tilstand).toBe('venter');

      catenda.etter = {};
      await provIgjenNaa(sakId);
      expect(await kjoer()).toBe(true);
      expect(catenda.opplastinger).toBe(1);
      expect(catenda.nyeReferanser).toBe(1);
      expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
    }
  );

  // Kilde: svar A 11.11 på spørsmål 7 i #1791 (#926): leveringen parkeres etter et fast
  // antall forsøk, for eksempel 24, og driften starter den på nytt.
  it('L3: leveringen venter etter forsøk 23 som feiler forbigående, parkeres etter forsøk 24, og kan startes på nytt', async () => {
    const sakId = await sakMedBrev();
    const nyeForsoek = forsoeksloggen(sakId);
    const feillogg = vi.spyOn(logg, 'error');
    onTestFinished(() => feillogg.mockRestore());
    catenda.foer.finnDokument = () => {
      throw new CatendaUtilgjengelig('Catenda svarte med feil');
    };
    await somKjoerer(
      `UPDATE koe.jobb SET antall_forsoek = 22 WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('venter');
    expect(await nyeForsoek()).toEqual([['feilet', 'Catenda svarte med feil']]);

    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await nyeForsoek()).toEqual([['feilet', 'Catenda svarte med feil']]);
    expect(feillogg.mock.calls.map(([l]) => JSON.parse(String(l)))).toContainEqual(
      expect.objectContaining({
        sted: 'Jobben har brukt opp forsøkene og er parkert',
        feilklasse: 'CatendaUtilgjengelig',
      })
    );

    catenda.foer = {};
    await startPaaNytt(sakId);
    expect((await leveringen(sakId))[0].tilstand).toBe('venter');
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
  });

  it('L4: en sikker feil ved referansen prøves igjen, og neste forsøk laster ikke opp dokumentet på nytt', async () => {
    const sakId = await sakMedBrev();
    const nyeForsoek = forsoeksloggen(sakId);
    catenda.foer.opprettDokumentreferanse = () => {
      throw new CatendaUtilgjengelig('Catenda svarte med feil');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('venter');
    expect((await kvitteringene(sakId)).map((k) => k.operasjon)).toEqual(['dokument']);
    expect(await nyeForsoek()).toEqual([['feilet', 'Catenda svarte med feil']]);

    catenda.foer = {};
    catenda.foer.finnDokument = () => {
      throw new Error('Dokumentet er kvittert og skal ikke slås opp igjen');
    };
    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect(catenda.opplastinger).toBe(1);
    expect(await nyeForsoek()).toEqual([['utfoert', null]]);
  });

  it('L4: et dokument som alt finnes med navnet (409), slås opp i stedet for å lastes opp igjen', async () => {
    const sakId = await sakMedBrev();
    // En annen instans laster opp brevet mellom oppslaget og opplastingen.
    const opprinnelig = catenda.lastOppDokument.bind(catenda);
    catenda.lastOppDokument = async (maal, brevet) => {
      catenda.bibliotek.set(brevet.navn, { id: 'finnes1234', innhold: brevet.innhold, maal });
      return opprinnelig(maal, brevet);
    };
    expect(await kjoer()).toBe(true);
    expect(catenda.opplastinger).toBe(0);
    expect((await kvitteringene(sakId))[0]).toMatchObject({ catenda_id: 'finnes1234' });
  });

  // Kilde: oppdragsgiver 24.12 (#3437): er ID-en i filen en annen, eller mangler den, stopper
  // leveringen og sier fra, og filen overskrives ikke. LV-U16: brevet vises som stanset.
  describe('L14: en annen fil med navnet til brevet (#3437)', () => {
    const annetBrev = async () => {
      const annen = await sakMedBrev();
      await kjoer();
      expect((await leveringen(annen))[0].tilstand).toBe('utfoert');
      const [[navn, { innhold }]] = [...catenda.bibliotek];
      catenda.bibliotek.delete(navn);
      catenda.opplastinger = 0;
      return innhold;
    };
    const utenId = async () =>
      brevpdf.skrivBrevPdf('Brevet.', 'K201-KOE-001-01.pdf', new Date(0), 'TE');
    const stansetSak = async (sakId: string, innhold: Uint8Array | null) => {
      expect(await forsoekene(sakId)).toEqual([
        ['avvist', 'En annen fil i mappen for saken har samme navn som brevet'],
      ]);
      expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
      expect(await kvitteringene(sakId)).toEqual([]);
      expect(catenda.opplastinger).toBe(0);
      expect(catenda.nyeReferanser).toBe(0);
      expect([...catenda.bibliotek.values()].map((d) => d.innhold)).toEqual([innhold]);
      const leser = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
      const { oppdrag } = await lesSaken(o.datalag.kjoeretid.pool, leser, sakId);
      expect(oppdrag.map((x) => x.stanset)).toEqual([true]);
    };

    it.each<[string, () => Promise<Uint8Array | null>]>([
      ['et annet brev', annetBrev],
      ['en PDF uten ID', utenId],
      ['en fil som ikke er en PDF', async () => new TextEncoder().encode('hei')],
      ['en fil som er større enn et brev kan være', async () => null],
    ])('%s i mappen stopper leveringen, og filen blir stående', async (_n, lag) => {
      const innhold = await lag();
      catenda.nyeReferanser = 0;
      const sakId = await sakMedBrev();
      // Filen ligger i mappen før det første oppslaget.
      const finn = catenda.finnDokument.bind(catenda);
      let navnet = '';
      catenda.finnDokument = async (maal, navn) => {
        navnet = navn;
        if (!catenda.bibliotek.has(navn))
          catenda.bibliotek.set(navn, { id: 'fremmed', innhold: innhold!, maal });
        return finn(maal, navn);
      };
      expect(await kjoer()).toBe(true);
      await stansetSak(sakId, innhold);

      // Kontrollsak: når filen er flyttet og driften starter jobben på nytt, leveres brevet.
      catenda.finnDokument = finn;
      catenda.bibliotek.delete(navnet);
      await startPaaNytt(sakId);
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
      expect(catenda.opplastinger).toBe(1);
    });

    it('en annen fil som kommer mellom oppslaget og opplastingen (409), stopper leveringen', async () => {
      const innhold = await utenId();
      const sakId = await sakMedBrev();
      const lastOpp = catenda.lastOppDokument.bind(catenda);
      catenda.lastOppDokument = async (maal, brevet) => {
        catenda.bibliotek.set(brevet.navn, { id: 'fremmed', innhold, maal });
        return lastOpp(maal, brevet);
      };
      expect(await kjoer()).toBe(true);
      await stansetSak(sakId, innhold);
    });

    // Kilde: MM-U50 og arbeidsvalget 08.12 i #2765: nedlastingen gir PDF-en som er lagret for
    // oppdraget, også når en bruker har lagt det nedlastede brevet i mappen før leveringen.
    it('et brev som alt ligger i mappen ved første forsøk, kvitteres, og PDF-en lagres', async () => {
      const sakId = await sakMedBrev();
      const leser = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
      const [{ innhold, dokumentnoekkel }] = (
        await lesSaken(o.datalag.kjoeretid.pool, leser, sakId)
      ).oppdrag;
      const nedlastet = await brevdokument(innhold, dokumentnoekkel);
      const finn = catenda.finnDokument.bind(catenda);
      catenda.finnDokument = async (maal, navn) => {
        catenda.bibliotek.set(navn, { id: 'lagtinn', innhold: nedlastet.innhold, maal });
        return finn(maal, navn);
      };
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
      expect(catenda.opplastinger).toBe(0);
      expect(await brevdokumentene(sakId)).toEqual([
        { pdf_sha256: sha256(nedlastet.innhold), pdf: new Uint8Array(nedlastet.innhold) },
      ]);
    });

    it('svarer ikke Catenda når filen hentes, prøves leveringen igjen', async () => {
      const sakId = await sakMedBrev();
      const nyeForsoek = forsoeksloggen(sakId);
      catenda.etter.lastOppDokument = () => {
        throw new UsikkertCatendautfall('Catenda svarte ikke');
      };
      expect(await kjoer()).toBe(true);
      expect(await nyeForsoek()).toEqual([['feilet', 'Catenda svarte ikke']]);
      catenda.etter = {};
      catenda.foer.hentDokument = () => {
        throw new CatendaUtilgjengelig('Catenda svarte ikke');
      };
      await provIgjenNaa(sakId);
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId))[0].tilstand).toBe('venter');
      expect(await nyeForsoek()).toEqual([['feilet', 'Catenda svarte ikke']]);
      catenda.foer = {};
      await provIgjenNaa(sakId);
      expect(await kjoer()).toBe(true);
      expect(await nyeForsoek()).toEqual([['utfoert', null]]);
      expect(catenda.opplastinger).toBe(1);
    });

    // Et brev kvittert før #3437 heter merkingen og dokumentnøkkelen, og har ingen ID i filen.
    it('et brev som er lastet opp og kvittert med det gamle navnet, får bare referansen', async () => {
      const sakId = await sakMedBrev();
      catenda.foer.opprettDokumentreferanse = () => {
        throw new CatendaUtilgjengelig('Catenda svarte med feil');
      };
      expect(await kjoer()).toBe(true);
      const [[navn, dokument]] = [...catenda.bibliotek];
      const gammelt = navn.replace('.pdf', `-${randomUUID()}.pdf`);
      catenda.bibliotek = new Map([[gammelt, { ...dokument, innhold: await utenId() }]]);
      catenda.foer = {};
      await provIgjenNaa(sakId);
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId))[0].tilstand).toBe('utfoert');
      expect([...catenda.bibliotek.keys()]).toEqual([gammelt]);
      expect([...catenda.referanser.values()].flat().map((r) => r.dokumentId)).toEqual([
        dokument.id,
      ]);
    });
  });

  // Kilde: oppdragsgiver 19.10 og 20.10 (#764, #921): avvist når Catenda ikke er endret.
  it('L5: en varig avvisning fra Catenda av den første endringen parkerer leveringen som avvist (#778)', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.lastOppDokument = () => {
      throw new CatendaAvvisning(404);
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await forsoekene(sakId)).toEqual([
      ['avvist', 'Catenda avviste forespørselen med status 404'],
    ]);
  });

  // Kilde: #1046 og LV-U16: et brev med stanset levering vises som stanset, ikke som et brev
  // som venter på leveringen.
  it('L12: saken viser leveringen som stanset når jobben er parkert, og ikke etter at driften har startet den på nytt (#1046)', async () => {
    const sakId = await sakMedBrev();
    const lest = async () => {
      const svar = await kall(server.url, `/api/kjerne/saker/${sakId}`, {
        bruker: o.bh,
        prosjektId: o.prosjekt.id,
      });
      expect(svar.status).toBe(200);
      return (svar.kropp as { leveringsoppdrag: { levert: string | null; stanset: boolean }[] })
        .leveringsoppdrag;
    };
    expect(await lest()).toEqual([expect.objectContaining({ levert: null, stanset: false })]);

    catenda.foer.lastOppDokument = () => {
      throw new CatendaAvvisning(404);
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await lest()).toEqual([expect.objectContaining({ levert: null, stanset: true })]);

    catenda.foer = {};
    await startPaaNytt(sakId);
    expect(await lest()).toEqual([expect.objectContaining({ levert: null, stanset: false })]);
    expect(await kjoer()).toBe(true);
    expect(await lest()).toEqual([
      expect.objectContaining({ levert: expect.any(String), stanset: false }),
    ]);
  });

  it('L12: den stansede leveringen leses i sakens prosjekt med siden eller leserollen, ikke i et annet prosjekt eller uten side', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.lastOppDokument = () => {
      throw new CatendaAvvisning(404);
    };
    expect(await kjoer()).toBe(true);
    const stansede = (kontekst: Parameters<typeof transaksjon>[1]) =>
      transaksjon(o.datalag.kjoeretid.pool, kontekst, async (foresp) =>
        (
          await foresp()
            .input('sak_id', sql.NVarChar(36), sakId)
            .execute<{ leveringsoppdrag_id: string }>('koe_api.stansede_leveringer')
        ).recordset.map((r) => r.leveringsoppdrag_id)
      );
    const [oppdraget] = (
      await lesSaken(
        o.datalag.kjoeretid.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
        sakId
      )
    ).oppdrag;
    // Kontrollsak: i sakens prosjekt, med siden.
    expect(await stansede({ aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' })).toEqual([
      oppdraget.id,
    ]);
    expect(await stansede({ aktor: o.leser.id, prosjekt: o.prosjekt.id })).toEqual([oppdraget.id]);
    expect(
      await stansede({ aktor: o.utenfor.id, prosjekt: o.annetProsjekt.id, side: 'TE' })
    ).toEqual([]);
    expect(await stansede({ aktor: o.te.id, prosjekt: o.prosjekt.id })).toEqual([]);
  });

  // Kilde: LV-U16 og LV-U9: leveringen venter på topicen, og venter på driften når jobben for
  // topicen er parkert.
  it('L12: et brev som venter på en topic som ikke kommer, vises som stanset til driften starter jobben for topicen på nytt (#1046)', async () => {
    const sakId = await opprettKjernesak(o);
    await somKjoerer(
      `UPDATE koe.jobb SET tilstand = N'parkert' WHERE sak_id = @sak AND jobbtype = N'catenda_topic'`,
      { sak: sakId }
    );
    await sendBrev(sakId);
    const leser = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
    const stanset = async () =>
      (await lesSaken(o.datalag.kjoeretid.pool, leser, sakId)).oppdrag.map((x) => x.stanset);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['venter']);
    expect(await stanset()).toEqual([true]);

    await somKjoerer(
      `UPDATE koe.jobb SET tilstand = N'venter' WHERE sak_id = @sak AND jobbtype = N'catenda_topic'`,
      { sak: sakId }
    );
    expect(await stanset()).toEqual([false]);
  });

  // Kilde: oppdragsgiver 20.10 (#921): en avvisning etter at brevet er lastet opp, parkeres
  // som usikker, fordi Catenda er endret.
  it('L5: en varig avvisning av referansen etter opplastingen parkerer leveringen som usikker (#921)', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.opprettDokumentreferanse = () => {
      throw new CatendaAvvisning(404);
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await forsoekene(sakId)).toEqual([
      ['usikkert', 'Catenda avviste forespørselen med status 404'],
    ]);
  });

  // Kilde: oppdragsgiver 19.10 (#764): et varig avvik før noe er sendt, parkeres som avvist
  // uten nytt forsøk. To dokumenter med samme navn er et varig avvik (#895-6).
  it('L5: et varig avvik i biblioteket før opplastingen parkerer leveringen som avvist (#876)', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.finnDokument = () => {
      throw new VarigCatendaavvik('Flere dokumenter har samme navn');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await forsoekene(sakId)).toEqual([['avvist', 'Flere dokumenter har samme navn']]);
  });

  // Kilde: oppdragsgiver 20.10 (#921), som leser svaret 19.10 (#764) for tilfellet før noe er
  // sendt: en referanse uten dokument etter at brevet er lastet opp, parkeres som usikker.
  it('L5: en referanse på topicen uten dokument etter opplastingen parkerer leveringen som usikker (#876, #921)', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.dokumentreferanser = () => {
      throw new VarigCatendaavvik(
        'Referansen nr. 1 på topicen viser verken til et dokument eller en lenke'
      );
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await forsoekene(sakId)).toEqual([
      ['usikkert', 'Referansen nr. 1 på topicen viser verken til et dokument eller en lenke'],
    ]);
  });

  it('L6: et bibliotek som er byttet etter frysingen, parkerer leveringen uten kall til Catenda (invariant 6)', async () => {
    const sakId = await sakMedBrev();
    const bibliotek = async (verdi: string | null) =>
      (
        await o.datalag.base.pool
          .request()
          .input('p', o.prosjekt.id)
          .input('b', sql.UniqueIdentifier, verdi)
          .query<{ b: string }>(
            `DECLARE @gammel uniqueidentifier = (SELECT library_id FROM koe.catenda_project_configs WHERE internal_project_id = @p);
             UPDATE koe.catenda_project_configs SET library_id = ISNULL(@b, NEWID()) WHERE internal_project_id = @p;
             SELECT LOWER(CONVERT(nvarchar(36), @gammel)) AS b;`
          )
      ).recordset[0].b;
    const gammel = await bibliotek(null);
    try {
      catenda.foer.finnDokument = () => {
        throw new Error('Catenda skal ikke kalles');
      };
      expect(await kjoer()).toBe(false);
      expect(await forsoekene(sakId)).toEqual([
        [
          'kobling_endret',
          'Koblingen, boardet, biblioteket eller Catenda-prosjektet er endret etter at jobben ble lagt inn.',
        ],
      ]);
    } finally {
      await bibliotek(gammel);
    }
  });

  // Kilde: merknaden 12.10 i #371: PDF-en lagres én gang per oppdrag, før første
  // forsøk, med SHA-256, og den som kommer sist, sender den som er lagret.
  it('L8: PDF-en lagres før opplastingen, også når opplastingen feiler, og bare én gang per oppdrag', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.lastOppDokument = () => {
      throw new CatendaUtilgjengelig('Catenda svarte med feil');
    };
    expect(await kjoer()).toBe(true);
    const [lagret] = await brevdokumentene(sakId);
    expect(lagret.pdf_sha256).toBe(sha256(lagret.pdf));
    expect(catenda.opplastinger).toBe(0);

    await somKjoerer(
      `UPDATE koe.jobb SET neste_forsoek = DATETRUNC(millisecond, SYSUTCDATETIME()) WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    const annen = new TextEncoder().encode('%PDF-1.7 en annen fil');
    const svar = await lagre(await hentLease(), annen);
    expect(new Uint8Array(svar.recordset[0].pdf)).toEqual(lagret.pdf);
    expect(await brevdokumentene(sakId)).toEqual([lagret]);
  });

  it('L8: et nytt forsøk laster opp PDF-en som er lagret, uten å lage og lagre en ny (#795 punkt 4)', async () => {
    const sakId = await sakMedBrev();
    const lagretFoer = new TextEncoder().encode('%PDF-1.7 lagret av et tidligere forsøk');
    await lagre(await hentLease(), lagretFoer);
    await somKjoerer(
      `UPDATE koe.jobb SET lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME())
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    expect(await kjoer()).toBe(false);
    expect((await leveringen(sakId))[0].tilstand).toBe('venter');
    await provIgjenNaa(sakId);

    const kall = vi.spyOn(sql.Request.prototype, 'execute');
    try {
      expect(await kjoer()).toBe(true);
      const pdfene = kall.mock.calls.flatMap(([prosedyre], i) =>
        prosedyre === 'koe_api.lagre_brevdokument'
          ? [
              (kall.mock.contexts[i] as { parameters: { pdf: { value: unknown } } }).parameters.pdf
                .value,
            ]
          : []
      );
      expect(pdfene, 'bare den lagrede hentes, uten en ny PDF (#805 punkt 5)').toEqual([null]);
    } finally {
      kall.mockRestore();
    }
    const [[, dokument]] = [...catenda.bibliotek];
    expect(dokument.innhold).toEqual(lagretFoer);
  });

  // Kilde: #3166, arbeidsvalget 08.12 i #2765 og LV-U112. Ingen spor skriver blanketten ennå, så
  // oppdraget skrives om som eier, med vernene slått av i transaksjonen.
  it('L8: en blankett lastes ned fra oppdraget før leveringen, og den lagrede filen brukes i nye forsøk og nedlastinger', async () => {
    const sakId = await sakMedBrev();
    const [{ oppdrag }] = await leveringen(sakId);
    const { recordset } = await somKjoerer<{ event_id: string; innhold: string }>(
      `SELECT event_id, innhold FROM koe.leveringsoppdrag WHERE sak_id = @sak`,
      { sak: sakId }
    );
    const frosset = JSON.parse(recordset[0].innhold) as { brev: object };
    const { brev } = lagOppdrag(
      svarMedPoster(),
      {} as never,
      'sendt' as never,
      KJERNE,
      randomUUID
    ).innhold;
    const innhold = { ...frosset, brev };
    await o.datalag.base.pool
      .request()
      .input('oppdrag', sql.UniqueIdentifier, oppdrag)
      .input('innhold', sql.NVarChar(sql.MAX), JSON.stringify(innhold)).query(`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);
        DISABLE TRIGGER koe.leveringsoppdrag_uforanderlig ON koe.leveringsoppdrag;
        UPDATE koe.leveringsoppdrag SET innhold = @innhold WHERE id = @oppdrag;
        IF @@ROWCOUNT <> 1 THROW 50000, N'Oppdraget ble ikke skrevet om', 1;
        ENABLE TRIGGER koe.leveringsoppdrag_uforanderlig ON koe.leveringsoppdrag;
        ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON);
        COMMIT;`);
    const lastNed = async () => {
      const svar = await fetch(
        `${server.url}/api/kjerne/saker/${sakId}/brev/${recordset[0].event_id}`,
        { headers: { Cookie: `__Host-koe_session=${o.te.token}`, 'X-Project-ID': o.prosjekt.id } }
      );
      expect(svar.status).toBe(200);
      return new Uint8Array(await svar.arrayBuffer());
    };
    const ordene = (tekst: string) => tekst.replace(/\s+/g, ' ').trim();
    const teksten = ordene(gjengiOppdrag(innhold)!);
    expect(teksten).toContain('De enkelte kravpostene');
    expect(ordene(lesBrevPdf(await lastNed()))).toBe(teksten);
    expect(await brevdokumentene(sakId), 'nedlastingen lagrer ingen fil').toEqual([]);

    catenda.foer.lastOppDokument = () => {
      throw new CatendaUtilgjengelig('Catenda svarte med feil');
    };
    expect(await kjoer()).toBe(true);
    const [lagret] = await brevdokumentene(sakId);
    catenda.foer = {};
    await provIgjenNaa(sakId);
    // En fil laget etter en kodeendring ville hatt andre byte.
    const skriv = vi
      .spyOn(brevpdf, 'skrivBrevPdf')
      .mockRejectedValue(new Error('den lagrede filen skal brukes'));
    try {
      expect(await kjoer()).toBe(true);
      expect(await lastNed()).toEqual(lagret.pdf);
    } finally {
      skriv.mockRestore();
    }
    const [[, dokument]] = [...catenda.bibliotek];
    expect(new Uint8Array(dokument.innhold)).toEqual(lagret.pdf);
    expect(ordene(lesBrevPdf(lagret.pdf))).toBe(teksten);
  });

  it('L8: basen avviser en PDF med feil sum, og et lagret brevdokument endres ikke', async () => {
    const sakId = await sakMedBrev();
    const lease = await hentLease();
    const pdf = new TextEncoder().encode('%PDF-1.7');
    expect(await avvisning(lagre(lease, pdf, sha256(new Uint8Array([1]))))).toBe(BRUTT_SJEKK);
    expect(await brevdokumentene(sakId)).toEqual([]);
    await lagre(lease, pdf);
    expect(
      await avvisning(o.datalag.base.pool.request().query(`UPDATE koe.brevdokument SET pdf = 0x00`))
    ).toBe(UFORANDERLIG);
    expect(
      await avvisning(o.datalag.kjoeretid.pool.request().query(`SELECT pdf FROM koe.brevdokument`))
    ).toBe(INGEN_RETT);
  });

  // Kilde: LV-U11 18.10: et registrert brev blir ikke et eget dokument i Catenda.
  /** Laster opp et vedlegg til saken som TE og gir ID-en. */
  async function lastOppVedlegg(sakId: string, filnavn: string, innhold: Uint8Array<ArrayBuffer>) {
    const svar = await fetch(`${server.url}/api/kjerne/saker/${sakId}/vedlegg`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${o.te.token}`,
        'X-CSRF-Token': o.te.csrf,
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/octet-stream',
        'X-Filnavn': filnavn,
      },
      body: innhold,
    });
    if (svar.status !== 201) throw new Error(`Vedlegget ble avvist: ${svar.status}`);
    return ((await svar.json()) as { vedlegg: { vedlegg_id: string } }).vedlegg.vedlegg_id;
  }

  /** Registrerer et varsel om frist med vedleggene (OV-U4: brevet ligger ved). */
  async function registrerVarsel(
    sakId: string,
    versjon: number,
    vedlegg: string[],
    hjemmel = '33.4'
  ) {
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: versjon,
        kommando_id: randomUUID(),
        kommando: {
          type: 'varsel',
          varsler: [{ hjemmel }],
          sendt: '2026-10-01',
          korrespondansetype: 'brev' as const,
          sendemaate: 'post' as const,
          beskrivelse: 'Brevet ble sendt utenfor løsningen.',
          dokumentasjon: vedlegg,
        },
      },
    });
    if (svar.status !== 201)
      throw new Error(`Varselet ble avvist: ${svar.status} ${JSON.stringify(svar.kropp)}`);
  }

  const vedlegget = async (vedleggId: string) =>
    (
      await somKjoerer<{ filnavn: string; innhold_sha256: string; innhold: Buffer | null }>(
        `SELECT filnavn, innhold_sha256, innhold FROM koe.vedlegg WHERE vedlegg_id = @id`,
        { id: vedleggId }
      )
    ).recordset[0];
  const vedleggskvitteringene = async (vedleggId: string) =>
    (
      await somKjoerer<{ operasjon: string; catenda_id: string }>(
        `SELECT operasjon, catenda_id FROM koe.vedleggskvittering WHERE vedlegg_id = @id ORDER BY operasjon`,
        { id: vedleggId }
      )
    ).recordset;
  const VARSELET = new Uint8Array(Buffer.from('%PDF-1.7\nVarselet\n'));

  /** Saken med brevet levert og et registrert varsel med vedlegget, med leveringsjobben klar. */
  async function sakMedRegistrertVarsel() {
    const sakId = await sakMedBrev();
    expect(await kjoer()).toBe(true);
    const vedleggId = await lastOppVedlegg(sakId, 'varsel.pdf', VARSELET);
    await registrerVarsel(sakId, 2, [vedleggId]);
    return { sakId, vedleggId };
  }

  // Kilde: LV-U11 (registrert brev blir ikke eget dokument, vedlegget lagres i Catenda),
  // LV-U12 (filen slettes etter kvitteringen, hash og frosset forhold beholdes) og
  // arbeidsvalg 7 i #790 (samme bibliotek og mappe, referanse på topicen).
  it('L9: et registrert brev blir ikke et eget dokument, men vedlegget leveres til topicen, og innholdet slettes etter kvitteringen', async () => {
    const { sakId, vedleggId } = await sakMedRegistrertVarsel();
    const { journal, oppdrag } = await lesSaken(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      sakId
    );
    const registrert = oppdrag.find((x) => x.event_id === journal.at(-1)!.event_id)!;
    expect(registrert.innhold).toMatchObject({ dokument: null, brev: { brevtekst: null } });
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert', 'utfoert']);
    expect(await forsoekene(sakId)).toEqual([
      ['utfoert', null],
      ['utfoert', null],
    ]);

    const navn = `varsel-${vedleggId}.pdf`;
    const levert = catenda.bibliotek.get(navn)!;
    expect(levert.innhold).toEqual(VARSELET);
    expect(catenda.opplastinger, 'brevet og vedlegget, ikke det registrerte brevet').toBe(2);
    const [topic] = [...catenda.referanser.keys()];
    expect(catenda.referanser.get(topic)!.map((r) => r.dokumentId)).toContain(levert.id);
    const kvitteringer = await vedleggskvitteringene(vedleggId);
    expect(kvitteringer.map((k) => k.operasjon)).toEqual(['dokument', 'dokumentreferanse']);
    expect(kvitteringer[0].catenda_id).toBe(levert.id);
    expect(await vedlegget(vedleggId)).toEqual({
      filnavn: 'varsel.pdf',
      innhold_sha256: sha256(VARSELET),
      innhold: null,
    });
    expect(
      (await kvitteringene(sakId)).map((k) => k.operasjon),
      'bare brevet med tekst fra appen har kvitteringer for et dokument'
    ).toEqual(['dokument', 'dokumentreferanse']);
  });

  // Kilde: arbeidsvalget 16.11 i #2026 (punkt 1 og 2): et registrert brev har ingen
  // leveringstekst på selve brevet (LV-U11), og lesingen gir `levert` per vedlegg, lest av
  // kvitteringen for vedleggets dokumentreferanse på topicen (#2028).
  it('L9: lesingen av saken gir vedlegget i et registrert brev som levert når det står på topicen, og brevet selv uten levert (#2026, #2028)', async () => {
    const { sakId, vedleggId } = await sakMedRegistrertVarsel();
    const lest = async () => {
      const svar = await kall(server.url, `/api/kjerne/saker/${sakId}`, {
        bruker: o.bh,
        prosjektId: o.prosjekt.id,
      });
      expect(svar.status).toBe(200);
      return (
        svar.kropp as {
          leveringsoppdrag: {
            levert: string | null;
            vedlegg: { vedlegg_id: string; levert: string | null }[];
          }[];
        }
      ).leveringsoppdrag;
    };
    const [foerst, registrert] = await lest();
    expect(foerst.vedlegg, 'brevet sendt herfra har ingen vedlegg').toEqual([]);
    expect(registrert).toMatchObject({
      levert: null,
      vedlegg: [{ vedlegg_id: vedleggId, levert: null }],
    });

    expect(await kjoer()).toBe(true);
    const [kvittert] = await somKjoerer<{ kvittert: Date }>(
      `SELECT kvittert FROM koe.vedleggskvittering WHERE vedlegg_id = @id AND operasjon = N'dokumentreferanse'`,
      { id: vedleggId }
    ).then((r) => r.recordset);
    expect((await lest())[1]).toEqual(
      expect.objectContaining({
        levert: null,
        vedlegg: [{ vedlegg_id: vedleggId, levert: kvittert.kvittert.toISOString() }],
      })
    );
  });

  // Kilde: kvitteringen gjelder vedlegget, ikke oppdraget (`20261020020000_vedleggslevering.sql`):
  // et vedlegg et senere brev viser til igjen, ligger alt på topicen. Prosjektgrensen gjelder
  // ved hvert lesepunkt (CLAUDE.md).
  it('L9: et vedlegg et senere brev viser til igjen, leses som levert i begge brevene, og ikke i et annet prosjekt eller uten side', async () => {
    const { sakId, vedleggId } = await sakMedRegistrertVarsel();
    expect(await kjoer()).toBe(true);
    await registrerVarsel(sakId, 3, [vedleggId], '34.1.2');
    const leverte = (kontekst: Parameters<typeof transaksjon>[1]) =>
      transaksjon(o.datalag.kjoeretid.pool, kontekst, async (foresp) =>
        (
          await foresp()
            .input('sak_id', sql.NVarChar(36), sakId)
            .execute<{ vedlegg_id: string; levert: Date | null }>('koe_api.leverte_vedlegg')
        ).recordset.map((r) => [r.vedlegg_id, r.levert !== null])
      );
    const { oppdrag } = await lesSaken(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
      sakId
    );
    expect(oppdrag.map((x) => x.vedlegg.map((v) => [v.vedlegg_id, v.levert !== null]))).toEqual([
      [],
      [[vedleggId, true]],
      [[vedleggId, true]],
    ]);
    // Kontrollsak: i sakens prosjekt, med siden og med leserollen.
    expect(await leverte({ aktor: o.leser.id, prosjekt: o.prosjekt.id })).toEqual([
      [vedleggId, true],
      [vedleggId, true],
    ]);
    expect(
      await leverte({ aktor: o.utenfor.id, prosjekt: o.annetProsjekt.id, side: 'TE' })
    ).toEqual([]);
    expect(await leverte({ aktor: o.te.id, prosjekt: o.prosjekt.id })).toEqual([]);
  });

  // Kilde: #876 punkt 4: et tapt svar på et vedlegg gir et nytt forsøk med avstemming.
  it('L9: et tapt svar ved opplastingen av vedlegget prøves igjen, og neste forsøk finner det på navnet (invariant 7)', async () => {
    const { sakId, vedleggId } = await sakMedRegistrertVarsel();
    catenda.etter.lastOppDokument = () => {
      throw new UsikkertCatendautfall('Catenda svarte ikke');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand).sort()).toEqual(['utfoert', 'venter']);
    expect(
      (await vedlegget(vedleggId)).innhold,
      'innholdet ligger til Catenda har kvittert'
    ).not.toBeNull();
    catenda.etter = {};
    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert', 'utfoert']);
    expect(catenda.opplastinger).toBe(2);
    expect((await vedlegget(vedleggId)).innhold).toBeNull();
  });

  // Kilde: LV-U11 og LV-U12. Basen holder reglene, ikke bare kjøreren.
  it('L9: basen kvitterer ikke leveringen før vedlegget står på topicen, og en kvittering for vedlegget gjelder én gang', async () => {
    const { vedleggId } = await sakMedRegistrertVarsel();
    const lease = await hentLease();
    const kjoeretid = o.datalag.kjoeretid.pool;
    expect(
      await avvisning(
        kjoeretid
          .request()
          .input('lease', sql.UniqueIdentifier, lease)
          .input('referanse_id', sql.NVarChar(100), null)
          .execute('koe_api.kvitter_levering')
      )
    ).toBe(51422);
    expect(
      await avvisning(
        kjoeretid
          .request()
          .input('lease', sql.UniqueIdentifier, lease)
          .input('referanse_id', sql.NVarChar(100), 'r')
          .execute('koe_api.kvitter_levering')
      ),
      'det registrerte brevet har ikke noe dokument å vise til'
    ).toBe(51422);
    const kvitterVedlegg = (id: string, operasjon: string, catendaId: string) =>
      kjoeretid
        .request()
        .input('lease', sql.UniqueIdentifier, lease)
        .input('vedlegg_id', sql.UniqueIdentifier, id)
        .input('operasjon', sql.NVarChar(20), operasjon)
        .input('catenda_id', sql.NVarChar(100), catendaId)
        .execute('koe_api.kvitter_vedlegg');
    expect(
      await avvisning(kvitterVedlegg(randomUUID(), 'dokument', 'd')),
      'et vedlegg utenfor brevet'
    ).toBe(51422);
    await kvitterVedlegg(vedleggId, 'dokument', 'd');
    await kvitterVedlegg(vedleggId, 'dokument', 'd');
    expect(
      await avvisning(kvitterVedlegg(vedleggId, 'dokument', 'annen')),
      'kvittert med en annen ID'
    ).toBe(51409);
    expect((await vedlegget(vedleggId)).innhold).toBeNull();
    expect(await vedleggskvitteringene(vedleggId)).toEqual([
      { operasjon: 'dokument', catenda_id: 'd' },
    ]);
  });

  /**
   * Skriver ID-en i vedleggslista til oppdraget om som eier. Kjernen lager ikke et slikt
   * oppdrag, så vernene mot endring og radsikkerheten slås av i transaksjonen.
   */
  async function skrivOmVedleggIOppdraget(sakId: string, fra: string, til: string) {
    const { oppdrag } = (await leveringen(sakId)).find((j) => j.tilstand === 'venter')!;
    await o.datalag.base.pool
      .request()
      .input('oppdrag', sql.UniqueIdentifier, oppdrag)
      .input('fra', sql.NVarChar(100), fra)
      .input('til', sql.NVarChar(100), til).query(`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);
        DISABLE TRIGGER koe.leveringsoppdrag_uforanderlig ON koe.leveringsoppdrag;
        UPDATE koe.leveringsoppdrag SET innhold = REPLACE(innhold, @fra, @til) WHERE id = @oppdrag;
        IF @@ROWCOUNT <> 1 THROW 50000, N'Oppdraget ble ikke skrevet om', 1;
        ENABLE TRIGGER koe.leveringsoppdrag_uforanderlig ON koe.leveringsoppdrag;
        ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON);
        COMMIT;`);
  }

  // Kilde: kommentaren i #876. Leveringen kvitteres bare når hvert vedlegg i brevet er
  // bundet i jobbens sak og prosjekt, ikke bare kvittert på topicen et annet sted.
  it('L9: basen kvitterer ikke leveringen når brevet viser til et vedlegg som er levert fra en annen sak', async () => {
    const fremmed = await sakMedRegistrertVarsel();
    expect(await kjoer()).toBe(true);
    expect(
      (await vedleggskvitteringene(fremmed.vedleggId)).map((k) => k.operasjon),
      'kontrollsaken: vedlegget er levert og kvittert i sin egen sak'
    ).toEqual(['dokument', 'dokumentreferanse']);
    const { sakId, vedleggId } = await sakMedRegistrertVarsel();
    await skrivOmVedleggIOppdraget(sakId, vedleggId, fremmed.vedleggId);
    const lease = await hentLease();
    await expect(
      o.datalag.kjoeretid.pool
        .request()
        .input('lease', sql.UniqueIdentifier, lease)
        .input('referanse_id', sql.NVarChar(100), null)
        .execute('koe_api.kvitter_levering')
    ).rejects.toMatchObject({ number: 51422, message: 'Et vedlegg i brevet står ikke på topicen' });
  });

  // Kilde: #886, reviewet. Kjøreren sender ID-en som `uniqueidentifier`, så lista gir ID-en
  // til det bundne vedlegget, også når brevet skriver den i en annen form.
  // Omskrivingen slår av policyen, og basen kompilerer planene for leveringen på nytt
  // etterpå. Alene tar testen om lag 4 s, så standardgrensen på 5 s holder ikke under last (#1112).
  it(
    'L9: et vedlegg som brevet skriver med klammer og store bokstaver, leveres med ID-en til vedlegget',
    { timeout: 30_000 },
    async () => {
      const { sakId, vedleggId } = await sakMedRegistrertVarsel();
      await skrivOmVedleggIOppdraget(sakId, vedleggId, `{${vedleggId.toUpperCase()}}`);
      expect(await kjoer()).toBe(true);
      expect((await leveringen(sakId)).map((j) => j.tilstand)).not.toContain('parkert');
      expect((await vedleggskvitteringene(vedleggId)).map((k) => k.operasjon)).toEqual([
        'dokument',
        'dokumentreferanse',
      ]);
    }
  );

  // Kilde: #876 r2. Leasetiden gjelder ett steg, ikke hele leveringen med alle vedleggene.
  it('L11: forny_lease forlenger en gyldig lease fra nå, og en utløpt lease fornyes ikke', async () => {
    const sakId = await sakMedBrev();
    const lease = await hentLease();
    const forny = () =>
      o.datalag.kjoeretid.pool
        .request()
        .input('lease', sql.UniqueIdentifier, lease)
        .input('leasetid_sekunder', sql.Int, 3600)
        .execute('koe_api.forny_lease');
    const igjen = async () =>
      (
        await somKjoerer<{ sekunder: number }>(
          `SELECT DATEDIFF(second, SYSUTCDATETIME(), lease_utloeper) AS sekunder
             FROM koe.jobb WHERE sak_id = @sak AND jobbtype = N'levering'`,
          { sak: sakId }
        )
      ).recordset[0].sekunder;
    expect(await igjen()).toBeLessThanOrEqual(LEASETID_S);
    await forny();
    expect(await igjen()).toBeGreaterThan(LEASETID_S);
    await somKjoerer(
      `UPDATE koe.jobb SET lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME())
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    expect(await avvisning(forny())).toBe(LEASE_UGYLDIG);
  });

  // Kilde: #783 punkt 2: en lokal feil som ikke går over, skal ikke prøves i det uendelige.
  it('L10: en uventet lokal feil etter opplastingen parkerer jobben som usikker, uten feilmeldingen', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.dokumentreferanser = () => {
      throw new RangeError('hemmelig detalj');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await forsoekene(sakId)).toEqual([['usikkert', 'Uventet feil i jobben']]);
  });

  // Kilde: #813 punkt 5: en feil før Catenda er bedt om noe, er ikke et usikkert utfall.
  it('L10: en uventet lokal feil før kjøreren har bedt Catenda om en endring, parkerer jobben som avvist', async () => {
    const sakId = await sakMedBrev();
    catenda.foer.finnDokument = () => {
      throw new RangeError('hemmelig detalj');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId))[0].tilstand).toBe('parkert');
    expect(await forsoekene(sakId)).toEqual([['avvist', 'Uventet feil i jobben']]);
    expect(catenda.opplastinger).toBe(0);
  });

  it('L7: kvitteringen krever en gyldig lease, og referansen krever kvittert dokument', async () => {
    const sakId = await sakMedBrev();
    const lease = await hentLease();
    const kvitter = (prosedyre: string, felt: string, l: string) => {
      const r = o.datalag.kjoeretid.pool
        .request()
        .input('lease', sql.UniqueIdentifier, l)
        .input(felt, sql.NVarChar(100), 'x');
      if (prosedyre === 'koe_api.kvitter_topic') r.input('topic_nummer', sql.Int, null);
      return r.execute(prosedyre);
    };
    expect(await avvisning(kvitter('koe_api.kvitter_levering', 'referanse_id', lease))).toBe(
      FREMMEDNOEKKEL
    );
    expect(await avvisning(kvitter('koe_api.kvitter_topic', 'topic_id', lease))).toBe(
      LEASE_UGYLDIG
    );
    expect(await avvisning(kvitter('koe_api.kvitter_dokument', 'dokument_id', randomUUID()))).toBe(
      LEASE_UGYLDIG
    );
    await somKjoerer(
      `UPDATE koe.jobb SET lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME())
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    expect(await avvisning(kvitter('koe_api.kvitter_dokument', 'dokument_id', lease))).toBe(
      LEASE_UGYLDIG
    );
    expect(await kvitteringene(sakId)).toEqual([]);
  });

  it('L7: en kvittering endres ikke, og kjøretiden kan ikke skrive den direkte', async () => {
    const sakId = await sakMedBrev();
    expect(await kjoer()).toBe(true);
    const eier = o.datalag.base.pool;
    expect(
      await avvisning(
        eier.request().query(`UPDATE koe.leveringskvittering SET catenda_id = N'annen'`)
      )
    ).toBe(UFORANDERLIG);
    const [{ oppdrag }] = await leveringen(sakId);
    expect(
      await avvisning(
        o.datalag.kjoeretid.pool
          .request()
          .input('o', sql.UniqueIdentifier, oppdrag)
          .query(
            `INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id)
             VALUES (@o, N'dokument', N'p', N'x', NEWID())`
          )
      )
    ).toBe(INGEN_RETT);
    expect(await kvitteringene(sakId)).toHaveLength(2);
  });
  // --- Mappen for saken (#3027) ---------------------------------------------------------
  // Kilde: LV-U106 (alle dokumentene i saken i mappen prosjektet er registrert med, aldri i
  // roten), arbeidsvalget 18.12 i #3027 (‹registrert mappe› / Krav om endringsordre / KOE-001)
  // og arbeidsvalget 21.12 (en sak uten kode ved første levering får mappen med topicens nummer
  // og beholder den).
  const leser = () => ({ aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const });
  const registrertMappe = async (sakId: string) =>
    (await lesSakensMaal(o.datalag.kjoeretid.pool, leser(), sakId))!.folder_id!;
  /** Navnene på mappene fra den registrerte mappen til mappen med ID-en. */
  const stien = (registrert: string, mappe: string | null): string[] => {
    const navn: string[] = [];
    for (let id = mappe; id !== registrert; ) {
      const funnet = [...catenda.mapper].find(([, m]) => m === id);
      if (!funnet) throw new Error(`Mappen ${id} ligger ikke under den registrerte mappen`);
      const skille = funnet[0].indexOf('/');
      navn.unshift(funnet[0].slice(skille + 1));
      id = funnet[0].slice(0, skille);
    }
    return navn;
  };
  const sakensKode = async (sakId: string) => {
    const { journal } = await lesSaken(o.datalag.kjoeretid.pool, leser(), sakId);
    const merket = journal.find((r) => typeof r.data.merking === 'string');
    return /-((?:KOE|EO)-\d{3})-\d{2}$/.exec(String(merket!.data.merking))![1];
  };

  /** Påberopelsen sendt utenfor løsningen og lagt til med datoen, så saken ikke får kode (LV-U88). */
  async function registrerPaaberopelse(sakId: string, vedlegg: string[]) {
    const krav = Object.fromEntries(
      Object.entries(PAABEROPELSE).filter(([felt]) => felt !== 'utdypning')
    );
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: 1,
        kommando_id: randomUUID(),
        kommando: {
          ...krav,
          sendt: '2026-10-01',
          korrespondansetype: 'brev' as const,
          sendemaate: 'post' as const,
          beskrivelse: 'Påberopelsen ble sendt utenfor løsningen.',
          dokumentasjon: vedlegg,
        },
      },
    });
    if (svar.status !== 201)
      throw new Error(`Påberopelsen ble avvist: ${svar.status} ${JSON.stringify(svar.kropp)}`);
  }

  /** Saken med topicen med nummeret og en registrert påberopelse med vedlegget, uten kode. */
  async function sakUtenKode(nummer: number) {
    const sakId = await opprettKjernesak(o);
    expect(await kjoer({ guid: `topic-${randomUUID()}`, nummer })).toBe(true);
    const vedleggId = await lastOppVedlegg(sakId, 'paaberopelse.pdf', VARSELET);
    await registrerPaaberopelse(sakId, [vedleggId]);
    return { sakId, vedleggId };
  }

  it('S1: brevet leveres i mappen for saken med koden, under mappen for sakstypen, og to saker får hver sin (#3027, LV-U106)', async () => {
    const [a, b] = [await sakMedBrev(), await sakMedBrev()];
    expect(await kjoer()).toBe(true);
    expect(await kjoer()).toBe(true);
    const registrert = await registrertMappe(a);
    const stiene = [...catenda.bibliotek.values()].map((d) => stien(registrert, d.maal.folder_id));
    expect(stiene.sort()).toEqual(
      [
        ['Krav om endringsordre', await sakensKode(a)],
        ['Krav om endringsordre', await sakensKode(b)],
      ].sort()
    );
    expect(catenda.nyeMapper, 'én mappe for sakstypen og én per sak').toBe(3);
  });

  it('S2: en senere levering i saken bruker mappen fra den første, og vedlegget finnes igjen i den (#3027)', async () => {
    const { sakId, vedleggId } = await sakMedRegistrertVarsel();
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert', 'utfoert']);
    const registrert = await registrertMappe(sakId);
    const mappene = new Set([...catenda.bibliotek.values()].map((d) => d.maal.folder_id));
    expect(mappene.size).toBe(1);
    expect(stien(registrert, [...mappene][0])).toEqual([
      'Krav om endringsordre',
      await sakensKode(sakId),
    ]);
    expect(catenda.nyeMapper).toBe(2);
    expect(catenda.bibliotek.has(`varsel-${vedleggId}.pdf`)).toBe(true);
  });

  it('S3: et tapt svar etter at mappen er laget, gir én mappe ved neste forsøk, og forsøket prøves igjen (#3027)', async () => {
    const sakId = await sakMedBrev();
    let tapt = false;
    catenda.etter.opprettMappe = () => {
      if (tapt) return;
      tapt = true;
      throw new UsikkertCatendautfall('svaret ble borte');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['venter']);
    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert']);
    expect(catenda.nyeMapper).toBe(2);
    expect(catenda.opplastinger).toBe(1);
  });

  it('S4: en mappe en annen levering laget imens (409), brukes, og det blir ingen mappe til (#3027)', async () => {
    const sakId = await sakMedBrev();
    const registrert = await registrertMappe(sakId);
    const kode = await sakensKode(sakId);
    // Den andre leveringen lager mappen mellom søket og opprettingen.
    catenda.foer.opprettMappe = () => {
      catenda.foer.opprettMappe = undefined;
      catenda.mapper.set(`${registrert}/Krav om endringsordre`, randomUUID());
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert']);
    const [dokument] = [...catenda.bibliotek.values()];
    expect(stien(registrert, dokument.maal.folder_id)).toEqual(['Krav om endringsordre', kode]);
    expect(catenda.mapper.size).toBe(2);
  });

  it('S5: to mapper med samme navn parkerer leveringen uten å levere noe (#3027, #895-6)', async () => {
    const sakId = await sakMedBrev();
    catenda.finnMappe = async () => {
      throw new VarigCatendaavvik('Flere mapper har samme navn');
    };
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['parkert']);
    expect(await forsoekene(sakId)).toEqual([['avvist', 'Flere mapper har samme navn']]);
    expect(catenda.opplastinger).toBe(0);
    expect(catenda.nyeReferanser).toBe(0);
  });

  it('S8: leveres brevet som ga saken koden, før det registrerte brevet fra før koden, havner begge i mappen med koden (#3027)', async () => {
    const { sakId, vedleggId } = await sakUtenKode(727);
    // Det registrerte brevet venter, som etter et forsøk som feilet.
    await somKjoerer(
      `UPDATE koe.jobb SET neste_forsoek = DATEADD(hour, 1, SYSUTCDATETIME())
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    const svar = await sendKommando(server.url, o, sakId, { versjon: 2 });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const kode = await sakensKode(sakId);
    expect(await kjoer()).toBe(true);
    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert', 'utfoert']);
    const registrert = await registrertMappe(sakId);
    const vedlegget = catenda.bibliotek.get(`paaberopelse-${vedleggId}.pdf`)!;
    expect(stien(registrert, vedlegget.maal.folder_id)).toEqual(['Krav om endringsordre', kode]);
    expect(new Set([...catenda.bibliotek.values()].map((d) => d.maal.folder_id)).size).toBe(1);
  });

  it('S9: en levering i saken hentes ikke mens en annen levering i saken har lease, så to kjørere ikke velger hver sin mappe (#3027)', async () => {
    const { sakId } = await sakUtenKode(728);
    const svar = await sendKommando(server.url, o, sakId, { versjon: 2 });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    // Den første kjøreren har leasen på den ene leveringen.
    await hentLease();
    expect(await kjoer(), 'den andre leveringen i saken hentes ikke').toBe(false);
    const tilstandene = await somKjoerer<{ lease: string | null }>(
      `SELECT LOWER(CONVERT(nvarchar(36), lease)) AS lease FROM koe.jobb
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    expect(tilstandene.recordset.filter((j) => j.lease !== null)).toHaveLength(1);
  });

  it('S7: en sak uten kode får mappen med topicens nummer, og brevet etter at saken fikk kode, leveres i samme mappe (#3027, arbeidsvalget 21.12)', async () => {
    const { sakId, vedleggId } = await sakUtenKode(726);
    expect(await kjoer()).toBe(true);
    const registrert = await registrertMappe(sakId);
    const levert = catenda.bibliotek.get(`paaberopelse-${vedleggId}.pdf`)!;
    expect(stien(registrert, levert.maal.folder_id)).toEqual([
      'Krav om endringsordre',
      'Topic 726',
    ]);

    const svar = await sendKommando(server.url, o, sakId, { versjon: 2 });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(await sakensKode(sakId), 'brevet fra løsningen ga saken koden').toMatch(/^KOE-\d{3}$/);
    expect(await kjoer()).toBe(true);
    expect((await leveringen(sakId)).map((j) => j.tilstand)).toEqual(['utfoert', 'utfoert']);
    const mappene = new Set([...catenda.bibliotek.values()].map((d) => d.maal.folder_id));
    expect(mappene).toEqual(new Set([levert.maal.folder_id]));
    expect(catenda.nyeMapper, 'mappen for sakstypen og «Topic 726»').toBe(2);
  });
});

describe('kjøreren og en jobbtype den ikke kjenner (#778)', () => {
  it('jobben parkeres som avvist med en gang, uten kall til Catenda og uten å holde leasen', async () => {
    const kall: { prosedyre: string; parametre: Record<string, unknown> }[] = [];
    const datalag = {
      request() {
        const parametre: Record<string, unknown> = {};
        const r = {
          input(navn: string, _type: unknown, verdi: unknown) {
            parametre[navn] = verdi;
            return r;
          },
          async execute(prosedyre: string) {
            kall.push({ prosedyre, parametre });
            return {
              recordset:
                prosedyre === 'koe_api.hent_jobb'
                  ? [
                      {
                        jobb_id: 'j',
                        jobbtype: 'ny_type',
                        lease: 'l',
                        sak_id: 's',
                        prosjekt_id: 'p',
                      },
                    ]
                  : [],
            };
          },
        };
        return r;
      },
    } as unknown as Pool;
    const ikkeKall = async (): Promise<never> => {
      throw new Error('Catenda skal ikke kalles');
    };
    expect(
      await kjoerEnJobb({
        datalag,
        catenda: { finnTopic: ikkeKall, opprettTopic: ikkeKall },
        innboks: {} as Innboksoppslag,
        dokumenter: {
          finnMappe: ikkeKall,
          opprettMappe: ikkeKall,
          finnDokument: ikkeKall,
          hentDokument: ikkeKall,
          lastOppDokument: ikkeKall,
          dokumentreferanser: ikkeKall,
          opprettDokumentreferanse: ikkeKall,
        },
        saksadresse: () => 'x',
        logg: { info() {}, warn() {}, error() {} },
      })
    ).toBe(true);
    expect(kall.map((k) => k.prosedyre)).toEqual([
      'koe_api.hent_jobb',
      'koe_api.registrer_jobbfeil',
    ]);
    expect(kall[1].parametre).toEqual({
      lease: 'l',
      utfall: 'avvist',
      melding: 'Jobbtypen ny_type er ukjent for kjøreren',
    });
  });
});

// Kilde: #795 punkt 1 og #783 punkt 2: en varig feil fra basen prøves ikke igjen i det
// uendelige, mens en vranglås eller en tapt forbindelse går over.
describe('kjøreren og feil fra basen (#795)', () => {
  // Kilde: #877 p14 for feilene uten nummer: bare en feil i forbindelsen går over. En feil
  // fra tedious uten `info` får koden som `number` når mssql pakker den inn.
  it.each<[string, string, { number?: number | string; code?: string }]>([
    ['brudd på en CHECK (547)', 'avvist', { number: 547 }],
    ['en rett som mangler (229)', 'avvist', { number: 229 }],
    ['en vranglås (1205)', 'feilet', { number: 1205 }],
    ['en feil uten nummer, i forbindelsen (ESOCKET)', 'feilet', { code: 'ESOCKET' }],
    ['et tidsavbrudd uten nummer (ETIMEOUT)', 'feilet', { code: 'ETIMEOUT' }],
    [
      'et tidsavbrudd i forespørselen, pakket av mssql (ETIMEOUT)',
      'feilet',
      { number: 'ETIMEOUT', code: 'ETIMEOUT' },
    ],
    ['en parameter tedious avviser (EPARAM)', 'avvist', { code: 'EPARAM' }],
  ])('%s før Catenda er bedt om noe, gir utfallet %s', async (_n, utfall, egenskaper) => {
    const registrert: Record<string, unknown>[] = [];
    const datalag = {
      request() {
        const parametre: Record<string, unknown> = {};
        const r = {
          input(navn: string, _type: unknown, verdi: unknown) {
            parametre[navn] = verdi;
            return r;
          },
          async execute(prosedyre: string) {
            if (prosedyre === 'koe_api.hent_jobb')
              return {
                recordset: [
                  { jobb_id: 'j', jobbtype: 'levering', lease: 'l', oppdrag: '{"maal":{}}' },
                ],
              };
            if (prosedyre === 'koe_api.registrer_jobbfeil') {
              registrert.push(parametre);
              return { recordset: [] };
            }
            throw Object.assign(new sql.RequestError('fra basen'), egenskaper);
          },
        };
        return r;
      },
    } as unknown as Pool;
    const ikkeKall = async (): Promise<never> => {
      throw new Error('Catenda skal ikke kalles');
    };
    await kjoerEnJobb({
      datalag,
      catenda: { finnTopic: ikkeKall, opprettTopic: ikkeKall },
      innboks: {} as Innboksoppslag,
      dokumenter: {
        finnMappe: ikkeKall,
        opprettMappe: ikkeKall,
        finnDokument: ikkeKall,
        hentDokument: ikkeKall,
        lastOppDokument: ikkeKall,
        dokumentreferanser: ikkeKall,
        opprettDokumentreferanse: ikkeKall,
      },
      saksadresse: () => 'x',
      logg: { info() {}, warn() {}, error() {} },
    });
    expect(registrert).toEqual([{ lease: 'l', utfall, melding: 'Uventet feil i jobben' }]);
  });
});

describe('kjøreren og kvitteringene for vedleggene (#876)', () => {
  const vedlegg = (id: string) => ({
    vedlegg_id: id,
    filnavn: 'a.pdf',
    finnes: true,
    dokument_id: `dokument-${id}` as string | null,
    referanse_id: null,
  });

  /**
   * Basen for én leveringsjobb, som standard med to vedlegg som har dokument, men ikke
   * referanse, og et oppdrag uten dokument.
   */
  function falskBase(
    jobbtype: string,
    feiler: {
      prosedyre: string;
      feil: { number?: number | string; code?: string };
      ganger?: number;
    } | null,
    tillegg: {
      jobb?: Record<string, unknown>;
      vedlegg?: ReturnType<typeof vedlegg>[];
      dokumenter?: Partial<Dokumentleverandoer>;
      catenda?: Partial<Topicoppretter>;
    } = {}
  ) {
    const kall: { prosedyre: string; typer: Record<string, unknown> }[] = [];
    const registrert: Record<string, unknown>[] = [];
    let feilet = 0;
    const datalag = {
      request() {
        const parametre: Record<string, unknown> = {};
        const typer: Record<string, unknown> = {};
        const r = {
          input(navn: string, type: unknown, verdi: unknown) {
            parametre[navn] = verdi;
            typer[navn] = type;
            return r;
          },
          async execute(prosedyre: string) {
            kall.push({ prosedyre, typer });
            if (prosedyre === 'koe_api.hent_jobb')
              return {
                recordset: [
                  {
                    jobb_id: 'j',
                    jobbtype,
                    lease: 'l',
                    sak_id: 's',
                    prosjekt_id: 'p',
                    catenda_board_id: 'b',
                    tittel: 't',
                    sakstype: 'krav_om_endringsordre',
                    topic_board_id: 'b',
                    topic_id: 't',
                    oppdrag: '{"maal":{},"dokument":null}',
                    ...tillegg.jobb,
                  },
                ],
              };
            if (prosedyre === 'koe_api.vedlegg_i_levering')
              return { recordset: tillegg.vedlegg ?? [vedlegg('v1'), vedlegg('v2')] };
            if (prosedyre === 'koe_api.registrer_jobbfeil') registrert.push(parametre);
            if (prosedyre === feiler?.prosedyre && (feiler.ganger ?? Infinity) > feilet++)
              throw Object.assign(new sql.RequestError('fra basen'), feiler.feil);
            if (prosedyre === 'koe_api.vedleggsinnhold')
              return { recordset: [{ innhold: Buffer.from('vedlegg') }] };
            return { recordset: [] };
          },
        };
        return r;
      },
    } as unknown as Pool;
    const kjoer = () =>
      kjoerEnJobb({
        datalag,
        catenda: {
          finnTopic: async () => null,
          opprettTopic: async () => ({ guid: 'topic', nummer: null }),
          ...tillegg.catenda,
        },
        dokumenter: {
          finnMappe: async () => null,
          opprettMappe: async () => randomUUID(),
          finnDokument: async () => null,
          hentDokument: async () => null,
          lastOppDokument: async () => null,
          dokumentreferanser: async () => [],
          opprettDokumentreferanse: async () => 'referanse',
          ...tillegg.dokumenter,
        },
        innboks: {} as Innboksoppslag,
        saksadresse: () => 'x',
        logg: { info() {}, warn() {}, error() {} },
      });
    return { kall, registrert, kjoer };
  }

  const prosedyrene = (base: ReturnType<typeof falskBase>) =>
    base.kall.map((k) => k.prosedyre.replace('koe_api.', ''));

  // Kilde: LV-U106: uten en registrert mappe leveres ingenting, heller ikke i roten.
  it('S6: et oppdrag uten registrert mappe parkeres som avvist, uten noe kall til Catenda (LV-U106, #3027)', async () => {
    const ingenKall = async (): Promise<never> => {
      throw new Error('Catenda skal ikke kalles');
    };
    const base = falskBase('levering', null, {
      jobb: {
        oppdrag: JSON.stringify({
          maal: { folder_id: null, mapper: { sakstype: 'Krav om endringsordre', sak: 'KOE-001' } },
          dokument: null,
        }),
      },
      dokumenter: {
        finnMappe: ingenKall,
        opprettMappe: ingenKall,
        finnDokument: ingenKall,
        lastOppDokument: ingenKall,
      },
    });
    await base.kjoer();
    expect(base.registrert).toEqual([
      { lease: 'l', utfall: 'avvist', melding: 'Prosjektet har ingen mappe i biblioteket' },
    ]);
  });

  // Kilde: #876 s3.
  it('hvert vedlegg kvitteres for seg, og parametrene i kvitteringen har typene i prosedyren', async () => {
    const base = falskBase('levering', null);
    await base.kjoer();
    expect(prosedyrene(base)).toEqual([
      'hent_jobb',
      'vedlegg_i_levering',
      'forny_lease',
      'kvitter_vedlegg',
      'forny_lease',
      'kvitter_vedlegg',
      'kvitter_levering',
    ]);
    const kvittering = base.kall.find((k) => k.prosedyre === 'koe_api.kvitter_vedlegg')!;
    expect(kvittering.typer.vedlegg_id).toBe(sql.UniqueIdentifier);
    expect(kvittering.typer.operasjon).toMatchObject({ type: sql.NVarChar, length: 20 });
  });

  // Kilde: #876 r3. Leveringen avstemmes mot Catenda ved neste forsøk, så en forbigående
  // feil i kvitteringen prøves igjen. En annen feil parkerer jobben.
  // Kilde: #877 p14 for EPARAM: en parameter tedious avviser, går ikke over.
  it.each<[string, string, { number?: number | string; code?: string }]>([
    ['en vranglås (1205)', 'feilet', { number: 1205 }],
    ['Azure SQL som flytter basen (40613)', 'feilet', { number: 40613 }],
    [
      'et tidsavbrudd i forespørselen, pakket av mssql (ETIMEOUT)',
      'feilet',
      { number: 'ETIMEOUT', code: 'ETIMEOUT' },
    ],
    ['en avvisning fra basen (51422)', 'avvist', { number: 51422 }],
    ['en parameter tedious avviser (EPARAM)', 'avvist', { code: 'EPARAM' }],
  ])('%s i kvitteringen av et vedlegg gir utfallet %s', async (_n, utfall, feil) => {
    const base = falskBase('levering', { prosedyre: 'koe_api.kvitter_vedlegg', feil });
    await base.kjoer();
    expect(base.registrert).toEqual([{ lease: 'l', utfall, melding: 'Uventet feil i jobben' }]);
  });

  // Arbeidsvalg i #877 p15 (alternativ B), ikke vedtatt av oppdragsgiver: registreringen
  // prøves én gang til etter en pause, så forsøket ikke står til leasen går ut (pausen: gjennomgangen 16.11 i #926).
  it.each<[string, string, number]>([
    ['én vranglås', 'registreres ved andre forsøk', 1],
    ['to vranglåser', 'kastes etter andre forsøk, og leasen går ut', 2],
  ])('%s når feilen registreres: feilen %s', async (_n, _utfall, ganger) => {
    const base = falskBase(
      'levering',
      { prosedyre: 'koe_api.registrer_jobbfeil', feil: { number: 1205 }, ganger },
      {
        dokumenter: {
          opprettDokumentreferanse: async () => {
            throw new CatendaUtilgjengelig('Catenda svarte med feil');
          },
        },
      }
    );
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      const kjoering = base.kjoer();
      const utfall =
        ganger === 1 ? kjoering : expect(kjoering).rejects.toMatchObject({ number: 1205 });
      // Det andre forsøket venter på pausen (#926).
      await vi.advanceTimersByTimeAsync(PAUSE_FOER_NY_REGISTRERING_MS - 1);
      expect(base.registrert).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      await utfall;
    } finally {
      vi.useRealTimers();
    }
    expect(base.registrert).toHaveLength(2);
    expect(base.registrert[0]).toEqual({
      lease: 'l',
      utfall: 'feilet',
      melding: 'Catenda svarte med feil',
    });
  });

  // Kilde: kontrollen av rettingene i #926: uten lease kan ikke forsøket registreres, og
  // `hent_jobb` avgjør jobben når leasen er ute, som når fornyelsen gir 54001.
  it('en tapt lease (54001) når feilen registreres, gir ingen feil ut av kjøreren', async () => {
    const base = falskBase(
      'levering',
      { prosedyre: 'koe_api.registrer_jobbfeil', feil: { number: 54001 } },
      {
        dokumenter: {
          opprettDokumentreferanse: async () => {
            throw new CatendaUtilgjengelig('Catenda svarte med feil');
          },
        },
      }
    );
    expect(await base.kjoer()).toBe(true);
    expect(base.registrert).toHaveLength(1);
  });

  // Kilde: #876 punkt 4. Neste forsøk finner referansen til det første vedlegget og
  // dokumentet til det andre igjen, så et tapt svar på vedlegg 2 av 2 parkeres ikke.
  it('et tapt svar på referansen til det andre vedlegget gir et nytt forsøk, ikke parkering', async () => {
    let referanser = 0;
    const base = falskBase('levering', null, {
      dokumenter: {
        async opprettDokumentreferanse() {
          merkEndring();
          if (++referanser === 2) throw new UsikkertCatendautfall('Catenda svarte ikke');
          return 'referanse';
        },
      },
    });
    await base.kjoer();
    expect(base.registrert).toEqual([
      { lease: 'l', utfall: 'feilet', melding: 'Catenda svarte ikke' },
    ]);
  });

  // Kilde: #3382 og #3436. Neste forsøk finner topicen på lenken til saken.
  it('et tapt svar når topicen opprettes, gir et nytt forsøk, ikke parkering', async () => {
    const base = falskBase('catenda_topic', null, {
      catenda: {
        async opprettTopic() {
          merkEndring();
          throw new UsikkertCatendautfall('Catenda svarte ikke');
        },
      },
    });
    await base.kjoer();
    expect(base.registrert).toEqual([
      { lease: 'l', utfall: 'feilet', melding: 'Catenda svarte ikke' },
    ]);
  });

  // Kilde: #877 p16 og p19. Oppslagene på topicen og i biblioteket blar side for side og
  // har ingen øvre tid, så leasen fornyes så lenge steget varer, også brevsteget.
  it('leasen fornyes mens brevsteget venter på Catenda, og ikke etter at leveringen er ferdig', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      let slipp!: () => void;
      let venter!: () => void;
      const steget = new Promise<void>((ok) => (venter = ok));
      const base = falskBase('levering', null, {
        jobb: { oppdrag: '{"maal":{},"dokument":{}}', dokument_id: 'brevdokument' },
        vedlegg: [],
        dokumenter: {
          dokumentreferanser: () => {
            venter();
            return new Promise((ok) => (slipp = () => ok([])));
          },
        },
      });
      const kjoering = base.kjoer();
      await steget;
      vi.advanceTimersByTime(LEASETID_S * 1000);
      slipp();
      await kjoering;
      vi.advanceTimersByTime(LEASETID_S * 1000);
      expect(prosedyrene(base)).toEqual([
        'hent_jobb',
        'vedlegg_i_levering',
        'forny_lease',
        'forny_lease',
        'forny_lease',
        'forny_lease',
        'kvitter_levering',
      ]);
      expect(base.registrert).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  // Kilde: #3436. Oppslaget etter topicen blar også side for side.
  it('leasen fornyes mens jobben ser etter topicen, så topicen lages etter et langt oppslag', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    try {
      const base = falskBase('catenda_topic', null, {
        catenda: {
          async finnTopic() {
            await vi.advanceTimersByTimeAsync(LEASETID_S * 1000);
            return null;
          },
        },
      });
      await base.kjoer();
      expect(prosedyrene(base)).toEqual([
        'hent_jobb',
        'forny_lease',
        'forny_lease',
        'forny_lease',
        'forny_lease',
        'kvitter_topic',
      ]);
      expect(base.registrert).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  // Kilde: #926 og #3436. Leasen fornyes rett før hver endring, så basen avgjør om den gjelder.
  // Er den tapt, kan forsøket ikke registreres.
  it.each<[string, number, Record<string, unknown>[]]>([
    ['en tapt lease (54001)', 54001, []],
    [
      'en vranglås når leasen fornyes (1205)',
      1205,
      [{ lease: 'l', utfall: 'feilet', melding: 'Uventet feil i jobben' }],
    ],
  ])('%s stopper leveringen før neste endring i Catenda', async (_n, number, registrert) => {
    for (const steg of ['mappe', 'opplasting', 'referanse']) {
      const endret: string[] = [];
      const endrer = (navn: string) => async () => {
        endret.push(navn);
        return navn;
      };
      const base = falskBase(
        'levering',
        { prosedyre: 'koe_api.forny_lease', feil: { number } },
        {
          jobb:
            steg === 'mappe'
              ? {
                  oppdrag: '{"maal":{"mapper":{"sakstype":"KOE","sak":"KOE-001"}},"dokument":null}',
                }
              : {},
          vedlegg: [{ ...vedlegg('v1'), dokument_id: steg === 'referanse' ? 'dokument' : null }],
          dokumenter: {
            opprettMappe: endrer('mappe'),
            lastOppDokument: endrer('opplasting'),
            opprettDokumentreferanse: endrer('referanse'),
          },
        }
      );
      expect(await base.kjoer()).toBe(true);
      expect(prosedyrene(base).filter((p) => p === 'forny_lease')).toHaveLength(1);
      expect(endret).toEqual([]);
      expect(base.registrert).toEqual(registrert);
    }
  });

  // Kilde: #926 og #3436. Forsøket stopper ikke når bare den faste fornyelsen feiler.
  it('feiler fornyelsen mens jobben ser etter topicen, lages topicen når leasen er fornyet før opprettelsen', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const base = falskBase(
        'catenda_topic',
        { prosedyre: 'koe_api.forny_lease', feil: { number: 1205 }, ganger: 2 },
        {
          catenda: {
            async finnTopic() {
              await vi.advanceTimersByTimeAsync((LEASETID_S * 1000 * 2) / 3);
              return null;
            },
          },
        }
      );
      await base.kjoer();
      expect(prosedyrene(base)).toEqual([
        'hent_jobb',
        'forny_lease',
        'forny_lease',
        'forny_lease',
        'kvitter_topic',
      ]);
      expect(base.registrert).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  // Kilde: #926. Basen avviser lesingen med leasen (54001) når leasen er tapt, og da
  // stopper forsøket uten registrering, som ved en tapt lease i fornyelsen.
  it('en tapt lease når innholdet til vedlegget leses (54001), stopper leveringen før opplastingen', async () => {
    const opplastet: string[] = [];
    const base = falskBase(
      'levering',
      { prosedyre: 'koe_api.vedleggsinnhold', feil: { number: 54001 } },
      {
        vedlegg: [{ ...vedlegg('v1'), dokument_id: null }],
        dokumenter: {
          lastOppDokument: async (_m, dokument) => {
            opplastet.push(dokument.navn);
            return 'dokument-v1';
          },
        },
      }
    );
    expect(await base.kjoer()).toBe(true);
    expect(opplastet).toEqual([]);
    expect(prosedyrene(base)).toEqual(['hent_jobb', 'vedlegg_i_levering', 'vedleggsinnhold']);
    expect(base.registrert).toEqual([]);
  });
});

describe('navnet vedlegget får i Catenda (#876)', () => {
  // Kilde: #876 r7. Endelsen står etter siste punktum, også når den er hele navnet.
  it.each([
    ['varsel.pdf', 'varsel-ID.pdf'],
    ['rapport.v2.pdf', 'rapport.v2-ID.pdf'],
    ['.pdf', '-ID.pdf'],
    ['uten_endelse', 'uten_endelse-ID'],
  ])('%s blir %s', (filnavn, navn) => {
    expect(vedleggsnavn(filnavn, 'ID')).toBe(navn);
  });
});

describe('merkingen av brevet (LV-U44, LV-U48)', () => {
  // Kilde: LV-U48, minst tre sifre i løpenummeret og minst to i brevnummeret,
  // `K201-KOE-005-03`, og tilsvarende EO (LV-U44, svaret på D3 i #1497).
  it.each([
    ['koe', 5, 3, 'K201-KOE-005-03'],
    ['eo', 5, 3, 'K201-EO-005-03'],
    ['koe', 17, 1, 'K201-KOE-017-01'],
    ['koe', 1234, 100, 'K201-KOE-1234-100'],
  ] as const)('%s %i, brev %i, blir %s', (kode, loepenummer, brevnummer, forventet) => {
    const merking = brevmerking('K201', { kode, loepenummer }, brevnummer);
    expect(merking).toBe(forventet);
    expect(merkingI({ data: { merking } }), 'oppdraget leser merkingen i brevet (LV-U53)').toBe(
      forventet
    );
  });

  it('et brev kjernen ikke merket, fordi prosjektet manglet forkortelsen, merkes ikke (S2 A i #1497)', () => {
    expect(() => merkingI({ data: { brevnummer: 3 } })).toThrow(KontraktsforkortelseMangler);
  });
});

describe('oppdraget, brevteksten og brevprofilen (#926, #1177)', () => {
  // Kilde: LV-U2 og LV-U11. Et brev med tekst fra appen leveres som dokument; bare et
  // registrert brev, uten brevtekst, leveres uten.
  const rad = (data: Record<string, unknown>): Journalrad => ({
    event_id: 'e1',
    sak_id: 's1',
    event_type: 'brev',
    versjon: 1,
    tidsstempel: '2026-10-01T10:00:00.000Z',
    aktor_id: 'a1',
    aktor_rolle: 'BH',
    aktor_team_id: 't1',
    refererer_til_event_id: null,
    format: KJERNE.format,
    data,
  });
  const maal = {} as Parameters<typeof lagOppdrag>[1];
  const lag = (data: Record<string, unknown>) =>
    lagOppdrag(rad(data), maal, 'sendt' as never, KJERNE, () => 'o1');

  it('målet fryses uten topicens nummer når det har nummeret (#1991)', () => {
    const frosset = {
      catenda_project_id: 'p',
      library_id: 'l',
      folder_id: null,
      board_id: 'b',
      topic_id: 't',
      mapper: { sakstype: 'Krav om endringsordre', sak: 'KOE-005' },
    };
    const medNummer = { ...frosset, topic_nummer: 726 };
    const { innhold } = lagOppdrag(rad({}), medNummer, 'sendt' as never, KJERNE, () => 'o1');
    expect(innhold.maal).toEqual(frosset);
  });

  it('et brev med brevtekst får dokumentet med merkingen', () => {
    const brevtekst = [{ gjelder: 'a', laast: 'Tekst.' }];
    const { innhold } = lag({ brevtekst, merking: 'K201-KOE-005-03' });
    expect(innhold.dokument).toEqual({ noekkel: 'e1', filnavn: 'K201-KOE-005-03.pdf' });
    expect(innhold.oppdragsformat).toBe(11);
    expect((innhold.brev as { brevprofil: unknown }).brevprofil, 'LV-U26, #1177').toEqual(
      brevprofil('BH')
    );
  });

  it('PDF-en setter cellene fra den frosne tabellen, og et brev der teksten har andre skilletegn enn radene, gjengis ikke (MM-U57, LV-U2, OV-U73)', async () => {
    const rader = [
      ['Kravpost', 'Godkjent beløp'],
      ['P1', '10 kr'],
      ['Til sammen', '10 kr'],
    ];
    const oversikt = { gjelder: 'svar', punkt: 'oversikt', overskrift: 'Oversikt' };
    const laast = `Oversikt\n\n${rader.map((r) => r.join('\t')).join('\n')}`;
    const gammel = {
      ...rad({ merking: 'K201-KOE-005-03', brevtekst: [{ ...oversikt, laast }] }),
      format: 1,
    };
    const brevtekst: Avsnitt[] = [{ ...oversikt, laast, oppbygning: { art: 'tabell', rader } }];
    const brevhode = {
      prosjektnavn: 'Prosjektet',
      kontraktsnavn: null,
      websak_saksnummer: null,
      avsender: { navn: 'Frida Foss', organisasjon: 'Foss Anlegg' },
      mottaker: { navn: 'Rita Røed', stilling: null, organisasjon: 'Røed Utbygging' },
      kopi: [],
    };
    const ny = { ...gammel, format: 2, data: { ...gammel.data, brevtekst, brevhode } };
    const pdf = (brev: Journalrad) => {
      const oppdrag = lagOppdrag(brev, maal, 'sendt' as never, KJERNE, () => 'o1');
      return brevdokument(oppdrag.innhold, oppdrag.dokumentnoekkel);
    };
    // Kontrollen har samme format og hode, men teksten uten tabellen, så bare
    // tabellsettingen skiller de to PDF-ene.
    const kontroll = await pdf({
      ...ny,
      data: { ...ny.data, brevtekst: [{ ...oversikt, laast }] },
    });
    const lest = await pdf(ny);
    expect(lesBrevPdf((await pdf(gammel)).innhold)).toContain('Godkjent beløp');
    expect(lesBrevPdf(kontroll.innhold)).toContain('Godkjent beløp');
    expect(sha256(lest.innhold)).not.toBe(sha256(kontroll.innhold));
    expect(gjengirTro(lesBrevPdf(lest.innhold), brevtekst)).toBe(true);
    const annenTekst = [
      { ...brevtekst[0], laast: 'Oversikt\nKravpost Godkjent beløp\nP1 10 kr\nTil sammen 10 kr' },
    ];
    expect(() => pdf({ ...ny, data: { ...ny.data, brevtekst: annenTekst } })).toThrow(
      UgjengivbartBrev
    );
  });

  it('et brev uten brevtekst, som et registrert brev, får ikke noe dokument (LV-U11)', () => {
    const { innhold } = lag({});
    expect(innhold.dokument).toBeNull();
    expect((innhold.brev as { brevprofil: unknown }).brevprofil).toBeNull();
  });

  it('en brevtekst uten formen i formatet avvises, i stedet for å gi et brev uten dokument', () => {
    expect(() => lag({ brevtekst: [{ gjelder: 'a' }], merking: 'K201-KOE-005-03' })).toThrow(
      UgjengivbartBrev
    );
  });
});
