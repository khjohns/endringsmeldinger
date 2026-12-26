/**
 * Godkjenningen av byggherrens svar over HTTP, med to innlogginger mot testbasen (GFK-U34, del A av
 * #818): fra svaret legges fram til totalentreprenøren har brevet.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { blankettrammeI } from '../../kjerne/format/leser.ts';
import { forhaandsvis, forhaandsvistBrev, utledJournal } from '../../kjerne/kommandoer/skriving.ts';
import { FORHOLDSPUNKTET } from '../../kjerne/spor/forhold/tekst.ts';
import type { Godkjenning, Journalrad } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../autorisasjon.ts';
import { lesNesteSakskode } from '../kommandoer.ts';
import { lesSaken } from '../lager.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import {
  glemTeamlista,
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  sendKommando,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)('godkjenningen av byggherrens svar', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  /** Et medlem til i byggherrens team, som godkjenner svarene. */
  let godkjenner: Testbruker;

  beforeAll(async () => {
    o = await lagOppsett();
    godkjenner = o.utenTeam;
    o.teammedlemmer[o.prosjekt.bhTeam]!.push(godkjenner.subjekt);
    server = await startServer(o);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const send = (bruker: Testbruker, sti: string, kropp?: unknown) =>
    kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id, kropp });
  const kontekst = (bruker: Testbruker) => ({
    aktor: bruker.id,
    prosjekt: o.prosjekt.id,
    side: 'BH' as const,
    team: catendaId(o.prosjekt.bhTeam)!,
  });
  const journalen = async (sakId: string) =>
    (await lesSaken(o.datalag.kjoeretid.pool, kontekst(o.bh), sakId)).journal;

  /** Brevet klienten til `bruker` lager av kommandoen, med feltene kjernen sammenligner (MM-U58). */
  async function sett(
    bruker: Testbruker,
    sakId: string,
    kommando: Record<string, unknown>,
    godkjenning?: { utarbeidetAv: Godkjenning['utarbeidetAv']; stilling: string | null }
  ) {
    const pool = o.datalag.kjoeretid.pool;
    const { kode, loepenummer, klokkaIBasen, ...g } = await lesNesteSakskode(
      pool,
      kontekst(bruker),
      sakId,
      null
    );
    const vist = forhaandsvis(
      kommando,
      {
        sakId,
        aktoerId: bruker.id,
        part: 'BH',
        teamId: null,
        sakskode: { kode, loepenummer },
        kontraktsforkortelse: g.kontraktsforkortelse,
        brevhode: g.brevhode,
        kontraktsfrister: [],
        tidspunkt: () => new Date(klokkaIBasen),
        nyId: randomUUID,
        ...(godkjenning
          ? {
              godkjenning: {
                utarbeidetAv: godkjenning.utarbeidetAv,
                godkjentAv: { navn: g.brevhode.avsender.navn, stilling: godkjenning.stilling },
              },
            }
          : {}),
      },
      await journalen(sakId),
      KJERNE
    );
    if (!vist.godtatt) expect.fail(JSON.stringify(vist.avvisning));
    return forhaandsvistBrev(vist.hendelser[0]!)!;
  }

  /** En sak der totalentreprenøren har påberopt forholdet, og byggherrens avslag, ikke sendt. */
  async function medAvslaget() {
    const sakId = await opprettKjernesak(o);
    const sendt = await sendKommando(server.url, o, sakId, { versjon: 1 });
    expect(sendt.status).toBe(201);
    const u = utledJournal(await journalen(sakId), KJERNE);
    const kommando = {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: u.spor.forhold.gjeldendeKrav!.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
          resultat: {},
          utdypninger: { [FORHOLDSPUNKTET]: 'Pålegget var ikke en endring.' },
        },
      ],
    };
    return { sakId, kommando };
  }

  async function leggFram(tillegg: Record<string, unknown> = {}) {
    const { sakId, kommando } = await medAvslaget();
    const pakkeId = randomUUID();
    const svar = await send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger`, {
      expected_version: 2,
      kommando_id: pakkeId,
      kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
      godkjenner_id: godkjenner.id,
      kommentar: 'Tegningen viser arbeidet.',
      stilling: 'Prosjektleder',
      ...tillegg,
    });
    return { sakId, pakkeId, svar, sti: `/api/kjerne/saker/${sakId}/godkjenninger/${pakkeId}` };
  }

  /** Godkjenningen slik klienten sender den: brevet godkjenneren ser, og fullmakten hen bekrefter. */
  async function godkjenningen(
    { sakId, sti }: { sakId: string; sti: string },
    tillegg: Record<string, unknown> = {}
  ) {
    const lest = await send(godkjenner, sti);
    const g = lest.kropp.godkjenning as {
      kommando: Record<string, unknown>;
      utarbeidet_av: Godkjenning['utarbeidetAv'];
    };
    const stilling = 'Seksjonsleder';
    return {
      kommando_id: randomUUID(),
      brev: await sett(godkjenner, sakId, g.kommando, { utarbeidetAv: g.utarbeidet_av, stilling }),
      fullmakt: { art: 'beloep', beloep: 0 },
      stilling,
      ...tillegg,
    };
  }

  it('godkjenneren godkjenner avslaget, og totalentreprenøren har brevet med begge underskriverne (GFK-U34, GFK-U7)', async () => {
    const lagt = await leggFram();
    expect(lagt.svar).toMatchObject({ status: 201, kropp: { pakke_id: lagt.pakkeId } });
    expect(await journalen(lagt.sakId)).toHaveLength(2);

    const koen = await send(godkjenner, '/api/godkjenninger');
    expect(koen.kropp.godkjenninger).toContainEqual(
      expect.objectContaining({ pakke_id: lagt.pakkeId, sakstittel: 'Skiva', beloep: 0 })
    );
    const vist = await send(godkjenner, lagt.sti);
    expect(vist.kropp).toMatchObject({
      status: 'aapen',
      godkjenning: {
        venter_paa_deg: true,
        saken_er_endret: false,
        kommentar: 'Tegningen viser arbeidet.',
        verdi: { beloep: 0 },
      },
    });

    const kropp = await godkjenningen(lagt);
    const godkjent = await send(godkjenner, `${lagt.sti}/godkjenn`, kropp);
    expect(godkjent).toMatchObject({ status: 201 });
    const rad = (await journalen(lagt.sakId)).at(-1) as Journalrad;
    expect(rad).toMatchObject({ event_id: godkjent.kropp.event_id, aktor_id: godkjenner.id });
    const underskrift = blankettrammeI(rad)!.underskrift;
    expect(underskrift.navn.map((n) => [n.etikett, n.stilling])).toEqual([
      ['Utarbeidet av', 'Prosjektleder'],
      ['Godkjent av', 'Seksjonsleder'],
    ]);
    expect(underskrift.bekreftelse).toBe('Dokumentet er elektronisk godkjent.');
    const hosTe = await send(o.te, `/api/kjerne/saker/${lagt.sakId}`);
    expect(hosTe.kropp.journal).toHaveLength(3);
    // Et nytt likt forsøk får det samme brevet.
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).kropp.event_id).toBe(
      rad.event_id
    );
  });

  it('uten den bekreftede fullmakten verdien krever, sendes ingenting (GFK-U34 punkt 4)', async () => {
    const lagt = await leggFram();
    const { fullmakt: _, ...uten } = await godkjenningen(lagt);
    for (const [fullmakt, kode] of [
      [undefined, 'FULLMAKT_IKKE_BEKREFTET'],
      [{ art: 'ubegrenset' }, 'FULLMAKTEN_ER_ENDRET'],
      [{ art: 'beloep', beloep: 1000 }, 'FULLMAKTEN_ER_ENDRET'],
    ] as const)
      expect(
        (await send(godkjenner, `${lagt.sti}/godkjenn`, { ...uten, fullmakt })).kropp.error
      ).toBe(kode);
    expect(await journalen(lagt.sakId)).toHaveLength(2);
    const riktig = { ...uten, fullmakt: { art: 'beloep', beloep: 0 } };
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, riktig)).status).toBe(201);
  });

  it('saksbehandleren kan ikke velge seg selv eller en hos totalentreprenøren, og ikke godkjenne selv (GFK-U34 punkt 1 og 3)', async () => {
    expect((await leggFram({ godkjenner_id: o.bh.id })).svar.status).toBe(400);
    expect((await leggFram({ godkjenner_id: o.te.id })).svar.kropp.error).toBe(
      'GODKJENNER_IKKE_I_TEAM'
    );
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    expect((await send(o.bh, `${lagt.sti}/godkjenn`, kropp)).status).toBe(403);
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(201);
  });

  it('en godkjenner som er tatt ut av byggherrens team, kan verken godkjenne eller returnere (GFK-U34 punkt 3, DL-U17)', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    const teamet = o.teammedlemmer[o.prosjekt.bhTeam]!;
    o.teammedlemmer[o.prosjekt.bhTeam] = teamet.filter((s) => s !== godkjenner.subjekt);
    await glemTeamlista(o);
    try {
      expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(403);
      expect((await send(godkjenner, `${lagt.sti}/returner`, { grunn: 'fullmakt' })).status).toBe(
        403
      );
    } finally {
      o.teammedlemmer[o.prosjekt.bhTeam] = teamet;
      await glemTeamlista(o);
    }
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(201);
  });

  it('godkjenneren returnerer med en kommentar, og svaret er ikke sendt og kan legges fram på nytt', async () => {
    const lagt = await leggFram();
    const returner = (kropp: unknown) => send(godkjenner, `${lagt.sti}/returner`, kropp);
    expect((await returner({ grunn: 'endres' })).status).toBe(400);
    expect((await returner({ grunn: 'endres', kommentar: 'Vis til tegningen.' })).status).toBe(200);
    expect(await journalen(lagt.sakId)).toHaveLength(2);
    const { kropp } = await send(o.bh, `/api/kjerne/saker/${lagt.sakId}/godkjenninger`);
    expect(kropp.godkjenninger).toMatchObject([
      { handling: { handling: 'returnert', grunn: 'endres', kommentar: 'Vis til tegningen.' } },
    ]);
  });

  it('teamet trekker svaret mens det venter, og da kan det ikke godkjennes', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    expect((await send(o.bh, `${lagt.sti}/trekk`, {})).status).toBe(200);
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(409);
    expect(await journalen(lagt.sakId)).toHaveLength(2);
  });

  it('er saken endret etter at svaret ble lagt fram, sendes det ikke (GFK-U7)', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    expect(
      (
        await sendKommando(server.url, o, lagt.sakId, {
          versjon: 2,
          kommando: { type: 'trekk', spor: 'forhold' },
        })
      ).status
    ).toBe(201);
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).kropp.error).toBe(
      'SAKEN_ER_ENDRET'
    );
    expect(await journalen(lagt.sakId)).toHaveLength(3);
  });

  it('totalentreprenøren får samme svar enten et svar venter eller ikke (D-18 i BF-56)', async () => {
    const lagt = await leggFram();
    const { sakId } = await medAvslaget();
    const lister = await Promise.all(
      [lagt.sakId, sakId].map((s) => send(o.te, `/api/kjerne/saker/${s}/godkjenninger`))
    );
    expect(lister[0]).toEqual(lister[1]);
    expect(lister[0]!.status).toBe(403);
  });
});
