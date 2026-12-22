/**
 * Prosjektet testene for rapportsiden, nettleserkontrollen av den og demoruta bruker (BF-53, #3101):
 * handlinger kjernen vurderer og skriver i minnet, så hver rad i rapporten leses av en journal
 * kjernen har laget. Sakene bærer tilfellene under «Utgangspunktet» i BF-53, og tilfellene ruten kan
 * gi utover skissen: flere frister, en kravpost uten beløp ved siden av et beløp, et bestridt avslag,
 * en påberopelse som er trukket, og en sak uten påberopelse. Force majeure har ingen saker.
 */
import { KATEGORIER } from '../regler/typer.ts';
import { minnebane, type Bane } from './bane.ts';
import { sakskodeFra, type Startjournal } from './brukerforloep.ts';
import { kjoer } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import type { Part } from '../typer.ts';
import { fasteIder, tilfeldigeIder, type Klokke, type NyId } from './testmiljoe.ts';

const hovedkategorien = (underkategori: string) =>
  Object.entries(KATEGORIER).find(([, under]) =>
    (under as readonly string[]).includes(underkategori)
  )![0];

const paaberopelsen = (sak: string, underkategori: string, mer = {}): Handling => ({
  handling: 'krav',
  sak,
  spor: 'forhold',
  navn: `${sak}-g`,
  hovedkategori: hovedkategorien(underkategori),
  underkategori,
  ...mer,
});
const vederlaget = (sak: string, ...kravposter: Record<string, unknown>[]): Handling => ({
  handling: 'krav',
  sak,
  spor: 'vederlag',
  navn: `${sak}-v`,
  kravposter,
});
const fristen = (sak: string, ...dager: number[]): Handling => ({
  handling: 'krav',
  sak,
  spor: 'frist',
  navn: `${sak}-f`,
  frister: dager.map((d, i) => ({ frist_id: i + 1, dager: d })),
});
const svaret = (sak: string, ...svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  sak,
  svar: svar.map((s, i) => ({ navn: `${sak}-s${i}`, ...s })),
});
const forholdet = (resultat: string, iTide?: boolean) => ({
  spor: 'forhold',
  resultat,
  ...(iTide === undefined ? {} : { varslet_i_tide: iTide }),
});
const vederlagssvaret = (beloep: number, iTide?: boolean) => ({
  spor: 'vederlag',
  vurdering: 'delvis',
  godkjent_belop: beloep,
  ...(iTide === undefined ? {} : { varslet_i_tide: iTide }),
});
const fristsvaret = (dager: number) => ({
  spor: 'frist',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  dager,
});
const fast = (navn: string, beloep: number) => ({
  spor: 'vederlag',
  gjelder: [],
  oppgjoersform: 'tilbud',
  beloep,
  navn,
  omtale: `Arbeidet i ${navn}.`,
});
const utenBeloep = (navn: string, oppgjoersform: string, mer: Record<string, unknown>) => ({
  spor: 'vederlag',
  gjelder: [],
  oppgjoersform,
  navn,
  omtale: `Arbeidet i ${navn}.`,
  ...mer,
});
const svarer = (navn: string, beloep: number, gjelder: string) => ({
  spor: 'vederlag',
  gjelder: [gjelder],
  oppgjoersform: 'tilbud',
  beloep,
  navn,
});
const endringsordren = (
  sak: string,
  omfatter: string[],
  poster: Record<string, unknown>[],
  mer = {}
): Handling => ({
  handling: 'utstede_endringsordre',
  sak,
  sakstittel: TITLENE[sak],
  omfatter,
  beskrivelse: 'Endringen byggherren pålegger.',
  poster,
  ...mer,
});

const TITLENE: Record<string, string> = {
  'KOE-1': 'Endret fundamentering ved akse C',
  'KOE-2': 'Tilleggsisolering i taket',
  'KOE-3': 'Uenighet om vederlaget i EO-1',
  'KOE-4': 'Uforutsett fjell i byggegropen',
  'KOE-5': 'Tegningene for ventilasjonen kom for sent',
  'KOE-6': 'Økte gebyrer for byggesaken',
  'KOE-7': 'Skade på stillaset ved inngangen',
  'KOE-8': 'Endret plassering av teknisk rom i plan 2',
  'KOE-9': 'Flytting av sjakt ved trapp B',
  'KOE-10': 'Ny føringsvei for sprinkler i kjeller',
  'KOE-11': 'Feil i byggherrens innmåling av tomtegrensen',
  'KOE-12': 'Leverandøren av heiser ble nektet',
  'KOE-13': 'Uenighet om vederlaget i EO-3',
  'KOE-14': 'Uenighet om grunnvannet i EO-5',
  'KOE-15': 'Endret overflate på gulv i fellesareal',
  'KOE-16': 'Forurenset masse i byggegropen',
  'KOE-17': 'Uenighet om avslaget i EO-1',
  'KOE-18': 'Rekkverk i trapp C',
  'KOE-19': 'Ny dør mot lasterampen',
  'EO-1': 'Fundamentering og isolering',
  'EO-2': 'Sprinkler i kjeller og innmåling av tomtegrensen',
  'EO-3': 'Flytting av porten mot gata',
  'EO-4': 'Nytt vederlag for flyttingen av porten',
  'EO-5': 'Omlegging av overvannsledningen',
  'EO-6': 'Enklere overflater i tekniske rom',
};

const STEG: readonly Handling[] = [
  paaberopelsen('KOE-1', 'irregulaer_endring'),
  vederlaget('KOE-1', { belop: 420_000 }, { belop: 60_000 }),
  fristen('KOE-1', 10),
  svaret('KOE-1', forholdet('godkjent', true)),
  paaberopelsen('KOE-2', 'irregulaer_endring'),
  vederlaget('KOE-2', { belop: 180_000 }),
  endringsordren(
    'EO-1',
    ['KOE-1', 'KOE-2'],
    [
      svarer('E1V1', 300_000, 'KOE-1-v#P1'),
      svarer('E1V2', 180_000, 'KOE-2-v#P1'),
      { spor: 'frist', gjelder: ['KOE-1-f'], navn: 'E1F1', frister: [{ frist_id: 1, dager: 8 }] },
    ],
    { avslag: [{ navn: 'E1A1', gjelder: 'KOE-1-v#P2' }] }
  ),
  paaberopelsen('KOE-3', 'endringsordre', { bestrider: { sak: 'EO-1', utsagn: ['E1V1'] } }),
  vederlaget('KOE-3', { belop: 420_000 }),
  paaberopelsen('KOE-17', 'endringsordre', { bestrider: { sak: 'EO-1', utsagn: ['E1A1'] } }),
  vederlaget('KOE-17', { belop: 60_000 }),
  paaberopelsen('KOE-4', 'grunnforhold'),
  vederlaget('KOE-4', { oppgjoersform: 'regningsarbeid' }),
  fristen('KOE-4', 15, 5),
  svaret('KOE-4', forholdet('avslaatt')),
  paaberopelsen('KOE-5', 'medvirkning'),
  vederlaget('KOE-5', { belop: 640_000 }, { oppgjoersform: 'enhetspriser' }),
  fristen('KOE-5', 20),
  svaret('KOE-5', forholdet('godkjent')),
  paaberopelsen('KOE-6', 'gebyrer_og_avgifter'),
  vederlaget('KOE-6', { belop: 45_000 }),
  { handling: 'trekk', sak: 'KOE-6', spor: 'vederlag' },
  paaberopelsen('KOE-7', 'skade_fra_byggherren'),
  { handling: 'varsel', sak: 'KOE-7', spor: 'frist', navn: 'KOE-7-w' },
  paaberopelsen('KOE-8', 'irregulaer_endring'),
  vederlaget('KOE-8', { belop: 1_240_000 }),
  fristen('KOE-8', 12),
  svaret('KOE-8', forholdet('avslaatt', true), vederlagssvaret(860_000), fristsvaret(6)),
  paaberopelsen('KOE-9', 'irregulaer_endring'),
  vederlaget('KOE-9', { belop: 2_750_000 }),
  fristen('KOE-9', 25),
  paaberopelsen('KOE-10', 'irregulaer_endring'),
  vederlaget('KOE-10', { belop: 210_000 }),
  paaberopelsen('KOE-11', 'prosjektering'),
  vederlaget('KOE-11', { belop: 95_000 }),
  endringsordren(
    'EO-2',
    ['KOE-10', 'KOE-11'],
    [svarer('E2V1', 190_000, 'KOE-10-v#P1'), svarer('E2V2', 95_000, 'KOE-11-v#P1')]
  ),
  paaberopelsen('KOE-12', 'nektet_kontraktsmedhjelper'),
  fristen('KOE-12', 21),
  endringsordren('EO-3', [], [fast('E3V1', 75_000)]),
  paaberopelsen('KOE-13', 'endringsordre', { bestrider: { sak: 'EO-3', utsagn: ['E3V1'] } }),
  vederlaget('KOE-13', { belop: 110_000 }),
  endringsordren(
    'EO-4',
    ['KOE-13'],
    [{ ...svarer('E4V1', 95_000, 'KOE-13-v#P1'), erstatter: ['E3V1'] }]
  ),
  endringsordren(
    'EO-5',
    [],
    [
      fast('E5V1', 80_000),
      fast('E5V2', 60_000),
      utenBeloep('E5V3', 'regningsarbeid', { overslag: 120_000 }),
    ]
  ),
  paaberopelsen('KOE-14', 'endringsordre', { bestrider: { sak: 'EO-5', utsagn: ['E5V3'] } }),
  vederlaget('KOE-14', { belop: 160_000 }),
  endringsordren(
    'EO-6',
    [],
    [fast('E6V1', 60_000), utenBeloep('E6V2', 'enhetspriser', { fradrag: true })]
  ),
  paaberopelsen('KOE-15', 'irregulaer_endring'),
  vederlaget('KOE-15', { belop: 68_000 }),
  svaret('KOE-15', forholdet('godkjent', true), {
    spor: 'vederlag',
    vurdering: 'godkjent',
  }),
  paaberopelsen('KOE-16', 'grunnforhold'),
  vederlaget('KOE-16', { belop: 4_800_000 }),
  svaret('KOE-16', forholdet('godkjent'), vederlagssvaret(3_100_000, false)),
  paaberopelsen('KOE-18', 'irregulaer_endring'),
  vederlaget('KOE-18', { belop: 52_000 }),
  { handling: 'trekk', sak: 'KOE-18', spor: 'forhold' },
];

export interface Prosjektsaken {
  kode: string;
  bane: Bane;
}

const START = '2026-11-12T08:00:00.000Z';

/** Klokka går seks timer mellom hver hendelse, så dagene i rapporten blir ulike. */
function klokken(start: string): Klokke {
  let t = Date.parse(start);
  return { naa: () => new Date(t), neste: () => new Date((t += 6 * 3_600_000)) };
}

/** Sakene i prosjektet med journalene, i rekkefølgen etter nummeret. KOE-19 har ingen påberopelse. */
export async function rapportprosjektet(
  start = START,
  nyId: NyId = tilfeldigeIder
): Promise<Prosjektsaken[]> {
  const saker = Object.keys(TITLENE).map((kode) => {
    const sakskode = sakskodeFra(kode);
    return {
      kode,
      bane: minnebane({
        nyId,
        sakstittel: TITLENE[kode],
        sakskode,
        tom: sakskode.kode === 'eo',
        opprettet: start,
      }),
    };
  });
  const [foerste, ...andre] = saker.map((s) => s.bane);
  await kjoer(
    { id: 'rapportprosjektet', rader: [], start: null, steg: [...STEG], kontroller: [] },
    foerste!,
    { saker: andre, valg: { nyId, klokke: klokken(start) } }
  );
  return saker;
}

/** Saken med koden demoruta gir forløpets egen sak (`SAKSKODEN`). */
const EGEN_SAK = 'KOE-17';
/** Tidspunktet demoen regner rapporten for, og klokka i sakene der. */
const DEMOTIDSPUNKT = '2026-12-19T09:42:00.000Z';

/**
 * Prosjektet som en startjournal med alle sakene, så demoruta kan regne rapporten av journalene og
 * åpne sakene i den. Det ene kontrollpunktet er prosjektet slik det står.
 */
export async function rapportstartjournal(): Promise<Startjournal> {
  const saker = await Promise.all(
    (await rapportprosjektet(START, fasteIder('rapportprosjektet'))).map(
      async ({ kode, bane }) => ({
        kode,
        sakskode: sakskodeFra(kode),
        sakId: bane.sakId,
        journal: await bane.journal(),
      })
    )
  );
  const egen = saker.find((s) => s.kode === EGEN_SAK)!;
  const andre = saker.filter((s) => s !== egen);
  const aktoeren = (part: Part) => ({
    aktor_id: part.toLowerCase(),
    aktor_team_id: `team-${part.toLowerCase()}`,
  });
  return {
    id: 'BF-53',
    tittel: 'Rapporten for prosjektet',
    brukerhistorie:
      'Åpne rapporten i et eksempelprosjekt med 25 saker. Undersøk en sum, finn en sak og åpne den.',
    aktoerer: { TE: aktoeren('TE'), BH: aktoeren('BH') },
    idhode: fasteIder('rapportprosjektet/demoruta')().slice(0, 8),
    kontrollpunkter: [
      {
        id: 'rapporten',
        beskrivelse: 'Prosjektet slik rapporten viser det',
        versjon: egen.journal.length,
        forstaaelse: [],
        neste: null,
        klokke: DEMOTIDSPUNKT,
        saker: Object.fromEntries(andre.map((s) => [s.kode, s.journal.length])),
      },
    ],
    journal: egen.journal,
    saker: andre,
  };
}
