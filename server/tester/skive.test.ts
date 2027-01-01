/**
 * Skiva i #347 mot testbasen: et påberopelse og et vederlagskrav fra TE går
 * over HTTP gjennom tilgangskontrollen og kjernen til journalen og
 * leveringsoppdraget i SQL Server, og tilbake til visningen. Krever
 * `KOE_SQLSERVER_TILKOBLING`. Lagringsgarantiene for brevet og oppdraget (én
 * transaksjon, uforanderlige rader, prosjektgrensen) prøves mot basen i
 * `journal.test.ts`, `kommandoer.test.ts` og `tilgang.test.ts`.
 *
 * Forventningene har kilde i vedtakene: LV-U1 (oppdraget fryses i samme
 * transaksjon som hendelsen, og et lagret oppdrag er ikke en levering), B-03,
 * dokumentet (ett dokument per brev), B-17 (Python leser oppdraget, ikke
 * journalen) og sikkerhetsinvariantene i CLAUDE.md (aktørfeltene, `event_id`
 * og tidsstempelet settes av serveren). Statusen i visningen er kjernens og
 * fastholdes her bare som det serveren gir videre.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lesSaken } from '../lager.ts';
import { INNLEGGET } from '../../kjerne/tester/brevsak.ts';
import { gjengirTro } from '../../kjerne/frosset/brevtekst.ts';
import { forhaandsvis, forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import {
  kalenderdag,
  lesJournal,
  blankettrammeI,
  registrertDato,
} from '../../kjerne/format/leser.ts';
import { norskDato } from '../../kjerne/frosset/brevdeler.ts';
import type { Avsnitt } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { gjengiOppdrag, OPPDRAGSFORMAT } from '../levering.ts';
import { kanonisk, sjekksum } from '../sjekksum.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon } from './sqlserver_migrert.ts';
import { medRundt } from './rundt.ts';
import {
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  somJobbkjoerer,
  startServer,
  varmOpp,
  type KjorendeServer,
  type Oppsett,
  brevgrunnlagFor,
  PAABEROPELSE,
} from './testbase.ts';

const ENDRINGSORDRE = { hovedkategori: 'endring', underkategori: 'endringsordre' };
const VEDERLAGSKRAV = {
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 125000 }] },
};

interface Oppdragsrad {
  id: string;
  prosjekt_id: string;
  sak_id: string;
  event_id: string;
  dokumentnoekkel: string;
  innhold: Record<string, unknown> & {
    brev: Record<string, unknown> & { dokument: unknown; avsender: Record<string, unknown> };
    maal: Record<string, unknown>;
    status: { kode: string; tekst: string } | null;
  };
  innhold_sha256: string;
}

describe.skipIf(!SQLSERVER_TILKOBLING)(
  'skiva: krav fra skjemaet til journalen og leveringsoppdraget',
  () => {
    let o: Oppsett;
    let server: KjorendeServer;
    /** Prosjektet i konteksten for lesingen under radsikkerheten. */
    const leser = () => ({ aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const });
    const journalen = async (sakId: string) =>
      (await lesSaken(o.datalag.kjoeretid.pool, leser(), sakId)).journal;
    /**
     * Kommandoen med den låste teksten klienten viste (A1 i paragrafmatrisen, LV-U2),
     * laget av kjernen mot journalen i basen slik nettleseren gjør (B-15).
     */
    const laas = async (sakId: string, kropp: unknown, bruker = o.te) => {
      const k = (kropp as { kommando?: unknown }).kommando;
      if (k && typeof k === 'object' && !('brevtekst' in k)) {
        const journal = await journalen(sakId);
        const part = bruker === o.bh ? 'BH' : 'TE';
        const { kode, loepenummer, brevhode, kontraktsforkortelse } = await brevgrunnlagFor(
          o,
          sakId,
          part
        );
        const vist = forhaandsvis(
          k,
          {
            sakId,
            aktoerId: bruker.id,
            part,
            teamId: null,
            sakskode: { kode, loepenummer },
            kontraktsforkortelse,
            brevhode,
            kontraktsfrister: [],
            endringsordren: undefined,
            tidspunkt: () => new Date(),
            nyId: randomUUID,
          },
          journal,
          KJERNE
        );
        const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser[0]) : null;
        if (brev) kropp = { ...(kropp as object), kommando: { ...k, ...brev } };
      }
      return { kommando_id: randomUUID(), ...(kropp as object) };
    };
    /** Kroppen slik den er, som når klienten sender samme kommando på nytt. */
    const sendSom = (sakId: string, kropp: unknown, bruker = o.te) =>
      kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
        bruker,
        prosjektId: o.prosjekt.id,
        kropp,
      });
    const send = async (sakId: string, kropp: unknown, bruker = o.te) =>
      sendSom(sakId, await laas(sakId, kropp, bruker), bruker);
    const oppdragene = async (sakId: string): Promise<Oppdragsrad[]> => {
      const svar = await iTransaksjon(
        o.datalag.base.pool,
        { ...leser(), side: 'TE', team: null },
        (r) =>
          r()
            .input('sak_id', sql.NVarChar(36), sakId)
            .query<Oppdragsrad & { innhold: string }>(
              `SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS id, o.prosjekt_id, o.sak_id, o.event_id,
                    o.dokumentnoekkel, o.innhold, o.innhold_sha256
               FROM koe.leveringsoppdrag o JOIN koe.hendelse h ON h.event_id = o.event_id
              WHERE o.sak_id = @sak_id ORDER BY h.versjon`
            )
      );
      return svar.recordset.map((x) => ({ ...x, innhold: JSON.parse(x.innhold) }));
    };
    /** Sakens topic i Catenda, lagt inn av eieren som kjøreveien, `koe_jobbkjoerer` (#741). */
    const settTopic = (sakId: string, board: string, topic: string) =>
      somJobbkjoerer(
        o,
        `INSERT koe.sak_catenda_topic (sak_id, prosjekt_id, catenda_board_id, catenda_topic_id)
         VALUES (@sak_id, @prosjekt_id, @board, @topic)`,
        { sak_id: sakId, prosjekt_id: o.prosjekt.id, board, topic }
      );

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

    // #2902, LV-U86 punkt 1 og DL-U3: brevets dato er dagen for sendingen, og sendingen er
    // tidsstempelet basen gir. Appserverens klokke viser her dagen før.
    it('brevets dato er dagen i basens klokke, også når appserverens klokke viser en annen dag (#2902)', async () => {
      const appklokka = () => new Date(Date.now() - 86_400_000);
      const annen = await startServer(o, { tidspunkt: appklokka });
      try {
        const sakId = await opprettKjernesak(o);
        const sendt = await kall(annen.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: await laas(sakId, { expected_version: 1, kommando: PAABEROPELSE }),
        });
        expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
        const [, rad] = await journalen(sakId);
        const dagen = kalenderdag(rad.tidsstempel)!;
        expect(dagen).not.toBe(kalenderdag(appklokka().toISOString()));
        expect(blankettrammeI(rad)?.dato.verdier).toEqual([norskDato(rad.tidsstempel)]);
        const dokument = lesJournal([rad], KJERNE.leserformat)[0];
        if (dokument.art !== 'dokument') expect.fail('Forutsetning: raden er et dokument');
        expect(registrertDato(dokument.dokument)).toBe(dagen);
      } finally {
        await annen.stopp();
      }
    });

    // Kilde: invariant 4 i 2.3 i hovedplanen og kravet fra #711 i #418: et nytt forsøk
    // etter et tapt svar sender ikke påberopelsen eller vederlagskravet to ganger.
    it('samme kommando-ID to ganger for påberopelsen og vederlagskravet gir ett brev hver og samme kvittering (#418)', async () => {
      const sakId = await opprettKjernesak(o);
      const forhold = await laas(sakId, { expected_version: 1, kommando: PAABEROPELSE });
      const foerste = await sendSom(sakId, forhold);
      expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
      const igjen = await sendSom(sakId, forhold);
      expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
      expect(igjen.kropp).toEqual({ success: true, event_id: foerste.kropp.event_id, versjon: 2 });

      const vederlag = await laas(sakId, { expected_version: 2, kommando: VEDERLAGSKRAV });
      const [a, b] = [await sendSom(sakId, vederlag), await sendSom(sakId, vederlag)];
      expect([a.status, b.status]).toEqual([201, 201]);
      expect(b.kropp).toEqual(a.kropp);

      expect((await journalen(sakId)).map((r) => r.versjon)).toEqual([1, 2, 3]);
      expect(await oppdragene(sakId)).toHaveLength(2);

      // Samme ID med et annet innhold avvises, og ingenting skrives.
      const endret = await sendSom(sakId, { ...vederlag, expected_version: 3 });
      expect(endret.status, JSON.stringify(endret.kropp)).toBe(422);
      expect(endret.kropp.error).toBe('KOMMANDO_ID_BRUKT');
      expect((await journalen(sakId)).map((r) => r.versjon)).toEqual([1, 2, 3]);
    });

    it.each<[string, (id: unknown) => unknown]>([
      ['uten kommando_id', () => undefined],
      ['med kommando_id i store bokstaver', (id) => String(id).toUpperCase()],
      ['med kommando_id som ikke er en UUID', () => 'k-1'],
    ])(
      'en kommando %s avvises med 400 som sier hva, og ingenting skrives (#418)',
      async (_, id) => {
        const sakId = await opprettKjernesak(o);
        const kropp: Record<string, unknown> = await laas(sakId, {
          expected_version: 1,
          kommando: PAABEROPELSE,
        });
        kropp.kommando_id = id(kropp.kommando_id);
        if (kropp.kommando_id === undefined) delete kropp.kommando_id;
        const svar = await sendSom(sakId, kropp);
        expect(svar.status).toBe(400);
        expect(svar.kropp.message).toBe(
          'kommando_id mangler eller er ikke en UUID med små bokstaver.'
        );
        expect(await journalen(sakId)).toHaveLength(1);
      }
    );

    it('påberopelsen og vederlagskravet blir to brev, hvert med sitt frosne oppdrag', async () => {
      const sakId = await opprettKjernesak(o);

      const forhold = await send(sakId, { expected_version: 1, kommando: PAABEROPELSE });
      expect(forhold.status, JSON.stringify(forhold.kropp)).toBe(201);
      expect(forhold.kropp.versjon).toBe(2);
      const vederlag = await send(sakId, { expected_version: 2, kommando: VEDERLAGSKRAV });
      expect(vederlag.status, JSON.stringify(vederlag.kropp)).toBe(201);
      expect(vederlag.kropp.versjon).toBe(3);

      // Journalen i basen: kjernens rader, med aktøren fra sesjonen.
      const journal = await journalen(sakId);
      expect(journal.map((r) => [r.versjon, r.event_type, r.format])).toEqual([
        [1, 'sak_opprettet', 5],
        [2, 'dokument_registrert', 5],
        [3, 'dokument_registrert', 5],
      ]);
      const [, g, v] = journal;
      expect(g.event_id).toBe(forhold.kropp.event_id);
      expect(v.event_id).toBe(vederlag.kropp.event_id);
      for (const rad of [g, v]) {
        expect(rad.aktor_id).toBe(o.te.id);
        expect(rad.aktor_rolle).toBe('TE');
        expect(rad.aktor_team_id).toBe(o.prosjekt.teTeam.replaceAll('-', ''));
      }
      expect((g.data.krav as Record<string, unknown>[])[0]).toMatchObject({
        spor: 'forhold',
        ...PAABEROPELSE.innhold,
      });
      expect((v.data.krav as Record<string, unknown>[])[0]).toMatchObject({
        spor: 'vederlag',
        ...VEDERLAGSKRAV.innhold,
      });

      // B-03: ett oppdrag og ett dokument per brev. LV-U1: det frosne er brevet slik det ble lagret.
      const oppdrag = await oppdragene(sakId);
      expect(oppdrag.map((x) => x.event_id)).toEqual([g.event_id, v.event_id]);
      expect([forhold.kropp.event_id, vederlag.kropp.event_id]).toEqual([g.event_id, v.event_id]);
      for (const [x, rad] of [
        [oppdrag[0], g],
        [oppdrag[1], v],
      ] as const) {
        expect(x.prosjekt_id).toBe(o.prosjekt.id);
        expect(x.dokumentnoekkel).toBe(rad.event_id);
        expect(x.innhold.brev.dokument).toEqual(rad.data);
        expect(x.innhold.brev).toMatchObject({
          event_id: rad.event_id,
          saksversjon: rad.versjon,
          tidsstempel: rad.tidsstempel,
        });
        expect(x.innhold.oppdragsformat).toBe(OPPDRAGSFORMAT);
        // LV-U2: teksten i oppdraget er den kjernen frøs i brevet, og hvert utsagn står i den (LV-U3).
        expect(x.innhold.brev.brevtekst).toEqual(rad.data.brevtekst);
        // Ett avsnitt per element, eller ett per punkt etter hverandre, hvert med sitt punkt
        // (LV-U70).
        const avsnitt = x.innhold.brev.brevtekst as Avsnitt[];
        const rekka = avsnitt.map((a) => a.gjelder).filter((g, i, l) => g !== l[i - 1]);
        expect(rekka).toEqual((rad.data.krav as { id: string }[]).map((k) => k.id));
        for (const gjelder of rekka) {
          const egne = avsnitt.filter((a) => a.gjelder === gjelder);
          if (egne.length > 1)
            expect(new Set(egne.map((a) => a.punkt)).size, gjelder).toBe(egne.length);
        }
        expect(x.innhold.brev.avsender).toEqual({
          part: 'TE',
          aktor_id: o.te.id,
          team_id: rad.aktor_team_id,
        });
        expect(x.innhold.maal).toMatchObject({
          catenda_project_id: o.prosjekt.catendaProsjekt,
          library_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          // Prosjektet er registrert med en mappe (LV-U106), og mappene fryses i målet (#3027).
          folder_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          board_id: null,
          topic_id: null,
          mapper: { sakstype: 'Krav om endringsordre', sak: expect.stringMatching(/^KOE-\d{3}$/) },
        });
        // Summen kan regnes på nytt av det basen gir tilbake.
        expect(x.innhold_sha256).toBe(sjekksum(x.innhold));
      }

      // Tilbake til visningen: det skjemaet leser etter innsendingen.
      const les = () =>
        kall(server.url, `/api/kjerne/saker/${sakId}`, {
          bruker: o.bh,
          prosjektId: o.prosjekt.id,
        });
      const lest = await les();
      expect(lest.status).toBe(200);
      expect(lest.kropp.versjon).toBe(3);
      // MM-U22: saken har ingen samlet status mens kravene venter på svar, og oppdraget fryser det.
      expect((lest.kropp.visning as { status: unknown }).status).toBeNull();
      expect(oppdrag.map((x) => x.innhold.status)).toEqual([null, null]);
      expect(
        (lest.kropp.leveringsoppdrag as { event_id: string; innhold_sha256: string }[]).map((x) => [
          x.event_id,
          x.innhold_sha256,
        ])
      ).toEqual(oppdrag.map((x) => [x.event_id, x.innhold_sha256]));

      // MM-U15: oppdraget fryser statusen saken fikk med brevet, her et trukket forhold.
      const trekk = await send(sakId, {
        expected_version: 3,
        kommando: { type: 'trekk', spor: 'forhold' },
      });
      expect(trekk.status, JSON.stringify(trekk.kropp)).toBe(201);
      const status = ((await les()).kropp.visning as { status: { kode: string } | null }).status;
      expect(status?.kode).toBe('avsluttet_trukket');
      const etterTrekk = await oppdragene(sakId);
      expect(etterTrekk.map((x) => x.event_id).at(-1)).toBe(trekk.kropp.event_id);
      expect(etterTrekk.at(-1)!.innhold.status).toEqual(status);
      expect(etterTrekk.slice(0, 2).map((x) => x.innhold.status)).toEqual([null, null]);
    });

    it('oppdraget kan gjengis uten journalen, og gjengivelsen er tro mot teksten (LV-U1, LV-U2, B-17)', async () => {
      const sakId = await opprettKjernesak(o);
      expect((await send(sakId, { expected_version: 1, kommando: PAABEROPELSE })).status).toBe(201);
      expect((await send(sakId, { expected_version: 2, kommando: VEDERLAGSKRAV })).status).toBe(
        201
      );
      // Bare oppdragene, slik basen gir dem tilbake; journalen leses ikke.
      const innhold = (await oppdragene(sakId)).map((x) => structuredClone(x.innhold));
      const [g, v] = innhold.map((i) => gjengiOppdrag(i)!);
      const tekst = (i: (typeof innhold)[number]) => i.brev.brevtekst as Avsnitt[];
      expect(gjengirTro(g, tekst(innhold[0]))).toBe(true);
      expect(gjengirTro(v, tekst(innhold[1]))).toBe(true);
      // «Brev» er merkingen med brevets nummer i saken (LV-U44, LV-U48, BL-14).
      const loepenummer = /^Brev\nK201-KOE-(\d{3})-01\n/m.exec(g)?.[1];
      expect(loepenummer).toBeDefined();
      expect(v).toMatch(new RegExp(`^Brev\\nK201-KOE-${loepenummer}-02\\n`, 'm'));
      // BL-14: den frosne tittelen står foran sakens kode og tittel.
      const tittel = (innhold[0].brev.dokument as { brevtittel: string }).brevtittel;
      expect(g).toContain(`${tittel}\nSak\nKOE-${Number(loepenummer)} `);
      // Et krav som ikke viser til et brev fra motparten, har ikke «Svarer på» (BL-2, BL-14).
      expect(v).not.toMatch(/^Svarer på$/m);
      expect(v).toMatch(/^Beløp eks\. mva\.$/m);
      // S3 i #1497: saken omtales med koden, ikke med saks-ID-en.
      expect(tittel).toContain(`sak KOE-${Number(loepenummer)}`);
      expect(g).not.toContain(sakId);
      expect(g).toContain(PAABEROPELSE.utdypning);
      expect(v).toContain('125\u00a0000\u00a0kr');
      // Kontrollsak: gjengivelsen av et annet brev er ikke tro mot dette.
      expect(gjengirTro(v, tekst(innhold[0]))).toBe(false);
    });

    it('aktøren, event_id og tidsstempelet kan ikke settes av klienten', async () => {
      const sakId = await opprettKjernesak(o);
      for (const [hva, kropp] of [
        ['aktør i kroppen', { expected_version: 1, kommando: PAABEROPELSE, aktor_id: o.bh.id }],
        [
          'event_id i kroppen',
          { expected_version: 1, kommando: PAABEROPELSE, event_id: randomUUID() },
        ],
        [
          'aktør i kommandoen',
          { expected_version: 1, kommando: { ...PAABEROPELSE, aktor_rolle: 'BH' } },
        ],
        [
          'tidsstempel i kommandoen',
          {
            expected_version: 1,
            kommando: { ...PAABEROPELSE, tidsstempel: '2020-01-01T00:00:00Z' },
          },
        ],
      ] as const) {
        const svar = await send(sakId, kropp);
        expect(svar.status, hva).toBe(400);
      }
      expect(await journalen(sakId)).toHaveLength(1);
      expect(await oppdragene(sakId)).toEqual([]);
    });

    it('tekst basen ikke kan lagre, gir 400 og skriver ingenting', async () => {
      const sakId = await opprettKjernesak(o);
      for (const [hva, innhold] of [
        ['NUL', { ...ENDRINGSORDRE, endringsordre: 'a\u0000b' }],
        ['enslig surrogat', { ...ENDRINGSORDRE, endringsordre: '\ud800' }],
        ['NUL i en nøkkel', { ...PAABEROPELSE.innhold, 'a\u0000': 'b' }],
      ] as const) {
        const kommando = { ...PAABEROPELSE, innhold };
        const svar = await send(sakId, { expected_version: 1, kommando });
        expect(svar.status, hva).toBe(400);
        expect(svar.kropp).toMatchObject({
          error: 'UGYLDIG_FORESPOERSEL',
          message: 'Teksten har tegn som ikke kan lagres.',
        });
      }
      expect(await journalen(sakId)).toHaveLength(1);
      expect(await oppdragene(sakId)).toEqual([]);
    });

    it('et beløp med brøkdeler av øre avvises selv om det leses som hele kroner (OV-U58, #3508)', async () => {
      const sakId = await opprettKjernesak(o);
      const forhold = await send(sakId, { expected_version: 1, kommando: PAABEROPELSE });
      expect(forhold.status, JSON.stringify(forhold.kropp)).toBe(201);
      const { rawJSON } = JSON as unknown as { rawJSON(tekst: string): unknown };
      const krav = (beloep: string) => {
        const [post] = VEDERLAGSKRAV.innhold.kravposter;
        const kravposter = [{ ...post, beloep: Number(beloep) }];
        return { ...VEDERLAGSKRAV, innhold: { ...VEDERLAGSKRAV.innhold, kravposter } };
      };
      /** Kommandoen med brevteksten for tallet slik det leses, og tallet slik det er skrevet. */
      const sendBeloep = async (versjon: number, beloep: string) => {
        const kropp = (await laas(sakId, {
          expected_version: versjon,
          kommando: krav(beloep),
        })) as unknown as { kommando: ReturnType<typeof krav> };
        const [post] = kropp.kommando.innhold.kravposter;
        (post as { beloep: unknown }).beloep = rawJSON(beloep);
        return sendSom(sakId, kropp);
      };
      for (const beloep of ['100.000000000000001', '99999999999999.999']) {
        const svar = await sendBeloep(2, beloep);
        expect(svar.status, beloep).toBe(400);
        expect(svar.kropp.message).toBe('Kroppen har et tall som ikke kan leses nøyaktig.');
      }
      expect(await journalen(sakId)).toHaveLength(2);
      expect(await oppdragene(sakId)).toHaveLength(1);
      const godtatt = await sendBeloep(2, '100.40');
      expect(godtatt.status, JSON.stringify(godtatt.kropp)).toBe(201);
    });

    it('en dypt nestet kropp gir 401 uten sesjon og 400 med, ikke 500', async () => {
      const sakId = await opprettKjernesak(o);
      const dybde = 200_000;
      const kropp = `{"expected_version":1,"kommando":${'['.repeat(dybde)}${']'.repeat(dybde)}}`;
      const sti = `${server.url}/api/kjerne/saker/${sakId}/kommandoer`;
      const hoder = (med: boolean): Record<string, string> => ({
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/json',
        ...(med ? { Cookie: `__Host-koe_session=${o.te.token}`, 'X-CSRF-Token': o.te.csrf } : {}),
      });
      const uten = await fetch(sti, { method: 'POST', headers: hoder(false), body: kropp });
      expect(uten.status).toBe(401);
      const med = await fetch(sti, { method: 'POST', headers: hoder(true), body: kropp });
      expect(med.status).toBe(400);
      expect((await med.json()).message).toBe('Kroppen er for dypt nestet.');
      expect(await journalen(sakId)).toHaveLength(1);
    });

    it('en kommando kjernen avviser, skriver ingenting', async () => {
      const sakId = await opprettKjernesak(o);
      const svar = await send(sakId, { expected_version: 1, kommando: PAABEROPELSE }, o.bh);
      expect(svar.status).toBe(400);
      expect(svar.kropp.error).toBe('REGELBRUDD');
      expect(await journalen(sakId)).toHaveLength(1);
      expect(await oppdragene(sakId)).toEqual([]);
    });

    it('en annen versjon enn journalens gir versjonskonflikt og skriver ingenting', async () => {
      const sakId = await opprettKjernesak(o);
      for (const forventet of [0, 2]) {
        const svar = await send(sakId, { expected_version: forventet, kommando: PAABEROPELSE });
        expect(svar.status).toBe(409);
        expect(svar.kropp).toMatchObject({ error: 'VERSJONSKONFLIKT', current_version: 1 });
      }
      expect(await journalen(sakId)).toHaveLength(1);
      expect(await oppdragene(sakId)).toEqual([]);
    });

    it('to samtidige kommandoer på samme versjon gir ett brev og ett oppdrag', async () => {
      const sakId = await opprettKjernesak(o);
      const svar = await Promise.all([
        send(sakId, { expected_version: 1, kommando: PAABEROPELSE }),
        send(sakId, { expected_version: 1, kommando: PAABEROPELSE }),
      ]);
      expect(svar.map((s) => s.status).sort()).toEqual([201, 409]);
      expect(await journalen(sakId)).toHaveLength(2);
      expect(await oppdragene(sakId)).toHaveLength(1);
    });

    it('en sak TS-kjernen ikke har skrevet, finnes ikke for lesingen eller en kommando (#705, #716 punkt 1)', async () => {
      const sakId = await opprettKjernesak(o, o.prosjekt, null);
      const lest = await kall(server.url, `/api/kjerne/saker/${sakId}`, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
      });
      expect(lest.status).toBe(404);
      const svar = await send(sakId, {
        expected_version: 1,
        kommando: { ...PAABEROPELSE, brevtekst: [] },
      });
      expect(svar.status).toBe(404);
      expect(svar.kropp.error).toBe('SAK_FINNES_IKKE');
      // Kontrollsak: samme kommando i en sak kjernen har skrevet, går gjennom.
      const kjernesak = await opprettKjernesak(o);
      expect((await send(kjernesak, { expected_version: 1, kommando: PAABEROPELSE })).status).toBe(
        201
      );
    });

    it('sakens topic i Catenda fryses i oppdraget når saken har en (LV-U1)', async () => {
      const sakId = await opprettKjernesak(o);
      const [board, topic] = [randomUUID(), randomUUID()];
      await settTopic(sakId, board, topic);
      expect((await send(sakId, { expected_version: 1, kommando: PAABEROPELSE })).status).toBe(201);
      const [x] = await oppdragene(sakId);
      expect(x.innhold.maal).toMatchObject({ board_id: board, topic_id: topic });
      // Kontrollsak: en sak uten topic fryser topic lik null, som i PG-stien.
      const utenTopic = await opprettKjernesak(o);
      expect((await send(utenTopic, { expected_version: 1, kommando: PAABEROPELSE })).status).toBe(
        201
      );
      expect((await oppdragene(utenTopic))[0].innhold.maal).toMatchObject({
        board_id: null,
        topic_id: null,
      });
    });

    it('sjekksummen er uavhengig av rekkefølgen på nøklene', () => {
      expect(kanonisk({ b: 1, a: [{ d: null, c: 'x' }] })).toBe('{"a":[{"c":"x","d":null}],"b":1}');
      expect(sjekksum({ a: 1, b: 2 })).toBe(sjekksum({ b: 2, a: 1 }));
    });
  }
);

describe.skipIf(!SQLSERVER_TILKOBLING)('koblingen slås av under skrivingen (#739 punkt 1)', () => {
  let o: Oppsett;
  // Når koblingen slås av, blir øktene tilbakekalt, så hvert tilfelle har sitt eget oppsett.
  beforeEach(async () => {
    o = await lagOppsett();
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    if (o) await rydd(o);
  });

  /**
   * Serveren der eieren slår av koblingen når kontraktsrollen har lest lista over teamene, etter
   * prosjekttilgangen. DL-U10 gjør medlemskapene inaktive i samme transaksjon, og eieren
   * setter dem aktive igjen: slik ser en skrivetransaksjon basen når koblingen slås av
   * etter at den har lest saken og før den leser leveringsmålet.
   */
  async function kommandoMedKobling(aktiv: boolean, sakId: string, kommando: object) {
    let slaaAv = false;
    const datalag = medRundt(
      o.datalag.kjoeretid.pool,
      'koe_api.teamtilhoerighet',
      async (kjoer) => {
        const svar = await kjoer();
        if (slaaAv)
          await o.datalag.base.pool
            .request()
            .input('p', sql.NVarChar(100), o.prosjekt.id)
            .input('a', sql.Bit, aktiv).query(`
              UPDATE koe.catenda_project_configs SET is_active = @a WHERE internal_project_id = @p;
              UPDATE koe.app_project_memberships SET active = 1, deactivated_at = NULL
               WHERE project_id = @p;`);
        return svar;
      }
    );
    const server = await startServer(o, { datalag });
    // Lista er hentet når kommandoen kommer, så den leses bare én gang.
    await kall(server.url, `/api/kjerne/saker/${sakId}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    slaaAv = true;
    try {
      return await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        // Brevteksten er ikke den kjernen lager, så kommandoen avvises om den når kjernen.
        kropp: {
          expected_version: 1,
          kommando_id: randomUUID(),
          kommando: { ...kommando, brevtekst: [] },
        },
      });
    } finally {
      await server.stopp();
    }
  }

  // Arbeidsvalget 08.12 i #2765: et prosjekt uten aktiv kobling er ikke aktivt. Et brev som kan
  // endre dagene, tar låsen på godkjenningene før saken leses, og låsen gis ikke i et slikt
  // prosjekt (#3635). For de andre brevene skjuler lesefilteret saken før leveringsmålet leses.
  it.each([
    {
      navn: 'avvises en påberopelse fordi låsen på godkjenningene ikke gis uten tilgang til prosjektet',
      kommando: PAABEROPELSE,
      status: 403,
      error: 'FORBIDDEN',
    },
    {
      navn: 'finner et innlegg, som ikke tar låsen, ikke saken',
      kommando: INNLEGGET,
      status: 404,
      error: 'SAK_FINNES_IKKE',
    },
  ])('når koblingen slås av under skrivingen, $navn, og ingenting skrives', async (tilfelle) => {
    const sakId = await opprettKjernesak(o);
    // Kontrollsak: med koblingen på når kommandoen kjernen, som avviser den.
    const kontroll = await kommandoMedKobling(true, sakId, tilfelle.kommando);
    expect(kontroll.status).toBe(400);
    const svar = await kommandoMedKobling(false, sakId, tilfelle.kommando);
    expect(svar.status).toBe(tilfelle.status);
    expect(svar.kropp.error).toBe(tilfelle.error);
    await o.datalag.base.pool.request().input('p', sql.NVarChar(100), o.prosjekt.id).query(`
      UPDATE koe.catenda_project_configs SET is_active = 1 WHERE internal_project_id = @p;
      UPDATE koe.app_project_memberships SET active = 1, deactivated_at = NULL WHERE project_id = @p;`);
    const lest = await lesSaken(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      sakId
    );
    expect(lest.journal).toHaveLength(1);
    expect(lest.oppdrag).toEqual([]);
  });
});
