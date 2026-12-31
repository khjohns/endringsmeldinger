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
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { BREVFELTENE, formfeil } from '../kommandoer/kommando.ts';

async function prov(id: string, steg: Handling[], kontroller: Kontroll[]): Promise<void> {
  const forloep: Forloep = { id, rader: [], start: 'krav_irreg', steg, kontroller };
  await kjoer(forloep, minnebane(), {
    paastand: (holder, melding) => expect(holder, melding).toBe(true),
    valg: { klokke: dagklokke() },
  });
}

/** OV-U80: feltene med tekst fra løsningen, som et krav eller et svar lagt til ikke har. */
const KRAVTEKSTENE = [...BREVFELTENE, 'utdypning', 'utdypninger', 'forbehold', 'varsel', 'varsler'];
const VEDLEGG = '00000000-0000-4000-8000-000000002011';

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
  const lagene = (u: Utledning, gjelder: string) =>
    vederlagsutkastet(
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

  it('kontrollsak: et svar fra løsningen har lagene for kravpostene i det gjeldende kravet', async () => {
    const u = await saken();
    expect(lagene(u, u.spor.vederlag.gjeldendeKrav!.id)).toBe(2);
  });
});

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
