/**
 * Kommentaren på sakens topic når et brev er levert eller lagt til (#1444, #1175), mot testbasen
 * i SQL Server. Leveringen går mot et bibliotek i minnet, og kommentarene mot en topic i minnet.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import {
  CatendaAvvisning,
  CatendaUtilgjengelig,
  dokumentlenkeFraMiljoe,
  UsikkertCatendautfall,
  type Dokumentleverandoer,
  type Innboksoppslag,
  type Kommentar,
} from '../catenda.ts';
import { kjoerEnJobb, type Jobbavhengigheter } from '../jobber.ts';
import { brevkommentartekst } from '../brevkommentar.ts';
import type { Loggmottaker } from '../logg.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import {
  kall,
  lastOppVedlegg,
  type KjorendeServer,
  lagOppsett,
  opprettKjernesak,
  type Oppsett,
  rydd,
  sendKommando,
  somJobbkjoerer,
  startServer,
} from './testbase.ts';

const INTEGRASJONENS_EPOST = 'integrasjonen@test.example';
const ADRESSE = 'https://termino.example.no';
const NETTADRESSE = 'https://hub.example.no';

/** Biblioteket og referansene i minnet; hvert kall lykkes. */
const bibliotek = (): Dokumentleverandoer => {
  const navn = new Map<string, string>();
  return {
    finnMappe: async (m) => m.folder_id,
    opprettMappe: async () => null,
    finnDokument: async (_m, n) => navn.get(n) ?? null,
    hentDokument: async () => null,
    lastOppDokument: async (_m, d) => {
      const id = randomUUID().replaceAll('-', '');
      navn.set(d.navn, id);
      return id;
    },
    dokumentreferanser: async () => [],
    opprettDokumentreferanse: async () => randomUUID(),
  };
};

describe.skipIf(!SQLSERVER_TILKOBLING)('kommentaren på topicen ved levering (#1444, #1175)', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  const logg: Loggmottaker = { info() {}, warn() {}, error() {} };
  const kommentarer = new Map<string, Kommentar[]>();
  const kommentarerPaa = (topic: string) => kommentarer.get(topic) ?? [];
  const skriv = async (_b: string, topic: string, tekst: string) => {
    const id = randomUUID();
    kommentarer.set(topic, [
      ...kommentarerPaa(topic),
      { id, tekst, forfatter: INTEGRASJONENS_EPOST },
    ]);
    return id;
  };
  const innboks = (opprettKommentar = skriv) =>
    ({
      integrasjonensEpost: async () => INTEGRASJONENS_EPOST,
      kommentarer: async (_b: string, topic: string) => kommentarerPaa(topic),
      opprettKommentar,
    }) as unknown as Innboksoppslag;
  const avh = (ekstra: Partial<Jobbavhengigheter> = {}): Jobbavhengigheter => ({
    datalag: o.datalag.kjoeretid.pool,
    catenda: {
      finnTopic: async () => null,
      opprettTopic: async () => ({ guid: `topic-${randomUUID()}`, nummer: null }),
    },
    dokumenter: bibliotek(),
    innboks: innboks(),
    saksadresse: (p, s) => `${ADRESSE}/${p}/${s}`,
    dokumentlenke: dokumentlenkeFraMiljoe({ CATENDA_NETTADRESSE: NETTADRESSE })!,
    logg,
    ...ekstra,
  });
  const kjoerAlle = async (fra = avh()) => {
    while (await kjoerEnJobb(fra));
  };
  const kommentarjobben = async (sakId: string) =>
    (
      await somJobbkjoerer<{ tilstand: string; antall_forsoek: number }>(
        o,
        `SELECT tilstand, antall_forsoek FROM koe.jobb
          WHERE sak_id = @sak AND jobbtype = N'brevkommentar'`,
        { sak: sakId }
      )
    ).recordset;
  const provIgjenNaa = (sakId: string) =>
    somJobbkjoerer(
      o,
      'UPDATE koe.jobb SET neste_forsoek = DATETRUNC(millisecond, SYSUTCDATETIME()) WHERE sak_id = @sak',
      { sak: sakId }
    );
  const topicFor = async (sakId: string) =>
    (
      await somJobbkjoerer<{ catenda_topic_id: string }>(
        o,
        'SELECT catenda_topic_id FROM koe.sak_catenda_topic WHERE sak_id = @sak',
        { sak: sakId }
      )
    ).recordset[0].catenda_topic_id;
  /** Kvitteringene for kommentarene om brevene i saken. */
  const kvitteringene = async (sakId: string) =>
    (
      await somJobbkjoerer<{ kommentar_id: string }>(
        o,
        `SELECT k.catenda_id AS kommentar_id FROM koe.leveringskvittering k
           JOIN koe.leveringsoppdrag l ON l.id = k.leveringsoppdrag_id
          WHERE l.sak_id = @sak AND k.operasjon = N'kommentar'`,
        { sak: sakId }
      )
    ).recordset;
  const oppdraget = async (sakId: string) =>
    JSON.parse(
      (
        await somJobbkjoerer<{ innhold: string }>(
          o,
          'SELECT innhold FROM koe.leveringsoppdrag WHERE sak_id = @sak',
          { sak: sakId }
        )
      ).recordset[0].innhold
    ) as {
      brev: { dokument: { brevtittel: string; brevnummer: number } };
      maal: { catenda_project_id: string; library_id: string };
    };
  const dokumentet = async (sakId: string) =>
    (
      await somJobbkjoerer<{ catenda_id: string }>(
        o,
        `SELECT k.catenda_id FROM koe.leveringskvittering k
           JOIN koe.leveringsoppdrag l ON l.id = k.leveringsoppdrag_id
          WHERE l.sak_id = @sak AND k.operasjon = N'dokument'`,
        { sak: sakId }
      )
    ).recordset[0].catenda_id;

  /** Saken med topicen og et sendt brev; leveringen er ikke kjørt. */
  async function sakMedBrev(): Promise<{ sakId: string; topic: string }> {
    const sakId = await opprettKjernesak(o);
    expect(await kjoerEnJobb(avh())).toBe(true);
    const svar = await sendKommando(server.url, o, sakId, { versjon: 1 });
    expect([200, 201]).toContain(svar.status);
    return { sakId, topic: await topicFor(sakId) };
  }

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  // Den nye testbasen kompilerer planene for sendingen, vedleggene, topicen, leveringen og
  // kommentaren første gang, om lag 12 s alene, så det gjøres før testene (#3296).
  let oppvarmet: string;
  beforeAll(async () => {
    oppvarmet = (await sakMedBrev()).sakId;
  });
  beforeAll(async () => {
    await registrerVarsel(oppvarmet, 2, '33.4');
    await kjoerAlle();
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  /** Kjører alt utenom kommentaren, som står klar. */
  const leverBrevet = async (sakId: string) => {
    await kjoerAlle(
      avh({
        innboks: innboks(async () => {
          throw new CatendaUtilgjengelig('Catenda svarte ikke');
        }),
      })
    );
    await provIgjenNaa(sakId);
  };

  it('#3409: to instanser samtidig gir én kommentar for brevet', async () => {
    const { sakId, topic } = await sakMedBrev();
    await leverBrevet(sakId);
    let annen: boolean | undefined;
    const foerste = avh({
      innboks: {
        ...innboks(),
        kommentarer: async (_b: string, t: string) => {
          const funnet = kommentarerPaa(t);
          annen = await kjoerEnJobb(avh());
          return funnet;
        },
      },
    });
    expect(await kjoerEnJobb(foerste)).toBe(true);
    expect(annen).toBe(false);
    expect(kommentarerPaa(topic)).toHaveLength(1);
    expect(await kvitteringene(sakId)).toEqual([{ kommentar_id: kommentarerPaa(topic)[0].id }]);
  });

  it('brevet får én kommentar med tittelen som lenke til dokumentet, avsenderen og saken som lenke, først når leveringen er utført (K1 i #1444)', async () => {
    const { sakId, topic } = await sakMedBrev();
    await somJobbkjoerer(
      o,
      `UPDATE koe.jobb SET neste_forsoek = DATEADD(hour, 1, SYSUTCDATETIME())
        WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    expect(await kjoerEnJobb(avh())).toBe(false);
    expect(kommentarerPaa(topic)).toEqual([]);

    await provIgjenNaa(sakId);
    await kjoerAlle();
    const [kommentar, ...flere] = kommentarerPaa(topic);
    expect(flere).toEqual([]);
    // Formen i eksempelet i #1444, med lenkene etter svaret K1 17.12.
    const { brev, maal } = await oppdraget(sakId);
    const dokument = `${NETTADRESSE}/project/${catendaId(maal.catenda_project_id)}/libraries/${catendaId(maal.library_id)}/items/${await dokumentet(sakId)}`;
    const [overskrift, avsender, ...resten] = kommentar.tekst.split('\n');
    expect(overskrift).toBe(
      `**[Brev ${brev.dokument.brevnummer} · ${brev.dokument.brevtittel}](${dokument})**`
    );
    expect(avsender).toMatch(
      new RegExp(
        `^Sendt fra \\[saken i Termino\\]\\(${ADRESSE}/${o.prosjekt.id}/${sakId}\\) av totalentreprenøren \\d{1,2}\\. [a-zø]+ \\d{4}\\.$`
      )
    );
    expect(resten).toEqual([]);
    expect(await kvitteringene(sakId)).toEqual([{ kommentar_id: kommentar.id }]);

    await provIgjenNaa(sakId);
    expect(await kjoerEnJobb(avh())).toBe(false);
    expect(kommentarerPaa(topic)).toHaveLength(1);
  });

  /** Et varsel sendt utenfor løsningen, lagt til med brevet som vedlegg. */
  async function registrerVarsel(sakId: string, versjon: number, hjemmel: string) {
    const vedlegg = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: new TextEncoder().encode(`%PDF-1.4 varselet ${hjemmel}`),
      filnavn: `varsel-${hjemmel}.pdf`,
    });
    if (vedlegg.status !== 201) throw new Error(`Vedlegget ble avvist: ${vedlegg.status}`);
    const vedleggId = (vedlegg.kropp as { vedlegg: { vedlegg_id: string } }).vedlegg.vedlegg_id;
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
          dokumentasjon: [vedleggId],
        },
      },
    });
    if (svar.status !== 200 && svar.status !== 201)
      throw new Error(`${svar.status}: ${JSON.stringify(svar)}`);
  }

  it('to registreringer samme dag med samme tekst får hver sin kommentar (Codex-reviewet av #3053)', async () => {
    const { sakId, topic } = await sakMedBrev();
    await registrerVarsel(sakId, 2, '33.4');
    await registrerVarsel(sakId, 3, '34.1.2');
    await kjoerAlle();
    // Brevet fra løsningen og de to registreringene.
    const kommentarene = kommentarerPaa(topic).filter((k) => k.tekst.startsWith('**Lagt til'));
    expect(kommentarene).toHaveLength(2);
    expect(kommentarene[0].tekst).toBe(kommentarene[1].tekst);
    expect(kommentarerPaa(topic)).toHaveLength(3);
    expect(kommentarene[0].tekst).toMatch(/^\*\*Lagt til korrespondanse\*\*\n/);
    const kvitterte = (await kvitteringene(sakId)).map((k) => k.kommentar_id).sort();
    expect(kvitterte).toEqual(
      kommentarerPaa(topic)
        .map((k) => k.id)
        .sort()
    );
  });

  // Kilde: #3436 resultat 3: to jobber i samme sak kvitterer ikke den samme kommentaren.
  it('kommentarene om to brev i samme sak skrives én om gangen', async () => {
    const { sakId, topic } = await sakMedBrev();
    await registrerVarsel(sakId, 2, '33.4');
    await leverBrevet(sakId);
    let annen: boolean | undefined;
    const foerste = avh({
      innboks: innboks(async (b, t, tekst) => {
        annen = await kjoerEnJobb(avh());
        return skriv(b, t, tekst);
      }),
    });
    expect(await kjoerEnJobb(foerste)).toBe(true);
    expect(annen).toBe(false);
    await kjoerAlle();
    expect(kommentarerPaa(topic)).toHaveLength(2);
    expect(await kvitteringene(sakId)).toHaveLength(2);
  });

  it('et tapt svar etter at kommentaren er skrevet, gir ingen kommentar til ved neste forsøk', async () => {
    const { sakId, topic } = await sakMedBrev();
    await kjoerAlle(
      avh({
        innboks: innboks(async (b, t, tekst) => {
          await skriv(b, t, tekst);
          throw new UsikkertCatendautfall('tapt svar');
        }),
      })
    );
    expect(await kommentarjobben(sakId)).toEqual([{ tilstand: 'venter', antall_forsoek: 1 }]);
    // Jobben venter etter forsøket.
    await kjoerAlle();
    expect(await kvitteringene(sakId)).toEqual([]);

    await provIgjenNaa(sakId);
    await kjoerAlle();
    const [kommentar, ...flere] = kommentarerPaa(topic);
    expect(flere).toEqual([]);
    expect(await kvitteringene(sakId)).toEqual([{ kommentar_id: kommentar.id }]);
    expect((await kommentarjobben(sakId))[0].tilstand).toBe('utfoert');
  });

  it('en levering som er parkert, gir ingen kommentar', async () => {
    const { sakId, topic } = await sakMedBrev();
    await somJobbkjoerer(
      o,
      `UPDATE koe.jobb SET tilstand = N'parkert' WHERE sak_id = @sak AND jobbtype = N'levering'`,
      { sak: sakId }
    );
    await kjoerAlle();
    expect(kommentarerPaa(topic)).toEqual([]);
    expect(await kommentarjobben(sakId)).toEqual([{ tilstand: 'venter', antall_forsoek: 0 }]);
  });

  // Kilde: LV-U94 gjelder leveringen av brevet. Kommentaren er ikke kanalen brevet sendes på (OV-U123).
  it('en kommentar Catenda avviser, parkeres, og brevet vises fortsatt som levert', async () => {
    const { sakId } = await sakMedBrev();
    await kjoerAlle(
      avh({
        innboks: innboks(async () => {
          throw new CatendaAvvisning(403);
        }),
      })
    );
    expect(await kommentarjobben(sakId)).toEqual([{ tilstand: 'parkert', antall_forsoek: 1 }]);
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect((svar.kropp as { leveringsoppdrag: unknown[] }).leveringsoppdrag).toEqual([
      expect.objectContaining({ levert: expect.any(String), stanset: false }),
    ]);
  });
});

describe('teksten i kommentaren ved levering (#1444)', () => {
  const oppdrag = (brev: Record<string, unknown>) => ({
    brev: { tidsstempel: '2026-10-28T09:15:00.000Z', avsender: { part: 'BH' }, ...brev },
  });

  it('korrespondanse som er lagt til, nevnes med parten som la den til og datoen', () => {
    expect(
      brevkommentartekst(oppdrag({ brevtekst: null, dokument: {} }), 'https://s.example/x')
    ).toBe(
      '**Lagt til korrespondanse**\n' +
        'Lagt til i [saken i Termino](https://s.example/x) av byggherren 28. oktober 2026.'
    );
  });

  it('en retting av en registrering sier at registreringen er rettet', () => {
    expect(
      brevkommentartekst(
        oppdrag({ brevtekst: null, dokument: { retter: randomUUID() } }),
        'https://s.example/x'
      ).split('\n')[0]
    ).toBe('**Rettet registrering av korrespondanse**');
  });

  it('tegnene som gir formatering i markdown, står som de er i tittelen', () => {
    const tekst = brevkommentartekst(
      oppdrag({ brevtekst: [], dokument: { brevnummer: 2, brevtittel: 'Krav om *ekstra* [b]' } }),
      'https://s.example/x'
    );
    expect(tekst.split('\n')[0]).toBe('**Brev 2 · Krav om \\*ekstra\\* \\[b\\]**');
    expect(tekst.split('\n')[1]).toBe(
      'Sendt fra [saken i Termino](https://s.example/x) av byggherren 28. oktober 2026.'
    );
  });

  it('et brev med ett varsel etter punkt 34.4 heter som i tråden (oppdragsgiver 18.12 i #3092)', () => {
    const tekst = brevkommentartekst(
      oppdrag({
        brevtekst: [],
        dokument: { brevnummer: 3, brevtittel: null, traadtittel: 'Varsel om regningsarbeid' },
      }),
      'https://s.example/x'
    );
    expect(tekst.split('\n')[0]).toBe('**Brev 3 · Varsel om regningsarbeid**');
  });

  it('tittelen er en lenke til dokumentet, og parentesene i en adresse kodes', () => {
    const tekst = brevkommentartekst(
      oppdrag({ brevtekst: [], dokument: { brevnummer: 3, brevtittel: 'Svar' } }),
      'https://s.example/p(1)',
      'https://hub.example/d'
    );
    expect(tekst).toBe(
      '**[Brev 3 · Svar](https://hub.example/d)**\n' +
        'Sendt fra [saken i Termino](https://s.example/p%281%29) av byggherren 28. oktober 2026.'
    );
  });
});
