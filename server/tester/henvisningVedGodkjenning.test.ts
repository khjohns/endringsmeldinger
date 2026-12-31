import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { brevtekstI } from '../../kjerne/format/leser.ts';
import { gjengi } from '../../kjerne/frosset/brevtekst.ts';
import { utledJournal } from '../../kjerne/kommandoer/skriving.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../autorisasjon.ts';
import { transaksjon } from '../datalag.ts';
import { lagPakke, lesPakke } from '../godkjenning.ts';
import { lesSaken } from '../lager.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import {
  byggherrensBrev,
  godkjenningskroppen,
  kall,
  lagOppsett,
  leggFramSvaret,
  opprettKjernesak,
  rydd,
  sendKommando,
  startServer,
  varmOpp,
  type KjorendeServer,
  type Oppsett,
} from './testbase.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)(
  'henvisning i et ventende vederlagssvar (#3631 svar 3, GFK-U52, GR-U47)',
  () => {
    let o: Oppsett;
    let server: KjorendeServer;

    beforeAll(async () => {
      o = await lagOppsett();
      o.teammedlemmer[o.prosjekt.bhTeam]!.push(o.utenTeam.subjekt);
      server = await startServer(o);
      await varmOpp(o, server.url);
    });

    afterAll(async () => {
      await server?.stopp();
      if (o) await rydd(o);
    });

    it.each([
      {
        henvisning: true,
        besvart: true,
        utfall: 'stoppes og trekkes av saksbehandleren',
        trekk: true,
      },
      {
        henvisning: true,
        besvart: true,
        utfall: 'stoppes og returneres av godkjenneren',
        trekk: false,
      },
      { henvisning: false, besvart: true, utfall: 'kan sendes med oppdatert tekst' },
      { henvisning: false, besvart: false, utfall: 'kan sendes med begge forbeholdene' },
    ])(
      'vederlagssvaret $utfall (henvisning $henvisning, forholdet besvart $besvart)',
      async ({ henvisning, besvart, trekk }) => {
        const godkjenner = o.utenTeam;
        const sakId = await opprettKjernesak(o);
        const journal = async () =>
          (
            await lesSaken(
              o.datalag.kjoeretid.pool,
              { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
              sakId
            )
          ).journal;
        const leggFram = async (kommando: Record<string, unknown>) => {
          const lagt = await leggFramSvaret(server.url, o, sakId, {
            versjon: (await journal()).length,
            kommando: { ...kommando, ...(await byggherrensBrev(o, o.bh, sakId, kommando)) },
            godkjenner,
            tillegg: { stilling: 'Prosjektleder' },
          });
          expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
          return lagt;
        };
        const les = (lagt: { sakId: string; sti: string }) =>
          godkjenningskroppen(server.url, o, godkjenner, lagt, { stilling: 'Seksjonsleder' });
        const send = (sti: string, kropp: unknown) =>
          kall(server.url, sti, { bruker: godkjenner, prosjektId: o.prosjekt.id, kropp });

        expect((await sendKommando(server.url, o, sakId, { versjon: 1 })).status).toBe(201);
        const kravet = await sendKommando(server.url, o, sakId, {
          versjon: 2,
          kommando: {
            type: 'krav',
            spor: 'vederlag',
            innhold: {
              kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100_000 }],
            },
            utdypning: 'Arbeidet er utvidet.',
          },
        });
        expect(kravet.status, JSON.stringify(kravet.kropp)).toBe(201);
        const { spor } = utledJournal(await journal(), KJERNE);
        const krav = spor.vederlag.gjeldendeKrav!;
        const fritekst = 'Vi viser til vår e-post om gravingen.';
        const vederlaget = {
          type: 'brev',
          svar: [
            {
              spor: 'vederlag',
              gjelder: krav.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: {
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
              utdypning: fritekst,
            },
          ],
        };
        const epost = {
          dokumenttype: 'e_post',
          dato: '2026-10-04',
          identifikasjon: 'Svar om gravingen',
        };
        const lagt = await leggFram(vederlaget);
        const foer = await les(lagt);
        expect(foer.fullmakt).toEqual({ art: 'beloep', beloep: 60_000 });

        if (henvisning) {
          // Ventende pakke fra før GR-U47. En ny framlegging av feltet avvises.
          const pool = o.datalag.kjoeretid.pool;
          const k = {
            aktor: o.bh.id,
            prosjekt: o.prosjekt.id,
            side: 'BH' as const,
            team: catendaId(o.prosjekt.bhTeam)!,
          };
          const pakke = await transaksjon(pool, k, (f) => lesPakke(f, sakId, lagt.pakkeId));
          const trukket = await kall(server.url, lagt.sti + '/trekk', {
            bruker: o.bh,
            prosjektId: o.prosjekt.id,
            kropp: {},
          });
          expect(trukket.status).toBe(200);
          const pakkeId = randomUUID();
          await transaksjon(pool, k, (f) =>
            lagPakke(f, {
              ...pakke!,
              pakkeId,
              brev: {
                ...pakke!.brev,
                kommando: { ...vederlaget, svart_utenfor_loesningen: epost },
              },
            })
          );
          lagt.sti = lagt.sti.replace(lagt.pakkeId, pakkeId);
          lagt.pakkeId = pakkeId;
        }

        if (besvart) {
          const forhold = await leggFram({
            type: 'brev',
            svar: [
              {
                spor: 'forhold',
                gjelder: spor.forhold.gjeldendeKrav!.id,
                regelversjon: KJERNE.regler.versjon,
                vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
                resultat: {},
                utdypninger: {},
              },
            ],
          });
          const sendt = await send(forhold.sti + '/godkjenn', await les(forhold));
          expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
          expect(utledJournal(await journal(), KJERNE).forholdAvklart).toBe(true);
        }

        const forsoek = await send(lagt.sti + '/godkjenn', foer);
        if (besvart) {
          expect(forsoek).toMatchObject({
            status: 400,
            kropp: {
              rule: henvisning ? 'UGYLDIG_FORM' : 'ANNEN_BREVTEKST',
            },
          });
          expect(await journal()).toHaveLength(4);
          expect(utledJournal(await journal(), KJERNE).spor.vederlag.svar).toHaveLength(0);
          let ny = lagt;
          if (henvisning) {
            await expect(les(lagt)).rejects.toThrow('UGYLDIG_FORM');
            const retur = trekk
              ? await kall(server.url, lagt.sti + '/trekk', {
                  bruker: o.bh,
                  prosjektId: o.prosjekt.id,
                  kropp: {},
                })
              : await send(lagt.sti + '/returner', {
                  grunn: 'endres',
                  kommentar: 'Ta bort henvisningen til e-posten.',
                });
            expect(retur.status, JSON.stringify(retur.kropp)).toBe(200);
            ny = await leggFram(vederlaget);
          }
          const godkjent = await send(ny.sti + '/godkjenn', await les(ny));
          expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
        } else {
          expect(forsoek.status, JSON.stringify(forsoek.kropp)).toBe(201);
        }
        const lagret = await journal();
        expect(lagret).toHaveLength(besvart ? 5 : 4);
        expect(utledJournal(lagret, KJERNE).spor.vederlag.svar).toHaveLength(1);
        const brev = lagret.at(-1)!;
        expect(brev.data.utsagn).toBeUndefined();
        const gjengitt = gjengi(brevtekstI(brev)!);
        expect(gjengitt).toContain(fritekst);
        expect(
          gjengitt.includes(
            'Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.'
          )
        ).toBe(!besvart);
      }
    );
  }
);
