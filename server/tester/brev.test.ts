/**
 * Nedlastingen av et sendt brev som PDF (#1054) mot testbasen. Krever
 * `KOE_SQLSERVER_TILKOBLING`. Tilgangen for hver inngang (sesjon, prosjekt, saken i et
 * annet prosjekt, kontraktsrollen) prøves i `register.test.ts`.
 *
 * Kildene: bare et sendt brev kan lastes ned (oppdragsgiver 20.10, #1054), PDF-en
 * gjengir den låste brevteksten tro (LV-U2), og et registrert brev har ikke noe
 * dokument fra appen (LV-U11).
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gjengirTro } from '../../kjerne/frosset/brevtekst.ts';
import type { Avsnitt } from '../../kjerne/typer.ts';
import { lesBrevPdf } from '../brevpdf.ts';
import { lesSaken } from '../lager.ts';
import { sql } from '../datalag.ts';
import { dokumentnavn } from '../levering.ts';
import {
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  sendKommando,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
  lastOppVedlegg,
} from './testbase.ts';
import { tapSvaretNaarLagret } from './forbindelse.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon } from './sqlserver_migrert.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)('nedlasting av et sendt brev som PDF', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  let sak: string;

  beforeAll(async () => {
    o = await lagOppsett();
    o.teammedlemmer[o.prosjekt.bhTeam]!.push(o.utenTeam.subjekt);
    server = await startServer(o);
    sak = await opprettKjernesak(o);
    const krav = await sendKommando(server.url, o, sak, { versjon: 1 });
    if (krav.status !== 201) throw new Error(`Kravet ble avvist: ${JSON.stringify(krav.kropp)}`);
    // Et registrert varsel må vise til dokumentasjonen av brevet som ble sendt utenfor appen.
    const opplastet = await lastOppVedlegg(server.url, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      sakId: sak,
      innhold: Buffer.from('%PDF-1.7\nVarselet\n'),
      filnavn: 'varsel.pdf',
    });
    if (opplastet.status !== 201) throw new Error(`Vedlegget ble avvist: ${opplastet.status}`);
    const vedleggId = (opplastet.kropp as { vedlegg: { vedlegg_id: string } }).vedlegg.vedlegg_id;
    const varsel = await kall(server.url, `/api/kjerne/saker/${sak}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: 2,
        kommando_id: randomUUID(),
        kommando: {
          type: 'varsel',
          varsler: [{ hjemmel: '33.4' }],
          sendt: '2026-10-01',
          korrespondansetype: 'brev' as const,
          sendemaate: 'post' as const,
          beskrivelse: 'Brevet ble sendt utenfor løsningen.',
          dokumentasjon: [vedleggId],
        },
      },
    });
    if (varsel.status !== 201)
      throw new Error(`Varselet ble avvist: ${JSON.stringify(varsel.kropp)}`);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const lest = () =>
    lesSaken(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      sak
    );
  const lastNed = async (bruker: Testbruker, eventId: string, sakId = sak) => {
    const svar = await fetch(`${server.url}/api/kjerne/saker/${sakId}/brev/${eventId}`, {
      headers: { Cookie: `__Host-koe_session=${bruker.token}`, 'X-Project-ID': o.prosjekt.id },
    });
    const pdf = svar.headers.get('content-type') === 'application/pdf';
    return {
      status: svar.status,
      kropp: pdf ? Buffer.from(await svar.arrayBuffer()) : await svar.json(),
      hoder: Object.fromEntries(svar.headers),
    };
  };

  it('TE og BH laster ned det sendte kravet som PDF med den låste brevteksten og navnet fra Catenda', async () => {
    const { journal, oppdrag } = await lest();
    const kravet = journal[1]!;
    const o1 = oppdrag.find((x) => x.event_id === kravet.event_id)!;
    const brevtekst = (kravet.data as { brevtekst: Avsnitt[] }).brevtekst;
    for (const bruker of [o.te, o.bh]) {
      const svar = await lastNed(bruker, kravet.event_id);
      expect(svar.status).toBe(200);
      expect(svar.hoder).toMatchObject({
        'content-type': 'application/pdf',
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store',
      });
      const navn = dokumentnavn(o1.innhold, o1.dokumentnoekkel);
      expect(svar.hoder['content-disposition']).toBe(
        `attachment; filename="${navn}"; filename*=UTF-8''${navn}`
      );
      const pdf = new Uint8Array(svar.kropp as Buffer);
      expect(gjengirTro(lesBrevPdf(pdf), brevtekst)).toBe(true);
    }
  });

  it('lagrer lesing per person uten å flytte journalversjonen (#2561)', async () => {
    const { journal } = await lest();
    const krav = journal[1]!;
    const sti = `/api/kjerne/saker/${sak}`;
    const prosjektId = o.prosjekt.id;
    const les = (bruker: Testbruker) => kall(server.url, sti, { bruker, prosjektId });
    const merk = (bruker: Testbruker, brevId: string, kropp: unknown = {}) =>
      kall(server.url, `${sti}/brev/${brevId}/lest`, { bruker, prosjektId, kropp });

    expect((await les(o.bh)).kropp.leste_brev).toEqual([]);
    expect((await merk(o.bh, krav.event_id, { aktor_id: o.utenTeam.id })).status).toBe(400);
    expect((await merk(o.bh, journal[0]!.event_id)).status).toBe(404);
    const samtidige = await Promise.all([merk(o.bh, krav.event_id), merk(o.bh, krav.event_id)]);
    expect(samtidige.map((s) => s.status)).toEqual([200, 200]);
    expect((await les(o.bh)).kropp).toMatchObject({
      leste_brev: [krav.event_id],
      versjon: journal.at(-1)!.versjon,
    });
    expect((await les(o.utenTeam)).kropp.leste_brev).toEqual([]);
    expect((await merk(o.te, krav.event_id)).status).toBe(200);
    expect((await les(o.te)).kropp.leste_brev).toEqual([]);
  });

  // Kilde: de forventede resultatene 1 og 2 i #3389.
  it('går svaret på COMMIT tapt når lesingen er lagret, svarer serveren at den er lagret (#3389)', async () => {
    const krav = (await lest()).journal[1]!.event_id;
    const { pool } = o.datalag.kjoeretid;
    const somLeseren = { aktor: o.utenTeam.id, prosjekt: o.prosjekt.id, side: 'BH', team: null };
    const antall = () =>
      iTransaksjon(
        o.datalag.base.pool,
        somLeseren,
        async (r) =>
          (
            await r()
              .input('id', krav)
              .query('SELECT 1 AS n FROM koe.brevlesing WHERE event_id = @id')
          ).recordset.length
      );
    expect(await antall()).toBe(0);
    const tapt = tapSvaretNaarLagret(pool, async () => (await antall()) > 0);
    const svar = await kall(server.url, `/api/kjerne/saker/${sak}/brev/${krav}/lest`, {
      bruker: o.utenTeam,
      prosjektId: o.prosjekt.id,
      kropp: {},
    });
    expect(tapt()).toBe(true);
    expect([svar.status, svar.kropp]).toEqual([200, { success: true }]);
    expect(await antall()).toBe(1);
  });

  it('et registrert brev er sendt utenfor appen og gir 409 uten PDF', async () => {
    const { journal } = await lest();
    const svar = await lastNed(o.te, journal[2]!.event_id);
    expect(svar.status).toBe(409);
    expect((svar.kropp as { error: string }).error).toBe('BREV_SENDT_UTENFOR_APPEN');
  });

  it('en hendelse som ikke er et brev i saken, gir 404: sak_opprettet, en ukjent ID og et brev i en annen sak', async () => {
    const { journal } = await lest();
    const annenSak = await opprettKjernesak(o);
    const forsok = [
      { eventId: journal[0]!.event_id, sakId: sak },
      { eventId: randomUUID(), sakId: sak },
      { eventId: journal[1]!.event_id, sakId: annenSak },
    ];
    for (const { eventId, sakId } of forsok) {
      const svar = await lastNed(o.te, eventId, sakId);
      expect(svar.status, JSON.stringify({ eventId, sakId })).toBe(404);
      expect((svar.kropp as { error: string }).error).toBe('BREV_FINNES_IKKE');
    }
  });

  it('et brev i en sak i et annet prosjekt gir 403 før PDF-en lages', async () => {
    const utenfor = await opprettKjernesak(o, o.annetProsjekt);
    const svar = await lastNed(o.te, randomUUID(), utenfor);
    expect(svar.status).toBe(403);
    expect((svar.kropp as { error: string }).error).toBe('FORBIDDEN');
  });

  // Kilde: MM-U50 og arbeidsvalget 08.12 i #2765: det sendte brevet er PDF-en som ble lastet
  // opp til Catenda. Den lagrede PDF-en her er en annen enn den serveren ville laget, så
  // svaret viser hvilken av dem nedlastingen gir. Siste test i fila, fordi PDF-en blir stående.
  it('når PDF-en er lagret for leveringen, gir nedlastingen den lagrede og lager ingen ny', async () => {
    const { journal, oppdrag } = await lest();
    const kravet = oppdrag.find((x) => x.event_id === journal[1]!.event_id)!;
    const foer = await lastNed(o.te, kravet.event_id);
    const lagret = Buffer.from('%PDF-1.7\nPDF-en som ble lastet opp til Catenda\n');
    expect(Buffer.compare(foer.kropp as Buffer, lagret), 'kontrollsak: før lagringen').not.toBe(0);
    await o.datalag.base.pool
      .request()
      .input('oppdrag', sql.UniqueIdentifier, kravet.id)
      .input('prosjekt', sql.NVarChar(100), o.prosjekt.id)
      .input('pdf', sql.VarBinary(sql.MAX), lagret)
      .input('forsoek', sql.UniqueIdentifier, randomUUID()).query(`
        BEGIN TRANSACTION;
        GRANT INSERT ON koe.brevdokument TO koe_jobbkjoerer;
        EXECUTE AS USER = 'koe_jobbkjoerer';
        BEGIN TRY
          INSERT koe.brevdokument (leveringsoppdrag_id, prosjekt_id, pdf, pdf_sha256, forsoek_id)
          VALUES (@oppdrag, @prosjekt, @pdf,
                  LOWER(CONVERT(nvarchar(64), HASHBYTES('SHA2_256', @pdf), 2)), @forsoek);
        END TRY
        BEGIN CATCH IF XACT_STATE() <> 0 ROLLBACK; REVERT; THROW; END CATCH;
        REVERT;
        REVOKE INSERT ON koe.brevdokument FROM koe_jobbkjoerer;
        COMMIT;`);
    for (const bruker of [o.te, o.bh]) {
      const svar = await lastNed(bruker, kravet.event_id);
      expect(svar.status).toBe(200);
      expect(Buffer.compare(svar.kropp as Buffer, lagret)).toBe(0);
      expect(svar.hoder['content-disposition']).toContain(
        dokumentnavn(kravet.innhold, kravet.dokumentnoekkel)
      );
    }
  });
});
