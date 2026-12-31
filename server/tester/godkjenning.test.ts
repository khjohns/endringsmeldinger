/**
 * Godkjenningen av byggherrens svar over HTTP, med to innlogginger mot testbasen (GFK-U34, del A av
 * #818): fra svaret legges fram til totalentreprenøren har brevet.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { blankettrammeI } from '../../kjerne/format/leser.ts';
import { varsleneEtterDato } from '../../kjerne/spor/forhold/utledning.ts';
import { forhaandsvis, forhaandsvistBrev, utledJournal } from '../../kjerne/kommandoer/skriving.ts';
import { FORHOLDSPUNKTET } from '../../kjerne/spor/forhold/tekst.ts';
import { innholdIFristen, type Registrertfrist } from '../../kjerne/spor/frist/format.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import { enighetensVirkning } from '../../kjerne/utledning/predikater.ts';
import type { ForhaandsvistBrev } from '../../kjerne/kommandoer/kommando.ts';
import type { Journalrad, Sakskode as Kjernesakskode, Vedlegg } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../autorisasjon.ts';
import { transaksjon, type Foresp, type Kontekst } from '../datalag.ts';
import * as pakker from '../godkjenning.ts';
import { lagPakke, lesPakke, registrerHandling, UgyldigPakke } from '../godkjenning.ts';
import { utstedelse } from '../../kjerne/kommandoer/endringsordre.ts';
import { ENDRINGSORDRE } from '../../kjerne/typer.ts';
import { lesNesteSakskode, kommandosum, skrivHendelse } from '../kommandoer.ts';
import { kjernekontekst, skriveutfall } from '../saker.ts';
import {
  gjoerKontraktenAktiv,
  gjoerKontraktenInaktiv,
  lesKontraktsstatus,
} from '../kontraktsstatus.ts';
import { lesSaken } from '../lager.ts';
import { sha256 } from '../sjekksum.ts';
import { tapSvaretNaarLagret } from './forbindelse.ts';
import { opprettKjoeretid, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  byggherrensBrev,
  catendaFra,
  glemTeamlista,
  godkjenningskroppen,
  kall,
  lagOppsett,
  lastOppVedlegg,
  leggFramSvaret,
  medByttetTeam,
  medLaastTekst,
  opprettKjernesak,
  rydd,
  sendKommando,
  sendMedTekst,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
  PAABEROPELSE,
  varselIDokument,
} from './testbase.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)('godkjenningen av byggherrens svar', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  /** Et medlem til i byggherrens team, som godkjenner svarene. */
  let godkjenner: Testbruker;
  const lista = (sakId: string) => `/api/kjerne/saker/${sakId}/godkjenninger`;
  /** Et team til på byggherrens side, med den eksterne rådgiveren. */
  const raadgiverne = randomUUID();
  const raadgiver: Testbruker = {
    id: randomUUID(),
    subjekt: randomUUID(),
    token: randomUUID(),
    csrf: randomUUID(),
  };

  beforeAll(async () => {
    o = await lagOppsett();
    o.teammedlemmer[raadgiverne] = [raadgiver.subjekt];
    const eier = () => o.datalag.base.pool.request();
    await settInn(eier, 'catenda_contract_teams', {
      internal_project_id: o.prosjekt.id,
      team_id: catendaId(raadgiverne)!,
      contract_role: 'BH',
    });
    await settInn(eier, 'app_users', { id: raadgiver.id, name: 'Rådgiveren' });
    await settInn(eier, 'app_project_memberships', {
      project_id: o.prosjekt.id,
      user_id: raadgiver.id,
      catenda_subject: catendaId(raadgiver.subjekt),
      display_name: 'Rådgiveren',
      role: 'member',
      viewer_override: false,
      active: true,
    });
    await settInn(eier, 'app_sessions', {
      token_hash: sha256(raadgiver.token),
      user_id: raadgiver.id,
      csrf_token: raadgiver.csrf,
      expires_at: { sql: 'DATEADD(hour, 1, SYSUTCDATETIME())' },
      sist_brukt: { sql: 'SYSUTCDATETIME()' },
    });
    godkjenner = o.utenTeam;
    o.teammedlemmer[o.prosjekt.bhTeam]!.push(godkjenner.subjekt);
    server = await startServer(o);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const send = (bruker: Testbruker, sti: string, kropp?: unknown, metode?: string) =>
    kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id, kropp, metode });
  const kontekst = (bruker: Testbruker) => ({
    aktor: bruker.id,
    prosjekt: o.prosjekt.id,
    side: 'BH' as const,
    team: catendaId(o.prosjekt.bhTeam)!,
  });
  const journalen = async (sakId: string) =>
    (await lesSaken(o.datalag.kjoeretid.pool, kontekst(o.bh), sakId)).journal;

  /** Fristene som er registrert for prosjektet. */
  let fristene: Registrertfrist[] = [];

  /** Brevet klienten til `bruker` lager av kommandoen, med feltene kjernen sammenligner (MM-U58). */
  const sett = (bruker: Testbruker, sakId: string, kommando: Record<string, unknown>) =>
    byggherrensBrev(o, bruker, sakId, kommando, { fristene });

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

  async function leggFram(tillegg: Record<string, unknown> = {}, av: Testbruker = o.bh) {
    const { sakId, kommando } = await medAvslaget();
    return leggFramSvaret(server.url, o, sakId, {
      av,
      versjon: 2,
      kommando: { ...kommando, ...(await sett(av, sakId, kommando)) },
      godkjenner,
      tillegg: {
        kommentar: 'Tegningen viser arbeidet.',
        stilling: 'Prosjektleder',
        ...tillegg,
      },
    });
  }

  /** Godkjenningen slik klienten sender den: brevet godkjenneren ser, og fullmakten hen bekrefter. */
  async function godkjenningen(
    lagt: { sakId: string; sti: string },
    tillegg: Record<string, unknown> = {}
  ) {
    const kroppen = await godkjenningskroppen(server.url, o, godkjenner, lagt, {
      stilling: 'Seksjonsleder',
      fristene,
    });
    return { ...kroppen, fullmakt: { art: 'beloep', beloep: 0 }, ...tillegg };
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
        kravendring: null,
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
    const uten = await godkjenningen(lagt, { fullmakt: undefined });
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
    // Siden for saken legger det samme brevet fram for en annen, så kommandoen er uten brevet.
    const [{ kommando }] = kropp.godkjenninger as { kommando: Record<string, unknown> }[];
    expect(kommando.svar).toBeDefined();
    expect(kommando.brevtekst).toBeUndefined();
  });

  it('teamet trekker svaret mens det venter, og da kan det ikke godkjennes', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    expect((await send(o.bh, `${lagt.sti}/trekk`, {})).status).toBe(200);
    expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(409);
    expect(await journalen(lagt.sakId)).toHaveLength(2);
  });

  /** Totalentreprenøren krever `beloep`, eller hever kravet i saken til det. */
  async function teKrever(sakId: string, beloep: number) {
    const { gjeldendeKrav } = utledJournal(await journalen(sakId), KJERNE).spor.vederlag;
    const [tidligere] = gjeldendeKrav ? kravposterI(gjeldendeKrav) : [];
    const post = { beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep };
    await teSender(sakId, {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [tidligere ? { id: tidligere.id, ...post } : post],
      },
      utdypning: 'Arbeidet er utvidet.',
    });
  }
  /** Totalentreprenøren sender et brev, som får sitt eget nummer. */
  async function teSender(
    sakId: string,
    kommando: Record<string, unknown>,
    frister: Registrertfrist[] = []
  ) {
    const svar = await sendMedTekst(server.url, o, sakId, {
      versjon: (await journalen(sakId)).length,
      kommando: await medLaastTekst(o, sakId, kommando, undefined, 'TE', frister),
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
  }
  const teInnlegg = async (sakId: string) =>
    teSender(sakId, {
      type: 'innlegg',
      gjelder: (await journalen(sakId)).at(-1)!.event_id,
      tittel: 'Tegningen',
      utdypning: 'Tegningen viser arbeidet.',
    });
  const pakken = async (av: Testbruker, sti: string) =>
    (await send(av, sti)).kropp.godkjenning as Record<string, unknown> & {
      brev: ForhaandsvistBrev;
      verdi: { beloep: number | null };
    };
  const godkjennDet = (sti: string, kropp: unknown) => send(godkjenner, `${sti}/godkjenn`, kropp);
  const leggesFram = async (sakId: string, kommando: Record<string, unknown>) => {
    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: (await journalen(sakId)).length,
      kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
      godkjenner,
      tillegg: { stilling: 'Prosjektleder' },
    });
    expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
    return lagt;
  };
  /** Byggherren sender en endringsordre som omfatter KOE-sakene i `omfatter`. */
  async function sendesSomOrdre(
    omfatter: string[],
    innhold: Record<string, unknown> = {},
    ny: string = randomUUID()
  ) {
    const pool = o.datalag.kjoeretid.pool;
    const bh = kontekst(o.bh);
    const saker = new Map<string, { journal: Journalrad[]; sakskode: Kjernesakskode }>();
    for (const sakId of omfatter) {
      const { kode, loepenummer } = await lesNesteSakskode(pool, bh, sakId, null);
      saker.set(sakId, { journal: await journalen(sakId), sakskode: { kode, loepenummer } });
    }
    const neste = await lesNesteSakskode(pool, bh, ny, ENDRINGSORDRE);
    const kommando = {
      type: 'utstede_endringsordre',
      sakstittel: 'Flytting av teknisk rom',
      omfatter,
      beskrivelse: 'Teknisk rom flyttes fra plan U1 til plan 2.',
      ...innhold,
    };
    const vist = utstedelse(
      kommando,
      {
        sakId: ny,
        aktoerId: o.bh.id,
        part: 'BH',
        teamId: null,
        sakskode: { kode: neste.kode, loepenummer: neste.loepenummer },
        kontraktsforkortelse: neste.kontraktsforkortelse,
        brevhode: neste.brevhode,
        kontraktsfrister: fristene,
        tidspunkt: () => new Date(),
        nyId: randomUUID,
      },
      saker,
      KJERNE,
      { sendes: false }
    );
    if (!vist.godtatt) throw new Error(vist.avvisning.melding);
    return send(o.bh, '/api/kjerne/endringsordrer', {
      ny_sak_id: ny,
      kommando_id: randomUUID(),
      kommando: { ...kommando, ...forhaandsvistBrev(vist.brev) },
      versjoner: [...saker].map(([sak_id, { journal }]) => ({ sak_id, versjon: journal.length })),
    });
  }
  /** Godkjenneren sender svaret med fullmakten verdien krever. */
  async function sendesAvGodkjenneren(lagt: { sakId: string; sti: string }) {
    const { beloep } = (await pakken(godkjenner, lagt.sti)).verdi;
    const fullmakt = beloep === null ? { art: 'ubegrenset' } : { art: 'beloep', beloep };
    const godkjent = await godkjennDet(lagt.sti, await godkjenningen(lagt, { fullmakt }));
    expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
  }

  /** Byggherrens svar på forholdet med utfallet `resultat`, lagt fram, godkjent og sendt. */
  async function svarerPaaForholdet(
    sakId: string,
    kommando: Awaited<ReturnType<typeof medAvslaget>>['kommando'],
    resultat: string
  ) {
    const [avslag] = kommando.svar;
    const svaret = {
      ...kommando,
      svar: [{ ...avslag!, vurderinger: { ...avslag!.vurderinger, resultat } }],
    };
    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: (await journalen(sakId)).length,
      kommando: { ...svaret, ...(await sett(o.bh, sakId, svaret)) },
      godkjenner,
      tillegg: { stilling: 'Prosjektleder' },
    });
    expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
    await sendesAvGodkjenneren(lagt);
  }

  it('to svar etter hverandre på det samme går begge gjennom godkjenningen, og det siste gjelder (GFK-U34 punkt 1)', async () => {
    const { sakId, kommando } = await medAvslaget();
    await svarerPaaForholdet(sakId, kommando, 'avslaatt');
    const [avslag] = kommando.svar;
    const u = utledJournal(await journalen(sakId), KJERNE);
    const revisjonen = {
      type: 'revisjon',
      erstatter: u.spor.forhold.gjeldendeSvar!.id,
      svar: { ...avslag!, vurderinger: { ...avslag!.vurderinger, resultat: 'godkjent' } },
    };
    const svaret = { ...revisjonen, ...(await sett(o.bh, sakId, revisjonen)) };
    expect(await direkte(o.bh, sakId, 3, svaret)).toMatchObject({
      status: 409,
      kropp: { error: 'SVARET_MAA_GODKJENNES' },
    });
    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: 3,
      kommando: svaret,
      godkjenner,
      tillegg: { stilling: 'Prosjektleder' },
    });
    expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
    expect(await journalen(sakId), 'det andre svaret er ikke sendt').toHaveLength(3);
    await sendesAvGodkjenneren(lagt);
    const { forhold } = utledJournal(await journalen(sakId), KJERNE).spor;
    expect(forhold.svar).toHaveLength(2);
    expect(forhold.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({ art: 'forhold', resultat: 'godkjent' })
    );
  });

  /** Et vedlegg byggherrens saksbehandler har lastet opp, ikke sendt. */
  async function lastOpp(sakId: string): Promise<string> {
    const { status, kropp } = await lastOppVedlegg(server.url, {
      bruker: o.bh,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: Buffer.from('%PDF-1.7\n%%EOF\n'),
      filnavn: 'tegning.pdf',
    });
    expect(status).toBe(201);
    return (kropp.vedlegg as unknown as Vedlegg).vedlegg_id;
  }

  describe('saken får et nytt brev mens svaret venter', () => {
    /** Byggherrens svar på vederlagskravet på 100 000 kr, som godkjenner 60 000 kr, lagt fram. */
    async function medVederlagssvaret({
      bareVederlaget = false,
      iTide,
      forholdet,
    }: {
      bareVederlaget?: boolean;
      iTide?: true | null;
      /** Utfallet i et eget svar på forholdet, som er godkjent og sendt før vederlagssvaret. */
      forholdet?: string;
    } = {}) {
      const { sakId, kommando } = await medAvslaget();
      if (forholdet) await svarerPaaForholdet(sakId, kommando, forholdet);
      await teKrever(sakId, 100_000);
      const u = utledJournal(await journalen(sakId), KJERNE);
      const krav = u.spor.vederlag.gjeldendeKrav!;
      const [avslag] = kommando.svar;
      const svaret = {
        type: 'brev',
        svar: [
          ...(bareVederlaget ? [] : [avslag]),
          {
            spor: 'vederlag',
            gjelder: krav.id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: {
              ...(iTide !== undefined && { hovedkrav_varslet_i_tide: iTide }),
              kravposter: [
                {
                  gjelder: kravposterI(krav)[0]!.id,
                  vurdering: 'delvis',
                  godkjent_beloep: 60_000,
                  aksepterer: true,
                },
              ],
            },
            resultat: { resultat: 'delvis_godkjent', godkjent_beloep: 60_000 },
            utdypninger: {},
          },
        ],
      };
      const lagt = await leggFramSvaret(server.url, o, sakId, {
        versjon: (await journalen(sakId)).length,
        kommando: { ...svaret, ...(await sett(o.bh, sakId, svaret)) },
        godkjenner,
        tillegg: { kommentar: 'Se tegningen.', stilling: 'Prosjektleder' },
      });
      return { ...lagt, avslag: avslag! };
    }

    it.each([true, null, undefined] as const)(
      'ny kunnskapsdato med svar %s om punkt 34.1.2 ved endring (#3631)',
      async (iTide) => {
        const lagt = await medVederlagssvaret({ bareVederlaget: true, iTide });
        const { sakId, sti } = lagt;
        const gammel = await godkjenningen(lagt, { fullmakt: { art: 'beloep', beloep: 60000 } });
        const u = utledJournal(await journalen(sakId), KJERNE);
        await teSender(sakId, {
          type: 'korrigering',
          gjelder: u.spor.forhold.gjeldendeKrav!.id,
          klar_over_forholdet: '2026-01-05',
        });
        const naa = await pakken(godkjenner, sti);
        if (iTide === true) {
          expect(naa.kravendring).toEqual({ spor: 'vederlag', varsel: false, hva: 'ny_dato' });
          for (const kropp of [gammel, await godkjenningen(lagt, { fullmakt: gammel.fullmakt })]) {
            expect(await godkjennDet(sti, kropp)).toMatchObject({
              status: 409,
              kropp: { error: 'KRAVET_ER_ENDRET' },
            });
          }
          expect(await journalen(sakId)).toHaveLength(4);
          expect((await send(o.bh, sti + '/trekk', {})).status).toBe(200);
        } else {
          expect(naa.kravendring).toBeNull();
          await sendesAvGodkjenneren(lagt);
          const sendt = utledJournal(await journalen(sakId), KJERNE).spor.vederlag.gjeldendeSvar!;
          expect(sendt.standpunkter.some((x) => x.art === 'rettidighet')).toBe(false);
        }
      }
    );

    it.each([false, true])(
      'godkjenneren ser henvisningen etter 32.2 (rettet før godkjenning %s, VS-U178, GFK-U43)',
      async (rettes) => {
        const { sakId, kommando } = await medAvslaget();
        const punkt = { avsender: 'BH', art: 'svar', spor: 'forhold' };
        const kopi = {
          ...varselIDokument([await lastOpp(sakId)]),
          sendt: '2026-10-02',
          innhold: [punkt],
        };
        const registrert = await direkte(o.bh, sakId, 2, kopi);
        expect(registrert.status, JSON.stringify(registrert.kropp)).toBe(201);
        const dokument = utledJournal(await journalen(sakId), KJERNE).dokumentene[0]!;
        const element = dokument.innhold[0]!.id;
        const henvisninger = [{ hjemmel: '32.2', hendelse: dokument.id, element }];
        const svar = {
          ...kommando.svar[0]!,
          vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: false },
          henvisninger,
        };
        const lagt = await leggesFram(sakId, { type: 'brev', svar: [svar] });
        const vist = await pakken(godkjenner, lagt.sti);
        expect(vist).toMatchObject({
          kommando: { svar: [{ henvisninger }] },
          kravendring: null,
          verdi: { beloep: 0 },
        });
        const { brevtekst, inndeling } = vist.brev;
        expect(brevtekst.join('\n')).toContain(
          'Byggherren viser til byggherrens brev av 2. oktober 2026'
        );
        const godkjenning = await godkjenningen(lagt);
        expect(godkjenning.brev).toMatchObject({ brevtekst, inndeling });
        if (rettes) {
          const rettet = await direkte(o.bh, sakId, 3, {
            ...kopi,
            retter: dokument.id,
            sendt: '2026-10-03',
            innhold: [{ ...punkt, id: element }],
          });
          expect(rettet.status, JSON.stringify(rettet.kropp)).toBe(201);
          expect((await pakken(godkjenner, lagt.sti)).kravendring).toEqual({
            spor: 'forhold',
            varsel: false,
            hva: 'endret',
          });
          expect(await godkjennDet(lagt.sti, godkjenning)).toMatchObject({
            status: 409,
            kropp: { error: 'KRAVET_ER_ENDRET' },
          });
          expect(await journalen(sakId)).toHaveLength(4);
          return;
        }
        expect((await godkjennDet(lagt.sti, godkjenning)).status).toBe(201);
        const sendt = (await journalen(sakId)).at(-1)!;
        expect(sendt.data.svar).toMatchObject([{ henvisninger }]);
        expect(forhaandsvistBrev(sendt)).toMatchObject({ brevtekst, inndeling });
      }
    );

    it('et innlegg stopper ikke svaret. Brevet har fått et nytt nummer, og godkjenneren godkjenner det med det (GFK-U7, GFK-U40)', async () => {
      const lagt = await leggFram();
      const foer = await godkjenningen(lagt);
      await teInnlegg(lagt.sakId);
      expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
        kravendring: null,
        venter_paa_deg: true,
      });

      // Brevet er lest før innlegget kom, så nummeret er et annet enn det som ville blitt sendt.
      expect((await godkjennDet(lagt.sti, foer)).kropp.rule).toBe('ANNEN_BREVTEKST');
      expect(await journalen(lagt.sakId)).toHaveLength(3);

      const naa = await godkjenningen(lagt);
      expect(naa.brev.merking).not.toBe(foer.brev.merking);
      expect(naa.brev.brevtekst).toEqual(foer.brev.brevtekst);
      const godkjent = await godkjennDet(lagt.sti, naa);
      expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
      const rad = (await journalen(lagt.sakId)).at(-1)!;
      expect(forhaandsvistBrev(rad)).toMatchObject({
        merking: naa.brev.merking,
        brevtekst: foer.brev.brevtekst,
      });
    });

    it('alle hos byggherren leser brevet som ble lagt fram, med verdien og kommentaren, også når påberopelsen er trukket (GFK-U48)', async () => {
      const lagt = await leggFram();
      const { brev } = await pakken(o.bh, lagt.sti);
      expect(brev.brevtekst.length).toBeGreaterThan(0);
      // Underskriften og avsenderen er de godkjenneren sender brevet med.
      const { brev: sendes } = await godkjenningen(lagt, { stilling: null });
      expect(brev.brevhode!.avsender.navn).toBe(sendes.brevhode!.avsender.navn);
      expect(brev.blankettramme!.underskrift.navn.map((n) => [n.etikett, n.navn])).toEqual(
        sendes.blankettramme!.underskrift.navn.map((n) => [n.etikett, n.navn])
      );
      await teSender(lagt.sakId, { type: 'trekk', spor: 'forhold' });
      for (const leser of [godkjenner, o.bh, raadgiver])
        expect(await pakken(leser, lagt.sti)).toMatchObject({
          brev,
          verdi: { beloep: 0 },
          kommentar: 'Tegningen viser arbeidet.',
          kravendring: { spor: 'forhold', hva: 'trukket' },
        });
      expect((await send(o.te, lagt.sti)).status).toBe(403);
    });

    it.each([
      ['trukket', (sakId: string) => teSender(sakId, { type: 'trekk', spor: 'vederlag' })],
      ['falt_bort', (sakId: string) => teSender(sakId, { type: 'trekk', spor: 'forhold' })],
      ['endret', (sakId: string) => teKrever(sakId, 150_000)],
    ])(
      'er vederlagskravet svaret gjelder, %s, sendes ikke svaret (GFK-U7)',
      async (hva, teEndrer) => {
        const lagt = await medVederlagssvaret({ bareVederlaget: true });
        expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
        const kropp = await godkjenningen(lagt);
        await teEndrer(lagt.sakId);
        const naa = await pakken(godkjenner, lagt.sti);
        expect(naa).toMatchObject({ kravendring: { spor: 'vederlag', hva } });
        // Fullmakten i kroppen er den verdien krevde, så bare kravet stopper svaret.
        const fullmakt = { art: 'beloep', beloep: naa.verdi.beloep };
        expect((await godkjennDet(lagt.sti, { ...kropp, fullmakt })).kropp.error).toBe(
          'KRAVET_ER_ENDRET'
        );
        expect(await journalen(lagt.sakId)).toHaveLength(4);
        expect((await send(godkjenner, lagt.sti)).kropp.status).toBe('aapen');
      }
    );

    it('korrigerer totalentreprenøren datoen i påberopelsen, sendes ikke svaret på forholdet (GFK-U49)', async () => {
      const lagt = await leggFram();
      const kropp = await godkjenningen(lagt);
      const u = utledJournal(await journalen(lagt.sakId), KJERNE);
      const { id: gjelder } = u.spor.forhold.gjeldendeKrav!;
      await teSender(lagt.sakId, {
        type: 'korrigering',
        gjelder,
        paalegg_mottatt: '2026-01-05',
      });
      expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
        kravendring: { spor: 'forhold', varsel: false, hva: 'ny_dato' },
      });
      expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
      expect(await journalen(lagt.sakId)).toHaveLength(3);
    });

    /** Totalentreprenøren legger til en e-post som varslet etter bestemmelsen, og gir varselet i den. */
    async function medEposten(
      sakId: string,
      hjemmel: Parameters<typeof varselIDokument>[1] = '32.2',
      sendt?: string
    ) {
      const { kropp } = await lastOppVedlegg(server.url, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        sakId,
        innhold: Buffer.from('%PDF-1.7\n%%EOF\n'),
        filnavn: 'varselet.pdf',
      });
      const dokumentet = varselIDokument(
        [(kropp.vedlegg as { vedlegg_id: string }).vedlegg_id],
        hjemmel
      );
      if (sendt) dokumentet.sendt = sendt;
      const versjon = (await journalen(sakId)).length;
      const svar = await direkte(o.te, sakId, versjon, dokumentet);
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      const u = utledJournal(await journalen(sakId), KJERNE);
      const lagtTil = u.dokumentene.at(-1);
      return {
        dokument: lagtTil!.id,
        varsel: lagtTil!.innhold[0]!.varsel_id!,
        dato: lagtTil!.sendt,
      };
    }
    const bytterVarsel = async (sakId: string, til: Awaited<ReturnType<typeof medEposten>>) => {
      const u = utledJournal(await journalen(sakId), KJERNE);
      const fra = varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav)[0]!.id;
      await teSender(sakId, { type: 'bytte_av_varsel', fra, til: [til] });
    };

    it.each([
      ['forholdet', 'endret'],
      ['vederlaget', null],
    ])(
      'bytter totalentreprenøren varselet påberopelsen bygger på, er kravendringen for svaret på %s %s (GFK-U49, VS-U146 punkt 11)',
      async (om, hva) => {
        const lagt =
          om === 'forholdet'
            ? await leggFram()
            : await medVederlagssvaret({ bareVederlaget: true });
        const kropp = await godkjenningen(lagt);
        const eposten = await medEposten(lagt.sakId);
        const { kravendring: foer } = await pakken(godkjenner, lagt.sti);
        expect(foer, 'et dokument stopper ikke svaret (OV-U150 punkt 1)').toBeNull();
        await bytterVarsel(lagt.sakId, eposten);
        const { kravendring } = await pakken(godkjenner, lagt.sti);
        expect(kravendring).toEqual(hva && { spor: 'forhold', varsel: false, hva });
        const antall = (await journalen(lagt.sakId)).length;
        if (hva) {
          expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
          expect(await journalen(lagt.sakId)).toHaveLength(antall);
        } else await sendesAvGodkjenneren(lagt);
      }
    );

    it('retter totalentreprenøren datoen for varselet påberopelsen bygger på, sendes ikke svaret på forholdet (GFK-U49, VS-U146 punkt 11)', async () => {
      const { sakId, kommando } = await medAvslaget();
      const eposten = await medEposten(sakId);
      await bytterVarsel(sakId, eposten);
      const lagt = await leggFramSvaret(server.url, o, sakId, {
        versjon: (await journalen(sakId)).length,
        kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
        godkjenner,
        tillegg: { stilling: 'Prosjektleder' },
      });
      expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
      const kropp = await godkjenningen(lagt);
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
      await teSender(sakId, {
        type: 'retting_av_varseldato',
        varsel: eposten.varsel,
        til: '2026-10-02',
      });
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toEqual({
        spor: 'forhold',
        varsel: false,
        hva: 'ny_dato',
      });
      expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
    });

    it('retter totalentreprenøren datoen for et varsel påberopelsen ikke lenger bygger på, sendes svaret på forholdet (GFK-U49, VS-U146 punkt 11)', async () => {
      const { sakId, kommando } = await medAvslaget();
      const forrige = await medEposten(sakId);
      await bytterVarsel(sakId, forrige);
      await bytterVarsel(sakId, await medEposten(sakId));
      const lagt = await leggFramSvaret(server.url, o, sakId, {
        versjon: (await journalen(sakId)).length,
        kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
        godkjenner,
        tillegg: { stilling: 'Prosjektleder' },
      });
      expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
      await teSender(sakId, {
        type: 'retting_av_varseldato',
        varsel: forrige.varsel,
        til: '2026-10-02',
      });
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
      await sendesAvGodkjenneren(lagt);
    });

    /**
     * Et krav der P1 er regningsarbeid og bygger på varselet i en e-post, og P2 er særskilt og selv er
     * varselet etter punkt 34.1.3. Saken har også en e-post med et varsel kravet ikke bygger på.
     */
    async function medVarsletVederlagskrav() {
      const { sakId, kommando } = await medAvslaget();
      const brukt = await medEposten(sakId, '34.4');
      const ubrukt = await medEposten(sakId, '34.4');
      await teSender(sakId, {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            {
              beskrivelse: 'Graving',
              oppgjoersform: 'regningsarbeid',
              varsler: [{ hjemmel: '34.4', ...brukt }],
            },
            {
              beskrivelse: 'Forstyrrelser på annet arbeid',
              saerskilt: 'produktivitet',
              oppgjoersform: 'tilbud',
              beloep: 50_000,
            },
          ],
        },
      });
      const krav = utledJournal(await journalen(sakId), KJERNE).spor.vederlag.gjeldendeKrav!;
      const [p1, p2] = kravposterI(krav);
      const svaret = {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: krav.id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: {
              kravposter: [
                { gjelder: p1!.id, aksepterer: true, varslet_i_tide: true },
                {
                  gjelder: p2!.id,
                  aksepterer: true,
                  vurdering: 'godkjent',
                  saerskilt_varslet_i_tide: true,
                },
              ],
            },
            resultat: { resultat: 'godkjent', godkjent_beloep: 50_000 },
            utdypninger: {},
          },
        ],
      };
      return { sakId, avslaget: kommando, svaret, brukt, ubrukt, kravet: p2!.varsler![0]!.id };
    }

    it('framlegging avviser utgåtte felt før svaret kan legges i køen (GR-U47, VS-U146 punkt 16)', async () => {
      const { sakId, svaret } = await medVarsletVederlagskrav();
      const foer = await journalen(sakId);
      const brev = await sett(o.bh, sakId, svaret);
      for (const [felt, kommando] of [
        [
          'svart_utenfor_loesningen',
          {
            ...svaret,
            svart_utenfor_loesningen: {
              dokumenttype: 'e_post',
              dato: '2026-09-28',
              identifikasjon: 'Svar om gravingen',
            },
          },
        ],
        ['bare_varselet', { ...svaret, svar: [{ ...svaret.svar[0], bare_varselet: true }] }],
      ] as const) {
        const { svar } = await leggFramSvaret(server.url, o, sakId, {
          versjon: foer.length,
          kommando: { ...kommando, ...brev },
          godkjenner,
          tillegg: { stilling: 'Prosjektleder' },
        });
        expect.soft(svar).toMatchObject({
          status: 400,
          kropp: { rule: 'UGYLDIG_FORM', message: expect.stringContaining(felt) },
        });
      }
      expect(await journalen(sakId)).toEqual(foer);
      await leggesFram(sakId, svaret);
    });

    it('godtakelse av 60 000 kr stopper revisjonen til 80 000 kr fram til ny framlegging (#3631, VS-U146 punkt 12)', async () => {
      const foerste = await medVederlagssvaret({ bareVederlaget: true });
      const { sakId } = foerste;
      await sendesAvGodkjenneren(foerste);
      const u = utledJournal(await journalen(sakId), KJERNE);
      const krav = u.spor.vederlag.gjeldendeKrav!;
      const erstatter = u.spor.vederlag.gjeldendeSvar!.id;
      const revisjon = {
        type: 'revisjon',
        erstatter,
        svar: {
          spor: 'vederlag',
          gjelder: krav.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: {
            kravposter: [
              {
                gjelder: kravposterI(krav)[0]!.id,
                vurdering: 'delvis',
                godkjent_beloep: 80000,
                aksepterer: true,
              },
            ],
          },
          resultat: { resultat: 'delvis_godkjent', godkjent_beloep: 80000 },
          utdypninger: {},
        },
      };
      const lagt = await leggesFram(sakId, revisjon);
      const { sti } = lagt;
      const fullmakt = { art: 'beloep', beloep: 80000 };
      const gammel = await godkjenningen(lagt, { fullmakt });
      expect((await pakken(godkjenner, sti)).kravendring).toBeNull();
      await teSender(sakId, {
        type: 'aksept',
        spor: 'vederlag',
        svar: erstatter,
        regelversjon: KJERNE.regler.versjon,
      });
      const foer = await journalen(sakId);
      expect((await pakken(godkjenner, sti)).kravendring).toEqual({
        spor: 'vederlag',
        varsel: false,
        hva: 'godtatt_svar',
      });
      for (const kropp of [gammel, await godkjenningen(lagt, { fullmakt })]) {
        expect(await godkjennDet(sti, kropp)).toMatchObject({
          status: 409,
          kropp: { error: 'KRAVET_ER_ENDRET' },
        });
      }
      expect(
        (
          await send(godkjenner, sti + '/returner', {
            grunn: 'endres',
            kommentar: 'Vurder godtakelsen.',
          })
        ).status
      ).toBe(200);
      expect(await journalen(sakId)).toEqual(foer);
      const { kommando } = await pakken(o.bh, sti);
      expect(kommando).toEqual(revisjon);
      const ny = await leggesFram(sakId, kommando as typeof revisjon);
      expect((await pakken(godkjenner, ny.sti)).kravendring).toBeNull();
      await sendesAvGodkjenneren(ny);
      expect(await journalen(sakId)).toHaveLength(foer.length + 1);
    });

    // GFK-U40 og GFK-U48. Hold den virkelige skrivetransaksjonen åpen etter begge
    // innsettingene. Fra HTTP tar vi journallåsen først. Kallet rett til prosedyren
    // prøver om den også beskytter sporet uten hjelp fra journalen.
    it.each([
      ['delvis', false],
      ['delvis', true],
      ['samme', false],
      ['samme', true],
      ['ulike', false],
      ['revisjon', false],
      ['revisjon', true],
      ['prosedyre', false],
      ['prosedyre', true],
    ] as const)(
      'åpen framlegging, %s, rull tilbake første: %s (GFK-U40)',
      async (tilfelle, tilbake) => {
        const { sakId, svaret, avslaget } = await medVarsletVederlagskrav();
        const revisjon = tilfelle === 'revisjon';
        if (revisjon) await sendesAvGodkjenneren(await leggesFram(sakId, svaret));
        const foer = await journalen(sakId);
        const a = revisjon
          ? {
              type: 'revisjon',
              erstatter: utledJournal(foer, KJERNE).spor.vederlag.gjeldendeSvar!.id,
              svar: svaret.svar[0]!,
            }
          : svaret;
        const b =
          tilfelle === 'delvis'
            ? { type: 'brev', svar: [...avslaget.svar, ...svaret.svar] }
            : tilfelle === 'ulike'
              ? avslaget
              : a;
        const kropp = async (bruker: Testbruker, kommando: Record<string, unknown>) => ({
          expected_version: foer.length,
          kommando_id: randomUUID(),
          kommando: { ...kommando, ...(await sett(bruker, sakId, kommando)) },
          godkjenner_id: godkjenner.id,
          stilling: 'Prosjektleder',
        });
        const en = await kropp(o.bh, a);
        const to = await kropp(raadgiver, b);
        const { pool } = o.datalag.base;
        const direkte = tilfelle === 'prosedyre';
        const lagre = pakker.lagPakke;
        function barriere<T>() {
          let resolve!: (verdi: T) => void;
          const promise = new Promise<T>((klar) => {
            resolve = klar;
          });
          return { resolve, promise };
        }
        const klar = barriere<{ sesjon: number; pakke: pakker.NyPakke }>();
        const slipp = barriere<void>();
        const vakt = vi.spyOn(pakker, 'lagPakke').mockImplementationOnce(async (f, pakke) => {
          await lagre(f, pakke);
          const rad = await f().query<{ id: number }>('SELECT @@SPID AS id');
          klar.resolve({ sesjon: rad.recordset[0]!.id, pakke });
          await slipp.promise;
          if (tilbake) throw new UgyldigPakke('Styrt tilbakerulling etter innsetting');
        });
        const foerste = send(o.bh, lista(sakId), en);
        let andre: Promise<number | string>;
        let ventet = false;
        try {
          const { sesjon, pakke } = await Promise.race([
            klar.promise,
            foerste.then((r) => {
              throw new Error(JSON.stringify(r.kropp));
            }),
          ]);
          andre = direkte
            ? transaksjon(o.datalag.kjoeretid.pool, kontekst(o.bh), async (f) => {
                await lagre(f, { ...pakke, pakkeId: to.kommando_id });
                return 'lagret';
              }).catch((feil: unknown) => {
                if (feil instanceof pakker.PakkeAvsluttet) return feil.message;
                throw feil;
              })
            : send(raadgiver, lista(sakId), to).then((r) =>
                r.status === 409 ? String(r.kropp.error) : r.status
              );
          // Ulike spor kan enten vente på journalen eller bli ferdige med en gang.
          let ferdig = false;
          const avslutt = () => {
            ferdig = true;
          };
          void andre.then(avslutt, avslutt);
          await vi.waitFor(
            async () => {
              if (ferdig) return;
              const ventende = await pool
                .request()
                .input('foerste', sesjon)
                .query(
                  `SELECT r.session_id, r.blocking_session_id, r.wait_type, i.name AS indeks
               FROM sys.dm_exec_requests r
               JOIN sys.dm_tran_locks l ON l.request_session_id=r.session_id AND l.request_status IN ('WAIT','CONVERT')
               JOIN sys.partitions p ON p.hobt_id=l.resource_associated_entity_id
               JOIN sys.indexes i ON i.object_id=p.object_id AND i.index_id=p.index_id
               WHERE r.database_id=DB_ID() AND l.resource_database_id=DB_ID()
                 AND r.blocking_session_id=@foerste AND r.wait_type LIKE 'LCK[_]M[_]%'`
                );

              expect(ventende.recordset).toMatchObject([
                {
                  blocking_session_id: sesjon,
                  indeks: direkte ? 'godkjenningspakke_sak_id' : 'hendelse_sak_versjon',
                },
              ]);
              ventet = true;
            },
            { timeout: 5000, interval: 30 }
          );
        } finally {
          slipp.resolve();
          vakt.mockRestore();
          expect((await foerste).status).toBe(tilbake ? 400 : 201);
        }
        const begge = tilfelle === 'ulike';
        const forventet = direkte
          ? tilbake
            ? 'lagret'
            : 'Byggherren har alt et svar til godkjenning i samme spor'
          : tilbake || begge
            ? 201
            : 'SVAR_VENTER_ALT';
        expect.soft(await andre).toBe(forventet);
        const lagret = await iTransaksjon(pool, kontekst(o.bh), (r) =>
          r()
            .input('sak', sakId)
            .query<{ id: string; spor: string }>(
              `SELECT LOWER(CONVERT(varchar(36),p.pakke_id)) AS id, s.spor
         FROM koe.godkjenningspakke p CROSS APPLY koe_sikkerhet.aapen_pakke(p.pakke_id) a
         CROSS APPLY OPENJSON(p.brev,'$.kommando.svar') WITH (spor nvarchar(20)) s
         WHERE p.sak_id=@sak ORDER BY s.spor`
            )
        );
        expect
          .soft(lagret.recordset)
          .toEqual([
            ...(begge || (tilbake && tilfelle === 'delvis')
              ? [{ id: to.kommando_id, spor: 'forhold' }]
              : []),
            { id: tilbake ? to.kommando_id : en.kommando_id, spor: 'vederlag' },
          ]);
        expect(await journalen(sakId)).toEqual(foer);
        if (!begge) expect(ventet).toBe(true);

        // De neste prøvene leser hele køen i prosjektet. Ta tilbake brevene fra dette forsøket.
        for (const id of new Set(lagret.recordset.map((rad) => rad.id))) {
          expect((await send(o.bh, `${lista(sakId)}/${id}/trekk`, {})).status).toBe(200);
        }
      }
    );

    it.each([false, true])(
      'to team legger fram svar samtidig, med overlapp i vederlaget: %s (GFK-U40, GFK-U48)',
      async (overlapp) => {
        const { sakId, svaret, avslaget } = await medVarsletVederlagskrav();
        const begge = { type: 'brev', svar: [...avslaget.svar, ...svaret.svar] };
        const versjon = (await journalen(sakId)).length;
        const forbered = async (bruker: Testbruker, kommando: Record<string, unknown>) => ({
          expected_version: versjon,
          kommando_id: randomUUID(),
          kommando: { ...kommando, ...(await sett(bruker, sakId, kommando)) },
          godkjenner_id: godkjenner.id,
          stilling: 'Prosjektleder',
        });
        const a = await forbered(o.bh, svaret);
        const b = await forbered(raadgiver, overlapp ? begge : avslaget);
        const svar = await Promise.all([
          send(o.bh, lista(sakId), a),
          send(raadgiver, lista(sakId), b),
        ]);
        expect(svar.map((r) => r.status).sort()).toEqual(overlapp ? [201, 409] : [201, 201]);
        if (overlapp)
          expect(svar.find((r) => r.status === 409)?.kropp.error).toBe('SVAR_VENTER_ALT');
        expect((await send(raadgiver, lista(sakId))).kropp.godkjenninger).toHaveLength(
          overlapp ? 1 : 2
        );
      }
    );

    it('en revisjon av vederlagssvaret sperrer vederlaget fra begge team, og ikke forholdet (GFK-U40, GFK-U48)', async () => {
      const { sakId, svaret, avslaget } = await medVarsletVederlagskrav();
      await sendesAvGodkjenneren(await leggesFram(sakId, svaret));
      const { gjeldendeSvar } = utledJournal(await journalen(sakId), KJERNE).spor.vederlag;
      const revisjon = { type: 'revisjon', erstatter: gjeldendeSvar!.id, svar: svaret.svar[0]! };
      const versjon = (await journalen(sakId)).length;
      const legg = async (bruker: Testbruker, kommando: Record<string, unknown>) => {
        const kropp = {
          expected_version: versjon,
          kommando_id: randomUUID(),
          kommando: { ...kommando, ...(await sett(bruker, sakId, kommando)) },
          godkjenner_id: godkjenner.id,
          stilling: 'Prosjektleder',
        };
        return () => send(bruker, lista(sakId), kropp);
      };
      const samtidig = await Promise.all([legg(o.bh, revisjon), legg(raadgiver, revisjon)]);
      const svar = await Promise.all(samtidig.map((s) => s()));
      expect(svar.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(svar.find((r) => r.status === 409)?.kropp.error).toBe('SVAR_VENTER_ALT');
      expect((await (await legg(raadgiver, avslaget))()).status).toBe(201);
    });

    it.each(['sendes', 'stoppes'])(
      'svaret på et varsel for seg %s etter et innlegg, eller etter et krav som bygger på varselet (GFK-U49, VS-U146 punkt 16)',
      async (utfall) => {
        const { sakId } = await medAvslaget();
        await teSender(sakId, { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
        const [varsel] = (await journalen(sakId)).at(-1)!.data.utsagn as { id: string }[];
        const lagt = await leggesFram(sakId, {
          type: 'brev',
          svar: [
            {
              spor: 'vederlag',
              gjelder: varsel!.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: { varslet_i_tide: false },
              resultat: {},
              utdypninger: {},
            },
          ],
        });
        await teInnlegg(sakId);
        expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
        const kropp = await godkjenningen(lagt, { fullmakt: { art: 'ubegrenset' } });
        if (utfall === 'sendes') {
          expect((await godkjennDet(lagt.sti, kropp)).status).toBe(201);
          return;
        }
        await teKrever(sakId, 100_000);
        expect((await pakken(godkjenner, lagt.sti)).kravendring).toEqual({
          spor: 'vederlag',
          varsel: true,
          hva: 'endret',
        });
        const versjon = (await journalen(sakId)).length;
        expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
        expect(await journalen(sakId)).toHaveLength(versjon);
      }
    );

    it('etter bytte, trekk og gjenbruk av P1 må svaret på varselet legges fram på nytt (#3631)', async () => {
      const { sakId } = await medAvslaget();
      await teSender(sakId, {
        type: 'send_varsel',
        varsler: ['Betong', 'Armering'].map((gjelder) => ({ hjemmel: '34.1.3', gjelder })),
      });
      const [a, b] = (await journalen(sakId)).at(-1)!.data.utsagn as [
        { id: string },
        { id: string },
      ];
      const krev = (id?: string) =>
        teSender(sakId, {
          type: 'krav',
          spor: 'vederlag',
          innhold: {
            kravposter: [
              {
                ...(id && { id }),
                beskrivelse: 'Fundament',
                oppgjoersform: 'tilbud',
                beloep: 125_000,
                saerskilt: 'produktivitet',
                varsler: [{ hjemmel: '34.1.3', varsel: a.id }],
              },
            ],
          },
          utdypning: 'Arbeidet er utvidet.',
        });
      await krev();
      const id = kravposterI(
        utledJournal(await journalen(sakId), KJERNE).spor.vederlag.gjeldendeKrav!
      )[0]!.id;
      const brev = {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: b.id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { varslet_i_tide: false },
            resultat: {},
            utdypninger: {},
          },
        ],
      };
      const lagt = await leggesFram(sakId, brev);
      const endring = async () => (await pakken(godkjenner, lagt.sti)).kravendring;
      expect(await endring()).toBeNull();
      await teSender(sakId, { type: 'bytte_av_varsel', fra: a.id, til: [{ varsel: b.id }] });
      const stopp = { spor: 'vederlag', varsel: true, hva: 'endret' };
      expect(await endring()).toEqual(stopp);
      await teSender(sakId, { type: 'trekk', spor: 'vederlag' });
      expect(await endring()).toEqual(stopp);
      await krev(id);
      expect(await endring()).toEqual(stopp);
      const versjon = (await journalen(sakId)).length;
      const kropp = await godkjenningen(lagt, { fullmakt: { art: 'ubegrenset' } });
      expect(await godkjennDet(lagt.sti, kropp)).toMatchObject({
        status: 409,
        kropp: { error: 'KRAVET_ER_ENDRET' },
      });
      expect(await journalen(sakId)).toHaveLength(versjon);
      expect((await send(o.bh, `${lagt.sti}/trekk`, {})).status).toBe(200);
      const nytt = await leggesFram(sakId, brev);
      expect((await pakken(godkjenner, nytt.sti)).kravendring).toBeNull();
      await sendesAvGodkjenneren(nytt);
      expect(await journalen(sakId)).toHaveLength(versjon + 1);
    });

    it('retter totalentreprenøren når de ble klar over svikten, går svaret på varselet etter punkt 34.1.2 tilbake (NS 8407 punkt 34.1.2, #3631)', async () => {
      const sakId = await opprettKjernesak(o);
      await teSender(sakId, {
        ...PAABEROPELSE,
        innhold: {
          hovedkategori: 'svikt',
          underkategori: 'medvirkning',
          klar_over_forholdet: '2026-01-10',
        },
      });
      await teSender(sakId, { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
      const [varsel] = (await journalen(sakId)).at(-1)!.data.utsagn as { id: string }[];
      const lagt = await leggesFram(sakId, {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: varsel!.id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { varslet_i_tide: false },
            resultat: {},
            utdypninger: {},
          },
        ],
      });
      const kropp = await godkjenningen(lagt, { fullmakt: { art: 'ubegrenset' } });
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
      const u = utledJournal(await journalen(sakId), KJERNE);
      await teSender(sakId, {
        type: 'korrigering',
        gjelder: u.spor.forhold.gjeldendeKrav!.id,
        klar_over_forholdet: '2026-01-05',
      });
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toEqual({
        spor: 'vederlag',
        varsel: true,
        hva: 'ny_dato',
      });
      expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
    });

    type Varslet = Awaited<ReturnType<typeof medVarsletVederlagskrav>>;
    const bytterTil = ({ brukt, ubrukt }: Varslet) => ({
      type: 'bytte_av_varsel',
      fra: brukt.varsel,
      til: [ubrukt],
    });
    const retter = (varsel: string) => ({
      type: 'retting_av_varseldato',
      varsel,
      til: '2026-09-30',
    });

    it.each([
      { endring: 'viser til et annet dokument', innsigelse: true, stopp: true },
      { endring: 'viser til et annet dokument', innsigelse: false, stopp: true },
      { endring: 'retter og retter tilbake', innsigelse: true, stopp: true },
      { endring: 'retter og retter tilbake', innsigelse: false, stopp: true },
      { endring: 'legger til et annet dokument', innsigelse: true, stopp: false },
      { endring: 'legger til et annet dokument', innsigelse: false, stopp: false },
    ])(
      '33.4 – TE $endring mens svaret venter, innsigelse $innsigelse, stopp $stopp (GFK-U53 nr. 2–6)',
      async ({ innsigelse, stopp, endring: handling }) => {
        const sakId = await opprettKjernesak(o);
        await teSender(sakId, {
          ...PAABEROPELSE,
          innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-08-20' },
        });
        const varsel = await medEposten(sakId, '33.4', '2026-09-02');
        await teSender(sakId, {
          type: 'krav',
          spor: 'frist',
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }], viser_til: [varsel] },
          utdypning: 'Gravingen tar 20 dager til.',
        });
        const krav = utledJournal(await journalen(sakId), KJERNE).spor.frist.gjeldendeKrav!;
        const gjelder = innholdIFristen(krav).frister[0]!.id;
        const svaret = {
          type: 'brev',
          svar: [
            {
              spor: 'frist',
              gjelder: krav.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: {
                frist_varsel_ok: !innsigelse,
                spesifisert_krav_ok: true,
                vilkar_oppfylt: true,
                frister: [{ dager: 20 }],
              },
              resultat: {
                frister: [
                  innsigelse
                    ? { gjelder, resultat: 'avslaatt', godkjent_dager: 0 }
                    : { gjelder, resultat: 'godkjent', godkjent_dager: 20 },
                ],
              },
              ...(innsigelse ? { utdypning: 'Varselet kom etter at gravingen var ferdig.' } : {}),
            },
          ],
        };
        const lagt = await leggesFram(sakId, svaret);
        const { sti } = lagt;
        const endring = async () => (await pakken(godkjenner, sti)).kravendring;
        expect(await endring()).toBeNull();
        const kropp = await godkjenningskroppen(server.url, o, godkjenner, lagt, {
          stilling: 'Seksjonsleder',
          fristene,
        });
        if (handling === 'retter og retter tilbake') {
          for (const til of ['2026-09-03', '2026-09-02']) {
            await teSender(sakId, { ...retter(varsel.varsel), til });
            expect(await endring()).toEqual({ spor: 'frist', varsel: false, hva: 'ny_dato' });
          }
        } else {
          const annet = await medEposten(sakId, '33.4', '2026-09-03');
          expect(await endring()).toBeNull();
          if (stopp) {
            await teSender(sakId, { type: 'viser_til_varsel', spor: 'frist', til: [annet] });
            expect(await endring()).toEqual({ spor: 'frist', varsel: false, hva: 'endret' });
          } else {
            const sendt = await godkjennDet(sti, kropp);
            expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
            expect((await journalen(sakId)).at(-1)!.event_id).toBe(sendt.kropp.event_id);
            return;
          }
        }
        const foer = await journalen(sakId);
        expect(await godkjennDet(sti, kropp)).toMatchObject({
          status: 409,
          kropp: { error: 'KRAVET_ER_ENDRET' },
        });
        const retur = await send(godkjenner, sti + '/returner', {
          grunn: 'endres',
          kommentar: 'Vurder varslene på nytt.',
        });
        expect(retur.status).toBe(200);
        expect(await journalen(sakId)).toEqual(foer);
        const { kommando } = await pakken(o.bh, sti);
        expect(kommando).toEqual(svaret);
        const ny = await leggesFram(sakId, kommando as typeof svaret);
        expect((await pakken(godkjenner, ny.sti)).kravendring).toBeNull();
        await sendesAvGodkjenneren(ny);
        expect(await journalen(sakId)).toHaveLength(foer.length + 1);
      }
    );

    it.each([true, false])(
      '33.6.2 – begrunnelse mens fristsvaret venter, TE svarer på valgt forespørsel %s (VS-U163, GFK-U53)',
      async (valgt) => {
        const sakId = await opprettKjernesak(o);
        const les = async () => utledJournal(await journalen(sakId), KJERNE).spor.frist;
        await teSender(sakId, PAABEROPELSE);
        const spoer = async (gjelder: string) => {
          const brev = { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder };
          const sendt = await direkte(o.bh, sakId, (await journalen(sakId)).length, {
            ...brev,
            ...(await sett(o.bh, sakId, brev)),
          });
          expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
          const f = (await les()).foresporsler.at(-1)!;
          expect(f.hendelse).toBe(sendt.kropp.event_id);
          return { hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt };
        };
        const a = await spoer('Forsinkede tegninger til fasaden.');
        const b = await spoer('Forsinkede tegninger til taket.');
        await teSender(sakId, {
          type: 'krav',
          spor: 'frist',
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 14 }] },
          utdypning: 'Pelingen tar to uker lenger.',
        });
        const krav = (await les()).gjeldendeKrav!;
        const gjelder = innholdIFristen(krav).frister[0]!.id;
        const svaret = {
          type: 'brev',
          svar: [
            {
              spor: 'frist',
              gjelder: krav.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: {
                frist_varsel_ok: true,
                spesifisert_krav_ok: true,
                vilkar_oppfylt: true,
                frister: [{ dager: 14 }],
                foresporsler: [a],
                foresporsel_svar_ok: false,
                mener_om_svaret: 'mangler',
              },
              resultat: { frister: [{ gjelder, resultat: 'avslaatt', godkjent_dager: 0 }] },
              utdypning: 'Kravet om pelingen svarer ikke på forespørselen om fasaden.',
            },
          ],
        };
        const lagt = await leggesFram(sakId, svaret);
        expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
        await teSender(sakId, {
          type: 'foresporselssvar',
          svarer_paa: [valgt ? a : b],
          utdypning: 'Vi vet ennå ikke når tegningene kommer.',
        });
        const foer = await journalen(sakId);
        const id = (foer.at(-1)!.data.utsagn as { id: string }[])[0]!.id;
        expect((await les()).foresporsler).toMatchObject([
          { foresporsel: a.element, svar: valgt ? id : null },
          { foresporsel: b.element, svar: valgt ? null : id },
        ]);
        const naa = await pakken(godkjenner, lagt.sti);
        expect
          .soft(naa.kravendring)
          .toEqual(valgt ? { spor: 'frist', varsel: false, hva: 'endret' } : null);
        // Nytt brevnummer og riktig fullmakt. Bare endringen av svargrunnlaget skal stanse sendingen.
        const kropp = await godkjenningskroppen(server.url, o, godkjenner, lagt, {
          stilling: 'Seksjonsleder',
          fristene,
        });
        const sendt = await godkjennDet(lagt.sti, kropp);
        if (valgt) {
          expect(sendt).toMatchObject({ status: 409, kropp: { error: 'KRAVET_ER_ENDRET' } });
          expect(await journalen(sakId)).toEqual(foer);
          expect((await pakken(o.bh, lagt.sti)).kommando).toEqual(svaret);
        } else {
          expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
          expect((await journalen(sakId)).at(-1)!.event_id).toBe(sendt.kropp.event_id);
          expect((await les()).gjeldendeSvar!.standpunkter).toContainEqual(
            expect.objectContaining({ hjemmel: '33.6.2', gjelder: a.element, iTide: false })
          );
        }
      }
    );

    it.each([10, 15])(
      '33.4 – godtakelse av 10 dager stanser ventende revisjon til %i dager (GFK-U53 nr. 4)',
      async (antall) => {
        const sakId = await opprettKjernesak(o);
        await teSender(sakId, PAABEROPELSE);
        await teSender(sakId, {
          type: 'krav',
          spor: 'frist',
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
          utdypning: 'Gravingen tar 20 dager til.',
        });
        const les = async () => utledJournal(await journalen(sakId), KJERNE).spor.frist;
        const krav = (await les()).gjeldendeKrav!;
        const gjelder = innholdIFristen(krav).frister[0]!.id;
        const svar = (dager: number) => ({
          spor: 'frist',
          gjelder: krav.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: {
            frist_varsel_ok: true,
            spesifisert_krav_ok: true,
            vilkar_oppfylt: true,
            frister: [{ dager }],
          },
          resultat: { frister: [{ gjelder, resultat: 'delvis_godkjent', godkjent_dager: dager }] },
          utdypning: 'Arbeidet kunne delvis utføres samtidig.',
        });
        await sendesAvGodkjenneren(await leggesFram(sakId, { type: 'brev', svar: [svar(10)] }));
        const erstatter = (await les()).gjeldendeSvar!.id;
        const revisjon = {
          type: 'revisjon',
          erstatter,
          svar: { ...svar(antall), utdypning: 'Byggherren har vurdert samtidigheten på nytt.' },
        };
        const lagt = await leggesFram(sakId, revisjon);
        const { sti } = lagt;
        const kropp = await godkjenningen(lagt, { fullmakt: { art: 'ubegrenset' } });
        expect((await pakken(godkjenner, sti)).kravendring).toBeNull();
        await teSender(sakId, {
          type: 'aksept',
          spor: 'frist',
          svar: erstatter,
          regelversjon: KJERNE.regler.versjon,
        });
        const foer = await journalen(sakId);
        expect((await pakken(godkjenner, sti)).kravendring).toEqual({
          spor: 'frist',
          varsel: false,
          hva: 'godtatt_svar',
        });
        expect(await godkjennDet(sti, kropp)).toMatchObject({
          status: 409,
          kropp: { error: 'KRAVET_ER_ENDRET' },
        });
        expect(
          (
            await send(godkjenner, sti + '/returner', {
              grunn: 'endres',
              kommentar: 'Vurder godtakelsen.',
            })
          ).status
        ).toBe(200);
        expect(await journalen(sakId)).toEqual(foer);
        expect((await pakken(o.bh, sti)).kommando).toEqual(revisjon);
        const ny = await leggesFram(sakId, revisjon);
        expect((await pakken(godkjenner, ny.sti)).kravendring).toBeNull();
        await sendesAvGodkjenneren(ny);
        expect(await journalen(sakId)).toHaveLength(foer.length + 1);
      }
    );

    for (const gjelderSvaret of [true, false])
      it.each(['varseldato', 'bytte', 'påberopelse'])(
        'endring av %s frem og tilbake gjelder svaret: ' + gjelderSvaret + ' (GFK-U49, GFK-U50)',
        async (endring) => {
          const v = await medVarsletVederlagskrav();
          const forhold = endring === 'påberopelse';
          const svarerPaaForholdet = forhold === gjelderSvaret;
          const lagt = await leggesFram(v.sakId, svarerPaaForholdet ? v.avslaget : v.svaret);
          const kropp = await godkjenningen(lagt, {
            fullmakt: svarerPaaForholdet ? { art: 'beloep', beloep: 0 } : { art: 'ubegrenset' },
          });
          expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
          for (const tilbake of [false, true]) {
            const dato = tilbake ? '2026-10-01' : '2026-10-02';
            const fra = tilbake ? v.ubrukt : v.brukt,
              til = tilbake ? v.brukt : v.ubrukt;
            await teSender(
              v.sakId,
              forhold
                ? {
                    type: 'korrigering',
                    gjelder: utledJournal(await journalen(v.sakId), KJERNE).datoopplysninger.at(-1)!
                      .id,
                    paalegg_mottatt: dato,
                  }
                : endring === 'bytte'
                  ? { type: 'bytte_av_varsel', fra: fra.varsel, til: [til] }
                  : { ...retter(v.brukt.varsel), til: dato }
            );
          }
          if (!gjelderSvaret) {
            expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
            await sendesAvGodkjenneren(lagt);
            return;
          }
          expect((await pakken(godkjenner, lagt.sti)).kravendring).toMatchObject({
            spor: forhold ? 'forhold' : 'vederlag',
            hva: endring === 'bytte' ? 'endret' : 'ny_dato',
          });
          expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
        }
      );

    const verdiForForholdet = (beloep: number) => ({
      beloep: null,
      gulv: beloep,
      deler: expect.arrayContaining([
        expect.objectContaining({ spor: 'vederlag', kilde: 'kravet', beloep }),
        expect.objectContaining({ spor: 'frist', ukjent: 'krav_ikke_sendt' }),
      ]),
    });

    it('godkjenning av forholdet regner med 100 000 og deretter 150 000 kr selv om fristkravet mangler (GFK-U29 punkt 2, GFK-U41, GFK-U43)', async () => {
      const { sakId, kommando } = await medAvslaget();
      await teKrever(sakId, 100_000);
      const avslag = kommando.svar[0]!;
      const lagt = await leggesFram(sakId, {
        type: 'brev',
        svar: [
          {
            ...avslag,
            vurderinger: { ...avslag.vurderinger, resultat: 'godkjent' },
            utdypninger: {},
          },
        ],
      });
      expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
        verdi: verdiForForholdet(100_000),
      });
      await teKrever(sakId, 150_000);
      expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
        verdi: verdiForForholdet(150_000),
        venter_paa_deg: true,
        kravendring: null,
      });
      await sendesAvGodkjenneren(lagt);
    });

    it.each(['overlapp', 'godkjenn', 'returner', 'trekk'])(
      'forholdet godkjennes mens 60 000 av 100 000 kr venter, %s (GFK-U40, GFK-U41, GFK-U49)',
      async (valg) => {
        const lagt = await medVederlagssvaret({ bareVederlaget: valg !== 'overlapp' });
        expect(lagt.svar.status).toBe(201);
        const { sakId, sti, avslag } = lagt;
        const fullmakt = { art: 'beloep', beloep: 60_000 };
        const foer = await godkjenningen(lagt, { fullmakt });
        const kommando = {
          type: 'brev',
          svar: [
            {
              ...avslag,
              vurderinger: { ...avslag.vurderinger, resultat: 'godkjent' },
              utdypninger: {},
            },
          ],
        };
        const forhold = await leggFramSvaret(server.url, o, sakId, {
          versjon: (await journalen(sakId)).length,
          kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
          godkjenner,
          tillegg: { stilling: 'Prosjektleder' },
        });
        if (valg === 'overlapp') {
          expect(forhold.svar).toMatchObject({ status: 409, kropp: { error: 'SVAR_VENTER_ALT' } });
          return;
        }
        expect(forhold.svar.status, JSON.stringify(forhold.svar.kropp)).toBe(201);
        expect(await pakken(godkjenner, forhold.sti)).toMatchObject({
          verdi: verdiForForholdet(100_000),
        });
        await sendesAvGodkjenneren(forhold);
        expect(await pakken(godkjenner, sti)).toMatchObject({
          venter_paa_deg: true,
          kravendring: null,
          verdi: { beloep: 60_000 },
        });
        expect(await pakken(o.bh, sti)).toMatchObject({ kan_trekkes: true });
        const naa = await godkjenningen(lagt, { fullmakt });
        expect(naa.brev.inndeling).not.toEqual(foer.brev.inndeling);
        if (valg === 'godkjenn') {
          expect((await godkjennDet(sti, foer)).kropp.rule).toBe('ANNEN_BREVTEKST');
          expect(
            (await godkjennDet(sti, { ...naa, fullmakt: { art: 'beloep', beloep: 59_999 } })).kropp
              .error
          ).toBe('FULLMAKTEN_ER_ENDRET');
          expect((await godkjennDet(sti, naa)).status).toBe(201);
          expect(forhaandsvistBrev((await journalen(sakId)).at(-1)!)!.inndeling).toEqual(
            naa.brev.inndeling
          );
        } else {
          const svar =
            valg === 'trekk'
              ? await send(o.bh, sti + '/trekk', {})
              : await send(godkjenner, sti + '/returner', {
                  grunn: 'endres',
                  kommentar: 'Se på beløpet.',
                });
          expect(svar.status).toBe(200);
          expect(await journalen(sakId)).toHaveLength(4);
        }
      }
    );

    it.each(['innlegg', 'endringsordre'])(
      'byggherrens %s lar vederlagssvaret vente hos godkjenneren (GFK-U49, EO-U49 punkt 12)',
      async (art) => {
        const lagt = await medVederlagssvaret({ bareVederlaget: true });
        const { sakId, sti } = lagt;
        expect(lagt.svar.status).toBe(201);
        const foer = await godkjenningen(lagt, { fullmakt: { art: 'beloep', beloep: 60000 } });
        if (art === 'innlegg') {
          const journal = await journalen(sakId);
          const innlegg = {
            type: 'innlegg',
            gjelder: journal.at(-1)!.event_id,
            tittel: 'Tegningen',
            utdypning: 'Tegningen viser arbeidet.',
          };
          expect(
            (
              await direkte(o.bh, sakId, journal.length, {
                ...innlegg,
                ...(await sett(o.bh, sakId, innlegg)),
              })
            ).status
          ).toBe(201);
        } else {
          const krav = utledJournal(await journalen(sakId), KJERNE).spor.vederlag.gjeldendeKrav!;
          const sendt = await sendesSomOrdre([sakId], {
            poster: [
              {
                spor: 'vederlag',
                gjelder: [kravposterI(krav)[0]!.id],
                oppgjoersform: 'tilbud',
                beloep: 60000,
              },
            ],
          });
          expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
        }
        expect(await pakken(godkjenner, sti)).toMatchObject({
          venter_paa_deg: true,
          kravendring: null,
          verdi: { beloep: 60000 },
        });
        expect(await pakken(o.bh, sti)).toMatchObject({ kan_trekkes: true, kravendring: null });
        const forsoek = await godkjennDet(sti, foer);
        if (art === 'endringsordre') {
          expect(forsoek.kropp.rule).toBe('INNGAAR_I_ENDRINGSORDRE');
          expect(await pakken(godkjenner, sti)).toMatchObject({
            venter_paa_deg: true,
            kravendring: null,
          });
        } else {
          expect(forsoek.kropp.rule).toBe('ANNEN_BREVTEKST');
          await sendesAvGodkjenneren(lagt);
        }
      }
    );

    it('økning fra 100 000 til 150 000 kr stopper ikke svaret på forholdet (GFK-U49)', async () => {
      const { sakId, kommando } = await medAvslaget();
      await teKrever(sakId, 100000);
      const lagt = await leggesFram(sakId, kommando);
      await teKrever(sakId, 150000);
      expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
        kravendring: null,
        venter_paa_deg: true,
      });
      await sendesAvGodkjenneren(lagt);
    });
    it.each<[string, 'endret' | 'ny_dato' | null, (v: Varslet) => Record<string, unknown>]>([
      ['bytter varselet P1 bygger på', 'endret', bytterTil],
      ['retter datoen for varselet P1 bygger på', 'ny_dato', (v) => retter(v.brukt.varsel)],
      [
        'oppgir når de ble klar over utgiftene i P2',
        'ny_dato',
        (v) => ({ type: 'kunnskapsdato', gjelder: v.kravet, klar_over_utgiftene: '2026-10-05' }),
      ],
    ])(
      'er endringen i vederlagskravet når totalentreprenøren %s, %s for svaret på vederlaget, og ingen for svaret på forholdet (GFK-U49, VS-U146 punkt 11)',
      async (_navn, hva, brevet) => {
        for (const spor of ['vederlag', 'forhold'] as const) {
          const v = await medVarsletVederlagskrav();
          const lagt = await leggesFram(v.sakId, spor === 'vederlag' ? v.svaret : v.avslaget);
          expect((await pakken(godkjenner, lagt.sti)).kravendring, 'kontroll').toBeNull();
          const fullmakt =
            spor === 'vederlag' ? { art: 'ubegrenset' } : { art: 'beloep', beloep: 0 };
          const kropp = await godkjenningen(lagt, { fullmakt });
          await teSender(v.sakId, brevet(v));
          const { kravendring } = await pakken(godkjenner, lagt.sti);
          if (spor === 'forhold') {
            expect(kravendring).toBeNull();
            await sendesAvGodkjenneren(lagt);
          } else {
            expect(kravendring).toEqual({ spor, varsel: false, hva });
            expect((await godkjennDet(lagt.sti, kropp)).kropp.error).toBe('KRAVET_ER_ENDRET');
          }
        }
      }
    );

    it('retter totalentreprenøren datoen for et varsel kravposten ikke lenger bygger på, sendes svaret på vederlaget (GFK-U49, VS-U146 punkt 11)', async () => {
      const v = await medVarsletVederlagskrav();
      await teSender(v.sakId, bytterTil(v));
      const lagt = await leggesFram(v.sakId, v.svaret);
      await teSender(v.sakId, retter(v.brukt.varsel));
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
      await sendesAvGodkjenneren(lagt);
    });

    it('viser totalentreprenøren til et varsel etter punkt 34.1.2 etter kravet, sendes ikke svaret på vederlaget, men et senere varsel alene stopper det ikke (GFK-U49, VS-U163 punkt 2, VS-U164)', async () => {
      const v = await medVarsletVederlagskrav();
      const lagt = await leggesFram(v.sakId, v.svaret);
      const eposten = await medEposten(v.sakId, '34.1.2');
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
      await teSender(v.sakId, { type: 'viser_til_varsel', til: [eposten] });
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toEqual({
        spor: 'vederlag',
        varsel: false,
        hva: 'endret',
      });
    });

    it.each([
      ['kravet svaret gjelder', 'ny_dato'],
      ['bare et trukket krav', null],
    ])(
      'retter totalentreprenøren datoen for varselet etter punkt 34.1.2 som %s viser til, er kravendringen %s (GFK-U49, VS-U164)',
      async (hvem, hva) => {
        const { sakId } = await medAvslaget();
        const eposten = await medEposten(sakId, '34.1.2');
        const krev = (rest: Record<string, unknown>) =>
          teSender(sakId, {
            type: 'krav',
            spor: 'vederlag',
            innhold: {
              kravposter: [{ beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50_000 }],
              ...rest,
            },
          });
        await krev({ viser_til: [eposten] });
        if (hva === null) {
          await teSender(sakId, { type: 'trekk', spor: 'vederlag' });
          await krev({});
        }
        const krav = utledJournal(await journalen(sakId), KJERNE).spor.vederlag.gjeldendeKrav!;
        const lagt = await leggesFram(sakId, {
          type: 'brev',
          svar: [
            {
              spor: 'vederlag',
              gjelder: krav.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: {
                kravposter: [
                  { gjelder: kravposterI(krav)[0]!.id, aksepterer: true, vurdering: 'godkjent' },
                ],
              },
              resultat: { resultat: 'godkjent', godkjent_beloep: 50_000 },
              utdypninger: {},
            },
          ],
        });
        await teSender(sakId, retter(eposten.varsel));
        expect((await pakken(godkjenner, lagt.sti)).kravendring, hvem).toEqual(
          hva && { spor: 'vederlag', varsel: false, hva }
        );
      }
    );

    it('et svar for seg på varselet i et trukket krav kan sendes av godkjenneren (VS-U146 punkt 16)', async () => {
      const { sakId } = await medAvslaget();
      await teKrever(sakId, 100_000);
      const { id } = utledJournal(await journalen(sakId), KJERNE).spor.vederlag.gjeldendeKrav!;
      await teSender(sakId, { type: 'trekk', spor: 'vederlag' });
      const lagt = await leggesFram(sakId, {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { varslet_i_tide: false },
            resultat: {},
            utdypninger: {},
          },
        ],
      });
      expect((await pakken(godkjenner, lagt.sti)).kravendring).toBeNull();
      await sendesAvGodkjenneren(lagt);
    });

    it('et vederlagskrav stopper ikke avslaget på forholdet (GFK-U7)', async () => {
      const lagt = await leggFram();
      await teKrever(lagt.sakId, 100_000);
      expect(await pakken(godkjenner, lagt.sti)).toMatchObject({ kravendring: null });
      const godkjent = await godkjennDet(lagt.sti, await godkjenningen(lagt));
      expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
    });

    it.each(['avslaatt', 'godkjent'])(
      'er forholdet %s i et svar som er godkjent, og blir påberopelsen endret, blir vederlagssvaret hos godkjenneren, som sender det slik det nå er (GFK-U49)',
      async (resultat) => {
        const lagt = await medVederlagssvaret({ bareVederlaget: true, forholdet: resultat });
        expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
        const fullmakt = { art: 'beloep', beloep: 60_000 };
        const foer = await godkjenningen(lagt, { fullmakt });
        await teSender(lagt.sakId, { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
        expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
          kravendring: null,
          verdi: { beloep: 60_000 },
        });
        const naa = await godkjenningen(lagt, { fullmakt });
        expect(naa.brev.inndeling).not.toEqual(foer.brev.inndeling);
        // Siden er åpnet før påberopelsen ble endret, så godkjenneren har ikke lest det som ville blitt sendt.
        expect((await godkjennDet(lagt.sti, foer)).kropp.rule).toBe('ANNEN_BREVTEKST');
        const godkjent = await godkjennDet(lagt.sti, naa);
        expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
        const rad = (await journalen(lagt.sakId)).at(-1)!;
        expect(forhaandsvistBrev(rad)!.inndeling).toEqual(naa.brev.inndeling);
      }
    );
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

  describe('godkjenneren er i et annet av byggherrens team (D-7 i BF-56)', () => {
    const iAnnetTeam = <T>(arbeid: () => Promise<T>) =>
      medByttetTeam(o, godkjenner.subjekt, [o.prosjekt.bhTeam, raadgiverne], arbeid);

    /** En pakke som viser til vedlegget. Kjernen godtar ikke vedlegg i et svar fra løsningen ennå. */
    async function medVedlegg() {
      const lagt = await leggFram();
      const pool = o.datalag.kjoeretid.pool;
      const lest = await transaksjon(pool, kontekst(o.bh), (f) =>
        lesPakke(f, lagt.sakId, lagt.pakkeId)
      );
      expect((await send(o.bh, `${lagt.sti}/trekk`, {})).status).toBe(200);
      const [vedlegg, annet] = [await lastOpp(lagt.sakId), await lastOpp(lagt.sakId)];
      const pakkeId = randomUUID();
      await transaksjon(pool, kontekst(o.bh), (f) =>
        lagPakke(f, { ...lest!, pakkeId, vedlegg: [vedlegg] })
      );
      const vedleggene = `/api/kjerne/saker/${lagt.sakId}/vedlegg`;
      return {
        sakId: lagt.sakId,
        pakkeId,
        sti: lagt.sti.replace(lagt.pakkeId, pakkeId),
        vedlegg,
        annetVedlegg: annet,
        vedleggssti: (id: string) => `${vedleggene}/${id}`,
      };
    }

    it('godkjenneren leser vedlegget i svaret, og ingen andre vedlegg som ikke er sendt', () =>
      iAnnetTeam(async () => {
        const p = await medVedlegg();
        const sti = p.vedleggssti(p.vedlegg);
        expect((await send(godkjenner, sti)).status).toBe(200);
        expect((await send(godkjenner, p.vedleggssti(p.annetVedlegg))).status).toBe(404);
        expect((await send(o.te, sti)).status).toBe(404);
        expect(await send(o.bh, sti, undefined, 'DELETE')).toMatchObject({
          status: 409,
          kropp: { error: 'VEDLEGG_TIL_GODKJENNING' },
        });

        expect((await send(o.bh, `${p.sti}/trekk`, {})).status).toBe(200);
        expect((await send(godkjenner, sti)).status).toBe(404);
        expect((await send(o.bh, sti, undefined, 'DELETE')).status).toBe(200);
      }));

    it('godkjenneren sender brevet med vedlegget, men bare gjennom pakken', () =>
      iAnnetTeam(async () => {
        const p = await medVedlegg();
        const k = { ...kontekst(godkjenner), team: catendaId(raadgiverne)! };
        // Innlegget er brevet fra byggherren kjernen godtar med et vedlegg.
        const innlegget = {
          type: 'innlegg',
          gjelder: (await journalen(p.sakId)).at(-1)!.event_id,
          tittel: 'Tegningen',
          utdypning: 'Tegningen viser arbeidet.',
          dokumentasjon: [p.vedlegg],
        };
        const skriv = (pakkeId?: string) =>
          skrivHendelse(
            o.datalag.kjoeretid.pool,
            k,
            p.sakId,
            2,
            { id: randomUUID(), sha256: kommandosum({ innlegget, pakkeId }) },
            (g) => {
              const konteksten = kjernekontekst(g, k, p.sakId, randomUUID);
              const vist = forhaandsvis(innlegget, konteksten, g.journal, KJERNE, g.vedlegg);
              const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser[0]!) : {};
              return skriveutfall(
                konteksten,
                g,
                { ...innlegget, ...brev },
                {
                  kjerne: KJERNE,
                  nyId: randomUUID,
                }
              );
            },
            {
              vedlegg: [p.vedlegg],
              ...(pakkeId && {
                godkjenning: { pakkeId, foer: async () => {}, etter: async () => {} },
              }),
            }
          );
        expect((await skriv()).skriv).toBe(false);
        expect((await send(o.te, p.vedleggssti(p.vedlegg))).status).toBe(404);
        expect((await skriv(p.pakkeId)).skriv).toBe(true);
        expect((await send(o.te, p.vedleggssti(p.vedlegg))).status).toBe(200);
      }));
  });

  describe('svaret hører til byggherren og ikke til ett team (GFK-U48)', () => {
    /** Kjører `arbeid` mens brukeren også er med i det andre av byggherrens team. */
    async function iBeggeTeam<T>(bruker: Testbruker, arbeid: () => Promise<T>): Promise<T> {
      const foer = o.teammedlemmer[raadgiverne]!;
      o.teammedlemmer[raadgiverne] = [...foer, bruker.subjekt];
      await glemTeamlista(o);
      try {
        return await arbeid();
      } finally {
        o.teammedlemmer[raadgiverne] = foer;
        await glemTeamlista(o);
      }
    }

    it('rådgiveren i et annet team ser svaret med verdien og kommentaren mens det venter, og historikken etterpå', async () => {
      const lagt = await leggFram();
      const innholdet = { kommentar: 'Tegningen viser arbeidet.', verdi: { beloep: 0 } };
      const aapen = { ...innholdet, kan_trekkes: true, venter_paa_deg: false, handling: null };
      expect((await send(raadgiver, lagt.sti)).kropp).toMatchObject({
        status: 'aapen',
        godkjenning: aapen,
      });
      expect((await send(raadgiver, lista(lagt.sakId))).kropp.godkjenninger).toMatchObject([aapen]);

      const retur = { grunn: 'endres', kommentar: 'Vis til tegningen.' };
      expect((await send(godkjenner, `${lagt.sti}/returner`, retur)).status).toBe(200);
      const lukket = {
        ...innholdet,
        kan_trekkes: false,
        handling: { handling: 'returnert', kommentar: 'Vis til tegningen.' },
      };
      expect((await send(raadgiver, lagt.sti)).kropp).toMatchObject({
        status: 'lukket',
        godkjenning: lukket,
      });
      expect((await send(raadgiver, lista(lagt.sakId))).kropp.godkjenninger).toMatchObject([
        lukket,
      ]);
    });

    it('rådgiveren i et annet team tar svaret tilbake, men kan ikke godkjenne eller returnere det', async () => {
      const lagt = await leggFram();
      const kropp = await godkjenningen(lagt);
      const retur = { grunn: 'fullmakt' };
      expect((await send(raadgiver, `${lagt.sti}/godkjenn`, kropp)).status).toBe(403);
      expect((await send(raadgiver, `${lagt.sti}/returner`, retur)).status).toBe(403);
      expect((await send(raadgiver, `${lagt.sti}/trekk`, {})).status).toBe(200);
      expect((await send(o.bh, lagt.sti)).kropp).toMatchObject({
        status: 'lukket',
        godkjenning: { handling: { handling: 'trukket' } },
      });
    });

    it('rådgiveren legger fram et svar, og den byggherren har valgt, godkjenner det', async () => {
      const lagt = await leggFram({}, raadgiver);
      expect(lagt.svar.status).toBe(201);
      const godkjent = await send(godkjenner, `${lagt.sti}/godkjenn`, await godkjenningen(lagt));
      expect(godkjent.status).toBe(201);
    });

    it('en i to av byggherrens team legger fram svaret, ser det og tar det tilbake', () =>
      iBeggeTeam(o.bh, async () => {
        const lagt = await leggFram();
        expect(lagt.svar.status).toBe(201);
        expect((await send(o.bh, lagt.sti)).kropp).toMatchObject({
          status: 'aapen',
          godkjenning: { kan_trekkes: true },
        });
        expect((await send(raadgiver, lagt.sti)).kropp.status).toBe('aapen');
        expect((await send(o.bh, `${lagt.sti}/trekk`, {})).status).toBe(200);

        const ny = await leggFram();
        const kropp = await godkjenningen(ny);
        expect((await send(godkjenner, `${ny.sti}/godkjenn`, kropp)).status).toBe(201);
      }));

    it('byggherren har høyst ett svar til godkjenning i saken, også fra to team, når begge svarer på forholdet (GFK-U40)', async () => {
      const lagt = await leggFram();
      const lest = (await send(o.bh, lagt.sti)).kropp.godkjenning as { kommando: object };
      const brev = await sett(raadgiver, lagt.sakId, lest.kommando as Record<string, unknown>);
      const nytt = await send(raadgiver, lista(lagt.sakId), {
        expected_version: 2,
        kommando_id: randomUUID(),
        kommando: { ...lest.kommando, ...brev },
        godkjenner_id: godkjenner.id,
      });
      expect(nytt).toMatchObject({ status: 409, kropp: { error: 'SVAR_VENTER_ALT' } });
    });

    it('totalentreprenøren, en uten team, leserollen og en i et annet prosjekt når verken svaret, verdien eller kommentaren', async () => {
      const lagt = await leggFram();
      await iBeggeTeam(o.bh, async () => {
        const fraTo = await leggFram();
        for (const { sakId, sti } of [lagt, fraTo]) {
          const forsoek: [string, unknown?][] = [
            [lista(sakId)],
            [sti],
            [`${sti}/trekk`, {}],
            [`${sti}/returner`, { grunn: 'fullmakt' }],
          ];
          for (const bruker of [o.te, o.leser, o.utenfor])
            for (const [s, kropp] of forsoek) {
              const svar = await send(bruker, s, kropp);
              expect(svar.status).toBe(403);
              expect(JSON.stringify(svar.kropp)).not.toContain('Tegningen');
            }
        }
      });
      o.teammedlemmer[raadgiverne] = [];
      await glemTeamlista(o);
      try {
        expect((await send(raadgiver, lagt.sti)).status).toBe(403);
        expect((await send(raadgiver, `${lagt.sti}/trekk`, {})).status).toBe(403);
      } finally {
        o.teammedlemmer[raadgiverne] = [raadgiver.subjekt];
        await glemTeamlista(o);
      }
      expect((await send(o.bh, lagt.sti)).kropp.status).toBe('aapen');
    });

    it('radsikkerheten gir pakken til byggherrens side, og aldri til totalentreprenøren, leserollen, en utenfor eller et annet prosjekt', async () => {
      const lagt = await leggFram();
      const lest = async (k: Kontekst) =>
        (
          await transaksjon(o.datalag.kjoeretid.pool, k, (f) =>
            f().query<{ n: number }>(
              `SELECT (SELECT COUNT(*) FROM koe.godkjenningspakke) + (SELECT COUNT(*) FROM koe.godkjenningssteg)
                    + (SELECT COUNT(*) FROM koe.godkjenningshandling) AS n`
            )
          )
        ).recordset[0]!.n;
      const te = catendaId(o.prosjekt.teTeam)!;
      const bh = catendaId(o.prosjekt.bhTeam)!;
      const prosjekt = o.prosjekt.id;
      const synlig = await lest(kontekst(o.bh));
      expect(synlig).toBeGreaterThan(0);
      expect(await lest({ ...kontekst(raadgiver), team: catendaId(raadgiverne)! })).toBe(synlig);
      expect(await lest({ ...kontekst(o.bh), team: undefined })).toBe(synlig);
      const uten: Kontekst[] = [
        { aktor: o.te.id, prosjekt, side: 'TE', team: te },
        { aktor: o.te.id, prosjekt, side: 'TE' },
        { aktor: o.te.id, prosjekt, side: 'BH', team: te },
        { aktor: o.leser.id, prosjekt, side: 'BH', team: bh },
        { aktor: o.leser.id, prosjekt },
        { aktor: o.utenfor.id, prosjekt, side: 'BH', team: bh },
        { aktor: o.bh.id, prosjekt },
        { aktor: o.bh.id, prosjekt: o.annetProsjekt.id, side: 'BH' },
      ];
      for (const k of uten) expect(await lest(k), JSON.stringify(k)).toBe(0);
      const trekk = (k: Kontekst) =>
        transaksjon(o.datalag.kjoeretid.pool, k, (f) =>
          registrerHandling(f, lagt.pakkeId, { handling: 'trukket' })
        );
      for (const k of uten) await expect(trekk(k), JSON.stringify(k)).rejects.toThrow();
    });

    it('de interne notatene er fortsatt teamets, også for godkjenneren og en i to team', async () => {
      const lagt = await leggFram();
      await iTransaksjon(o.datalag.base.pool, kontekst(o.bh), (r) =>
        settInn(r, 'notat', {
          notat_id: randomUUID(),
          sak_id: lagt.sakId,
          prosjekt_id: o.prosjekt.id,
          aktor_id: o.bh.id,
          aktor_rolle: 'BH',
          aktor_team_id: catendaId(o.prosjekt.bhTeam)!,
          tekst: 'Internt notat',
        })
      );
      const notater = async (k: Kontekst) =>
        (
          await transaksjon(o.datalag.kjoeretid.pool, k, (f) =>
            f()
              .input('sak', lagt.sakId)
              .query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.notat WHERE sak_id = @sak')
          )
        ).recordset[0]!.n;
      const hosRaadgiverne = catendaId(raadgiverne)!;
      expect(await notater(kontekst(o.bh))).toBe(1);
      for (const k of [
        { ...kontekst(raadgiver), team: hosRaadgiverne },
        { ...kontekst(godkjenner), team: hosRaadgiverne },
        { ...kontekst(o.bh), team: undefined },
      ])
        expect(await notater(k)).toBe(0);
      expect((await send(raadgiver, lagt.sti)).kropp.status).toBe('aapen');
    });
  });

  it('en som er med i team på begge sider, kan ikke velges og ikke godkjenne (GFK-U34 punkt 3)', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    const teTeamet = o.teammedlemmer[o.prosjekt.teTeam]!;
    o.teammedlemmer[o.prosjekt.teTeam] = [...teTeamet, godkjenner.subjekt];
    await glemTeamlista(o);
    try {
      expect((await leggFram()).svar).toMatchObject({
        status: 422,
        kropp: { error: 'GODKJENNER_IKKE_I_TEAM' },
      });
      expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(403);
      // Radsikkerheten og prosedyren prøver det selv, uansett hva serveren setter i konteksten.
      const forTe = {
        ...kontekst(godkjenner),
        side: 'TE' as const,
        team: catendaId(o.prosjekt.teTeam)!,
      };
      expect(
        await transaksjon(o.datalag.kjoeretid.pool, forTe, (f) =>
          lesPakke(f, lagt.sakId, lagt.pakkeId)
        )
      ).toBe(null);
      await expect(
        transaksjon(o.datalag.kjoeretid.pool, kontekst(godkjenner), (f) =>
          registrerHandling(f, lagt.pakkeId, {
            handling: 'returnert',
            grunn: 'fullmakt',
            kommentar: null,
          })
        )
      ).rejects.toThrow('ikke lenger med i et team hos byggherren');
    } finally {
      o.teammedlemmer[o.prosjekt.teTeam] = teTeamet;
      await glemTeamlista(o);
    }
  });

  it('en som er fjernet fra Catenda-prosjektet, har ingen svar i køen og kan ikke velges, også når medlemslisten i løsningen er gammel (DL-U17 punkt 6)', async () => {
    const eier = () => o.datalag.base.pool.request().input('p', o.prosjekt.id);
    const medlemmene = (
      await eier().query<{
        id: string;
        subjekt: string;
      }>(
        'SELECT LOWER(CONVERT(nvarchar(36), user_id)) AS id, catenda_subject AS subjekt FROM koe.app_project_memberships WHERE project_id = @p AND active = 1'
      )
    ).recordset;
    // Synkroniseringen løser hvert medlem med identiteten sin.
    await eier().query(`
      INSERT koe.app_identities (id, user_id, provider, issuer, subject)
      SELECT NEWID(), m.user_id, N'catenda', N'https://api.catenda.com', m.catenda_subject
        FROM koe.app_project_memberships m WHERE m.project_id = @p
         AND NOT EXISTS (SELECT 1 FROM koe.app_identities i WHERE i.user_id = m.user_id)`);
    const alder = (timer: number) =>
      eier()
        .input('t', -timer)
        .query(
          'UPDATE koe.app_membership_sync SET synced_at = DATEADD(hour, @t, SYSUTCDATETIME()) WHERE project_id = @p'
        );
    const { pakkeId } = await leggFram();
    const { sakId, kommando } = await medAvslaget();
    const brev = await sett(o.bh, sakId, kommando);
    const koen = (url: string) =>
      kall(url, '/api/godkjenninger', { bruker: godkjenner, prosjektId: null });
    const pakken = expect.objectContaining({ pakke_id: pakkeId });
    expect((await koen(server.url)).kropp.godkjenninger).toContainEqual(pakken);
    const egen = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        medlemmer: async () =>
          medlemmene
            .filter((m) => m.id !== godkjenner.id)
            .map(({ subjekt }) => ({ subjekt, navn: 'Testbruker', rolle: 'member' })),
      },
    });
    await alder(2);
    try {
      expect((await koen(egen.url)).kropp.godkjenninger).toEqual([]);
      const svar = await kall(egen.url, `/api/kjerne/saker/${sakId}/godkjenninger`, {
        bruker: o.bh,
        prosjektId: o.prosjekt.id,
        kropp: {
          expected_version: 2,
          kommando_id: randomUUID(),
          kommando: { ...kommando, ...brev },
          godkjenner_id: godkjenner.id,
          kommentar: null,
          stilling: null,
        },
      });
      expect(svar.kropp.error).toBe('GODKJENNER_IKKE_I_TEAM');
    } finally {
      await egen.stopp();
      await eier()
        .input('u', godkjenner.id)
        .query(
          'UPDATE koe.app_project_memberships SET active = 1 WHERE project_id = @p AND user_id = @u'
        );
      await alder(0);
      await settInn(() => o.datalag.base.pool.request(), 'app_sessions', {
        token_hash: sha256((godkjenner = { ...godkjenner, token: randomUUID() }).token),
        user_id: godkjenner.id,
        csrf_token: godkjenner.csrf,
        expires_at: { sql: 'DATEADD(hour, 1, SYSUTCDATETIME())' },
        sist_brukt: { sql: 'SYSUTCDATETIME()' },
      });
      await glemTeamlista(o);
    }
  });

  it('sender godkjenneren en annen tekst enn den kjernen lager, sendes ikke brevet (D-5 i BF-56)', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    const brev = kropp.brev as unknown as Record<string, unknown>;
    const endret = { ...kropp, brev: { ...brev, brevtittel: 'En annen tittel' } };
    expect((await godkjennDet(lagt.sti, endret)).kropp.rule).toBe('ANNEN_BREVTEKST');
    expect(await journalen(lagt.sakId)).toHaveLength(2);
    expect((await send(godkjenner, lagt.sti)).kropp.status).toBe('aapen');
  });

  it('godkjenner byggherren bare forholdet mens regningsarbeidet er ubesvart, kreves ubegrenset fullmakt (GFK-U29 punkt 2)', async () => {
    const { sakId, kommando } = await medAvslaget();
    const krav = await sendKommando(server.url, o, sakId, {
      versjon: 2,
      kommando: {
        type: 'krav',
        spor: 'vederlag',
        innhold: { kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' }] },
      },
    });
    expect(krav.status).toBe(201);
    const [avslag] = kommando.svar;
    const svaret = {
      type: 'brev',
      svar: [{ ...avslag, vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: true } }],
    };
    const { kropp } = await send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger/grunnlag`, {
      expected_version: 3,
      kommando: { ...svaret, ...(await sett(o.bh, sakId, svaret)) },
    });
    expect(kropp).toMatchObject({
      verdi: { beloep: null },
      godkjennere: expect.arrayContaining([
        expect.objectContaining({ id: godkjenner.id }),
        expect.objectContaining({ id: raadgiver.id }),
      ]),
    });
  });

  it('en side som bare begynner med «BH», avvises av prosedyrene (#829)', async () => {
    const lagt = await leggFram();
    const { sakId } = await medAvslaget();
    const lest = await transaksjon(o.datalag.kjoeretid.pool, kontekst(o.bh), (f) =>
      lesPakke(f, lagt.sakId, lagt.pakkeId)
    );
    // Kjøretiden avviser en slik side før basen, så konteksten settes her.
    const medSiden = (bruker: Testbruker, side: string, arbeid: (f: Foresp) => Promise<void>) =>
      iTransaksjon(o.datalag.kjoeretid.pool, { ...kontekst(bruker), side }, arbeid);
    const returner = (f: Foresp) =>
      registrerHandling(f, lagt.pakkeId, {
        handling: 'returnert',
        grunn: 'fullmakt',
        kommentar: null,
      });
    const leggFramNy = (f: Foresp) => lagPakke(f, { ...lest!, pakkeId: randomUUID(), sakId });
    await expect(medSiden(godkjenner, 'BHX', returner)).rejects.toMatchObject({
      cause: { number: 51403 },
    });
    await expect(medSiden(o.bh, 'BHX', leggFramNy)).rejects.toMatchObject({
      cause: { number: 51403 },
    });
    await medSiden(godkjenner, 'BH', returner);
    await medSiden(o.bh, 'BH', leggFramNy);
  });

  it('basen godtar ikke den som la fram svaret, som godkjenner (GFK-U34 punkt 1)', async () => {
    const lagt = await leggFram();
    const { sakId } = await medAvslaget();
    const iBasen = <T>(arbeid: (f: Foresp) => Promise<T>) =>
      transaksjon(o.datalag.kjoeretid.pool, kontekst(o.bh), arbeid);
    const lest = await iBasen((f) => lesPakke(f, lagt.sakId, lagt.pakkeId));
    const ny = { ...lest!, pakkeId: randomUUID(), sakId };
    await expect(
      iBasen((f) => lagPakke(f, { ...ny, godkjennerId: o.bh.id }))
    ).rejects.toBeInstanceOf(UgyldigPakke);
    await iBasen((f) => lagPakke(f, ny));
  });

  it('bare svaret går gjennom godkjenningen, ikke innlegget (GFK-U34 punkt 2)', async () => {
    const { sakId } = await medAvslaget();
    const innlegget = {
      type: 'innlegg',
      gjelder: (await journalen(sakId)).at(-1)!.event_id,
      tittel: 'Tegningen',
      utdypning: 'Tegningen viser arbeidet.',
    };
    const svar = await send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger/grunnlag`, {
      expected_version: 2,
      kommando: { ...innlegget, ...(await sett(o.bh, sakId, innlegget)) },
    });
    expect(svar).toMatchObject({
      status: 400,
      kropp: { message: 'Bare byggherrens svar går gjennom godkjenningen.' },
    });
  });

  const direkte = async (
    bruker: Testbruker,
    sakId: string,
    versjon: number,
    kommando: Record<string, unknown>
  ) =>
    send(bruker, `/api/kjerne/saker/${sakId}/kommandoer`, {
      expected_version: versjon,
      kommando_id: randomUUID(),
      kommando,
    });

  it('et svar sendt direkte avvises, og det samme svaret sendes når det er godkjent (GFK-U34 punkt 1)', async () => {
    const { sakId, kommando } = await medAvslaget();
    const svaret = { ...kommando, ...(await sett(o.bh, sakId, kommando)) };
    const foer = await journalen(sakId);
    for (const [bruker, k] of [
      [o.bh, svaret],
      [godkjenner, { ...kommando, ...(await sett(godkjenner, sakId, kommando)) }],
    ] as const)
      expect(await direkte(bruker, sakId, 2, k)).toMatchObject({
        status: 409,
        kropp: {
          error: 'SVARET_MAA_GODKJENNES',
          message:
            'Svaret må godkjennes før det sendes. Last inn siden på nytt, og legg fram svaret til godkjenning.',
        },
      });
    expect(await journalen(sakId)).toEqual(foer);

    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: 2,
      kommando: svaret,
      godkjenner,
    });
    expect((await direkte(o.bh, sakId, 2, svaret)).kropp.error).toBe('SVARET_MAA_GODKJENNES');
    const godkjent = await send(godkjenner, `${lagt.sti}/godkjenn`, await godkjenningen(lagt));
    expect(godkjent.status).toBe(201);
    expect(await journalen(sakId)).toHaveLength(foer.length + 1);
  });

  it('et svar kjernen avviser, får regelen og meldingen fra kjernen også når det sendes direkte', async () => {
    const { sakId, kommando } = await medAvslaget();
    const svaret = { ...kommando, ...(await sett(o.bh, sakId, kommando)) };
    expect(
      await direkte(o.bh, sakId, 2, { ...svaret, brevtekst: ['En annen tekst.'] })
    ).toMatchObject({ status: 400, kropp: { rule: 'ANNEN_BREVTEKST' } });
    expect(await direkte(o.bh, sakId, 2, kommando)).toMatchObject({
      status: 400,
      kropp: { rule: 'BREVTEKST_MANGLER' },
    });
  });

  it('byggherrens innlegg sendes uten godkjenning (GFK-U34 punkt 2)', async () => {
    const { sakId } = await medAvslaget();
    const innlegget = {
      type: 'innlegg',
      gjelder: (await journalen(sakId)).at(-1)!.event_id,
      tittel: 'Tegningen',
      utdypning: 'Tegningen viser arbeidet.',
    };
    const kommando = { ...innlegget, ...(await sett(o.bh, sakId, innlegget)) };
    expect((await direkte(o.bh, sakId, 2, kommando)).status).toBe(201);
  });

  it('byggherren legger til et dokument med et svar uten godkjenning, og saken er fortsatt ubesvart (GFK-U34 punkt 2, OV-U150 punkt 1)', async () => {
    const { sakId } = await medAvslaget();
    const { kropp } = await lastOppVedlegg(server.url, {
      bruker: o.bh,
      prosjektId: o.prosjekt.id,
      sakId,
      innhold: Buffer.from('%PDF-1.7\n%%EOF\n'),
      filnavn: 'svaret.pdf',
    });
    const lagtTil = await direkte(o.bh, sakId, 2, {
      ...varselIDokument([(kropp.vedlegg as { vedlegg_id: string }).vedlegg_id]),
      innhold: [{ avsender: 'BH', art: 'svar', spor: 'forhold' }],
    });
    expect(lagtTil.status, JSON.stringify(lagtTil.kropp)).toBe(201);
    const u = utledJournal(await journalen(sakId), KJERNE);
    expect(u.dokumentene).toHaveLength(1);
    expect(u.spor.forhold.gjeldendeSvar).toBeNull();
  });

  it('basen godtar ikke en godkjenning uten brevet den sendte (GFK-U7)', async () => {
    const lagt = await leggFram();
    const [, sendtAvTe] = await journalen(lagt.sakId);
    for (const eventId of [randomUUID(), sendtAvTe!.event_id])
      await expect(
        transaksjon(o.datalag.kjoeretid.pool, kontekst(godkjenner), (f) =>
          registrerHandling(f, lagt.pakkeId, {
            handling: 'godkjent',
            fullmakt: { art: 'ubegrenset' },
            stilling: null,
            eventId,
          })
        )
      ).rejects.toBeInstanceOf(UgyldigPakke);
  });

  it('basen godtar ikke et brev godkjenneren sendte tidligere, som svaret i pakken (GFK-U7)', async () => {
    const lagt = await leggFram();
    const innlegget = {
      type: 'innlegg',
      gjelder: (await journalen(lagt.sakId)).at(-1)!.event_id,
      tittel: 'Tegningen',
      utdypning: 'Tegningen viser arbeidet.',
    };
    const sendt = await send(godkjenner, `/api/kjerne/saker/${lagt.sakId}/kommandoer`, {
      expected_version: 2,
      kommando_id: randomUUID(),
      kommando: { ...innlegget, ...(await sett(godkjenner, lagt.sakId, innlegget)) },
    });
    expect(sendt.status).toBe(201);
    const eventId = (await journalen(lagt.sakId)).at(-1)!.event_id;
    await expect(
      transaksjon(o.datalag.kjoeretid.pool, kontekst(godkjenner), (f) =>
        registrerHandling(f, lagt.pakkeId, {
          handling: 'godkjent',
          fullmakt: { art: 'ubegrenset' },
          stilling: null,
          eventId,
        })
      )
    ).rejects.toBeInstanceOf(UgyldigPakke);
  });

  it.each(['saksbehandleren', 'godkjenneren'] as const)(
    'mangler navnet til %s, har brevet identiteten i stedet, og begge underskriverne (GFK-U34 punkt 6)',
    async (hvem) => {
      const uten = hvem === 'godkjenneren' ? godkjenner : o.bh;
      const navn = (n: string) =>
        o.datalag.base.pool
          .request()
          .input('id', uten.id)
          .input('navn', n)
          .query('UPDATE koe.app_users SET name = @navn WHERE id = @id');
      await navn('');
      try {
        const lagt = await leggFram();
        const kropp = await godkjenningen(lagt);
        expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(201);
        const { underskrift } = blankettrammeI((await journalen(lagt.sakId)).at(-1)!)!;
        expect(underskrift.navn.map((u) => u.navn)).toEqual(
          [o.bh, godkjenner].map((b) => (b === uten ? b.id : 'Testbruker'))
        );
      } finally {
        await navn('Testbruker');
      }
    }
  );

  describe('en dagmulktbelagt frist på en lørdag (GFK-U43, GFK-U24)', () => {
    const SATS = 3000;
    beforeAll(async () => {
      const eier = () => o.datalag.base.pool.request();
      await settInn(eier, 'kontraktssum', { prosjekt_id: o.prosjekt.id, kontraktssum: 100_000 });
      await settInn(eier, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 1,
        navn: 'Sluttfrist',
        dato: '2027-07-03',
        fristtype: 'overtakelsesfrist',
        dagmulktbelagt: true,
      });
      await settInn(eier, 'dagmulktsats', {
        prosjekt_id: o.prosjekt.id,
        fristtype: 'overtakelsesfrist',
        promille: 1,
        minstebeloep: SATS,
      });
      fristene = [{ fristId: 1, nummer: null, navn: 'Sluttfrist' }];
    });

    it.each([
      ['ingen', null, null],
      ['bare vederlagskravet', 125_000, null],
      ['bare fristkravet', null, 17 * SATS],
      ['begge', 125_000, 17 * SATS],
    ] as const)(
      'fullmakten når %s er sendt på nytt etter godtatt innsigelse etter punkt 32.2 (#3631, 8145555815)',
      async (_, vederlag, frist) => {
        const { sakId, kommando } = await medAvslaget();
        const krevFrist = () =>
          teSender(
            sakId,
            {
              type: 'krav',
              spor: 'frist',
              innhold: { frister: [{ frist_id: 1, dager: 20 }] },
              utdypning: 'Gravingen tar 20 dager til.',
            },
            fristene
          );
        await teKrever(sakId, 125_000);
        await krevFrist();
        const svar = (iTide: boolean) => ({
          ...kommando.svar[0]!,
          vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: iTide },
          utdypninger: iTide
            ? {}
            : { [FORHOLDSPUNKTET]: 'Varselet kom først etter at arbeidet var ferdig.' },
        });
        const foerste = await leggesFram(sakId, { type: 'brev', svar: [svar(false)] });
        await sendesAvGodkjenneren(foerste);
        const erstatter = utledJournal(await journalen(sakId), KJERNE).spor.forhold.gjeldendeSvar!
          .id;
        await teSender(sakId, {
          type: 'aksept',
          spor: 'forhold',
          svar: erstatter,
          regelversjon: KJERNE.regler.versjon,
        });
        if (vederlag !== null) await teKrever(sakId, vederlag);
        if (frist !== null) await krevFrist();

        const lagt = await leggesFram(sakId, { type: 'revisjon', erstatter, svar: svar(true) });
        const foer = await journalen(sakId);
        const kropp = await godkjenningen(lagt);
        const gulv = (vederlag ?? 0) + (frist ?? 0);
        const beloep = vederlag === null || frist === null ? null : gulv;
        const avvis = async (fullmakt: pakker.Fullmakt) => {
          expect(await godkjennDet(lagt.sti, { ...kropp, fullmakt })).toMatchObject({
            status: 409,
            kropp: { error: 'FULLMAKTEN_ER_ENDRET' },
          });
        };
        if (beloep === null) {
          await avvis({ art: 'beloep', beloep: gulv });
          if (gulv > 0) await avvis({ art: 'beloep', beloep: 0 });
          await avvis({ art: 'beloep', beloep: 1_000_000 });
        } else {
          await avvis({ art: 'ubegrenset' });
          await avvis({ art: 'beloep', beloep: beloep - 0.01 });
          await avvis({ art: 'beloep', beloep: beloep + 0.01 });
        }
        expect(await journalen(sakId)).toHaveLength(foer.length);
        expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
          beloep_lagt_fram: beloep,
          verdi: {
            beloep,
            gulv,
            deler: [
              { spor: 'vederlag', kilde: 'kravet', beloep: vederlag },
              { spor: 'frist', kilde: 'kravet', beloep: frist },
            ],
          },
        });
        const fullmakt = beloep === null ? { art: 'ubegrenset' } : { art: 'beloep', beloep };
        const sendt = await godkjennDet(lagt.sti, { ...kropp, fullmakt });
        expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
        expect(await journalen(sakId)).toHaveLength(foer.length + 1);
      }
    );

    // C1 i #3629, del D i #818. Brevene får basens tidspunkt. Fra lørdag 3. juli 2027 er
    // 12 av 14 og 6 av 7 kalenderdager hverdager. Søndagene 4. og 11. juli teller ikke.
    it.each([false, true])(
      'C1 – 14 betingede dager faller bort med innsigelsen etter 32.2. Nytt fristkrav mens revisjonen venter: %s (GFK-U54, GFK-U43)',
      async (nyttKrav) => {
        const { sakId, kommando } = await medAvslaget();
        const krev = (dager: number) =>
          teSender(
            sakId,
            {
              type: 'krav',
              spor: 'frist',
              innhold: { frister: [{ frist_id: 1, dager }] },
              utdypning: `Fundamenteringen tar ${dager} dager til.`,
            },
            fristene
          );
        await krev(14);
        const krav = utledJournal(await journalen(sakId), KJERNE).spor.frist.gjeldendeKrav!;
        const gjelder = innholdIFristen(krav).frister[0]!.id;
        const forhold = kommando.svar[0]!;
        const foerste = await leggesFram(sakId, {
          type: 'brev',
          svar: [
            {
              ...forhold,
              vurderinger: { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: false },
              utdypninger: {
                [FORHOLDSPUNKTET]: 'Varselet kom for sent. Vi frafaller subsidiært pålegget.',
              },
            },
            {
              spor: 'frist',
              gjelder: krav.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: {
                frist_varsel_ok: true,
                spesifisert_krav_ok: true,
                vilkar_oppfylt: true,
                frister: [{ dager: 14 }],
              },
              resultat: { frister: [{ gjelder, resultat: 'godkjent', godkjent_dager: 14 }] },
            },
          ],
        });
        const verdiFoer = 12 * SATS;
        expect((await pakken(godkjenner, foerste.sti)).verdi).toMatchObject({
          beloep: verdiFoer,
          frister: [{ fristId: 1, dager: 14, hverdager: 12, verdi: verdiFoer }],
        });
        await sendesAvGodkjenneren(foerste);
        const betinget = utledJournal(await journalen(sakId), KJERNE);
        expect(enighetensVirkning(betinget, 'frist')).toBe('betinget');
        expect(betinget.spor.frist.enighet?.grunnlag.utfall.frister).toMatchObject([{ dager: 14 }]);
        const erstatter = betinget.spor.forhold.gjeldendeSvar!.id;
        await teSender(sakId, {
          type: 'aksept',
          spor: 'forhold',
          svar: erstatter,
          regelversjon: KJERNE.regler.versjon,
        });
        // Bare fristkravet skal gjøre fullmakten ukjent.
        await teKrever(sakId, 125_000);
        const lagt = await leggesFram(sakId, {
          type: 'revisjon',
          erstatter,
          svar: {
            ...forhold,
            vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
            utdypninger: {},
          },
        });
        expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
          beloep_lagt_fram: null,
          kravendring: null,
          verdi: {
            beloep: null,
            gulv: 125_000,
            frister: [],
            deler: [
              { spor: 'vederlag', kilde: 'kravet', beloep: 125_000, ukjent: null },
              { spor: 'frist', kilde: 'kravet', beloep: null, ukjent: 'krav_ikke_sendt' },
            ],
          },
        });
        if (nyttKrav) {
          await krev(7);
          expect(await pakken(godkjenner, lagt.sti)).toMatchObject({
            venter_paa_deg: true,
            kravendring: null,
            beloep_lagt_fram: null,
            verdi: {
              beloep: 143_000,
              frister: [{ fristId: 1, dager: 7, hverdager: 6, verdi: 18_000 }],
            },
          });
        }
        const foer = await journalen(sakId);
        const kropp = await godkjenningen(lagt);
        const ubegrenset = { art: 'ubegrenset' };
        const medNyttKrav = { art: 'beloep', beloep: 143_000 };
        // Bare bekreftelsen endres mellom avvisning og gyldig forsøk.
        expect(
          await godkjennDet(lagt.sti, {
            ...kropp,
            fullmakt: nyttKrav ? ubegrenset : { art: 'beloep', beloep: 125_000 + verdiFoer },
          })
        ).toMatchObject({ status: 409, kropp: { error: 'FULLMAKTEN_ER_ENDRET' } });
        expect(await journalen(sakId)).toEqual(foer);
        const fullmakt = nyttKrav ? medNyttKrav : ubegrenset;
        const sendt = await godkjennDet(lagt.sti, { ...kropp, fullmakt });
        expect(sendt).toMatchObject({ status: 201, kropp: { fullmakt } });
        const etter = await journalen(sakId);
        expect(etter.slice(0, -1)).toEqual(foer);
        expect(etter.at(-1)!.event_id).toBe(sendt.kropp.event_id);
        const u = utledJournal(etter, KJERNE);
        expect(u.forholdAvklart).toBe(true);
        expect(u.spor.frist.enighet).toBeNull();
        const staar = u.spor.frist.gjeldendeKrav;
        if (nyttKrav)
          expect(innholdIFristen(staar!).frister).toMatchObject([{ frist_id: 1, dager: 7 }]);
        else expect(staar).toBeNull();
      }
    );

    /** Et svar til godkjenning som gir én kalenderdag. Søndagen har ingen dagmulkt, og mandagen har. */
    async function enDag(fristId = 1) {
      const { sakId, kommando } = await medAvslaget();
      const kravet = {
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ frist_id: fristId, dager: 1 }] },
        utdypning: 'Arbeidet tar en dag til.',
      };
      const krav = await sendMedTekst(server.url, o, sakId, {
        versjon: 2,
        kommando: await medLaastTekst(o, sakId, kravet, undefined, 'TE', fristene),
      });
      expect(krav.status).toBe(201);
      const u = utledJournal(await journalen(sakId), KJERNE);
      const [linje] = innholdIFristen(u.spor.frist.gjeldendeKrav!).frister;
      const [avslag] = kommando.svar;
      const saken = `/api/kjerne/saker/${sakId}/godkjenninger`;
      const legg = async (versjon: number, svaret: Record<string, unknown>) => {
        const pakkeId = randomUUID();
        const lagt = await send(o.bh, saken, {
          expected_version: versjon,
          kommando_id: pakkeId,
          kommando: { ...svaret, ...(await sett(o.bh, sakId, svaret)) },
          godkjenner_id: godkjenner.id,
        });
        expect(lagt.kropp).toMatchObject({ success: true });
        return { sakId, pakkeId, sti: `${saken}/${pakkeId}` };
      };
      // Vederlagskravet er ikke sendt, så godkjenningen av forholdet krever ubegrenset fullmakt.
      const forholdet = await legg(3, {
        type: 'brev',
        svar: [{ ...avslag, vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: true } }],
      });
      const fullmakt = { art: 'ubegrenset' };
      const godkjent = await godkjenningen(forholdet, { fullmakt });
      expect((await send(godkjenner, `${forholdet.sti}/godkjenn`, godkjent)).status).toBe(201);
      return legg(4, {
        type: 'brev',
        svar: [
          {
            ...avslag,
            spor: 'frist',
            gjelder: u.spor.frist.gjeldendeKrav!.id,
            resultat: {
              frister: [{ gjelder: linje!.id, resultat: 'godkjent', godkjent_dager: 1 }],
            },
            vurderinger: {
              frist_varsel_ok: true,
              spesifisert_krav_ok: true,
              vilkar_oppfylt: true,
              frister: [{ dager: 1 }],
            },
            utdypninger: {},
          },
        ],
      });
    }

    /** Svaret som godkjenner forholdet, lagt fram etter et vederlagskrav på 300 000 kr og et krav om sju dager. */
    async function medGodkjentForhold() {
      const { sakId, kommando } = await medAvslaget();
      await teKrever(sakId, 300_000);
      const fristkravet = {
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ frist_id: 1, dager: 7 }] },
        utdypning: 'Arbeidet tar en uke til.',
      };
      await teSender(sakId, fristkravet, fristene);
      const [avslag] = kommando.svar;
      const svaret = {
        type: 'brev',
        svar: [{ ...avslag, vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: true } }],
      };
      const lagt = await leggFramSvaret(server.url, o, sakId, {
        versjon: 4,
        kommando: { ...svaret, ...(await sett(o.bh, sakId, svaret)) },
        godkjenner,
        tillegg: { stilling: 'Prosjektleder' },
      });
      return { sakId, sti: lagt.sti };
    }

    it('returnerer godkjenneren svaret uten fullmakt etter at vederlagskravet er hevet, får saksbehandleren beløpet slik det er nå (GFK-U43)', async () => {
      const { sakId, sti } = await medGodkjentForhold();
      await teKrever(sakId, 500_000);
      const retur = await send(godkjenner, `${sti}/returner`, { grunn: 'fullmakt' });
      expect(retur.status, JSON.stringify(retur.kropp)).toBe(200);
      const { kropp } = await send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger`);
      expect(kropp.godkjenninger).toMatchObject([
        { handling: { handling: 'returnert' }, verdi: { beloep: 500_000 + 6 * SATS } },
      ]);
    });

    it('hever totalentreprenøren vederlagskravet, blir svaret på forholdet hos godkjenneren, som bekrefter det nye beløpet (GFK-U43)', async () => {
      const { sakId, sti } = await medGodkjentForhold();
      const foer = await pakken(o.bh, sti);
      const lagtFram = foer.verdi.beloep!;
      expect(lagtFram).toBe(300_000 + 6 * SATS);
      const medFullmakt = async (beloep: number) =>
        godkjenningen({ sakId, sti }, { fullmakt: { art: 'beloep', beloep } });
      const lestFoer = await medFullmakt(lagtFram);

      await teInnlegg(sakId);
      await teKrever(sakId, 500_000);

      const naa = lagtFram + 200_000;
      const endret = { verdi: { beloep: naa }, beloep_lagt_fram: lagtFram, kravendring: null };
      for (const leser of [godkjenner, o.bh])
        expect(await pakken(leser, sti)).toMatchObject({ ...endret, brev: foer.brev });
      const listen = await send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger`);
      expect(listen.kropp.godkjenninger).toMatchObject([endret]);
      const koen = await send(godkjenner, '/api/godkjenninger');
      expect(koen.kropp.godkjenninger).toContainEqual(
        expect.objectContaining({ sak_id: sakId, beloep: naa, beloep_lagt_fram: lagtFram })
      );

      // Verken siden fra før kravet eller det nye brevet med den gamle fullmakten sender svaret.
      for (const kropp of [lestFoer, await medFullmakt(lagtFram)])
        expect((await godkjennDet(sti, kropp)).kropp.error).toBe('FULLMAKTEN_ER_ENDRET');
      // Den nye fullmakten med brevet fra før kravet gjør det heller ikke.
      const gammeltBrev = { ...lestFoer, fullmakt: { art: 'beloep', beloep: naa } };
      expect((await godkjennDet(sti, gammeltBrev)).kropp.rule).toBe('ANNEN_BREVTEKST');
      expect(await journalen(sakId)).toHaveLength(6);

      const godkjent = await godkjennDet(sti, await medFullmakt(naa));
      expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
      const rad = (await journalen(sakId)).at(-1)!;
      expect(forhaandsvistBrev(rad)!.brevtekst).toEqual(foer.brev.brevtekst);
    });

    it('godkjennes to svar samtidig, regnes verdien av det andre etter det første, og køen viser den', async () => {
      const lagt = [await enDag(), await enDag()];
      for (const { sti } of lagt)
        expect((await send(godkjenner, sti)).kropp.godkjenning).toMatchObject({
          verdi: { beloep: 0 },
          beloep_lagt_fram: 0,
        });
      const kropper = [await godkjenningen(lagt[0]!), await godkjenningen(lagt[1]!)];
      const { pool } = o.datalag.base;
      // Begge venter etter at de har regnet verdien, eller på hverandre før de regner den.
      const svarene = await iTransaksjon(pool, null, async (r) => {
        await r().query('SELECT COUNT(*) AS n FROM koe.skrivetidspunkt WITH (TABLOCKX, HOLDLOCK)');
        const begge = lagt.map((l, i) => send(godkjenner, `${l.sti}/godkjenn`, kropper[i]));
        await vi.waitFor(
          async () => {
            const venter = await pool.request().query<{ n: number }>(
              `SELECT COUNT(*) AS n FROM sys.dm_exec_requests
                WHERE blocking_session_id <> 0 AND database_id = DB_ID()`
            );
            expect(venter.recordset[0]!.n).toBeGreaterThanOrEqual(2);
          },
          { timeout: 8000, interval: 50 }
        );
        return { begge };
      });
      const utfall = await Promise.all(svarene.begge);
      expect(utfall.map((s) => s.kropp.error ?? s.status).sort()).toEqual([
        201,
        'FULLMAKTEN_ER_ENDRET',
      ]);
      const igjen = lagt[utfall.findIndex((s) => s.status !== 201)]!;
      const koen = (await send(godkjenner, '/api/godkjenninger')).kropp.godkjenninger;
      expect(koen).toContainEqual(
        expect.objectContaining({ pakke_id: igjen.pakkeId, beloep: SATS, beloep_lagt_fram: 0 })
      );
      const { kropp } = await send(o.bh, `/api/kjerne/saker/${igjen.sakId}/godkjenninger`);
      const endret = { verdi: { beloep: SATS }, beloep_lagt_fram: 0 };
      expect((kropp.godkjenninger as object[])[0]).toMatchObject(endret);
      expect((await send(o.bh, igjen.sti)).kropp.godkjenning).toMatchObject(endret);

      // En fane med den nye verdien godkjenner først, og så den som ble åpnet før verdien ble endret.
      const fullmakt = { art: 'beloep', beloep: SATS };
      const foerste = await send(
        godkjenner,
        `${igjen.sti}/godkjenn`,
        await godkjenningen(igjen, { fullmakt })
      );
      expect(foerste).toMatchObject({ status: 201, kropp: { fullmakt } });
      const gammel = kropper[lagt.indexOf(igjen)];
      expect(await send(godkjenner, `${igjen.sti}/godkjenn`, gammel)).toMatchObject({
        status: 201,
        kropp: { event_id: foerste.kropp.event_id, fullmakt },
      });
    });

    // Kilder: GFK-U29 punkt 7 og 8, GFK-U43 og EO-U77 punkt 4. Svaret fra oppdragsgiver 31.12 i #3635.
    describe('et brev i en annen sak sendes samtidig med godkjenningen (#3635)', () => {
      let sisteFrist = 1;
      /** En egen frist på den samme lørdagen, så dagene i de andre prøvene ikke flytter den. */
      async function nyFrist() {
        const fristId = ++sisteFrist;
        const navn = `Frist ${fristId}`;
        await settInn(() => o.datalag.base.pool.request(), 'kontraktsfrist', {
          prosjekt_id: o.prosjekt.id,
          frist_id: fristId,
          navn,
          dato: '2027-07-03',
          fristtype: 'overtakelsesfrist',
          dagmulktbelagt: true,
        });
        fristene = [...fristene, { fristId, nummer: null, navn }];
        return fristId;
      }

      /** Byggherren har avslått forholdet og subsidiært godkjent én av to dager. */
      async function medSubsidiaerDag(fristId: number) {
        const { sakId, kommando } = await medAvslaget();
        await teSender(
          sakId,
          {
            type: 'krav',
            spor: 'frist',
            innhold: { frister: [{ frist_id: fristId, dager: 2 }] },
            utdypning: 'Arbeidet tar to dager til.',
          },
          fristene
        );
        const krav = utledJournal(await journalen(sakId), KJERNE).spor.frist.gjeldendeKrav!;
        const [linje] = innholdIFristen(krav).frister;
        const [avslag] = kommando.svar;
        const lagt = await leggesFram(sakId, {
          type: 'brev',
          svar: [
            avslag,
            {
              ...avslag,
              spor: 'frist',
              gjelder: krav.id,
              resultat: {
                frister: [{ gjelder: linje!.id, resultat: 'delvis_godkjent', godkjent_dager: 1 }],
              },
              vurderinger: {
                frist_varsel_ok: true,
                spesifisert_krav_ok: true,
                vilkar_oppfylt: true,
                frister: [{ dager: 1 }],
              },
              utdypninger: {},
              utdypning: 'Én dag er nok.',
            },
          ],
        });
        await sendesAvGodkjenneren(lagt);
        return sakId;
      }

      /** Godtakelsen av svaret på fristkravet, klar til å sendes. */
      async function godtakelsen(sakId: string) {
        const journal = await journalen(sakId);
        const { gjeldendeSvar } = utledJournal(journal, KJERNE).spor.frist;
        const aksept = {
          type: 'aksept',
          spor: 'frist',
          svar: gjeldendeSvar!.id,
          regelversjon: KJERNE.regler.versjon,
        };
        const kropp = {
          expected_version: journal.length,
          kommando_id: randomUUID(),
          kommando: await medLaastTekst(o, sakId, aksept, undefined, 'TE', fristene),
        };
        return () => send(o.te, `/api/kjerne/saker/${sakId}/kommandoer`, kropp);
      }

      type Brev = { send: () => ReturnType<typeof send> };
      const BREVENE: [string, number, (fristId: number) => Promise<Brev>][] = [
        [
          'endringsordren med én dag',
          SATS,
          async (fristId) => ({
            send: () =>
              sendesSomOrdre([], {
                poster: [
                  {
                    spor: 'frist',
                    gjelder: [],
                    omtale: 'Teknisk rom.',
                    frister: [{ frist_id: fristId, dager: 1 }],
                  },
                ],
              }),
          }),
        ],
        [
          'godtakelsen av én subsidiær dag',
          SATS,
          async (fristId) => ({ send: await godtakelsen(await medSubsidiaerDag(fristId)) }),
        ],
        ['endringsordren uten dager', 0, async () => ({ send: () => sendesSomOrdre([]) })],
      ];

      /** Låsene på prosjektet som er gitt (`GRANT`) eller som noen venter på (`WAIT`). */
      async function prosjektlaaser(status: 'GRANT' | 'WAIT') {
        const { recordset } = await o.datalag.base.pool.request().input('status', status).query<{
          n: number;
        }>(`SELECT COUNT(*) AS n FROM sys.dm_tran_locks
             WHERE resource_type = N'APPLICATION' AND resource_database_id = DB_ID()
               AND resource_description LIKE N'%koe.godkjenning:%' AND request_status = @status`);
        return recordset[0]!.n;
      }
      const venterTil = (status: 'GRANT' | 'WAIT', antall = 1) =>
        vi.waitFor(async () => expect(await prosjektlaaser(status)).toBe(antall), {
          timeout: 8000,
          interval: 25,
        });

      /** Kjører `arbeid` mens `tabell` er sperret, så den som har prosjektlåsen, ikke blir ferdig. */
      const medSperret = <T>(tabell: string, arbeid: () => Promise<T>) =>
        iTransaksjon(o.datalag.base.pool, null, async (r) => {
          await r().query(`SELECT COUNT(*) AS n FROM koe.${tabell} WITH (TABLOCKX, HOLDLOCK)`);
          return arbeid();
        });

      it.each(BREVENE)(
        'er godkjenningen først, venter %s, og svaret sendes med fullmakten til 0 kr',
        async (_, __, lag) => {
          const fristId = await nyFrist();
          const brevet = await lag(fristId);
          const b = await enDag(fristId);
          const kropp = await godkjenningen(b);
          const begge = await medSperret('godkjenningshandling', async () => {
            const godkjent = godkjennDet(b.sti, kropp);
            await venterTil('GRANT');
            const sendt = brevet.send();
            await venterTil('WAIT');
            return { godkjent, sendt };
          });
          const godkjent = await begge.godkjent;
          expect(godkjent, JSON.stringify(godkjent.kropp)).toMatchObject({
            status: 201,
            kropp: { fullmakt: { art: 'beloep', beloep: 0 } },
          });
          const sendt = await begge.sendt;
          expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
          const tid = async (sakId: string) => (await journalen(sakId)).at(-1)!.tidsstempel;
          const annen = (sendt.kropp.sak_id as string | undefined) ?? null;
          if (annen) expect((await tid(annen)) > (await tid(b.sakId))).toBe(true);
        }
      );

      it.each(BREVENE)(
        'er %s først, regnes fullmakten etter brevet (%i kr)',
        async (_, verdi, lag) => {
          const fristId = await nyFrist();
          const brevet = await lag(fristId);
          const b = await enDag(fristId);
          const kropp = await godkjenningen(b);
          const lengde = (await journalen(b.sakId)).length;
          const begge = await medSperret('skrivetidspunkt', async () => {
            const sendt = brevet.send();
            await venterTil('GRANT');
            const godkjent = godkjennDet(b.sti, kropp);
            await venterTil('WAIT');
            return { godkjent, sendt };
          });
          const sendt = await begge.sendt;
          expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
          const godkjent = await begge.godkjent;
          if (!verdi) {
            expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
            return;
          }
          expect(godkjent).toMatchObject({
            status: 409,
            kropp: { error: 'FULLMAKTEN_ER_ENDRET' },
          });
          expect(await journalen(b.sakId)).toHaveLength(lengde);
          expect(await pakken(godkjenner, b.sti)).toMatchObject({
            verdi: { beloep: verdi },
            venter_paa_deg: true,
          });
          await sendesAvGodkjenneren(b);
          expect(await journalen(b.sakId)).toHaveLength(lengde + 1);
        }
      );

      const te = () => ({
        aktor: o.te.id,
        prosjekt: o.prosjekt.id,
        side: 'TE' as const,
        team: catendaId(o.prosjekt.teTeam)!,
      });
      const tarLaasen = (k: Kontekst) =>
        iTransaksjon(o.datalag.kjoeretid.pool, k as never, (r) =>
          r().execute('koe_api.laas_godkjenningene')
        );

      it('får ikke brevet låsen, er det ikke sendt, og meldingen sier bare at avsenderen kan prøve igjen', async () => {
        const fristId = await nyFrist();
        const sakId = await medSubsidiaerDag(fristId);
        const lagt = await enDag(fristId);
        const kropp = await godkjenningen(lagt);
        const foer = await journalen(lagt.sakId);
        const ordren = randomUUID();
        let godta!: Awaited<ReturnType<typeof godtakelsen>>;
        let medInnlegget!: Journalrad[];
        const opptatt = {
          status: 503,
          kropp: {
            success: false,
            error: 'MIDLERTIDIG_OPPTATT',
            message: 'Brevet ble ikke sendt. Prøv igjen om litt.',
          },
        };
        await iTransaksjon(o.datalag.kjoeretid.pool, kontekst(o.bh), async (r) => {
          await r().execute('koe_api.laas_godkjenningene');
          // Innlegget endrer ikke dagene og venter ikke.
          await teInnlegg(sakId);
          medInnlegget = await journalen(sakId);
          godta = await godtakelsen(sakId);
          const svarene = await Promise.all([
            godta(),
            sendesSomOrdre([], {}, ordren),
            godkjennDet(lagt.sti, kropp),
          ]);
          for (const { status, kropp } of svarene) expect({ status, kropp }).toEqual(opptatt);
        });
        expect(await journalen(sakId)).toEqual(medInnlegget);
        expect(await journalen(lagt.sakId)).toEqual(foer);
        expect((await send(godkjenner, lagt.sti)).kropp).toMatchObject({
          status: 'aapen',
          godkjenning: { venter_paa_deg: true, handling: null },
        });
        const sakerMed = (id: string) =>
          iTransaksjon(o.datalag.base.pool, kontekst(o.bh), async (r) => {
            const { recordset } = await r()
              .input('id', id)
              .query('SELECT sak_id FROM koe.sak_metadata WHERE sak_id = @id');
            return recordset.length;
          });
        expect(await sakerMed(ordren)).toBe(0);
        expect(await sakerMed(sakId), 'kontroll').toBe(1);

        // De samme forsøkene, med samme kommando-ID, lagres når låsen er ledig.
        expect((await godkjennDet(lagt.sti, kropp)).status).toBe(201);
        expect(await journalen(lagt.sakId)).toHaveLength(foer.length + 1);
        const igjen = await godta();
        expect(igjen.status, JSON.stringify(igjen.kropp)).toBe(201);
        // Totalentreprenøren får det samme svaret som når ingen godkjenning pågår.
        expect(Object.keys(igjen.kropp).sort()).toEqual(['event_id', 'success', 'versjon']);
      }, 40_000);

      it('er svaret sendt fra en annen fane mens denne ventet på låsen, får godkjenneren vite at det er sendt', async () => {
        const b = await enDag(await nyFrist());
        const [en, to] = [await godkjenningen(b), await godkjenningen(b)];
        const lengde = (await journalen(b.sakId)).length;
        const { pool } = o.datalag.kjoeretid;
        const holder = (arbeid: () => Promise<unknown>) =>
          iTransaksjon(pool, kontekst(o.bh), async (r) => {
            await r().execute('koe_api.laas_godkjenningene');
            return arbeid();
          });
        // Køen på låsen: den første fanen, et annet brev som holder den til fristen går ut, og denne fanen.
        let denne!: ReturnType<typeof send>;
        const { foerste, brevet } = (await holder(async () => {
          const foerste = godkjennDet(b.sti, en);
          await venterTil('WAIT', 1);
          const brevet = holder(() => denne);
          await venterTil('WAIT', 2);
          denne = godkjennDet(b.sti, to);
          await venterTil('WAIT', 3);
          return { foerste, brevet };
        })) as { foerste: ReturnType<typeof send>; brevet: Promise<unknown> };
        const sendt = await foerste;
        expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
        await brevet;
        expect(await denne).toMatchObject({
          status: 201,
          kropp: { success: true, event_id: sendt.kropp.event_id },
        });
        expect(await journalen(b.sakId)).toHaveLength(lengde + 1);
      }, 40_000);

      it.each(['feiler', 'gir ingen tilgang'] as const)(
        'avgjør tidsavbruddet svaret når den nye lesingen av svaret %s',
        async (lesingen) => {
          const b = await enDag(await nyFrist());
          const kropp = await godkjenningen(b);
          const foer = await journalen(b.sakId);
          const les = pakker.lesPakke;
          const vakt = vi.spyOn(pakker, 'lesPakke').mockImplementationOnce(les);
          vakt.mockImplementationOnce(async () => {
            if (lesingen === 'feiler') throw new Error('Basen svarer ikke');
            return null;
          });
          try {
            const svar = await iTransaksjon(o.datalag.kjoeretid.pool, kontekst(o.bh), async (r) => {
              await r().execute('koe_api.laas_godkjenningene');
              return godkjennDet(b.sti, kropp);
            });
            expect(vakt).toHaveBeenCalledTimes(2);
            expect(svar).toMatchObject({ status: 503, kropp: { error: 'MIDLERTIDIG_OPPTATT' } });
          } finally {
            vakt.mockRestore();
          }
          expect(await journalen(b.sakId)).toEqual(foer);
        },
        40_000
      );

      it('begge parter tar låsen i sitt eget prosjekt og får ingenting tilbake, og andre avvises', async () => {
        for (const k of [te(), kontekst(o.bh)]) {
          const svar = await tarLaasen(k);
          expect(svar.recordsets).toEqual([]);
          expect(svar.output).toEqual({});
        }
        const { id: prosjekt, teTeam, bhTeam } = o.prosjekt;
        const uten: Kontekst[] = [
          { aktor: o.leser.id, prosjekt, side: 'BH', team: catendaId(bhTeam)! },
          { aktor: o.utenfor.id, prosjekt, side: 'TE', team: catendaId(teTeam)! },
          { aktor: o.te.id, prosjekt },
          { aktor: o.te.id, prosjekt: o.annetProsjekt.id, side: 'TE' },
        ];
        for (const k of uten)
          await expect(tarLaasen(k), JSON.stringify(k)).rejects.toMatchObject({ number: 51403 });
      });
    });
  });

  describe('samtidige og gjentatte forsøk', () => {
    it('byggherren har høyst ett svar på forholdet til godkjenning i saken, også når to legges fram samtidig', async () => {
      const { sakId, kommando } = await medAvslaget();
      const brev = { ...kommando, ...(await sett(o.bh, sakId, kommando)) };
      const nytt = () =>
        send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger`, {
          expected_version: 2,
          kommando_id: randomUUID(),
          kommando: brev,
          godkjenner_id: godkjenner.id,
          stilling: null,
          kommentar: null,
        });
      const svarene = await Promise.all([nytt(), nytt(), nytt()]);
      expect(svarene.map((s) => s.status).sort()).toEqual([201, 409, 409]);
      expect((await nytt()).kropp.error).toBe('SVAR_VENTER_ALT');
    });

    it('godkjennes og trekkes svaret samtidig, gjelder den ene, og brevet er sendt bare når det er godkjent', async () => {
      const lagt = await leggFram();
      const kropp = await godkjenningen(lagt);
      const [godkjent, trukket] = await Promise.all([
        send(godkjenner, `${lagt.sti}/godkjenn`, kropp),
        send(o.bh, `${lagt.sti}/trekk`, {}),
      ]);
      expect([
        [201, 409],
        [409, 200],
      ]).toContainEqual([godkjent.status, trukket.status]);
      expect(await journalen(lagt.sakId)).toHaveLength(godkjent.status === 201 ? 3 : 2);
    });

    it.each(['godkjenn', 'returner'] as const)(
      'går svaret på lagringen tapt, er utfallet usikkert, og det samme forsøket en gang til sier at det er lagret: %s (#3389)',
      async (handling) => {
        const lagt = await leggFram();
        const kropp =
          handling === 'godkjenn'
            ? await godkjenningen(lagt)
            : { grunn: 'endres', kommentar: 'Vis til tegningen.' };
        const handlinger = () =>
          iTransaksjon(o.datalag.base.pool, kontekst(o.bh), async (r) => {
            const rader = await r()
              .input('id', lagt.pakkeId)
              .query('SELECT handling FROM koe.godkjenningshandling WHERE pakke_id = @id');
            return rader.recordset.length;
          });
        const tapt = tapSvaretNaarLagret(
          o.datalag.kjoeretid.pool,
          async () => (await handlinger()) > 0
        );
        const foerste = await send(godkjenner, `${lagt.sti}/${handling}`, kropp);
        expect(tapt()).toBe(true);
        expect([foerste.status, foerste.kropp.error]).toEqual([503, 'UTFALL_USIKKERT']);
        const igjen = await send(godkjenner, `${lagt.sti}/${handling}`, kropp);
        expect(igjen.status).toBe(handling === 'godkjenn' ? 201 : 200);
        expect(await handlinger()).toBe(1);
        expect(await journalen(lagt.sakId)).toHaveLength(handling === 'godkjenn' ? 3 : 2);
      }
    );

    it('godkjenner hen på nytt fra en annen fane, er svaret at brevet er sendt', async () => {
      const lagt = await leggFram();
      const [en, to] = [await godkjenningen(lagt), await godkjenningen(lagt)];
      const foerste = await send(godkjenner, `${lagt.sti}/godkjenn`, en);
      const andre = await send(godkjenner, `${lagt.sti}/godkjenn`, to);
      expect(andre).toMatchObject({ status: 201, kropp: { event_id: foerste.kropp.event_id } });
      expect(await journalen(lagt.sakId)).toHaveLength(3);
    });

    it('to like forsøk samtidig gir samme svar: å legge fram, returnere og godkjenne', async () => {
      const { sakId, kommando } = await medAvslaget();
      const pakkeId = randomUUID();
      const kropp = {
        expected_version: 2,
        kommando_id: pakkeId,
        kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
        godkjenner_id: godkjenner.id,
        kommentar: null,
        stilling: null,
      };
      const saken = `/api/kjerne/saker/${sakId}/godkjenninger`;
      const samtidig = async (sti: string, bruker: Testbruker, k: object) =>
        (await Promise.all([1, 2, 3].map(() => send(bruker, sti, k)))).map((x) => x.status);
      expect(await samtidig(saken, o.bh, kropp)).toEqual([201, 201, 201]);
      const godkjent = await godkjenningen({ sakId, sti: `${saken}/${pakkeId}` });
      expect(await samtidig(`${saken}/${pakkeId}/godkjenn`, godkjenner, godkjent)).toEqual([
        201, 201, 201,
      ]);
      expect(await journalen(sakId)).toHaveLength(3);

      await medByttetTeam(o, godkjenner.subjekt, [o.prosjekt.bhTeam, raadgiverne], async () => {
        const ny = await leggFram();
        const retur = { grunn: 'endres', kommentar: 'Vis til tegningen.' };
        expect(await samtidig(`${ny.sti}/returner`, godkjenner, retur)).toEqual([200, 200, 200]);
      });
    });

    it('en retur med en annen kommentar enn den lagrede avvises', async () => {
      const lagt = await leggFram();
      const retur = (kommentar: string) =>
        send(godkjenner, `${lagt.sti}/returner`, { grunn: 'endres', kommentar });
      expect((await retur('Vis til tegningen.')).status).toBe(200);
      expect((await retur('Vis til tegningen.')).status).toBe(200);
      expect((await retur('Rett beløpet.')).kropp.error).toBe('PAKKE_LUKKET');
    });

    it('det samme svaret lagt fram en gang til gir det samme, og et annet med samme ID avvises', async () => {
      const { sakId, kommando } = await medAvslaget();
      const kropp = {
        expected_version: 2,
        kommando_id: randomUUID(),
        kommando: { ...kommando, ...(await sett(o.bh, sakId, kommando)) },
        godkjenner_id: godkjenner.id,
        kommentar: null,
        stilling: null,
      };
      const legg = (k: object) => send(o.bh, `/api/kjerne/saker/${sakId}/godkjenninger`, k);
      const foerste = await legg(kropp);
      expect(await legg(kropp)).toEqual(foerste);
      expect((await legg({ ...kropp, kommentar: 'En annen' })).kropp.error).toBe(
        'KOMMANDO_ID_BRUKT'
      );
    });
  });

  it('i en inaktiv kontrakt kan ingen godkjenne, og svaret venter når kontrakten blir aktiv igjen (DL-U17 punkt 10, DL-U20)', async () => {
    const drift = await opprettKjoeretid(o.datalag.base, { maks: 1, rolle: 'koe_driftsrolle' });
    const antall = async () =>
      (await lesKontraktsstatus(drift.pool, o.prosjekt.id)).svarTilGodkjenning;
    const iKoen = async (pakkeId: string) =>
      (
        (await send(godkjenner, '/api/godkjenninger')).kropp.godkjenninger as {
          pakke_id: string;
        }[]
      ).some((p) => p.pakke_id === pakkeId);
    try {
      const foer = await antall();
      const lagt = await leggFram();
      const kropp = await godkjenningen(lagt);
      expect(await iKoen(lagt.pakkeId)).toBe(true);
      await gjoerKontraktenInaktiv(drift.pool, o.prosjekt.id, {
        bekreftetSkriftligAv: ['TE', 'BH'],
      });
      expect(await antall()).toBe(foer + 1);
      expect(await iKoen(lagt.pakkeId)).toBe(false);
      expect((await send(o.bh, `${lagt.sti}/trekk`, {})).kropp.error).toBe('KONTRAKT_INAKTIV');
      const lest = (await send(o.bh, lagt.sti)).kropp.godkjenning as { kommando: object };
      const nytt = {
        expected_version: 2,
        kommando_id: randomUUID(),
        kommando: lest.kommando,
        godkjenner_id: godkjenner.id,
      };
      const leggFramNy = `/api/kjerne/saker/${lagt.sakId}/godkjenninger`;
      expect((await send(o.bh, leggFramNy, nytt)).kropp.error).toBe('KONTRAKT_INAKTIV');
      await medByttetTeam(o, godkjenner.subjekt, [o.prosjekt.bhTeam, raadgiverne], async () => {
        expect((await send(godkjenner, lagt.sti)).kropp.status).toBe('aapen');
      });
      expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).kropp.error).toBe(
        'KONTRAKT_INAKTIV'
      );
      await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'BH' });
      expect((await send(godkjenner, `${lagt.sti}/godkjenn`, kropp)).status).toBe(201);
      expect(await antall()).toBe(foer);
    } finally {
      await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'BH' });
      await drift.slett();
    }
  });

  it('er brevet sendt før kontrakten blir inaktiv, sier et nytt forsøk at det er sendt, også fra et annet team (#3389, DL-U17 punkt 10)', async () => {
    const drift = await opprettKjoeretid(o.datalag.base, { maks: 1, rolle: 'koe_driftsrolle' });
    try {
      await medByttetTeam(o, godkjenner.subjekt, [o.prosjekt.bhTeam, raadgiverne], async () => {
        const [sendt, returnert] = [await leggFram(), await leggFram()];
        const kropp = await godkjenningen(sendt);
        const retur = { grunn: 'endres', kommentar: 'Vis til tegningen.' };
        const foerste = await send(godkjenner, `${sendt.sti}/godkjenn`, kropp);
        expect(foerste.status).toBe(201);
        expect((await send(godkjenner, `${returnert.sti}/returner`, retur)).status).toBe(200);
        await gjoerKontraktenInaktiv(drift.pool, o.prosjekt.id, {
          bekreftetSkriftligAv: ['TE', 'BH'],
        });
        expect(await send(godkjenner, `${sendt.sti}/godkjenn`, kropp)).toMatchObject({
          status: 201,
          kropp: { event_id: foerste.kropp.event_id },
        });
        expect((await send(godkjenner, `${returnert.sti}/returner`, retur)).status).toBe(200);
        expect((await send(godkjenner, sendt.sti)).kropp).toMatchObject({
          status: 'lukket',
          godkjenning: { handling: { handling: 'godkjent' } },
        });
      });
    } finally {
      await gjoerKontraktenAktiv(drift.pool, o.prosjekt.id, { bedtOmAv: 'BH' });
      await drift.slett();
    }
  });

  it('kan løsningen ikke avgjøre siden i et prosjekt, mangler svarene der, og køen sier det (DL-U21)', async () => {
    const lagt = await leggFram();
    const logg = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const uten = await startServer(o, {
      catenda: {
        ...catendaFra(o.teammedlemmer),
        async teammedlemmer() {
          throw new Error('Catenda svarte ikke');
        },
      },
    });
    try {
      const koen = await kall(uten.url, '/api/godkjenninger', {
        bruker: godkjenner,
        prosjektId: null,
      });
      expect(koen).toMatchObject({
        status: 200,
        kropp: { ufullstendig: true, godkjenninger: [] },
      });
    } finally {
      await uten.stopp();
      logg.mockRestore();
      await glemTeamlista(o);
    }
    const koen = await kall(server.url, '/api/godkjenninger', {
      bruker: godkjenner,
      prosjektId: null,
    });
    expect(koen.kropp).toMatchObject({ ufullstendig: false });
    expect(koen.kropp.godkjenninger).toContainEqual(
      expect.objectContaining({ pakke_id: lagt.pakkeId })
    );
  });

  it('har Catenda aldri svart for et av totalentreprenørens team, sier svaret at godkjenneren ikke kan kontrolleres (TL-12 i DL-U21)', async () => {
    const lagt = await leggFram();
    const kropp = await godkjenningen(lagt);
    const eier = () => o.datalag.base.pool.request();
    const nytt = catendaId(randomUUID())!;
    await settInn(eier, 'catenda_contract_teams', {
      internal_project_id: o.prosjekt.id,
      team_id: nytt,
      contract_role: 'TE',
      // Før den siste hentingen, så lista ikke hentes på nytt.
      created_at: { sql: 'DATEADD(hour, -1, SYSUTCDATETIME())' },
    });
    try {
      for (const [bruker, sti, k] of [
        [godkjenner, `${lagt.sti}/godkjenn`, kropp],
        [godkjenner, `${lagt.sti}/returner`, { grunn: 'fullmakt' }],
      ] as const)
        expect(await send(bruker, sti, k)).toMatchObject({
          status: 503,
          kropp: { error: 'CONTRACT_ACCESS_UNAVAILABLE' },
        });
      expect((await leggFram()).svar.status).toBe(503);
      expect(await journalen(lagt.sakId)).toHaveLength(2);
      expect((await send(o.bh, `${lagt.sti}/trekk`, {})).status).toBe(200);
    } finally {
      await eier().input('t', nytt).query('DELETE koe.catenda_contract_teams WHERE team_id = @t');
    }
  });

  it('leserollen og en utenfor prosjektet når ikke svaret', async () => {
    const lagt = await leggFram();
    for (const bruker of [o.leser, o.utenfor])
      expect((await send(bruker, lagt.sti)).status).toBe(403);
    const iAnnet = await kall(server.url, lagt.sti, {
      bruker: o.utenfor,
      prosjektId: o.annetProsjekt.id,
    });
    expect([403, 404]).toContain(iAnnet.status);
  });
});
