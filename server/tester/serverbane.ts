/**
 * Baner som sender stegene i et forløp til den ekte serveren mot testbasen: hvert steg går som
 * kommando over HTTP fra parten som handler, med innlogget sesjon og CSRF-token, og byggherrens
 * svar går gjennom godkjenningen (GFK-U34). Brukes sammen med kjøreren i
 * `kjerne/tester/kjoerer.ts`. Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { vedleggI, type Kommando } from '../../kjerne/kommandoer/kommando.ts';
import type { Bane } from '../../kjerne/tester/bane.ts';
import { FRISTTABELLEN } from '../../kjerne/tester/kjoerer.ts';
import type { Brevhode, Journalrad, Part, Sakskode, Vedlegg } from '../../kjerne/typer.ts';
import { lesSaken } from '../lager.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  godkjenningskroppen,
  kall,
  leggFramSvaret,
  startServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';

/** Stillingen til godkjenneren i brevene. */
export const STILLINGEN = 'Seksjonsleder';
export const SAKSTITTEL = 'Målmodellen';

export type Serverbane = Bane & { kjoererensId: Map<string, string> };
export type Serverbaner = Awaited<ReturnType<typeof startServerbaner>>;

/** Oppsettet og serveren, med fristtabellen kjøreren viser til og en godkjenner i byggherrens team. */
export async function startServerbaner(o: Oppsett) {
  // Fristene i `FRISTTABELLEN` i `kjerne/tester/kjoerer.ts`, som forløpene viser til.
  await iTransaksjon(o.datalag.base.pool, null, async (r) => {
    for (const [frist_id, nummer, navn] of [
      [1, '2', 'Overtakelse'],
      [2, '3', 'Mekanisk ferdigstillelse'],
    ] as const)
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id,
        nummer,
        navn,
        dato: '2027-06-30',
        fristtype: 'overtakelsesfrist',
        dagmulktbelagt: false,
      });
  });
  /** Et medlem til i byggherrens team, som godkjenner svarene (GFK-U34). */
  const godkjenner = o.utenTeam;
  o.teammedlemmer[o.prosjekt.bhTeam]!.push(godkjenner.subjekt);
  const server = await startServer(o);

  const brukerFor = (part: Part): Testbruker => (part === 'BH' ? o.bh : o.te);

  /** Journalen i basen, lest som TE under radsikkerheten, med alle feltene kjernen leser. */
  const lesJournalen = async (sakId: string): Promise<Journalrad[]> =>
    (
      await lesSaken(
        o.datalag.kjoeretid.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
        sakId
      )
    ).journal;

  /** Vedlegget med ID-en kjøreren ga det, i filnavnet og innholdet, og ID-en serveren ga. */
  async function lastOpp(bruker: Testbruker, sakId: string, id: string): Promise<string> {
    const svar = await fetch(`${server.url}/api/kjerne/saker/${sakId}/vedlegg`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${bruker.token}`,
        'X-CSRF-Token': bruker.csrf,
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/octet-stream',
        'X-Filnavn': encodeURIComponent(`${id}.pdf`),
      },
      body: new TextEncoder().encode(`%PDF-1.4\n% ${id}\n%%EOF\n`),
    });
    const kropp = (await svar.json()) as { vedlegg?: { vedlegg_id: string } };
    if (svar.status !== 201)
      throw new Error(`Vedlegget ble ikke lastet opp: ${svar.status} ${JSON.stringify(kropp)}`);
    return kropp.vedlegg!.vedlegg_id;
  }

  /**
   * Kommandoen med vedleggene lastet opp først. Serveren krever at de finnes i saken, så
   * ID-ene kjøreren ga dem, byttes med ID-ene serveren ga, og `kjoererensId` får paret.
   */
  async function medVedleggene(
    bruker: Testbruker,
    sakId: string,
    k: Kommando,
    kjoererensId: Map<string, string>
  ) {
    let tekst = JSON.stringify(k);
    for (const id of vedleggI(k)) {
      const fraServeren = await lastOpp(bruker, sakId, id.toLowerCase());
      kjoererensId.set(fraServeren, id.toLowerCase());
      tekst = tekst.replaceAll(JSON.stringify(id), JSON.stringify(fraServeren));
    }
    return JSON.parse(tekst) as Kommando;
  }

  async function sakskoden(sakId: string, bruker: Testbruker) {
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/sakskode`, {
      bruker,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return svar.kropp as unknown as Sakskode & { brevhode: Brevhode | null };
  }

  /** Kommandoen sendt til saken over HTTP fra parten, med vedleggene alt lastet opp. */
  const send = (sakId: string, kommando: Kommando, part: Part, forventet: number) =>
    kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: brukerFor(part),
      prosjektId: o.prosjekt.id,
      kropp: { expected_version: forventet, kommando_id: randomUUID(), kommando },
    });

  /** Svaret lagt fram av saksbehandleren og godkjent, som når byggherren svarer (GFK-U34). */
  async function sendGjennomGodkjenningen(sakId: string, kommando: Kommando, forventet: number) {
    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: forventet,
      kommando: kommando as unknown as Record<string, unknown>,
      godkjenner,
    });
    if (lagt.svar.status !== 201) return lagt.svar;
    const lest = await kall(server.url, `/api/kjerne/saker/${sakId}/vedlegg`, {
      bruker: godkjenner,
      prosjektId: o.prosjekt.id,
    });
    const vedlegg = new Map((lest.kropp.vedlegg as Vedlegg[]).map((v) => [v.vedlegg_id, v]));
    return kall(server.url, `${lagt.sti}/godkjenn`, {
      bruker: godkjenner,
      prosjektId: o.prosjekt.id,
      kropp: await godkjenningskroppen(server.url, o, godkjenner, lagt, {
        stilling: STILLINGEN,
        fristene: FRISTTABELLEN,
        vedlegg,
      }),
    });
  }

  /** En ny sak opprettet av TE over HTTP, og banen som sender stegene til serveren. */
  async function serverbane(): Promise<Bane & { kjoererensId: Map<string, string> }> {
    const opprettet = await kall(server.url, '/api/kjerne/saker', {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: SAKSTITTEL },
      },
    });
    expect(opprettet.status, JSON.stringify(opprettet.kropp)).toBe(201);
    const sakId = opprettet.kropp.sak_id as string;
    const te = await sakskoden(sakId, o.te);
    const bh = await sakskoden(sakId, o.bh);
    const kjoererensId = new Map<string, string>();
    return {
      sakId,
      kjoererensId,
      sakskode: { kode: te.kode, loepenummer: te.loepenummer },
      brevhode: { TE: te.brevhode, BH: bh.brevhode },
      aktor: (part) => brukerFor(part).id,
      journal: () => lesJournalen(sakId),
      skriv: async () => {
        throw new Error('Banen skriver bare gjennom kommandoene til serveren');
      },
      // Kjøreren lager svaret i gjentaket med begge underskriverne når `maaGodkjennes` sier det,
      // så et svar serveren godtar direkte, gir et annet brev enn gjentaket.
      async kommando(k, part, forventet) {
        const kommando = await medVedleggene(brukerFor(part), sakId, k, kjoererensId);
        let svar = await send(sakId, kommando, part, forventet);
        if (part === 'BH' && svar.kropp.error === 'SVARET_MAA_GODKJENNES')
          svar = await sendGjennomGodkjenningen(sakId, kommando, forventet);
        if (svar.status !== 201)
          throw new Error(
            `Serveren lagret ikke ${kommando.type} fra ${part}: ${svar.status} ${JSON.stringify(svar.kropp)}`
          );
        return (await lesJournalen(sakId)).filter((r) => r.versjon > forventet);
      },
    };
  }

  return { server, godkjenner, brukerFor, medVedleggene, sakskoden, send, serverbane };
}
