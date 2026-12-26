/**
 * OV-U98 (#2011): et krav, et svar og en aksept sendt utenfor løsningen og lagt til med datoen
 * de ble sendt. Svaret godtas når kravversjonen det gjelder, var gjeldende på sendedatoen, og
 * aksepten når svaret den godtar, var byggherrens gjeldende svar da. Et krav sendt før det siste
 * står utenfor rekken (OV-U102). Hver kontroll har en kontrollsak som bare skiller seg i datoen.
 *
 * Klokka går én dag per handling, så prefikset `krav_irreg` sender grunnlagskravet 21.09,
 * vederlagskravet 22.09 og fristkravet 23.09, og steg n i forløpet skrives 23.09 + n dager.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from './bane.ts';
import { kjoer, type Forloep, type Kontroll } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { dagklokke } from './testmiljoe.ts';
import type { Utledning } from '../utledning/typer.ts';
import { lagForUtkastet } from '../kommandoer/lag.ts';
import { KJERNE } from '../versjon.ts';
import type { Utfall } from '../kommandoer/skriving.ts';
import { SOM_BREV } from './brevet.ts';
import { BREVFELTENE, formfeil } from '../kommandoer/kommando.ts';

async function prov(id: string, steg: Handling[], kontroller: Kontroll[]): Promise<void> {
  const forloep: Forloep = { id, rader: [], start: 'krav_irreg', steg, kontroller };
  await kjoer(forloep, minnebane(), {
    paastand: (holder, melding) => expect(holder, melding).toBe(true),
    valg: { klokke: dagklokke() },
  });
}

/** Byggherrens svar på grunnlagskravet, registrert med datoen det ble sendt. */
const registrertSvar = (gjelder: string, sendt: string): Handling => ({
  handling: 'rad',
  part: 'BH',
  spor: 'forhold',
  navn: 'S-r',
  dokument: 'D-r',
  gjelder,
  resultat: 'avslaatt',
  varslet_i_tide: true,
  sendt,
});

const avslag = (navn: string): Handling => ({
  handling: 'brev',
  svar: [{ spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true, navn }],
});

describe('et svar som legges til, godtas når kravversjonen var gjeldende da det ble sendt (OV-U98)', () => {});

describe('en aksept som legges til, godtas når svaret var byggherrens gjeldende svar da den ble sendt (OV-U98)', () => {});

/**
 * Kjører forløpet og prøver handlingen `h` som en registrering sendt `sendt`. Et felt i `felt`
 * med verdien `undefined` tas bort.
 */
async function provRegistrering(
  steg: Handling[],
  h: Handling,
  sendt: string,
  felt: Record<string, unknown> = { ...SOM_BREV, dokumentasjon: [VEDLEGG] }
) {
  const forloep: Forloep = {
    id: 'registrering',
    rader: [],
    start: 'krav_irreg',
    steg,
    kontroller: [],
  };
  const k = await kjoer(forloep, minnebane(), { valg: { klokke: dagklokke() } });
  // ID-ene i hendelsene skrives med navnene i forløpet.
  const navngitt = (utfall: Utfall) => k.navn.navngi(utfall) as Utfall;
  return navngitt(
    await k.prov(h, (kommando) => {
      // Et registrert svar har ingen tekst fra løsningen (OV-U80).
      for (const s of [kommando.svar ?? []].flat() as Record<string, unknown>[])
        if (typeof s === 'object') {
          delete s.utdypning;
          delete s.utdypninger;
        }
      // GR-U34 punkt 1: forbeholdet og henvisningen står bare i et brev fra løsningen.
      delete kommando.svart_utenfor_loesningen;
      Object.assign(kommando, { sendt, ...felt });
      for (const [felt, verdi] of Object.entries(kommando))
        if (verdi === undefined) delete kommando[felt];
    })
  );
}

/** OV-U80: feltene med tekst fra løsningen, som et krav eller et svar lagt til ikke har. */
const KRAVTEKSTENE = [...BREVFELTENE, 'utdypning', 'utdypninger', 'forbehold', 'varsel', 'varsler'];
const VEDLEGG = '00000000-0000-4000-8000-000000002011';

describe('kommandoene for svar og aksept sendt utenfor løsningen (OV-U80, OV-U98)', () => {});

describe('et krav sendt før totalentreprenørens siste krav står utenfor rekken, og datoen regnes med (OV-U102)', () => {});

describe('leseren godtar bare et svar regnet mot en påberopelse i rekken (#2764 rad 8)', () => {});

describe('kommandoen for et krav sendt utenfor løsningen (OV-U80, OV-U98, OV-U102)', () => {});

describe('feltene med tekst fra løsningen, som et dokument ikke har (OV-U150 punkt 2)', () => {
  const dokumentet = {
    type: 'registrert_brev',
    innhold: [{ avsender: 'TE', art: 'krav', spor: 'vederlag' }],
    sendt: '2026-09-23',
    ...SOM_BREV,
    dokumentasjon: [VEDLEGG],
  };

  it.each(KRAVTEKSTENE)('et dokument med feltet %s avvises', (felt) => {
    expect(formfeil(dokumentet), 'kontrollsak').toEqual([]);
    expect(formfeil({ ...dokumentet, [felt]: 'Tekst' })).toEqual([`$.${felt}: ukjent felt`]);
  });

  it.each(['korrespondansetype', 'dokumentasjon', 'sendt'])(
    'et dokument uten feltet %s avvises',
    (felt) => {
      const uten = Object.fromEntries(Object.entries(dokumentet).filter(([f]) => f !== felt));
      expect(formfeil(uten)).toEqual([`$.${felt}: mangler`]);
    }
  );
});

describe('varselet en påberopelse etter § 33.4 gjelder, med et krav utenfor rekken (VS-U70, OV-U102)', () => {});

describe('et svar sendt før byggherrens gjeldende svar på kravversjonen står utenfor rekken (OV-U103)', () => {});

describe('et svar i rekken erstattes også av et svar utenfor rekken sendt etter det (OV-U98, OV-U103)', () => {});

describe('en aksept som legges til, prøves mot svaret den gjelder, ikke mot det gjeldende svaret (OV-U98, #2022)', () => {
  const delvis = (navn: string, beloep: number): Handling => ({
    handling: 'brev',
    svar: [{ spor: 'vederlag', vurdering: 'delvis', godkjent_belop: beloep, navn }],
  });
  /** Revisjonen godkjenner hele kravet (K-v1, 100 000), så partene er enige ved sammenfall. */
  const godkjentRevisjon: Handling = {
    handling: 'revisjon',
    spor: 'vederlag',
    vurdering: 'godkjent',
    godkjent_belop: 100000,
    navn: 'S-v2',
  };

  it('kontrollsak: en aksept fra løsningen gjelder det gjeldende svaret, og avvises når partene alt er enige (GR-U8)', async () => {
    const s = await kjoer(
      {
        id: 'aksept-fra-loesningen',
        rader: [],
        start: 'krav_irreg',
        steg: [delvis('S-v', 60000), godkjentRevisjon],
        kontroller: [],
      },
      minnebane(),
      { valg: { klokke: dagklokke() } }
    );
    expect(await s.prov({ handling: 'aksept', spor: 'vederlag', svar: 'S-v2' })).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'ENIGHET_I_SPORET' },
    });
  });
});

describe('et svar som legges til, kan gjelde en eldre kravversjon som var gjeldende da det ble sendt (OV-U98, #2011)', () => {
  /** Den nye versjonen av grunnlagskravet sendes fra løsningen 24.09. */
  const nyVersjon: Handling = {
    handling: 'krav',
    spor: 'forhold',
    underkategori: 'irregulaer_endring',
    navn: 'K-g2',
  };
  const svarPaaFoerste: Handling = {
    handling: 'brev',
    svar: [
      { spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true, gjelder: 'K-g1', navn: 'S-r' },
    ],
  };

  it('kontrollsak: et svar fra løsningen må gjelde den gjeldende versjonen', async () => {
    const s = await kjoer(
      {
        id: 'svar-paa-forrige-versjon',
        rader: [],
        start: 'krav_irreg',
        steg: [nyVersjon],
        kontroller: [],
      },
      minnebane(),
      { valg: { klokke: dagklokke() } }
    );
    expect(await s.prov(svarPaaFoerste)).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'FEIL_KRAVREFERANSE' },
    });
  });

  it('svaret på vederlagskravet regnes mot påberopelsen slik den var da svaret ble sendt (#342)', async () => {
    const svaret: Handling = {
      handling: 'brev',
      svar: [{ spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 60000, navn: 'S-v' }],
    };
    const paaberopelsen = async (sendt: string) => {
      const utfall = await provRegistrering([nyVersjon], svaret, sendt);
      if (!utfall.godtatt) throw new Error(utfall.avvisning.melding);
      const data = utfall.hendelser[0].data as { svar: { paaberopelse: string }[] };
      return data.svar[0].paaberopelse;
    };
    const [foer, etter] = [await paaberopelsen('2026-09-23'), await paaberopelsen('2026-09-25')];
    expect(foer, 'sendt før den nye versjonen av grunnlagskravet').toBe('K-g1');
    expect(etter, 'kontrollsak: sendt etter den nye versjonen').toBe('K-g2');
  });
});

describe('et svar som legges til, fryses med lagene i svaret på forholdet slik det var da det ble sendt (OV-U98, #2057)', () => {});

describe('et svar lagt til fryses med svaret på forholdet utenfor rekken som var gjeldende da det ble sendt (OV-U98, OV-U103, arbeidsvalget 16.11 i #2090)', () => {
  /** Svaret `svar` lagt til etter stegene `steg`: linjen og svaret på forholdet. */
  const svaretLagtTil = async (steg: Handling[], svar: Handling) => {
    const forloep: Forloep = {
      id: 'svar-utenfor-rekken',
      rader: [],
      start: 'krav_irreg',
      steg: [...steg, svar],
      kontroller: [],
    };
    // Avvises et steg, kaster kjøreren en vanlig feil; feilinnføringene teller bare assertions.
    const k = await kjoer(forloep, minnebane(), { valg: { klokke: dagklokke() } }).catch(
      (feil: unknown) =>
        expect.fail(
          `forutsetning: stegene ble ikke kjørt: ${feil instanceof Error ? feil.message : String(feil)}`
        )
    );
    const u = await k.utledning();
    const data = (await k.bane.journal()).at(-1)!.data as {
      svar: { id: string; beslutningsgrunnlag: { linje: string } }[];
    };
    expect(u.forstaatt, 'forutsetning: saken er forstått').toBe(true);
    return {
      linje: data.svar[0].beslutningsgrunnlag.linje,
      forholdssvaret: k.navn.navngi(u.svar[data.svar[0].id]!.forholdssvaret),
      samme: u.sendtSammeDag
        .filter((x) => x.element === data.svar[0].id)
        .map((x) => k.navn.navngi(x.med)),
    };
  };
  /** Vederlagssvaret lagt til, sendt `sendt`, etter stegene `steg`. */
  const vederlagssvaret = (steg: Handling[], sendt: string) =>
    svaretLagtTil(steg, {
      handling: 'rad',
      part: 'BH',
      spor: 'vederlag',
      vurdering: 'delvis',
      godkjent_belop: 60000,
      gjelder: 'K-v1',
      navn: 'S-v',
      dokument: 'D-v',
      sendt,
    });
  const godkjent: Handling = {
    handling: 'brev',
    svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true, navn: 'S-1' }],
  };

  it('et avslag utenfor rekken og en godkjenning i rekken: vederlagssvaret sendt imellom står i lag 2 (OV-U33)', async () => {
    expect(
      await vederlagssvaret([godkjent, registrertSvar('K-g1', '2026-09-22')], '2026-09-23')
    ).toEqual({
      linje: expect.stringMatching(
        /^Byggherrens standpunkt: subsidiært godkjent med 60\s000\skr\.$/
      ),
      forholdssvaret: 'S-r',
      samme: [],
    });
  });

  it('en godkjenning utenfor rekken med preklusjon påberopt prinsipalt: vederlagssvaret sendt etter den står i lag 2 (OV-U32)', async () => {
    const prekludert: Handling = {
      ...registrertSvar('K-g1', '2026-09-22'),
      resultat: 'godkjent',
      varslet_i_tide: false,
    };
    expect(await vederlagssvaret([godkjent, prekludert], '2026-09-23')).toEqual({
      linje: expect.stringMatching(
        /^Byggherrens standpunkt: subsidiært godkjent med 60\s000\skr\.$/
      ),
      forholdssvaret: 'S-r',
      samme: [],
    });
  });

  it('vederlagssvaret sendt samme dag som svaret i rekken fryses med det sist sendte (OV-U104)', async () => {
    expect(
      await vederlagssvaret([godkjent, registrertSvar('K-g1', '2026-09-22')], '2026-09-24')
    ).toEqual({
      linje: expect.stringMatching(/^Byggherrens standpunkt: godkjent med 60\s000\skr\.$/),
      forholdssvaret: 'S-1',
      samme: ['S-1'],
    });
  });

  it('vederlagssvaret sendt samme dag som svaret utenfor rekken fryses med det og merkes (OV-U104)', async () => {
    expect(
      await vederlagssvaret([godkjent, registrertSvar('K-g1', '2026-09-23')], '2026-09-23')
    ).toEqual({
      linje: expect.stringMatching(
        /^Byggherrens standpunkt: subsidiært godkjent med 60\s000\skr\.$/
      ),
      forholdssvaret: 'S-r',
      samme: ['S-r'],
    });
  });

  it('kontrollsak: vederlagssvaret sendt etter svaret i rekken fryses med det', async () => {
    expect(
      await vederlagssvaret([godkjent, registrertSvar('K-g1', '2026-09-22')], '2026-09-25')
    ).toEqual({
      linje: expect.stringMatching(/^Byggherrens standpunkt: godkjent med 60\s000\skr\.$/),
      forholdssvaret: 'S-1',
      samme: [],
    });
  });

  // Svaret på forholdet sendes 24.09. Fyllstegene er nye kravversjoner i et annet spor, så
  // revisjonen sendes 27.09 og svaret utenfor rekken kan ha en dag mellom dem.
  const fyll = (spor: 'vederlag' | 'frist', navn: string): Handling =>
    spor === 'frist'
      ? { handling: 'krav', spor, dager: 20, navn }
      : { handling: 'krav', spor, belop: 90000, navn };
  const revidert = (annet: 'vederlag' | 'frist'): Handling[] => [
    godkjent,
    fyll(annet, 'K-fyll1'),
    fyll(annet, 'K-fyll2'),
    {
      handling: 'revisjon',
      spor: 'forhold',
      resultat: 'godkjent',
      varslet_i_tide: true,
      navn: 'S-2',
    },
    registrertSvar('K-g1', '2026-09-25'),
  ];

  it('OV-U103: et svar utenfor rekken sendt mellom svaret i rekken og revisjonen av det: vederlagssvaret sendt imellom fryses med svaret utenfor rekken', async () => {
    expect(await vederlagssvaret(revidert('frist'), '2026-09-26')).toEqual({
      linje: expect.stringMatching(
        /^Byggherrens standpunkt: subsidiært godkjent med 60\s000\skr\.$/
      ),
      forholdssvaret: 'S-r',
      samme: [],
    });
  });

  it('kontrollsak: vederlagssvaret sendt etter revisjonen fryses med revisjonen', async () => {
    expect(await vederlagssvaret(revidert('frist'), '2026-09-28')).toEqual({
      linje: expect.stringMatching(/^Byggherrens standpunkt: godkjent med 60\s000\skr\.$/),
      forholdssvaret: 'S-2',
      samme: [],
    });
  });

  // K7 i #2090: frysingen, visningen og merkingen samme dag regner svaret mot påberopelsen det
  // viser til (#342), også når en rad fra en annen skriver viser til en annen enn den som gjaldt.
  it('#342: et vederlagssvar lagt til fryses, vises og merkes med svaret på påberopelsen det viser til', async () => {
    expect(
      await svaretLagtTil(
        [
          avslag('S-1'),
          { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g2' },
        ],
        {
          handling: 'rad',
          part: 'BH',
          spor: 'vederlag',
          vurdering: 'delvis',
          godkjent_belop: 60000,
          gjelder: 'K-v1',
          paaberopelse: 'K-g2',
          navn: 'S-v',
          dokument: 'D-v',
          sendt: '2026-09-24',
        }
      )
    ).toEqual({
      linje: expect.stringMatching(/^Byggherrens standpunkt: godkjent med 60\s000\skr\.$/),
      forholdssvaret: null,
      samme: [],
    });
  });

  it('kontrollsak: et vederlagssvar lagt til mot påberopelsen som gjaldt, fryses med avslaget på den', async () => {
    expect(
      await svaretLagtTil(
        [
          avslag('S-1'),
          { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g2' },
        ],
        {
          handling: 'rad',
          part: 'BH',
          spor: 'vederlag',
          vurdering: 'delvis',
          godkjent_belop: 60000,
          gjelder: 'K-v1',
          paaberopelse: 'K-g1',
          navn: 'S-v',
          dokument: 'D-v',
          sendt: '2026-09-24',
        }
      )
    ).toEqual({
      linje: expect.stringMatching(
        /^Byggherrens standpunkt: subsidiært godkjent med 60\s000\skr\.$/
      ),
      forholdssvaret: 'S-1',
      samme: ['S-1'],
    });
  });

  // Punktet om `frysBrev` 16.11 i #2090: frysingen leser brevets dag, og visningen dagen for hvert
  // svar (`dagenSendt`). De er samme dag fordi en dag med `gjelder` bare kan gjelde et varsel (HF-U1).
  it('HF-U1: et vederlagssvar med egen dag i et brev lagt til uten kommandoen gjør saken ikke forstått', async () => {
    const k = await kjoer(
      {
        id: 'svar-med-egen-dag',
        rader: [],
        start: 'krav_irreg',
        steg: [
          godkjent,
          {
            handling: 'rad',
            part: 'BH',
            dokument: 'D-v',
            sendt: '2026-09-25',
            svar: [
              {
                spor: 'vederlag',
                vurdering: 'delvis',
                godkjent_belop: 60000,
                gjelder: 'K-v1',
                navn: 'S-v',
                sendt: '2026-09-23',
              },
            ],
          },
        ],
        kontroller: [],
      },
      minnebane(),
      { valg: { klokke: dagklokke() } }
    );
    const u = await k.utledning();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn)).toEqual([
      'opplysningen gjelder ikke et varsel i dokumentet',
    ]);
  });

  it('kontrollsak: et vederlagssvar uten egen dag i samme brev fryses med svaret på forholdet på brevets dag', async () => {
    expect(
      await svaretLagtTil([godkjent, registrertSvar('K-g1', '2026-09-22')], {
        handling: 'rad',
        part: 'BH',
        dokument: 'D-v',
        sendt: '2026-09-25',
        svar: [
          {
            spor: 'vederlag',
            vurdering: 'delvis',
            godkjent_belop: 60000,
            gjelder: 'K-v1',
            navn: 'S-v',
          },
        ],
      })
    ).toEqual({
      linje: expect.stringMatching(/^Byggherrens standpunkt: godkjent med 60\s000\skr\.$/),
      forholdssvaret: 'S-1',
      samme: [],
    });
  });
});

describe('forhåndsvisningen av et svar lagt til leser kravversjonen det gjelder (OV-U98, D-7 i BF-49)', () => {
  // Prefikset sender vederlagskravet med P1 22.09, og steget en ny versjon med P1 og P2 24.09.
  const toPoster: Handling = {
    handling: 'krav',
    spor: 'vederlag',
    kravposter: [{ post: 'P1', belop: 50000 }, { belop: 40000 }],
  };
  const saken = () =>
    kjoer(
      { id: 'lag-paa-dagen', rader: [], start: 'krav_irreg', steg: [toPoster], kontroller: [] },
      minnebane(),
      { valg: { klokke: dagklokke() } }
    ).then((k) => k.utledning());
  const lagene = (u: Utledning, sendt: string | null, gjelder: string) =>
    lagForUtkastet(
      {
        spor: 'vederlag',
        gjelder,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: {},
        resultat: {},
      },
      u,
      KJERNE.regler
    ).standpunkter.filter((x) => x.art === 'beloep').length;

  it('et svar sendt 23.09 på den første versjonen har lagene for kravpostene i den, ikke i den nye', async () => {
    const u = await saken();
    expect(lagene(u, '2026-09-23', u.spor.vederlag.krav[0]!.id)).toBe(1);
  });

  it('kontrollsak: et svar fra løsningen har lagene for kravpostene i det gjeldende kravet', async () => {
    const u = await saken();
    expect(lagene(u, null, u.spor.vederlag.gjeldendeKrav!.id)).toBe(2);
  });
});

describe('varselet etter § 32.2 og et krav utenfor rekken (VS-U38, OV-U102)', () => {});

describe('enigheten om svaret byggherren har erstattet, bevares og vises ved det svaret (OV-U110)', () => {
  const svaret: Handling = {
    handling: 'brev',
    svar: [{ spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 60000, navn: 'S-v' }],
  };
  const godta = (svar: string): Handling => ({ handling: 'aksept', spor: 'vederlag', svar });
  const revisjon = (beloep: number): Handling => ({
    handling: 'revisjon',
    spor: 'vederlag',
    vurdering: 'delvis',
    godkjent_belop: beloep,
    navn: 'S-v2',
  });

  it('etter byggherrens nye svar bygger sporet på det nye svaret, og enigheten om det forrige står ved det', () =>
    prov(
      'enighet-etter-nytt-svar',
      [svaret, godta('S-v'), revisjon(50000), godta('S-v2')],
      [
        {
          etter: 3,
          rolle: 'mal',
          kilde: ['OV-U110', 'HF-U29'],
          forventet: {
            forstaatt: true,
            'enighet.vederlag': null,
            'enigheter_om_eldre_svar.vederlag': ['S-v'],
            'visning.eldre_enigheter.vederlag': ['S-v:avviker'],
            'handlinger.TE': { inneholder: ['godta:vederlag'] },
          },
        },
        {
          etter: 4,
          rolle: 'mal',
          kilde: ['OV-U110'],
          forventet: {
            'enighet.vederlag': 'finnes',
            'enighet.vederlag.svar': 'S-v2',
            'enigheter_om_eldre_svar.vederlag': ['S-v'],
          },
        },
      ]
    ));

  it('kontrollsak: uten aksepten har sporet ingen enighet om det forrige svaret', () =>
    prov(
      'nytt-svar-uten-enighet',
      [svaret, revisjon(50000)],
      [
        {
          etter: 2,
          rolle: 'kontroll',
          kilde: ['OV-U110'],
          forventet: {
            forstaatt: true,
            'enighet.vederlag': null,
            'enigheter_om_eldre_svar.vederlag': [],
            'visning.eldre_enigheter.vederlag': [],
          },
        },
      ]
    ));

  it('et nytt svar med de samme standpunktene vises som at det stemmer med enigheten (HF-U29 punkt 8)', () =>
    prov(
      'nytt-svar-som-stemmer',
      [svaret, godta('S-v'), revisjon(60000)],
      [
        {
          etter: 3,
          rolle: 'mal',
          kilde: ['OV-U110'],
          forventet: {
            'enighet.vederlag': null,
            'visning.eldre_enigheter.vederlag': ['S-v:stemmer'],
            'handlinger.TE': { inneholder: ['godta:vederlag'] },
          },
        },
      ]
    ));

  it('kravene er ikke lenger avgjort etter byggherrens nye svar, selv om enigheten om det forrige står (OV-U110, OV-U3)', () =>
    prov(
      'kravene-avgjort-etter-nytt-svar',
      [
        {
          handling: 'brev',
          svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true, navn: 'S-g' }],
        },
        { handling: 'trekk', spor: 'frist' },
        svaret,
        godta('S-v'),
        revisjon(50000),
      ],
      [
        {
          etter: 4,
          rolle: 'mal',
          kilde: ['OV-U3'],
          forventet: { forstaatt: true, kravene_avgjort: true },
        },
        {
          etter: 5,
          rolle: 'mal',
          kilde: ['OV-U110', 'OV-U3'],
          forventet: {
            kravene_avgjort: false,
            'enigheter_om_eldre_svar.vederlag': ['S-v'],
          },
        },
      ]
    ));

  it('enigheten ved sammenfall i svaret byggherren har erstattet, står ved det svaret (OV-U110, GR-U7)', () =>
    prov(
      'sammenfall-i-eldre-svar',
      [
        {
          handling: 'brev',
          svar: [
            {
              spor: 'vederlag',
              vurdering: 'godkjent',
              godkjent_belop: 100000,
              navn: 'S-v',
            },
          ],
        },
        revisjon(60000),
      ],
      [
        {
          etter: 1,
          rolle: 'mal',
          kilde: ['GR-U7'],
          forventet: { 'enighet.vederlag.kilde': 'sammenfall' },
        },
        {
          etter: 2,
          rolle: 'mal',
          kilde: ['OV-U110'],
          forventet: {
            'enighet.vederlag': null,
            'enigheter_om_eldre_svar.vederlag': ['S-v'],
            'visning.eldre_enigheter.vederlag': ['S-v:avviker'],
          },
        },
      ]
    ));

  it('enigheten bevares etter en ny kravversjon fra totalentreprenøren (KA-U52 punkt 5)', () =>
    prov(
      'enighet-etter-ny-kravversjon',
      [
        svaret,
        godta('S-v'),
        { handling: 'krav', spor: 'vederlag', belop: 120000, navn: 'K-v2' },
        {
          handling: 'brev',
          svar: [{ spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 60000, navn: 'S-v3' }],
        },
      ],
      [
        {
          etter: 3,
          rolle: 'mal',
          kilde: ['OV-U110', 'KA-U52'],
          forventet: {
            forstaatt: true,
            'gjeldende_krav.vederlag': 'K-v2',
            'enighet.vederlag': null,
            'enigheter_om_eldre_svar.vederlag': ['S-v'],
            'visning.eldre_enigheter.vederlag': ['S-v:ikke_sammenliknet'],
          },
        },
        {
          etter: 4,
          rolle: 'mal',
          kilde: ['OV-U110', 'HF-U29'],
          forventet: {
            'gjeldende_svar.vederlag': 'S-v3',
            'enigheter_om_eldre_svar.vederlag': ['S-v'],
            'visning.eldre_enigheter.vederlag': ['S-v:ikke_sammenliknet'],
          },
        },
      ]
    ));
});

describe('svaret som gjaldt på dagen, som visningen leser for aksepten lagt til (OV-U98, G-7 i BF-49)', () => {});
