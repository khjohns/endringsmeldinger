/**
 * Excel-fila for rapporten (#3099), lest tilbake fra bytene. Sakene er forløp kjernen har skrevet i
 * minnet. Forventningene kommer fra punktene i #3099 og U-20 i BF-53. Ruten og tilgangen prøves i
 * `rapport.test.ts`.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { justert, vederlagskrav } from '../../kjerne/tester/brevsak.ts';
import {
  betongMedToInnsigelser,
  godta,
  svarMedForhold,
  tilbudsforloep,
  TILBUDSTILFELLER,
  uavklartOppgjoer,
  svikt,
  FAST,
  FULLT,
  SAERSKILT,
  REGNING,
  paaberopt,
  DELVIS,
  svarVederlag,
  forhold,
  type Sak,
} from '../../kjerne/tester/omleggingsforloep.ts';
import { minnebane } from '../../kjerne/tester/bane.ts';
import { sakskodeFra } from '../../kjerne/tester/brukerforloep.ts';
import { kjoer, MAALMODELL } from '../../kjerne/tester/kjoerer.ts';
import type { Handling } from '../../kjerne/tester/klient.ts';
import { kroner } from '../../kjerne/frosset/tekst.ts';
import { KJERNE } from '../../kjerne/versjon.ts';

import type { Rapportsvaret } from '../../src/lib/kontroll/rapport.ts';
import { rapportsvaret } from '../../src/lib/kontroll/rapportsvaret.ts';
import { rapportfila } from '../rapportark.ts';
import { arbeidsbok, kolonnen, type Celle } from '../xlsx.ts';
import { filene, lesArkene, medOverskrift, type LestCelle } from './xlsxleser.ts';

const TIDSPUNKT = new Date('2026-10-20T08:42:00Z');
const FORMEL = '=HYPERLINK("http://eksempel.no";"Klikk")';

/** Rapporten over sakene stegene gir, der hver sak har koden i `sak`, og KOE-17 er den første. */
async function rapportFor(
  steg: readonly Handling[],
  titler: Record<string, string> = {}
): Promise<Rapportsvaret> {
  const koder = new Set(steg.flatMap((h) => (typeof h.sak === 'string' ? [h.sak] : [])));
  koder.delete('KOE-17');
  const bane = (kode: string) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({
      sakstittel: titler[kode] ?? `Saken ${kode}`,
      sakskode,
      tom: sakskode.kode === 'eo',
    });
  };
  const k = await kjoer(
    { id: 'rapportark', rader: [], start: null, steg: [...steg], kontroller: [] },
    bane('KOE-17'),
    { saker: [...koder].map(bane) }
  );
  const saker = await Promise.all(
    [...k.saker].map(async ([kode, b]) => ({
      sakId: b.sakId,
      sakstype: '',
      opprettet: '2026-10-09T22:30:00.000Z',
      sakskode: sakskodeFra(kode),
      journal: await b.journal(),
    }))
  );
  return rapportsvaret(saker, TIDSPUNKT, KJERNE);
}

const bevissaken = (id: string) => MAALMODELL.forlop.find((f) => f.id === id)!.steg;
const kravet = (sak: string, vederlag: Record<string, unknown>[], dager?: number): Handling[] => [
  {
    handling: 'krav',
    sak,
    spor: 'forhold',
    navn: `${sak}-g`,
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
  },
  { handling: 'krav', sak, spor: 'vederlag', navn: `${sak}-v`, kravposter: vederlag },
  ...(dager === undefined
    ? []
    : [
        {
          handling: 'krav',
          sak,
          spor: 'frist',
          navn: `${sak}-f`,
          frister: [{ frist_id: 1, dager }],
        },
      ]),
];

const sum = (rader: Record<string, LestCelle>[], kolonne: string) =>
  rader.reduce((n, r) => n + (typeof r[kolonne] === 'number' ? r[kolonne] : 0), 0);

describe('Excel-fila for rapporten (#3099)', () => {
  let rapport: Rapportsvaret;
  let fil: Buffer;
  let ark: Record<string, LestCelle[][]>;
  /** Tallet for hele prosjektet i arket «Summer». */
  const summen = (navn: string) => ark.Summer!.find((r) => r[0] === navn)?.[2];
  const kravene = () => medOverskrift(ark.Krav!);
  const kravetI = (sak: string, krav = 'Vederlag') =>
    kravene().find((r) => r.Sak === sak && r.Krav === krav)!;

  beforeAll(async () => {
    // KOE-2 bestrider V1 i EO-14, og V1 i EO-30 har erstattet V2 i EO-14.
    rapport = await rapportFor(
      [
        ...bevissaken('F-3175-9'),
        {
          handling: 'utstede_endringsordre',
          sak: 'EO-31',
          sakstittel: 'Endringsordren EO-31',
          omfatter: [],
          beskrivelse: 'Endringen byggherren pålegger.',
          poster: [
            {
              spor: 'vederlag',
              gjelder: [],
              oppgjoersform: 'regningsarbeid',
              navn: 'W1',
              omtale: 'Bortkjøring av masser.',
              overslag: 120_000,
            },
            {
              spor: 'vederlag',
              gjelder: [],
              oppgjoersform: 'enhetspriser',
              navn: 'W2',
              omtale: 'Fundament som utgår.',
              fradrag: true,
            },
          ],
        },
        ...kravet('KOE-40', [{ belop: 250_000 }, { oppgjoersform: 'regningsarbeid' }], 10),
        ...kravet('KOE-41', [{ oppgjoersform: 'enhetspriser' }]),
      ],
      { 'KOE-40': FORMEL }
    );
    fil = rapportfila(rapport, 'Prøveprosjektet');
    ark = lesArkene(fil);
  });

  it('har arkene for sakene, kravene, postene, summene og veiledningen (punkt 2 og 7, U-20)', () => {
    expect(Object.keys(ark)).toEqual(['Saker', 'Krav', 'Poster', 'Summer', 'Veiledning']);
    expect(ark.Saker!.slice(1).map((r) => r[0])).toEqual(
      expect.arrayContaining(['KOE-17', 'EO-14', 'KOE-2', 'KOE-5', 'EO-30', 'EO-31', 'KOE-40'])
    );
  });

  it('oppgir prosjektet, tidspunktet i norsk tid og versjonen av reglene (punkt 2, U-17)', () => {
    const { regler, projeksjonsversjon } = KJERNE;
    for (const navn of ['Summer', 'Veiledning'])
      expect(ark[navn]!.slice(0, 3), navn).toEqual([
        ['Prosjekt', 'Prøveprosjektet'],
        ['Regnet ut', '20. oktober 2026 kl. 10.42'],
        ['Regelversjon', `${regler.versjon}.${projeksjonsversjon}`],
      ]);
  });

  it('summene er de samme som i JSON, og radene i arkene gir dem (EO-U59, EO-U64)', () => {
    const hele = rapport.hele_prosjektet;
    expect(summen('Vederlag krevd utenfor EO')).toBe(hele.krevd.sum);
    expect(summen('Vederlag i endringsordrer')).toBe(hele.i_endringsordrer.sum);
    expect(summen('Uenighet om endringsordrer')).toBe(hele.uenighet.sum);
    expect(hele, 'kontroll').toMatchObject({
      krevd: { sum: 250_000 },
      i_endringsordrer: { sum: 220_000 },
      uenighet: { sum: 120_000 },
    });
    const medISummen = kravene().filter((r) => r['Med i summene'] === 'Ja');
    expect(sum(medISummen, 'Krevd (kr eks. mva.)')).toBe(hele.krevd.sum);
    expect(sum(kravene(), 'Uenighet (kr eks. mva.)')).toBe(hele.uenighet.sum);
    for (const navn of ['Saker', 'Poster'])
      expect(sum(medOverskrift(ark[navn]!), 'Telles i summen (kr eks. mva.)'), navn).toBe(
        hele.i_endringsordrer.sum
      );
  });

  it('arket for postene har én rad per post om vederlag med kolonnene i U-20', () => {
    expect(ark.Poster![0]).toEqual([
      'Endringsordre',
      'Dato',
      'Post',
      'Beskrivelse',
      'Oppgjørsform',
      'Beløp (kr eks. mva.)',
      'Ukjent beløp',
      'Overslag i brevet (kr eks. mva.)',
      'Erstatter',
      'Tillegg (kr eks. mva.)',
      'Erstattet av',
      'Telles i summen (kr eks. mva.)',
    ]);
    const uten = (navn: string) => ark.Poster![0]!.indexOf(navn);
    expect(
      ark
        .Poster!.slice(1)
        .map((r) => r.filter((_, i) => i !== uten('Dato') && i !== uten('Beskrivelse')))
    ).toEqual([
      ['EO-14', 'V1', 'Fast sum', 180_000, null, null, null, null, null, 180_000],
      ['EO-14', 'V2', 'Regningsarbeid', null, 'Post uten beløp', null, null, null, 'EO-30 V1', 0],
      ['EO-30', 'V1', 'Fast sum', 40_000, null, null, 'EO-14 V2', 'Kan ikke regnes', null, 40_000],
      ['EO-31', 'V1', 'Regningsarbeid', null, 'Post uten beløp', 120_000, null, null, null, 0],
      ['EO-31', 'V2', 'Enhetspriser', null, 'Fradrag uten beløp', null, null, null, null, 0],
    ]);
  });

  it('et ukjent beløp er en tom celle, og kolonnen ved siden av sier at det er ukjent (punkt 6, MM-U45 punkt 2)', () => {
    expect(kravetI('KOE-41')).toMatchObject({
      'Krevd (kr eks. mva.)': null,
      'Ukjent i kravet': '1 post uten beløp: enhetspriser',
      'Med i summene': 'Nei, uten beløp',
    });
    expect(kravetI('KOE-40')).toMatchObject({
      'Krevd (kr eks. mva.)': 250_000,
      'Ukjent i kravet': '1 post uten beløp: regningsarbeid',
      'Byggherrens svar': 'Svar ikke registrert',
    });
  });

  it('en enighet sier hvilke kravposter som venter på tilbud, og hvor mange som er uten beløp (OV-U115 punkt 5a og 25)', async () => {
    const r = await rapportFor([
      ...kravet('KOE-17', [
        { belop: 100_000 },
        { oppgjoersform: 'regningsarbeid' },
        { oppgjoersform: 'enhetspriser' },
        { oppgjoersform: 'regningsarbeid' },
      ]),
      {
        handling: 'brev',
        sak: 'KOE-17',
        svar: [
          { navn: 's0', spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true },
          {
            navn: 's1',
            spor: 'vederlag',
            kravposter: [
              { post: 'P1', vurdering: 'godkjent' },
              { post: 'P2', metode_akseptert: false, krever_tilbud: true, varslet_i_tide: true },
              { post: 'P3', metode_akseptert: false, krever_tilbud: true },
              { post: 'P4', metode_akseptert: true, varslet_i_tide: true },
            ],
          },
        ],
      },
      { handling: 'aksept', sak: 'KOE-17', spor: 'vederlag', svar: 's1' },
    ]);
    const lest = lesArkene(rapportfila(r, 'P'));
    expect(medOverskrift(lest.Krav!)[0]).toMatchObject({
      'Krevd (kr eks. mva.)': 100_000,
      'Ukjent i kravet': '3 poster uten beløp: regningsarbeid og enhetspriser',
      'Ukjent i svaret': '1 post uten beløp; P2 og P3 venter på tilbud',
      'Registrert enighet (kr eks. mva.)': 100_000,
      'Ukjent i enigheten': '1 post uten beløp; P2 og P3 venter på tilbud',
    });
    const summen = (navn: string) => lest.Summer!.find((x) => x[0] === navn)?.[2];
    expect(summen('Vederlag krevd utenfor EO')).toBe(100_000);
    expect(summen('Kravposter uten beløp')).toBe(3);
  });

  it('en post som svarer på særskilte kravposter, har beskrivelsen av hver av dem (OV-U152)', () => {
    const [eo, ...andre] = rapport.endringsordrene;
    const kravpost = (betegnelse: string, beskrivelse: string) => ({
      sak_id: rapport.koene[0]!.sak_id,
      spor: 'vederlag' as const,
      saerskilt: 'produktivitet' as const,
      betegnelse,
      beskrivelse,
    });
    const post = {
      ...eo!.poster[0]!,
      omtale: null,
      svarer_paa: [kravpost('P1', 'Ventetid'), kravpost('P2', 'Omrokkering')],
    };
    const { Poster } = lesArkene(
      rapportfila({ ...rapport, endringsordrene: [{ ...eo!, poster: [post] }, ...andre] }, 'P')
    );
    expect(medOverskrift(Poster!)[0]!.Beskrivelse).toMatch(
      /^KOE-\d+ P1: Ventetid; KOE-\d+ P2: Omrokkering$/
    );
  });

  it('dagene har én rad per frist og ingen sumrad (punkt 6, MM-U45 punkt 7)', () => {
    expect(kravetI('KOE-40', 'Fristforlengelse')).toMatchObject({ 'Krevd (dager)': 10 });
    expect(ark.Summer!.flatMap((r) => r[1] ?? [])).not.toContain('dager');
    expect(kravene().every((r) => r.Sak)).toBe(true);
  });

  /**
   * Fristradene i arket «Krav» når partene er enige om hver kravversjon før den siste i `naa`,
   * unntatt en versjon med `ubesvart`.
   */
  async function fristradeneFor(
    foerst: Record<string, unknown>[],
    ...naa: Record<string, unknown>[]
  ): Promise<LestCelle[][]> {
    const svaret = (navn: string) => ({
      navn,
      spor: 'frist',
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
    });
    const r = await rapportFor([
      kravet('KOE-17', [])[0]!,
      { handling: 'krav', sak: 'KOE-17', spor: 'frist', navn: 'f1', frister: foerst },
      {
        handling: 'brev',
        sak: 'KOE-17',
        svar: [
          { navn: 's0', spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true },
          svaret('s1'),
        ],
      },
      ...naa.flatMap((krav, i): Handling[] => [
        ...(i && !naa[i - 1]!.ubesvart
          ? [{ handling: 'brev', sak: 'KOE-17', svar: [svaret(`s${i + 1}`)] }]
          : []),
        { handling: 'krav', sak: 'KOE-17', spor: 'frist', navn: `f${i + 2}`, ...krav },
      ]),
    ]);
    return medOverskrift(lesArkene(rapportfila(r, 'P')).Krav!)
      .filter((x) => x.Krav === 'Fristforlengelse')
      .map((x) => [
        x.Frist!,
        x['Krevd (dager)']!,
        x['Med i summene']!,
        x['Registrert enighet (dager)']!,
        x['Om enigheten']!,
        x['Byggherrens svar']!,
        x['Kravet sendt'] === null ? null : 'sendt',
      ]);
  }

  it('et godtatt avslag på kravet mot en post i en endringsordre har ingen 0, men posten eller dagene som står (EO-U73 ledd 1, #3308)', async () => {
    const enige = async (post: Record<string, unknown>, krav: Handling, svar: Handling) => {
      const r = await rapportFor([
        {
          handling: 'utstede_endringsordre',
          sak: 'EO-1',
          sakstittel: 'Endringsordren',
          omfatter: [],
          beskrivelse: 'Endringen byggherren pålegger.',
          poster: [{ gjelder: [], omtale: 'Arbeidet i posten.', ...post }],
        },
        {
          ...kravet('KOE-2', [])[0]!,
          underkategori: 'endringsordre',
          bestrider: { sak: 'EO-1', utsagn: [post.navn] },
        },
        krav,
        {
          handling: 'brev',
          sak: 'KOE-2',
          svar: [{ navn: 's0', spor: 'forhold', resultat: 'godkjent' }, svar],
        },
        { handling: 'aksept', sak: 'KOE-2', spor: post.spor, svar: 's1' },
      ]);
      const rad = medOverskrift(lesArkene(rapportfila(r, 'P')).Krav!).find(
        (x) => x['Om enigheten'] !== null
      )!;
      return [
        'Registrert enighet (kr eks. mva.)',
        'Registrert enighet (dager)',
        'Ukjent i enigheten',
        'Om enigheten',
      ].map((k) => rad[k]);
    };
    expect(
      await enige(
        { spor: 'vederlag', oppgjoersform: 'tilbud', navn: 'V1', beloep: 180_000 },
        {
          handling: 'krav',
          sak: 'KOE-2',
          spor: 'vederlag',
          navn: 'v',
          kravposter: [{ belop: 300_000 }],
        },
        { navn: 's1', spor: 'vederlag', vurdering: 'avslaatt' } as unknown as Handling
      )
    ).toEqual([null, null, null, `Avslaget godtatt; V1 i EO-1 ble stående på ${kroner(180_000)}`]);
    expect(
      await enige(
        { spor: 'frist', navn: 'F1', frister: [{ frist_id: 1, dager: 20 }] },
        {
          handling: 'krav',
          sak: 'KOE-2',
          spor: 'frist',
          navn: 'f',
          frister: [{ frist_id: 1, dager: 40 }],
        },
        {
          navn: 's1',
          spor: 'frist',
          varsel_i_tide: true,
          spesifisering_i_tide: true,
          hindring: true,
          dager: 0,
        } as unknown as Handling
      )
    ).toEqual([null, null, null, 'Avslaget godtatt; F1 i EO-1 ble stående på 20 dager']);
  });

  it('en frist med navnet rettet i en ny kravversjon har én rad med kravet og enigheten (KA-U79, MM-U50)', async () => {
    expect(
      await fristradeneFor([{ navn: 'Overtagelse', dager: 10 }], {
        frister: [{ erstatter: 'Overtagelse', navn: 'Overtakelse', dager: 12 }],
      })
    ).toEqual([
      [
        'Overtakelse',
        12,
        'Ja',
        10,
        'Gjelder et tidligere svar; Fristen het «Overtagelse»',
        'Svar ikke registrert',
        'sendt',
      ],
    ]);
  });

  it('en trukket frist står med det siste navnet den hadde, og venter ikke på svar (KA-U76, KA-U79)', async () => {
    const andre = { navn: 'Tett bygg', dager: 5 };
    expect(
      await fristradeneFor(
        [{ navn: 'Overtagelse', dager: 10 }, andre],
        { frister: [{ erstatter: 'Overtagelse', navn: 'Overtakelse', dager: 12 }, andre] },
        { frister: [andre], trekker: ['Overtakelse'] }
      )
    ).toContainEqual([
      'Overtakelse',
      null,
      'Nei, fristen er ikke med i kravet nå',
      '10; 12',
      'Gjelder et tidligere svar; Gjelder et tidligere svar; Fristen het «Overtagelse»',
      null,
      null,
    ]);
  });

  it('en trukket frist har navnet den siste kravversjonen ga den, også når ingen har svart på den versjonen (KA-U76, KA-U79)', async () => {
    const andre = { navn: 'Tett bygg', dager: 5 };
    const rader = await fristradeneFor(
      [{ navn: 'Overtagelse', dager: 10 }, andre],
      {
        frister: [{ erstatter: 'Overtagelse', navn: 'Overtakelse', dager: 10 }, andre],
        ubesvart: true,
      },
      { frister: [andre], trekker: ['Overtakelse'] }
    );
    expect(rader.map((r) => [r[0], r[3], r[4]])).toEqual([
      ['Tett bygg', 5, 'Gjelder et tidligere svar'],
      ['Overtakelse', 10, 'Gjelder et tidligere svar; Fristen het «Overtagelse»'],
    ]);
  });

  it('det gamle navnet på en frist står én gang når to enigheter har det (KA-U79)', async () => {
    const rader = await fristradeneFor(
      [{ navn: 'Overtagelse', dager: 10 }],
      { frister: [{ navn: 'Overtagelse', dager: 12 }] },
      { frister: [{ erstatter: 'Overtagelse', navn: 'Overtakelse', dager: 14 }] }
    );
    expect(rader.map((r) => [r[0], r[3], r[4]])).toEqual([
      [
        'Overtakelse',
        '10; 12',
        'Gjelder et tidligere svar; Gjelder et tidligere svar; Fristen het «Overtagelse»',
      ],
    ]);
  });

  it('to frister med samme nummer og navn har hver sin rad med egen enighet når den første er trukket (KA-U76, KA-U79)', async () => {
    expect(
      await fristradeneFor(
        [
          { frist_id: 1, dager: 10 },
          { nummer: '2', navn: 'Overtakelse', dager: 12 },
        ],
        { frister: [{ nummer: '2', navn: 'Overtakelse', dager: 15 }], trekker: ['Overtakelse'] }
      )
    ).toEqual([
      ['2 Overtakelse', 15, 'Ja', 12, 'Gjelder et tidligere svar', 'Svar ikke registrert', 'sendt'],
      [
        '2 Overtakelse',
        null,
        'Nei, fristen er ikke med i kravet nå',
        10,
        'Gjelder et tidligere svar',
        null,
        null,
      ],
    ]);
  });

  it.each([
    ['endringsordre', 'avslaatt', undefined, 'Avslår forholdet'],
    ['endringsordre', 'godkjent', undefined, 'Enig i at forholdet er en endringsordre'],
    ['irregulaer_endring', 'avslaatt', true, 'Avslår kravet på endringsordre'],
    [
      'irregulaer_endring',
      'godkjent',
      false,
      'Gjør gjeldende at varselet kom for sent. Subsidiært: enig i påberopelsen',
    ],
    [
      'irregulaer_endring',
      'godkjent',
      false,
      'Gjør gjeldende at varselet mangler. Subsidiært: enig i påberopelsen',
      'mangler',
    ],
    [
      'irregulaer_endring',
      'avslaatt',
      false,
      'Gjør gjeldende at varselet mangler og uansett kom for sent. Subsidiært: avslår kravet på endringsordre',
      'for_sent_og_mangler',
    ],
  ] as [string, string, boolean | undefined, string, string?][])(
    'svaret på påberopelsen av %s med resultatet %s har ordene i brevet (GR-U32, LV-U84, U-5)',
    async (underkategori, resultat, iTide, ventet, mener) => {
      const r = await rapportFor([
        { ...kravet('KOE-17', [])[0]!, underkategori },
        {
          handling: 'brev',
          sak: 'KOE-17',
          svar: [
            {
              navn: 's',
              spor: 'forhold',
              resultat,
              ...(iTide === undefined ? {} : { varslet_i_tide: iTide }),
              ...(mener === undefined ? {} : { mener_om_varselet: mener }),
            },
          ],
        },
      ]);
      const [sak] = medOverskrift(lesArkene(rapportfila(r, 'P')).Saker!);
      expect(sak!['Byggherrens svar på påberopelsen']).toBe(ventet);
    }
  );

  it('arket for summene har ingen sum for byggherrens svar eller enigheten (punkt 8, MM-U46)', () => {
    const navnene = ark.Summer!.slice(5).map((r) => String(r[0]));
    expect(navnene.length).toBeGreaterThan(0);
    expect(navnene.filter((n) => /svar|godkjent|\benighet/i.test(n))).toEqual([]);
  });

  it('arket for veiledningen har en forklaring for hver sum i arket for summene (punkt 7)', () => {
    const forklart = new Map(ark.Veiledning!.map((r) => [r[0], r[1]]));
    const navnene = ark.Summer!.slice(5).map((r) => r[0]);
    for (const navn of navnene) expect(forklart.get(navn!), String(navn)).toMatch(/\.$/);
  });

  it('en tittel som begynner som en formel, står som tekst, og fila har ingen formler (punkt 5)', () => {
    expect(medOverskrift(ark.Saker!).find((r) => r.Sak === 'KOE-40')!.Tittel).toBe(FORMEL);
    const xml = filene(fil);
    const cellene = Object.values(xml).join('');
    expect(cellene).not.toMatch(/<f[ >]/);
    const cellen = xml['xl/worksheets/sheet1.xml']!.match(/<c [^>]*><is><t[^>]*>=HYPERLINK/)![0];
    expect(cellen).toContain('t="inlineStr"');
    const stil = Number(cellen.match(/ s="(\d+)"/)![1]);
    const stilene = xml['xl/styles.xml']!.match(/<cellXfs.*<\/cellXfs>/)![0].match(
      /<xf .*?(?=<xf|<\/cellXfs>)/g
    )!;
    expect(stilene[stil]).toContain('quotePrefix="1"');
  });

  it('arket for sakene sier at en påberopelse uten krav er trukket, eller at avslaget er godtatt (U-8, MM-U45 punkt 8)', async () => {
    const bareForholdet = (sak: string, sist: Handling): Handling[] => [
      kravet(sak, [])[0]!,
      {
        handling: 'brev',
        sak,
        svar: [{ navn: `${sak}-s`, spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true }],
      },
      { ...sist, sak },
    ];
    const r = await rapportFor([
      ...bareForholdet('KOE-17', { handling: 'trekk', spor: 'forhold' }),
      ...bareForholdet('KOE-18', { handling: 'aksept', spor: 'forhold', navn: 'A1' }),
    ]);
    const saker = medOverskrift(lesArkene(rapportfila(r, 'P')).Saker!);
    expect(saker.map((x) => [x.Sak, x['Om påberopelsen']])).toEqual([
      ['KOE-17', 'Påberopelsen trukket'],
      ['KOE-18', 'Avslaget godtatt av totalentreprenøren'],
    ]);
  });

  it.each([{ dager: 7 }, { dager: 14 }, { dager: 14, begrenset: 8 }])(
    'viser betingede dager %j uten å påstå avslag når forholdet er ubesvart (#3496)',
    async ({ dager, begrenset }) => {
      const r = await rapportFor([
        ...kravet('KOE-17', [{ belop: 500_000 }], 14),
        {
          handling: 'brev',
          sak: 'KOE-17',
          svar: [
            {
              navn: 'S1',
              spor: 'frist',
              varsel_i_tide: true,
              spesifisering_i_tide: begrenset === undefined,
              maatte_forstaa: begrenset,
              hindring: true,
              dager,
            },
          ],
        },
      ]);
      const rad = medOverskrift(lesArkene(rapportfila(r, 'P')).Krav!).find(
        (x) => x.Krav === 'Fristforlengelse'
      );
      expect(rad).toMatchObject({
        'Byggherrens svar':
          'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.' +
          (begrenset ? '\nSvaret oppgir 8 og 14 dager under ulike vilkår.' : ''),
        'Godkjent (dager)': null,
        'Subsidiært godkjent (dager)': dager,
      });
    }
  );

  it.each(['avslag', '32.2'])(
    'viser prinsipalt avslag og ett vilkår for de 14 dagene ved %s (GR-U34 punkt 11, VS-U169)',
    async (grunn) => {
      const r = await rapportFor([
        ...kravet('KOE-17', [{ belop: 500_000 }], 14),
        {
          handling: 'brev',
          sak: 'KOE-17',
          svar: [
            {
              navn: 'S1',
              spor: 'forhold',
              resultat: grunn === 'avslag' ? 'avslaatt' : 'godkjent',
              varslet_i_tide: grunn !== '32.2',
            },
            {
              navn: 'S2',
              spor: 'frist',
              varsel_i_tide: true,
              spesifisering_i_tide: true,
              hindring: true,
              dager: 14,
            },
          ],
        },
      ]);
      const rad = medOverskrift(lesArkene(rapportfila(r, 'P')).Krav!).find(
        (x) => x.Krav === 'Fristforlengelse'
      )!;
      expect(rad['Byggherrens svar']).toContain('Avslått');
      expect(rad['Godkjent (dager)']).toBe(0);
      expect(rad['Subsidiært godkjent (dager)']).toBe(14);
      const tekst = [rad['Byggherrens svar'], rad['Subsidiært svar']].join(' ');
      expect(tekst).not.toMatch(/ubesvart|ikke svart/i);
      expect(tekst.match(/forholdet gir grunnlag for kravet/g)).toHaveLength(1);
    }
  );

  it('kravene som falt bort da innsigelsen etter punkt 32.2 ble godtatt, står som falt bort (VS-U146 punkt 12)', async () => {
    const steg: Handling[] = [
      ...kravet('KOE-17', [{ belop: 180_000 }], 10),
      {
        handling: 'brev',
        sak: 'KOE-17',
        svar: [{ navn: 'S1', spor: 'forhold', resultat: 'godkjent', varslet_i_tide: false }],
      },
    ];
    const kolonnen = async (handlinger: Handling[]) =>
      medOverskrift(lesArkene(rapportfila(await rapportFor(handlinger), 'P')).Krav!).map(
        (x) => x['Med i summene']
      );
    expect(await kolonnen(steg), 'før aksepten').toEqual(['Ja', 'Ja']);
    expect(
      await kolonnen([...steg, { handling: 'aksept', sak: 'KOE-17', spor: 'forhold', navn: 'A1' }])
    ).toEqual(['Nei, falt bort', 'Nei, falt bort']);
  });

  it('en sak kjernen ikke forstår, står med koden og tittelen og uten tall (U-10, MM-U43)', () => {
    const { sak_id } = rapport.koene.at(-1)!;
    const uforstaatt = {
      ...rapport,
      koene: rapport.koene.slice(0, -1),
      ikke_forstaatt: [{ sak_id, sakstittel: 'Uforstått' }],
    };
    const rader = lesArkene(rapportfila(uforstaatt, 'P'));
    const rad = medOverskrift(rader.Saker!).find((r) => r.Tittel === 'Uforstått')!;
    const { Sak, Tittel, Opprettet, ...resten } = rad;
    expect([Sak, Tittel, typeof Opprettet]).toEqual(['KOE-41', 'Uforstått', 'number']);
    expect(Object.values(resten).filter((c) => c !== null)).toEqual([]);
    expect(medOverskrift(rader.Krav!).some((r) => r.Sak === 'KOE-41')).toBe(false);
  });
});

describe('formatet for Excel', () => {
  const lest = (celler: Celle[]) =>
    lesArkene(arbeidsbok([{ navn: 'A', bredder: [10], rader: [celler] }])).A![0];

  it.each(['=1+1', '+47 22 00 00 00', '-5 % rabatt', '@navn', '\t=1+1'])(
    'teksten %j er en tekst og ikke en formel eller et tall',
    (t) => {
      expect(lest([t])).toEqual([t]);
    }
  );

  it.each(['=1+1', '\f=1+1', '\v=1+1', '\n=1+1', ' =1+1', '\u0001=1+1'])(
    'teksten %j forblir tekst når cellen redigeres',
    (t) => {
      const xml = filene(arbeidsbok([{ navn: 'A', bredder: [10], rader: [[t, 'Vanlig tekst']] }]));
      const stilene = [...xml['xl/worksheets/sheet1.xml']!.matchAll(/<c [^>]*s="(\d+)"/g)].map(
        (m) => Number(m[1])
      );
      const formater = xml['xl/styles.xml']!.match(/<cellXfs.*<\/cellXfs>/)![0].match(
        /<xf .*?(?=<xf|<\/cellXfs>)/g
      )!;
      expect(stilene.map((i) => formater[i]!.includes('quotePrefix="1"'))).toEqual([true, false]);
    }
  );

  it('tegn med en betydning i XML bevares, og tegn XML ikke tillater, tas bort', () => {
    expect(lest(['<b> & "x"', 'a\u0001b\ud800c', 'smil 😀'])).toEqual([
      '<b> & "x"',
      'abc',
      'smil 😀',
    ]);
  });

  it('en tekst på formen Excel leser som en tegnkode, står som den er', () => {
    const xml = filene(arbeidsbok([{ navn: 'A', bredder: [10], rader: [['_x0041_']] }]));
    expect(xml['xl/worksheets/sheet1.xml']).toContain('_x005F_x0041_');
  });

  it('datoen er dagnummeret i Excel', () => {
    // 1. januar 2026 er 46023 i Excel.
    expect(lest([{ dato: '2026-01-01' }, 2.5, null])).toEqual([46_023, 2.5]);
  });

  it('kolonnene etter Z har to bokstaver', () => {
    expect([0, 25, 26, 51, 52].map(kolonnen)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA']);
  });
});

describe('regnearket når et dokument har et svar, et varsel eller et krav (OV-U150 punkt 4)', () => {
  const lest = async (dokumentene: Handling[]) => {
    const ark = lesArkene(
      rapportfila(await rapportFor([...kravet('KOE-17', [{ belop: 90_000 }]), ...dokumentene]), '')
    );
    const krav = medOverskrift(ark.Krav!);
    return {
      forhold: medOverskrift(ark.Saker!)[0]!['Byggherrens svar på påberopelsen'],
      vederlag: krav.find((r) => r.Krav === 'Vederlag')!,
      frist: krav.find((r) => r.Krav === 'Fristforlengelse')!,
      summer: ark.Summer,
    };
  };

  it('cellene sier det, og summene er de samme; uten dokumentene er svaret ikke registrert og fristen ikke krevd', async () => {
    const uten = await lest([]);
    expect(uten.forhold).toBe('Svar ikke registrert');
    expect(uten.vederlag['Byggherrens svar']).toBe('Svar ikke registrert');
    expect(uten.frist['Med i summene']).toBe('Ikke krevd');
    const med = await lest([
      {
        handling: 'registrert_brev',
        sak: 'KOE-17',
        part: 'BH',
        navn: 'D-1',
        sendt: '2026-09-19',
        beskrivelse: 'Svaret på e-post',
        sporene: ['forhold', 'vederlag'],
        ikke_fylt_ut: 'svar',
      },
      {
        handling: 'registrert_brev',
        sak: 'KOE-17',
        part: 'TE',
        navn: 'D-2',
        sendt: '2026-09-19',
        beskrivelse: 'Kravet på e-post',
        sporene: ['frist'],
        ikke_fylt_ut: 'krav',
      },
    ]);
    expect(med.forhold).toBe('Svar i et dokument');
    expect(med.vederlag['Byggherrens svar']).toBe('Svar i et dokument');
    expect(med.vederlag['Kravet sendt']).toEqual(uten.vederlag['Kravet sendt']);
    expect(med.vederlag['Med i summene']).toBe('Ja');
    expect(med.frist['Med i summene']).toBe('Nei, varsel eller krav i et dokument');
    expect(med.summer).toEqual(uten.summer);
  });
});

describe('vederlagssvaret i Krav (#3098, #3099 og #3631)', () => {
  const godkjent = 'Godkjent (kr eks. mva.)';
  const subsidiaert = 'Subsidiært godkjent (kr eks. mva.)';
  const raden = (s: Sak) => {
    const r = rapportsvaret(
      [
        {
          sakId: s.journal[0]!.sak_id,
          opprettet: '2026-10-01T08:00:00Z',
          sakskode: sakskodeFra('KOE-17'),
          journal: s.journal,
        },
      ],
      TIDSPUNKT,
      KJERNE
    );
    return medOverskrift(lesArkene(rapportfila(r, 'P')).Krav!).find((x) => x.Krav === 'Vederlag')!;
  };
  const svartekst = (rad: Record<string, LestCelle>) =>
    [rad['Byggherrens svar'], rad['Subsidiært svar']].join(' ').replaceAll('\u00a0', ' ');

  it.each([
    [false, true, '1 post uten beløp'],
    [false, false, '1 post uten beløp'],
    [true, false, 'Enhetspriser for P1'],
  ] as const)(
    'Excel følger første ledd, enhetspriser %s, godtatt justering %s (VS-U158, VS-U160 V33)',
    (aksepterer, godtar_justering, ukjent) => {
      const s = paaberopt();
      forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
      s.send('TE', vederlagskrav([justert('Betong')]));
      svarVederlag(s, {
        P1: {
          aksepterer,
          godtar_justering,
          varslet_i_tide: false,
          saerskilt_varslet_i_tide: false,
          ...(!aksepterer && { oensket_oppgjoersform: 'regningsarbeid', hvis_kravets_form: true }),
        },
      });
      expect(s.u().forstaatt).toBe(true);
      const rad = raden(s);
      expect(rad['Byggherrens svar']).toContain(
        aksepterer
          ? 'P1 Kontraktens enhetspriser'
          : 'P1 Regningsarbeid, uten utgiftene som alt var påløpt (punkt 34.1.3)'
      );
      expect(rad['Ukjent i svaret']).toBe(ukjent);
    }
  );

  describe.each(['regningsarbeid', 'enhetspriser'])('Excel med %s (VS-U164)', (oppgjoersform) => {
    it.each([
      [true, true],
      [false, true],
      [false, false],
      [true, false],
    ])('godtatt oppgjørsform %s, rest %s', (aksepterer, rest) => {
      const s = svikt();
      forhold(s, { resultat: 'godkjent' });
      s.send('TE', vederlagskrav([{ beskrivelse: 'Grunnarbeid', oppgjoersform }]));
      svarVederlag(
        s,
        { P1: { aksepterer, varslet_i_tide: true, ...(rest && { staar_igjen: 'Graving' }) } },
        { hovedkrav_varslet_i_tide: false }
      );
      expect(s.u().forstaatt).toBe(true);
      const rad = raden(s);
      expect(rad['Byggherrens svar']).toContain(
        rest ? 'Følgende står igjen: Graving' : 'Kravet i P1 er tapt'
      );
      expect(rad['Subsidiært svar']).not.toContain('Graving');
      expect(rad['Subsidiært svar']).toContain('34.1.2 ikke fører frem');
      if (!aksepterer) expect(rad['Subsidiært svar']).toContain('Oppgjørsformen for P1 er avslått');
    });
  });

  it.each([false, true])(
    'Excel viser P1 og svaret på oppgjørsformen for P2, godtatt %s (#3631)',
    (aksepterer) => {
      const s = svikt();
      forhold(s, { resultat: 'godkjent' });
      s.send('TE', vederlagskrav([{ ...FAST, beloep: 100000 }, REGNING]));
      svarVederlag(
        s,
        { P1: FULLT, P2: { aksepterer, varslet_i_tide: true } },
        { hovedkrav_varslet_i_tide: true }
      );
      const rad = raden(s);
      expect(rad[godkjent]).toBe(100000);
      expect(rad['Byggherrens svar']).toBe(
        aksepterer ? 'Godkjent' : 'Delvis godkjent\nOppgjørsformen for P2 er avslått'
      );
      expect(rad['Ukjent i svaret']).toBe(aksepterer ? '1 post uten beløp' : null);
    }
  );

  it('Excel bevarer avslag, venting og poster uten beløp ved ubesvart forhold (#3631)', () => {
    const s = svikt();
    s.send(
      'TE',
      vederlagskrav([
        FAST,
        REGNING,
        { ...REGNING, beskrivelse: 'Peling' },
        { ...REGNING, beskrivelse: 'Pumping' },
        { ...REGNING, beskrivelse: 'Spunt' },
      ])
    );
    svarVederlag(
      s,
      {
        P1: FULLT,
        P2: { aksepterer: false, varslet_i_tide: true },
        P3: { aksepterer: false, krever_tilbud: true, varslet_i_tide: true },
        P4: { aksepterer: true, varslet_i_tide: true },
        P5: { aksepterer: false, varslet_i_tide: true },
      },
      { hovedkrav_varslet_i_tide: true }
    );
    const rad = raden(s);
    expect(rad[godkjent]).toBeNull();
    expect(rad[subsidiaert]).toBe(125000);
    expect(rad['Byggherrens svar']).not.toContain('P2');
    expect(rad['Subsidiært svar']).toBe('Delvis godkjent\nOppgjørsformene for P2 og P5 er avslått');
    expect(rad['Ukjent i det subsidiære svaret']).toBe('1 post uten beløp; P3 venter på tilbud');
  });

  it('Excel navngir avslaget én gang når en annen post har flere vilkår (#3631)', () => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([FAST, REGNING]));
    svarVederlag(
      s,
      {
        P1: FULLT,
        P2: { aksepterer: false, varslet_i_tide: true, hvis_for_sent: 'gjelder_ikke' },
      },
      { hovedkrav_varslet_i_tide: false }
    );
    const rad = raden(s);
    expect(rad['Byggherrens svar']).toContain('Oppgjørsformen for P2 er avslått');
    expect(svartekst(rad).match(/P2/g)).toHaveLength(1);
    expect(rad[subsidiaert]).toBe(125000);
  });

  it('Excel bevarer det betingede svaret etter godtatt avslag (GR-U34 punkt 12, MM-U45 punkt 8, BF-53 U-6)', () => {
    const { s } = svarMedForhold('avslaatt', true);
    godta(s);
    godta(s, 'forhold');
    const rad = raden(s);
    expect(rad['Krevd (kr eks. mva.)']).toBe(125000);
    expect(rad['Med i summene']).toBe('Nei, avslaget på forholdet er godtatt');
    expect(rad['Registrert enighet (kr eks. mva.)']).toBe(100000);
    expect(rad['Om enigheten']).toBe('Uten virkning');
    expect(rad[subsidiaert]).toBe(100000);
    expect(rad[godkjent]).toBe(0);
    expect(rad['Byggherrens svar']).toBe(
      'Avslått\nSvaret gjelder bare dersom forholdet gir grunnlag for kravet.'
    );
  });

  it.each([false, true])(
    'Excel viser vilkårene for justerte enhetspriser, med resttekst %s (VS-U164, VS-U165)',
    (medRest) => {
      const { s, hoved, resten } = betongMedToInnsigelser(medRest);
      expect(s.u().forstaatt).toBe(true);
      const rad = raden(s);
      expect(rad['Byggherrens svar']).toBe(hoved);
      expect(rad['Subsidiært svar']).toBe(resten.join('\n'));
    }
  );

  it.each(['godkjent', 'ubesvart', 'avslaatt', 'for_sent'])(
    'beløpet når forholdet er %s (GR-U34, GR-U43)',
    (resultat) => {
      const rad = raden(svarMedForhold(resultat, true).s);
      expect(rad[godkjent]).toBe(
        resultat === 'godkjent' ? 100000 : resultat === 'ubesvart' ? null : 0
      );
      expect(rad[subsidiaert]).toBe(resultat === 'godkjent' ? null : 100000);
      expect(svartekst(rad).match(/forholdet gir grunnlag for kravet/g) ?? []).toHaveLength(
        resultat === 'godkjent' ? 0 : 1
      );
      if (resultat === 'ubesvart') expect(rad['Byggherrens svar']).not.toMatch(/godkjent|avslått/i);
    }
  );

  it.each([undefined, 0, 30000])(
    'tap eller oppgitt beløp %s ved innsigelse etter punkt 34.1.2 (VS-U164)',
    (tall) => {
      const s = svikt();
      forhold(s, { resultat: 'godkjent' });
      s.send('TE', vederlagskrav([FAST]));
      svarVederlag(
        s,
        { P1: { ...DELVIS, ...(tall === undefined ? {} : { hvis_for_sent: tall }) } },
        { hovedkrav_varslet_i_tide: false }
      );
      const rad = raden(s);
      expect(rad[godkjent]).toBe(tall ?? 0);
      expect(rad[subsidiaert]).toBe(100000);
      expect(String(rad['Byggherrens svar']).replaceAll('\u00a0', ' ')).toContain(
        tall === undefined ? 'Kravet i P1 er tapt' : tall === 0 ? 'P1 0 kr' : 'P1 30 000 kr'
      );
      expect(rad['Byggherrens svar']).toContain('34.1.2 fører frem');
      expect(rad['Subsidiært svar']).toContain('34.1.2 ikke fører frem');
      expect(svartekst(rad).includes('tapt')).toBe(tall === undefined);
    }
  );

  it.each([true, false])(
    '30 000, 60 000 og 100 000 med begge vilkårene, avklart forhold er %s (VS-U165)',
    (avklart) => {
      const s = svikt();
      if (avklart) forhold(s, { resultat: 'godkjent' });
      s.send('TE', vederlagskrav([SAERSKILT]));
      svarVederlag(
        s,
        {
          P1: {
            ...DELVIS,
            hvis_for_sent: 30000,
            saerskilt_varslet_i_tide: false,
            begrenset_beloep: 60000,
          },
        },
        { hovedkrav_varslet_i_tide: false }
      );
      const rad = raden(s);
      expect(rad[godkjent]).toBe(avklart ? 30000 : null);
      expect(rad[subsidiaert]).toBe(100000);
      const tekst = svartekst(rad);
      expect(tekst).toMatch(
        /30 000 kr hvis innsigelsene etter punkt 34\.1\.2 og 34\.1\.3 fører frem/
      );
      expect(tekst).toMatch(
        /60 000 kr hvis innsigelsen etter punkt 34\.1\.2 ikke fører frem, men innsigelsen etter punkt 34\.1\.3 gjør det/
      );
      expect(tekst).toContain('100 000 kr hvis');
      expect(tekst.includes('forholdet gir grunnlag for kravet')).toBe(!avklart);
    }
  );

  it('uavklart oppgjør gir tomme beløpsfelt og ingen godkjenning (VS-U158, MM-U45)', () => {
    const rad = raden(uavklartOppgjoer().s);
    expect(rad[godkjent]).toBeNull();
    expect(rad[subsidiaert]).toBeNull();
    expect(svartekst(rad)).not.toMatch(/godkjent/i);
    expect(rad['Subsidiært svar']).toContain('34.3.3');
    expect(rad['Ukjent i det subsidiære svaret']).toContain('P1');
    expect(svartekst(rad)).toContain('Oppgjørsformen for P1 er uavklart');
  });

  it.each(TILBUDSTILFELLER)('$navn i svaret og de ukjente beløpene (OV-U154)', (tilfelle) => {
    const rad = raden(tilbudsforloep(tilfelle).s);
    expect(rad[godkjent]).toBe(100000);
    expect(rad['Ukjent i svaret']).toEqual(tilfelle.venter ? 'P1 venter på tilbud' : null);
    expect(svartekst(rad).includes('Arbeidet med taket')).toBe(
      tilfelle.navn === 'taket står igjen'
    );
    if (tilfelle.navn === 'innsigelsen gjelder ikke P1') {
      expect(svartekst(rad).match(/P2 100 000 kr hvis/g)).toHaveLength(2);
      expect(rad['Byggherrens svar']).toContain('34.1.2 fører frem');
      expect(rad['Subsidiært svar']).toContain('34.1.2 ikke fører frem');
    }
    if (!tilfelle.venter) {
      expect(rad['Byggherrens svar']).toContain('Kravet i P1 er tapt');
      expect(rad['Subsidiært svar']).toContain('tilbud');
      expect(svartekst(rad)).not.toContain('Oppgjørsformen for P1 er avslått');
    }
  });
  it('ubesvart forhold skjuler ikke tapet når innsigelsen fører frem (#3631)', () => {
    const rad = raden(svarMedForhold('ubesvart', false).s);
    expect(rad[godkjent]).toBeNull();
    expect(rad[subsidiaert]).toBe(100000);
    expect(rad['Byggherrens svar']).toContain('forholdet gir grunnlag for kravet');
    expect(rad['Subsidiært svar']).toContain(
      'Kravet i P1 er tapt hvis innsigelsen etter punkt 34.1.2 fører frem'
    );
    expect(rad['Subsidiært svar']).toContain('34.1.2 ikke fører frem');
  });

  it('avslag på forholdet gir ikke et tall for en post uten beløp (MM-U45 punkt 2)', () => {
    const s = paaberopt();
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    s.send('TE', vederlagskrav([REGNING]));
    svarVederlag(s, { P1: { aksepterer: false, krever_tilbud: true, varslet_i_tide: true } });
    const rad = raden(s);
    expect(rad['Byggherrens svar']).toContain('Avslått');
    expect(rad['Ukjent i det subsidiære svaret']).toBe('P1 venter på tilbud');
    expect(rad[subsidiaert]).toBeNull();
    expect(rad[godkjent]).toBeNull();
  });

  it('bare tilbud gir tomt tallfelt og navngir posten som venter (MM-U45, OV-U115)', () => {
    const rad = raden(tilbudsforloep(TILBUDSTILFELLER[3]!, false).s);
    expect(rad[godkjent]).toBeNull();
    expect(rad['Ukjent i svaret']).toBe('P1 venter på tilbud');
    expect(rad['Byggherrens svar']).not.toBe('Avslått');
  });
});
