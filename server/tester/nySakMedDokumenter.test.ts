/**
 * En ny sak om et forhold totalentreprenøren har tatt opp i en annen sak, gjennom den ekte serveren
 * mot SQL Server (steg 5 i `docs/vedlegg/maalbilde-kjernen-2026-12/byggestegene.md`, #3671). Partene
 * legger det gamle brevet til som dokument i den nye saken, med datoen de oppgir.
 *
 * Forventningene er VS-U146 punkt 2, 10, 11 og 20, VS-U163 punkt 2 til 5 og GR-U40 punkt 10, slik
 * `docs/vedtaksregister/varslene-2026-12-25/fasit.md` svarer på forløpene N48, N49, N53 og N58. X2 til
 * X6 er forløpene i #3671. Hvert forløp leser utfallet i den nye saken, og at den gamle er uendret.
 *
 * Serveren stempler brevene med klokka i basen, så brevene i den gamle saken har dagens dato.
 * Dokumentene har datoene i forløpet. Løsningen sammenligner dem ikke (svar 3 i #3670).
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Kommando } from '../../kjerne/kommandoer/kommando.ts';
import { registrertDato } from '../../kjerne/format/leser.ts';
import { Kjoering, les } from '../../kjerne/tester/kjoerer.ts';
import { partFor, type Handling } from '../../kjerne/tester/klient.ts';
import { veggklokke } from '../../kjerne/tester/testmiljoe.ts';
import type { Foresporselshenvisning, Journalrad } from '../../kjerne/typer.ts';
import { varsleneForFristkravet } from '../../kjerne/utledning/varslene.ts';
import { sql } from '../datalag.ts';
import { endringsordrekroppen } from './endringsordrekropp.ts';
import { lesSaken } from '../lager.ts';
import { iTransaksjon } from './sqlserver_migrert.ts';
import {
  kall,
  lagOppsett,
  lastOppVedlegg,
  opprettKjernesak,
  rydd,
  sendKommando,
  sendMedTekst,
  varselIDokument,
  type Oppsett,
  type Svar,
} from './testbase.ts';
import { startServerbaner, type Serverbane, type Serverbaner } from './serverbane.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';

type Data = Record<string, unknown>;
type Endring = (kommando: Data) => void;

const KLAR_OVER = '2026-02-01';
const VARSLET = '2026-02-03';
const KREVD_I_EPOST = '2026-02-20';
const SPURT = '2026-03-01';
const BESVART = '2026-03-05';

const FORHOLDET = { handling: 'krav', spor: 'forhold', dato: KLAR_OVER };
const ENDRING = { ...FORHOLDET, underkategori: 'irregulaer_endring' };
const SVIKT = { ...FORHOLDET, hovedkategori: 'svikt', underkategori: 'medvirkning' };
const TREKKET = { handling: 'trekk', spor: 'forhold' };
const SAK_AVSLUTTET = { kropp: { rule: 'SAK_AVSLUTTET' } };
const SAK_I_ENDRINGSORDRE = { kropp: { rule: 'INNGAAR_I_ENDRINGSORDRE' } };
const FORESPORSELEN = { handling: 'foresporsel' };

describe.skipIf(!SQLSERVER_TILKOBLING)('en ny sak med det gamle brevet (#3671)', () => {
  let o: Oppsett;
  let baner: Serverbaner;

  beforeAll(async () => {
    o = await lagOppsett();
    baner = await startServerbaner(o);
  }, 240_000);
  afterAll(async () => {
    await baner?.server.stopp();
    if (o) await rydd(o);
  }, 60_000);

  /** Saken slik serveren viser den for begge partene. */
  const vist = (sakId: string) =>
    Promise.all(
      [o.te, o.bh].map(async (bruker) => {
        const { status, kropp } = await kall(baner.server.url, `/api/kjerne/saker/${sakId}`, {
          bruker,
          prosjektId: o.prosjekt.id,
        });
        expect(status).toBe(200);
        return { journal: kropp.journal as Journalrad[], visning: kropp.visning };
      })
    );

  /** En sak på serveren, med stegene sendt som kommandoer fra parten som handler. */
  async function nySak() {
    const bane: Serverbane = await baner.serverbane();
    const k = new Kjoering(bane, undefined, { klokke: veggklokke });
    const send = async (h: Handling, endre?: Endring) => {
      const utfall = await k.send(h, endre);
      if (!utfall?.godtatt) expect.fail(`${h.handling}: ${JSON.stringify(utfall?.avvisning)}`);
      return utfall.hendelser.at(-1)!;
    };
    return {
      sakId: bane.sakId,
      send,
      prov: (h: Handling, endre?: Endring) => k.prov(h, endre),
      journal: () => bane.journal(),
      /** Svaret når serveren avviser handlingen. Journalen står. */
      async avvist(h: Handling, endre?: Endring): Promise<Svar> {
        let kommando: Data = {};
        await k.prov(h, (c) => {
          endre?.(c);
          kommando = c;
        });
        const foer = await bane.journal();
        const svar = await baner.send(
          bane.sakId,
          await baner.medVedleggene(
            baner.brukerFor(partFor(h)),
            bane.sakId,
            kommando as unknown as Kommando,
            new Map()
          ),
          partFor(h),
          foer.at(-1)!.versjon
        );
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
        expect(await bane.journal()).toEqual(foer);
        return svar;
      },
      /** Verdien bevis-sakene leser på stien, i journalen fra basen. */
      les: async (sti: string) => les(sti, await k.utledning(), k),
      u: () => k.utledning(),
      foresporslene: async () => {
        const [te, bh] = await vist(bane.sakId);
        const i = (v: unknown) =>
          (v as { spor: { frist: { foresporsler: Data[] } } }).spor.frist.foresporsler;
        expect(i(bh!.visning)).toEqual(i(te!.visning));
        return i(te!.visning);
      },
      /** Dokumentet lagt til av parten, med ID-ene i det. */
      async dokument(av: 'TE' | 'BH', sendt: string, punkt: Data, rest: Data = {}) {
        const rad = await send(
          { handling: 'registrert_brev', part: av, sendt, korrespondansetype: 'e_post' },
          (c) => Object.assign(c, { innhold: [punkt], ...rest })
        );
        const [p] = rad.data.innhold as { id: string; varsel_id?: string }[];
        return { hendelse: rad.event_id, element: p!.id, varsel: p!.varsel_id!, dato: sendt };
      },
    };
  }
  type Sak = Awaited<ReturnType<typeof nySak>>;
  type Dokument = Awaited<ReturnType<Sak['dokument']>>;

  const varselet = (hjemmel: '33.4' | '34.1.2') => ({
    avsender: 'TE',
    art: 'varsel',
    spor: hjemmel === '33.4' ? 'frist' : 'vederlag',
    hjemmel,
  });
  const foresporselen = { avsender: 'BH', art: 'foresporsel', spor: 'frist' };
  const somVarsel = ({ varsel, hendelse, dato }: Dokument) => ({
    varsel,
    dokument: hendelse,
    dato,
  });
  const somForesporsel = ({ hendelse, element, dato }: Dokument): Foresporselshenvisning => ({
    hendelse,
    element,
    dato,
  });
  const iKravet = (tillegg: Data): Endring => {
    return (c) => Object.assign(c.innhold as Data, tillegg);
  };

  /** En kommando kjøreren ikke har en handling for, i stedet for den handlingen gir. */
  const bytt =
    (kommando: Data): Endring =>
    (c) => {
      for (const felt of Object.keys(c)) delete c[felt];
      Object.assign(c, kommando);
    };

  /** Forespørselen sendt i løsningen, slik kravet viser til den. */
  const sendt = (rad: Journalrad): Foresporselshenvisning => ({
    hendelse: rad.event_id,
    element: (rad.data.utsagn as { id: string }[])[0]!.id,
    dato: registrertDato({ registrert: rad.tidsstempel }),
  });

  const fristsvar = (rest: Data = {}): Handling => ({
    handling: 'brev',
    svar: [
      {
        spor: 'frist',
        navn: 'S',
        varsel_i_tide: true,
        hindring: true,
        spesifisering_i_tide: true,
        ...rest,
      },
    ],
  });
  /** Byggherren mener at svaret på forespørselen kom i tide. */
  const svaretPaaKomITide =
    (f: Foresporselshenvisning): Endring =>
    (c) => {
      const [s] = c.svar as { vurderinger: Data }[];
      Object.assign(s!.vurderinger, { foresporsel_svar_ok: true, foresporsler: [f] });
    };
  /** Byggherren mener at svaret på forespørselen mangler eller kom for sent (VS-U163 punkt 5). */
  const motSvaretPaa =
    (f: Foresporselshenvisning): Endring =>
    (c) => {
      const [s] = c.svar as { vurderinger: Data; resultat: { frister: Data[] } }[];
      Object.assign(s!.vurderinger, { foresporsel_svar_ok: false, foresporsler: [f] });
      s!.resultat = {
        frister: s!.resultat.frister.map(({ gjelder }) => ({
          gjelder,
          resultat: 'avslaatt',
          godkjent_dager: 0,
        })),
      };
    };
  /** Varslene det gjeldende kravet bygger på, med de korte brevene etter det (VS-U163 punkt 2). */
  const varsleneIKravet = async (sak: Sak) => {
    const u = await sak.u();
    return varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!);
  };

  /** `arbeid` i den nye saken. Den gamle er lik før og etter, og den nye viser ikke til den. */
  async function utenAaEndre(gammel: Sak, arbeid: () => Promise<Sak>) {
    const foer = await vist(gammel.sakId);
    const ny = await arbeid();
    expect(await vist(gammel.sakId)).toEqual(foer);
    const iDenNye = JSON.stringify(await ny.journal());
    for (const id of [gammel.sakId, ...foer[0]!.journal.map((r) => r.event_id)])
      expect(iDenNye).not.toContain(id);
  }

  it('N48: byggherren kan ikke svare i den avsluttede saken, og kravet i den nye bygger på varselet fra februar', async () => {
    const gammel = await nySak();
    await gammel.send(SVIKT);
    await gammel.send({ handling: 'varsel', spor: 'vederlag' });
    await gammel.send({ handling: 'krav', spor: 'vederlag', belop: 300 });
    await gammel.send({
      handling: 'brev',
      svar: [{ spor: 'forhold', navn: 'A', resultat: 'avslaatt' }],
    });
    await gammel.send({ handling: 'aksept', spor: 'forhold' });
    expect(
      await gammel.avvist({
        handling: 'revisjon',
        spor: 'forhold',
        erstatter: 'A',
        resultat: 'godkjent',
      })
    ).toMatchObject(SAK_AVSLUTTET);

    await utenAaEndre(gammel, async () => {
      const ny = await nySak();
      await ny.send(SVIKT);
      const u = await ny.u();
      expect([u.spor.vederlag.krav, u.spor.forhold.svar]).toEqual([[], []]);
      const varsel = await ny.dokument('TE', VARSLET, varselet('34.1.2'));
      await ny.send(
        { handling: 'krav', spor: 'vederlag', belop: 300, navn: 'K' },
        iKravet({ viser_til: [somVarsel(varsel)] })
      );
      const krav = (await ny.u()).spor.vederlag.gjeldendeKrav!;
      expect(krav.innhold.viser_til).toMatchObject([
        { hjemmel: '34.1.2', henvisning: { dokument: varsel.hendelse, dato: VARSLET } },
      ]);
      await ny.send({
        handling: 'brev',
        svar: [
          { spor: 'forhold', resultat: 'godkjent' },
          { spor: 'vederlag', navn: 'S', varslet_i_tide: false, vurdering: 'godkjent' },
        ],
      });
      expect(await ny.les('vederlagsoppgjoer.S')).toMatchObject([
        {
          innsigelser: [{ hjemmel: '34.1.2', mener: 'for_sent' }],
          godtatt: { beloep: 0 },
          ledd: [
            { foererFram: ['34.1.2'], oppgjoer: { form: 'tapt' } },
            { foererIkkeFram: ['34.1.2'], beloep: 300 },
          ],
        },
      ]);
      return ny;
    });
  });

  /** Den gamle saken, der byggherren har bedt om dagene for varselet. Med `dager` har totalentreprenøren svart. */
  async function gammelMedForesporsel(dager?: number) {
    const gammel = await nySak();
    await gammel.send(ENDRING);
    await gammel.send({ handling: 'varsel', spor: 'frist' });
    const f = sendt(await gammel.send(FORESPORSELEN));
    if (dager) await gammel.send(fristkrav(dager), iKravet({ svarer_paa: [f] }));
    return gammel;
  }

  /** Den nye saken med varselet fra februar som dokument. */
  async function nyMedVarselet() {
    const ny = await nySak();
    await ny.send(ENDRING);
    return { ny, varsel: await ny.dokument('TE', VARSLET, varselet('33.4')) };
  }

  const fristkrav = (dager: number): Handling => ({
    handling: 'krav',
    spor: 'frist',
    dager,
    navn: 'K',
  });

  /** Utfallet av svaret `S` på kravet om `krevd` dager når innsigelsen etter `hjemmel` gjelder hele kravet. */
  const tapt = (hjemmel: string, krevd: number) => [
    {
      innsigelser: [hjemmel],
      alternativer: [
        { ved: 'tap', dager: 0 },
        { ved: 'ellers', dager: krevd },
      ],
      godkjent: 0,
    },
  ];

  /** Utfallet når dagene kom for sent etter punkt 33.6.1, og byggherren måtte forstå `forsto` dager. */
  const begrenset = (forsto: number, krevd: number) => [
    {
      innsigelser: ['33.6.1'],
      alternativer: [
        { ved: 'begrensning', dager: forsto },
        { ved: 'ellers', dager: krevd },
      ],
      godkjent: forsto,
    },
  ];

  it('N49 a: totalentreprenøren krever 14 dager som svar på forespørselen i den nye saken, og byggherren kan si at svaret kom for sent', async () => {
    const gammel = await gammelMedForesporsel();
    await gammel.send(TREKKET);
    expect(await gammel.avvist(FORESPORSELEN)).toMatchObject(SAK_AVSLUTTET);

    await utenAaEndre(gammel, async () => {
      const { ny, varsel } = await nyMedVarselet();
      const f = await ny.dokument('TE', SPURT, foresporselen);
      await ny.send(
        fristkrav(14),
        iKravet({ viser_til: [somVarsel(varsel)], svarer_paa: [somForesporsel(f)] })
      );
      const krav = await ny.les('gjeldende_krav.frist');
      expect(await varsleneIKravet(ny)).toMatchObject([
        { hjemmel: '33.4', henvisning: { dokument: varsel.hendelse, dato: VARSLET } },
      ]);
      expect(await ny.foresporslene()).toMatchObject([
        { hendelse: f.hendelse, kilde: 'dokument', sendt: SPURT, svar: krav },
      ]);
      await ny.send(fristsvar({ dager: 14 }), motSvaretPaa(somForesporsel(f)));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.6.2', 14));
      return ny;
    });
    expect(await gammel.foresporslene()).toMatchObject([{ kilde: 'sendt_herfra', svar: null }]);
  });

  it('N49 a: nevner ikke totalentreprenøren forespørselen, må byggherren legge den til før de kan gjøre innsigelsen', async () => {
    const gammel = await gammelMedForesporsel();
    const [iDenGamle] = await gammel.foresporslene();
    await gammel.send(TREKKET);

    await utenAaEndre(gammel, async () => {
      const { ny, varsel } = await nyMedVarselet();
      await ny.send(fristkrav(14), iKravet({ viser_til: [somVarsel(varsel)] }));
      const krav = await ny.les('gjeldende_krav.frist');
      expect(
        await ny.avvist(
          fristsvar({ dager: 14 }),
          motSvaretPaa({
            hendelse: iDenGamle!.hendelse as string,
            element: iDenGamle!.foresporsel as string,
            dato: iDenGamle!.sendt as string,
          })
        )
      ).toMatchObject({
        kropp: { message: expect.stringContaining('forespørsel') },
      });
      const f = await ny.dokument('BH', SPURT, foresporselen);
      await ny.send(fristsvar({ dager: 14 }), motSvaretPaa(somForesporsel(f)));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.6.2', 14));
      // VS-U163 punkt 4: løsningen viser kravet, og sier ikke at svaret mangler.
      expect(await ny.foresporslene()).toMatchObject([
        {
          sendt: SPURT,
          svar: null,
          etterfoelgendeKrav: [{ id: krav, frister: [{ dager: 14 }] }],
        },
      ]);
      return ny;
    });
  });

  it.each([
    { navn: 'N49 b', epost: false },
    { navn: 'N58, med dagene krevd i en e-post før forespørselen', epost: true },
  ])(
    '$navn: krever totalentreprenøren de samme dagene i den nye saken, kan byggherren si at de kom for sent etter punkt 33.6.1',
    async ({ epost }) => {
      const kravet = { avsender: 'TE', art: 'krav', spor: 'frist' };
      const gammel = await nySak();
      await gammel.send(ENDRING);
      await gammel.send({ handling: 'varsel', spor: 'frist' });
      if (epost) await gammel.dokument('TE', KREVD_I_EPOST, kravet);
      const spurt = sendt(await gammel.send(FORESPORSELEN));
      await gammel.send(fristkrav(14), iKravet({ svarer_paa: [spurt] }));
      await gammel.send(TREKKET);

      await utenAaEndre(gammel, async () => {
        const { ny, varsel } = await nyMedVarselet();
        // GR-U40 punkt 10: kravet på 14 dager følger ikke med.
        expect((await ny.u()).spor.frist.krav).toEqual([]);
        const f = await ny.dokument('TE', SPURT, foresporselen);
        const svaret = await ny.dokument('TE', BESVART, kravet);
        await ny.send(
          fristkrav(14),
          iKravet({ viser_til: [somVarsel(varsel)], svarer_paa: [somForesporsel(f)] })
        );
        await ny.send(
          fristsvar({ spesifisering_i_tide: false, maatte_forstaa: 5, dager: 14 }),
          svaretPaaKomITide(somForesporsel(f))
        );
        expect(await ny.les('fristutfall.S')).toEqual(begrenset(5, 14));
        expect(await ny.foresporslene()).toMatchObject([{ hendelse: f.hendelse, sendt: SPURT }]);
        const [vis] = await vist(ny.sakId);
        expect((vis!.visning as { dokumentene: Data[] }).dokumentene).toContainEqual(
          expect.objectContaining({ id: svaret.hendelse, sendt: BESVART })
        );
        return ny;
      });
    }
  );

  it('N53 a: er den gamle saken åpen, kan byggherren si at svaret mangler på 6 dager i den nye, og forespørselen venter fortsatt i den gamle', async () => {
    const gammel = await gammelMedForesporsel();
    await utenAaEndre(gammel, async () => {
      const { ny, varsel } = await nyMedVarselet();
      const f = await ny.dokument('BH', SPURT, foresporselen);
      await ny.send(fristkrav(6), iKravet({ viser_til: [somVarsel(varsel)] }));
      await ny.send(fristsvar({ dager: 6 }), motSvaretPaa(somForesporsel(f)));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.6.2', 6));
      return ny;
    });
    expect(await gammel.foresporslene()).toMatchObject([{ svar: null, venterPaaDagene: true }]);
  });

  it('N53 b: har en endringsordre stengt den gamle saken, kan totalentreprenøren bruke varselet og byggherren forespørselen i den nye', async () => {
    const gammel = await gammelMedForesporsel();
    const utstedt = await kall(baner.server.url, '/api/kjerne/endringsordrer', {
      bruker: o.bh,
      prosjektId: o.prosjekt.id,
      kropp: await endringsordrekroppen(o, [gammel.sakId]),
    });
    expect(utstedt.status, JSON.stringify(utstedt.kropp)).toBe(201);
    expect(await gammel.avvist(FORESPORSELEN)).toMatchObject(SAK_I_ENDRINGSORDRE);

    await utenAaEndre(gammel, async () => {
      const { ny, varsel } = await nyMedVarselet();
      const f = await ny.dokument('BH', SPURT, foresporselen);
      await ny.send(fristkrav(6), iKravet({ viser_til: [somVarsel(varsel)] }));
      expect(await varsleneIKravet(ny)).toMatchObject([
        { hjemmel: '33.4', henvisning: { dokument: varsel.hendelse, dato: VARSLET } },
      ]);
      await ny.send(fristsvar({ dager: 6 }), motSvaretPaa(somForesporsel(f)));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.6.2', 6));
      return ny;
    });
  });

  it('N53 c: har totalentreprenøren krevd 6 dager i den gamle saken, kan byggherren si at alle de 8 i den nye kom for sent etter punkt 33.6.1', async () => {
    const gammel = await gammelMedForesporsel(6);
    await utenAaEndre(gammel, async () => {
      const { ny, varsel } = await nyMedVarselet();
      await ny.send(fristkrav(8), iKravet({ viser_til: [somVarsel(varsel)] }));
      await ny.send(fristsvar({ spesifisering_i_tide: false, maatte_forstaa: 0, dager: 8 }));
      expect(await ny.les('fristutfall.S')).toEqual(begrenset(0, 8));
      return ny;
    });
    expect((await gammel.u()).spor.frist.gjeldendeKrav!.innhold).toMatchObject({
      frister: [{ dager: 6 }],
    });
  });

  it('N53 d: byggherren kan be om dagene i den gamle saken etter kravet i den nye, til den gamle er avsluttet', async () => {
    const gammel = await nySak();
    await gammel.send(ENDRING);
    await gammel.send({ handling: 'varsel', spor: 'frist' });
    const { ny, varsel } = await nyMedVarselet();
    await ny.send(fristkrav(6), iKravet({ viser_til: [somVarsel(varsel)] }));

    // Den nye saken er uendret av forespørselen i den gamle.
    await utenAaEndre(ny, async () => {
      await gammel.send(FORESPORSELEN);
      expect(await gammel.foresporslene()).toMatchObject([
        { kilde: 'sendt_herfra', svar: null, etterfoelgendeKrav: [], venterPaaDagene: true },
      ]);
      return gammel;
    });
    await gammel.send(TREKKET);
    expect(await gammel.avvist(FORESPORSELEN)).toMatchObject(SAK_AVSLUTTET);
  });

  it('N53 e: innsigelsen mot varselet i den gamle saken følger ikke med, og byggherren gjør den på nytt', async () => {
    const gammel = await nySak();
    await gammel.send(ENDRING);
    await gammel.send({ handling: 'varsel', spor: 'frist' });
    await gammel.send(fristkrav(6));
    await gammel.send(fristsvar({ varsel_i_tide: false, dager: 6 }));
    await utenAaEndre(gammel, async () => {
      const { ny, varsel } = await nyMedVarselet();
      await ny.send(fristkrav(6), iKravet({ viser_til: [somVarsel(varsel)] }));
      expect((await ny.u()).spor.frist.svar).toEqual([]);
      await ny.send(fristsvar({ varsel_i_tide: false, dager: 6 }));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.4', 6));
      return ny;
    });
  });

  /** Kjører `arbeid` i en ny sak mens en gammel, trukket sak står ved siden av. */
  async function vedSidenAvDenGamle(
    arbeid: (s: Awaited<ReturnType<typeof nyMedVarselet>>) => Promise<void>
  ) {
    const gammel = await gammelMedForesporsel();
    await gammel.send(TREKKET);
    await utenAaEndre(gammel, async () => {
      const s = await nyMedVarselet();
      await arbeid(s);
      return s.ny;
    });
  }

  it('X2: glemmer totalentreprenøren varselet i kravet, knytter et kort brev det til kravet', () =>
    vedSidenAvDenGamle(async ({ ny, varsel }) => {
      await ny.send(fristkrav(14));
      const krav = await ny.les('gjeldende_krav.frist');
      const kortBrev = { handling: 'varsel', spor: 'frist' };
      await ny.send(
        kortBrev,
        bytt({ type: 'viser_til_varsel', spor: 'frist', til: [somVarsel(varsel)] })
      );
      expect(await ny.les('gjeldende_krav.frist')).toBe(krav);
      expect(await varsleneIKravet(ny)).toContainEqual(
        expect.objectContaining({
          hjemmel: '33.4',
          henvisning: expect.objectContaining({ dokument: varsel.hendelse, dato: VARSLET }),
        })
      );
      await ny.send(fristsvar({ varsel_i_tide: false, dager: 14 }));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.4', 14));
    }));

  it('X3: rettes fila i dokumentet med varselet etter kravet, bygger kravet på det samme varselet, og byggherren kan svare', () =>
    vedSidenAvDenGamle(async ({ ny, varsel }) => {
      await ny.send(fristkrav(14), iKravet({ viser_til: [somVarsel(varsel)] }));
      const foer = await varsleneIKravet(ny);
      const rettet = await ny.dokument(
        'TE',
        VARSLET,
        { ...varselet('33.4'), id: varsel.element },
        { retter: varsel.hendelse }
      );
      expect(rettet.varsel).toBe(varsel.varsel);
      expect(await varsleneIKravet(ny)).toEqual(foer);
      await ny.send(fristsvar({ varsel_i_tide: false, dager: 14 }));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.4', 14));
    }));

  it('X4: retter totalentreprenøren datoen på varselet etter svaret, står byggherrens svar', () =>
    vedSidenAvDenGamle(async ({ ny, varsel }) => {
      await ny.send(fristkrav(14), iKravet({ viser_til: [somVarsel(varsel)] }));
      await ny.send(fristsvar({ varsel_i_tide: false, dager: 14 }));
      const svaret = await ny.les('gjeldende_svar.frist');
      const [brukt] = await varsleneIKravet(ny);
      await ny.send(
        { handling: 'varsel', spor: 'frist' },
        bytt({ type: 'retting_av_varseldato', varsel: brukt!.id, til: '2026-02-02' })
      );
      expect(await varsleneIKravet(ny)).toMatchObject([
        { id: brukt!.id, henvisning: { dokument: varsel.hendelse, dato: '2026-02-02' } },
      ]);
      expect(await ny.les('gjeldende_svar.frist')).toBe(svaret);
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.4', 14));
    }));

  it('X5: rettes fila i dokumentet med forespørselen etter at kravet svarte på den, kan byggherren fortsatt gjøre innsigelsen', () =>
    vedSidenAvDenGamle(async ({ ny, varsel }) => {
      const f = await ny.dokument('TE', SPURT, foresporselen);
      await ny.send(
        fristkrav(14),
        iKravet({ viser_til: [somVarsel(varsel)], svarer_paa: [somForesporsel(f)] })
      );
      const krav = await ny.les('gjeldende_krav.frist');
      await ny.dokument('TE', SPURT, { ...foresporselen, id: f.element }, { retter: f.hendelse });
      await ny.send(fristsvar({ dager: 14 }), motSvaretPaa(somForesporsel(f)));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.6.2', 14));
      expect(await ny.foresporslene()).toMatchObject([{ sendt: SPURT, svar: krav }]);
    }));

  it('X6: har totalentreprenøren oppgitt feil dato på forespørselen, legger byggherren til sin egen og viser til den', () =>
    vedSidenAvDenGamle(async ({ ny, varsel }) => {
      const feil = await ny.dokument('TE', BESVART, foresporselen);
      await ny.send(
        fristkrav(14),
        iKravet({ viser_til: [somVarsel(varsel)], svarer_paa: [somForesporsel(feil)] })
      );
      const { kropp } = await ny.avvist(
        { handling: 'registrert_brev', part: 'BH', sendt: SPURT },
        (c) =>
          Object.assign(c, {
            innhold: [{ ...foresporselen, id: feil.element }],
            retter: feil.hendelse,
          })
      );
      expect(kropp.rule).toBe('FEIL_PART');
      const riktig = await ny.dokument('BH', SPURT, foresporselen);
      await ny.send(fristsvar({ dager: 14 }), motSvaretPaa(somForesporsel(riktig)));
      expect(await ny.les('fristutfall.S')).toEqual(tapt('33.6.2', 14));
      expect(await ny.foresporslene()).toContainEqual(
        expect.objectContaining({ hendelse: riktig.hendelse, sendt: SPURT })
      );
    }));

  /** ID-ene til sakene som står i svarene basen gir mens `arbeid` kjører. */
  async function sakeneSomLeses(arbeid: () => Promise<void>): Promise<Set<string>> {
    const lest: Promise<unknown>[] = [];
    const spioner = (['execute', 'query', 'batch'] as const).map((metode) => {
      const ekte = sql.Request.prototype[metode] as (...a: unknown[]) => Promise<unknown>;
      return vi.spyOn(sql.Request.prototype, metode).mockImplementation(function (
        this: sql.Request,
        ...a: unknown[]
      ) {
        const svar = ekte.apply(this, a);
        lest.push(svar.catch(() => null));
        return svar;
      } as never);
    });
    try {
      await arbeid();
    } finally {
      for (const s of spioner) s.mockRestore();
    }
    const ider = JSON.stringify(
      (await Promise.all(lest)).map((s) => (s as { recordsets?: unknown } | null)?.recordsets)
    ).matchAll(/"sak_id":"([^"]+)"/g);
    return new Set([...ider].map((m) => m[1]!));
  }

  it('byggesteg 5 nr. 3: en forespørsel om dager leser og låser ikke andre saker i prosjektet', async () => {
    const annen = await gammelMedForesporsel(6);
    const sak = await nySak();
    await sak.send(ENDRING);
    await sak.send({ handling: 'varsel', spor: 'frist' });
    const pool = o.datalag.base.pool;
    const venter = async () =>
      (
        await pool.request().query<{ n: number }>(
          `SELECT COUNT(*) AS n FROM sys.dm_tran_locks
            WHERE resource_database_id = DB_ID() AND request_status = N'WAIT'`
        )
      ).recordset[0]!.n;

    let lest = new Set<string>();
    let iDenAndre: ReturnType<typeof annen.send> | undefined;
    // Låsene et annet brev har på saken og prosjektet mens det skrives.
    await iTransaksjon(
      pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE', team: null },
      async (r) => {
        await r().input('sak_id', annen.sakId).execute('koe_api.laas_journalen');
        await r().execute('koe_api.laas_godkjenningene');
        // Kontrollen: en forespørsel i saken som er låst, venter.
        iDenAndre = annen.send(FORESPORSELEN);
        iDenAndre.catch(() => {});
        await vi.waitFor(async () => expect(await venter()).toBeGreaterThan(0), {
          timeout: 8000,
          interval: 25,
        });
        lest = await sakeneSomLeses(async () => {
          await sak.send(FORESPORSELEN);
        });
      }
    );
    await iDenAndre;
    expect(lest).toContain(sak.sakId);
    expect(lest).not.toContain(annen.sakId);
    // Kontrollen: målingen ser den andre saken når den leses.
    const listen = await sakeneSomLeses(async () => {
      const svar = await kall(baner.server.url, `/api/projects/${o.prosjekt.id}/saker`, {
        bruker: o.bh,
        prosjektId: o.prosjekt.id,
      });
      expect(svar.status).toBe(200);
    });
    expect(listen).toContain(annen.sakId);
  });

  describe('en henvisning ut av saken (byggesteg 5 nr. 4, RV-07)', () => {
    interface Maal {
      hendelse: string;
      varsel: string;
      foresporsel: string;
    }
    const PUNKTENE = [varselet('33.4'), foresporselen];
    const maalI = (rad: Journalrad): Maal => {
      const [v, f] = rad.data.innhold as { id: string; varsel_id?: string }[];
      return { hendelse: rad.event_id, varsel: v!.varsel_id!, foresporsel: f!.id };
    };
    const dokumentet = (av: 'TE' | 'BH') => ({
      handling: 'registrert_brev',
      part: av,
      sendt: VARSLET,
    });
    /** En sak med dokumentet og et krav om dager. */
    async function sakMedDokumentet() {
      const sak = await nySak();
      await sak.send(ENDRING);
      const maal = maalI(
        await sak.send(dokumentet('TE'), (c) => Object.assign(c, { innhold: PUNKTENE }))
      );
      await sak.send(fristkrav(14));
      return { sak, maal };
    }
    /** Det samme dokumentet i en sak i det andre prosjektet. */
    async function maalIAnnetProsjekt(): Promise<Maal> {
      const annet = { ...o, prosjekt: o.annetProsjekt, te: o.utenfor };
      const { url } = baner.server;
      const sakId = await opprettKjernesak(annet);
      expect((await sendKommando(url, annet, sakId, { versjon: 1 })).status).toBe(201);
      const lastet = await lastOppVedlegg(url, {
        bruker: annet.te,
        prosjektId: annet.prosjekt.id,
        sakId,
        innhold: new TextEncoder().encode('%PDF-1.4\n%%EOF\n'),
        filnavn: 'brevet.pdf',
      });
      const { vedlegg_id: vedlegg } = lastet.kropp.vedlegg as { vedlegg_id: string };
      const svar = await sendMedTekst(url, annet, sakId, {
        versjon: 2,
        kommando: { ...varselIDokument([vedlegg]), sendt: VARSLET, innhold: PUNKTENE },
      });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
      const { journal } = await lesSaken(
        o.datalag.kjoeretid.pool,
        { aktor: annet.te.id, prosjekt: annet.prosjekt.id, side: 'TE' },
        sakId
      );
      return maalI(journal.at(-1)!);
    }

    let egen: Awaited<ReturnType<typeof sakMedDokumentet>>;
    let andre: { hvor: string; maal: Maal }[];
    beforeAll(async () => {
      egen = await sakMedDokumentet();
      andre = [
        { hvor: 'en annen sak i prosjektet', maal: (await sakMedDokumentet()).maal },
        { hvor: 'en sak i et annet prosjekt', maal: await maalIAnnetProsjekt() },
      ];
    }, 60_000);

    const varselvalg = (m: Maal) => ({ varsel: m.varsel, dokument: m.hendelse, dato: VARSLET });
    const foresporselsvalg = (m: Maal) => ({
      hendelse: m.hendelse,
      element: m.foresporsel,
      dato: VARSLET,
    });
    const HENVISNINGENE: { hva: string; h: Handling; endre: (m: Maal) => Endring }[] = [
      {
        hva: 'varselet kravet bygger på',
        h: fristkrav(14),
        endre: (m) => iKravet({ viser_til: [varselvalg(m)] }),
      },
      {
        hva: 'forespørselen kravet svarer på',
        h: fristkrav(14),
        endre: (m) => iKravet({ svarer_paa: [foresporselsvalg(m)] }),
      },
      {
        hva: 'forespørselen innsigelsen gjelder',
        h: fristsvar({ dager: 14 }),
        endre: (m) => motSvaretPaa(foresporselsvalg(m)),
      },
      {
        hva: 'varselet i et kort brev',
        h: { handling: 'varsel', spor: 'frist' },
        endre: (m) => bytt({ type: 'viser_til_varsel', spor: 'frist', til: [varselvalg(m)] }),
      },
      {
        hva: 'dokumentet et innlegg gjelder',
        h: { handling: 'innlegg', part: 'TE', gjelder: 'dokumentet' },
        endre: (m) => (c) => Object.assign(c, { gjelder: m.hendelse }),
      },
      {
        hva: 'dokumentet som rettes',
        h: dokumentet('TE'),
        endre: (m) => (c) => Object.assign(c, { innhold: [varselet('33.4')], retter: m.hendelse }),
      },
      {
        hva: 'dokumentet motparten la til for den samme korrespondansen',
        h: dokumentet('BH'),
        endre: (m) => (c) =>
          Object.assign(c, { innhold: [varselet('33.4')], samme_korrespondanse: m.hendelse }),
      },
    ];

    it.each(HENVISNINGENE)(
      '$hva: et dokument i en annen sak eller et annet prosjekt gir det samme svaret som et som ikke finnes',
      async ({ h, endre }) => {
        const { sak, maal } = egen;
        // Kontrollen: den samme handlingen med dokumentet i saken godtas.
        expect(await sak.prov(h, endre(maal))).toMatchObject({ godtatt: true });
        const ukjent = await sak.avvist(
          h,
          endre({ hendelse: randomUUID(), varsel: randomUUID(), foresporsel: randomUUID() })
        );
        for (const { hvor, maal: utenfor } of andre)
          expect(await sak.avvist(h, endre(utenfor)), hvor).toEqual(ukjent);
      }
    );
  });
});
