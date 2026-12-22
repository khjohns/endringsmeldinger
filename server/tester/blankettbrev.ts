/**
 * Brev i blankettform til prøvene av PDF-en og leveringen (#3166), etter eksemplene i
 * `docs/design/prototyper/brevblankett.html`. Ingen spor skriver blanketten ennå, så radene er
 * konstruert, med ordene og tallene i prototypen.
 */

import type {
  Avsnitt,
  Blankettcelle,
  Blankettledd,
  Blankettrad,
  Blankettradrute,
  Blankettramme,
  Blankettrute,
  Journalrad,
} from '../../kjerne/typer.ts';
import { FORMAT_MED_BLANKETT } from '../../kjerne/format/format.ts';
import { brev, dager, del, delen, kr, rammen, t } from '../../kjerne/tester/blankettbrev.ts';

type Tekst = string | Blankettledd;
const ledd = (deler: Tekst[]) => deler.map((d) => (typeof d === 'string' ? t(d) : d));
const sier = (tekst: string): Blankettledd => ({ art: 'tekst', tekst, standpunkt: true });
const tidligere = (tekst: string) => brev(tekst, { dokument: 'tidligere' });

const rute = (...tekst: Tekst[]): Blankettradrute => ({ art: 'felt', tekst: ledd(tekst) });
const felt = (ledetekst: string, ...tekst: Tekst[]): Blankettradrute => ({
  art: 'felt',
  ledetekst,
  tekst: ledd(tekst),
});
export const begrunnelse = (part: string, noekkel: string, tekst: string): Blankettradrute => ({
  art: 'utdypning',
  ledetekst: `${part}s begrunnelse`,
  tekster: [{ noekkel, tekst }],
});
const godkjent = (verdi: Blankettledd, vilkaar?: string): Blankettradrute => ({
  art: 'tallrad',
  ledetekst: verdi.art === 'dager' ? 'Godkjent fristforlengelse' : 'Godkjent beløp',
  ...(vilkaar ? { vilkaar } : {}),
  verdi: [verdi],
});
const celle = (...tekst: Tekst[]): Blankettcelle => ({ tekst: ledd(tekst) });
const forutsetning = (deler: number[], ...tekst: Tekst[]): Blankettrute => ({
  art: 'forutsetning',
  deler,
  tekst: ledd(tekst),
});

type Part = 'TE' | 'BH';
const NAVN: Record<Part, string> = { TE: 'Totalentreprenøren', BH: 'Byggherren' };

const TE_UNDERSKRIFT: Partial<Blankettramme> = {
  fra: {
    etikett: 'Fra',
    verdier: ['Totalentreprenøren AS (totalentreprenøren)', 'v/ Per Moen'],
  },
  til: { etikett: 'Til', verdier: ['Byggherren KF (byggherren)', 'v/ Kari Lund'] },
  underskrift: {
    overskrift: 'For Totalentreprenøren AS',
    navn: [{ etikett: null, navn: 'Per Moen', stilling: null, telefon: null }],
    bekreftelse: null,
  },
};

/** Raden i journalen for et brev i blankettform. */
export function blankettrad(
  part: Part,
  merking: string,
  brevtittel: string,
  brevtekst: Avsnitt[],
  ramme: Partial<Blankettramme> = {}
): Journalrad {
  const grunnlag = rammen(merking, []);
  const bunntekst =
    part === 'TE'
      ? ['Totalentreprenøren AS · Postboks 20, 0102 Oslo', 'Arkivsak 26/12345', merking]
      : grunnlag.bunntekst;
  return {
    event_id: 'e1',
    sak_id: 's1',
    event_type: 'brev',
    versjon: 1,
    tidsstempel: '2026-10-08T10:00:00.000Z',
    aktor_id: 'a1',
    aktor_rolle: part,
    aktor_team_id: 't1',
    refererer_til_event_id: null,
    format: FORMAT_MED_BLANKETT,
    data: {
      merking,
      brevtittel,
      brevtekst,
      blankettramme: { ...grunnlag, ...(part === 'TE' ? TE_UNDERSKRIFT : {}), bunntekst, ...ramme },
    },
  };
}

// ---------- Eksempel 3: flere kravposter ----------

const KRAVPOSTER = [
  ['P1', 'Omprosjektering av fundamenter', 'Spesifisert tilbud', 'punkt 34.2.1', kr(180000)],
  ['P2', 'Utpumping og sikring av byggegrop', 'Regningsarbeid', 'punkt 34.4', t('Etter regning')],
  ['P3', 'Ekstra armering og betong', 'Spesifisert tilbud', 'punkt 34.2.1', kr(60000)],
  ['P4', 'Nedsatt produktivitet på tilstøtende arbeid', 'Fast sum', null, kr(75000)],
] as const;

const GRUNNER_I_KRAVET = [
  'Fundamentene i akse 4–7 må regnes på nytt etter byggherrens reviderte grunnundersøkelse 22. september. Tilbudet bygger på 150 timer rådgiver. Vedlegg 1.',
  'Omfanget avhenger av grunnvannet og kan ikke prises på forhånd.',
  'Mengdene følger av ny beregning. Vedlegg 2.',
  'Forskalingslaget i akse 8–10 må vente på omleggingen i seks arbeidsdager.',
];

/** Totalentreprenørens krav i eksempel 3, med begrunnelsene under radene i tabellen. */
export const kravMedPoster = (): Journalrad =>
  blankettrad(
    'TE',
    'K201-KOE-017-03',
    'Krav om vederlagsjustering i sak KOE-17',
    [
      delen('k', 'forholdet', '1 Forholdet', [
        felt(
          'Tidligere svar',
          'I ',
          tidligere('brev 2 av 29. september 2026'),
          ' bestred byggherren å ha risikoen for forholdet.'
        ),
      ]),
      delen('k', 'varsler', '2 Varsler', [
        rute(
          'Totalentreprenøren varsler krav om justering av vederlaget (punkt 34.1.2 annet ledd).'
        ),
        rute(
          'Totalentreprenøren varsler at arbeidet i P2 utføres som regningsarbeid (punkt 34.4).'
        ),
      ]),
      delen('k', 'vederlagsjustering', '3 Vederlagsjustering', [
        {
          art: 'tabell',
          gjelder: 'kravpost',
          kolonner: ['Nr.', 'Kravpost', 'Oppgjør', 'Krevd'].map((overskrift) => ({ overskrift })),
          rader: KRAVPOSTER.map(
            ([noekkel, navn, oppgjoer, punkt, krevd], i): Blankettrad => ({
              noekkel,
              celler: [
                celle(noekkel),
                celle(navn),
                { ...celle(oppgjoer), ...(punkt ? { tillegg: punkt } : {}) },
                celle(krevd),
              ],
              ruter: [
                ...(noekkel === 'P2' ? [felt('Kostnadsoverslag', kr(90000))] : []),
                begrunnelse('Totalentreprenøren', noekkel, GRUNNER_I_KRAVET[i]!),
              ],
            })
          ),
          sum: [celle(), celle('Sum krevd med fast beløp'), celle(), celle(kr(315000))],
        },
        rute('Totalentreprenøren krever i tillegg oppgjør etter regning for P2.'),
      ]),
      delen('k', 'forbehold', '4 Forbehold', [
        {
          art: 'utdypning',
          ledetekst: 'Totalentreprenørens forbehold',
          tekster: [
            {
              noekkel: 'forbehold',
              tekst:
                'Kravet gjelder ikke følgekostnader for betongleveransen i akse 8–10, som ikke er kjent ennå.',
            },
          ],
        },
      ]),
    ],
    {
      merknad: 'Beløp eks. mva.',
      vedlegg: { etikett: 'Vedlegg', verdier: ['1 Timeoverslag rådgiver', '2 Mengdeberegning'] },
    }
  );

const postrute = (i: number, ruter: Blankettradrute[]): Blankettrute => {
  const [noekkel, navn, oppgjoer, , krevd] = KRAVPOSTER[i]!;
  return {
    art: 'post',
    gjelder: 'kravpost',
    rad: {
      noekkel,
      celler: [
        celle(noekkel),
        celle(navn),
        celle(oppgjoer),
        krevd.art === 'beloep' ? { ledetekst: 'Krevd', tekst: [krevd] } : celle(krevd),
      ],
      ruter,
    },
  };
};

/** Byggherrens svar i eksempel 3. `begrunnelsen` er teksten til P2. */
export const svarMedPoster = (
  begrunnelsen = 'Pumpingen startet 26. september. Byggherren fikk først varsel 1. oktober. Byggherren har derfor ikke kunnet be om tilbud eller følge arbeidet, og tar forbehold om å bestride kostnadene som påløp før varselet.'
): Journalrad =>
  blankettrad(
    'BH',
    'K201-KOE-017-04',
    'Svar på krav om vederlagsjustering i sak KOE-17',
    [
      delen('s', 'forholdet', '1 Forholdet', [
        felt(
          'Byggherrens svar',
          sier('Byggherren avslår kravet om vederlagsjustering.'),
          ' I ',
          tidligere('brev 2 av 29. september 2026'),
          ' bestred byggherren å ha risikoen for forholdet. Byggherren mener derfor at det ikke er grunnlag for kravet.'
        ),
      ]),
      delen('s', 'innsigelser', '2 Innsigelser mot hele kravet', [
        {
          art: 'felt',
          ledetekst: 'Varselet',
          tillegg: 'punkt 34.1.2 annet ledd',
          tekst: [
            sier('Byggherren gjør gjeldende at varselet kom for sent'),
            t(' og at kravet på vederlagsjustering derfor uansett er tapt.'),
          ],
        },
        begrunnelse(
          'Byggherren',
          '34.1.2',
          'Totalentreprenøren fikk den reviderte grunnundersøkelsen 1. september. Varselet kom 1. oktober.'
        ),
      ]),
      delen('s', 'vederlagsjustering', '3 Vederlagsjustering', [
        forutsetning(
          [3, 4],
          'Del ',
          del(3),
          ' og ',
          del(4),
          ' gjelder bare dersom byggherren har risikoen for forholdet (del ',
          del(1),
          ') og innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del ',
          del(2),
          ') ikke fører frem.'
        ),
        {
          art: 'tabell',
          gjelder: 'kravpost',
          kolonner: [
            { overskrift: 'Nr.' },
            { overskrift: 'Kravpost' },
            { overskrift: 'Krevd' },
            { overskrift: 'Subsidiært', merke: '*', vilkaar: 'fotnoten' },
          ],
          rader: [[kr(140000)], [t('Regningsarbeid')], [t('Enhetspriser')], [kr(0)]].map(
            (svaret, i): Blankettrad => {
              const [noekkel, navn, , , krevd] = KRAVPOSTER[i]!;
              return {
                noekkel,
                celler: [
                  celle(noekkel),
                  celle(navn),
                  celle(krevd),
                  { ...celle(...svaret), ...(noekkel === 'P4' ? { merke: '**' } : {}) },
                ],
              };
            }
          ),
          sum: [celle(), celle('Sum med fast beløp'), celle(kr(315000)), celle(kr(140000))],
          fotnoter: [
            {
              merke: '*',
              tekst: ledd([
                'Hvis innsigelsene i del ',
                del(1),
                ' og ',
                del(2),
                ' ikke fører frem.',
              ]),
            },
            {
              merke: '**',
              tekst: ledd([
                kr(30000),
                ' hvis også varselet etter punkt 34.1.3 kom i tide. Se P4 i del ',
                del(4),
                '.',
              ]),
            },
          ],
        },
      ]),
      delen('s', 'kravpostene', '4 De enkelte kravpostene', [
        postrute(0, [
          felt(
            'Oppgjør',
            sier('Byggherren godkjenner oppgjør som fast sum'),
            ' med beløpet og forbeholdene som fremgår av svaret.'
          ),
          godkjent(kr(140000)),
          begrunnelse(
            'Byggherren',
            'P1',
            '120 timer er tilstrekkelig. Timeprisen følger kontraktens prisliste.'
          ),
        ]),
        postrute(1, [
          felt(
            'Oppgjør',
            sier('Byggherren godtar regningsarbeid.'),
            ' Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.'
          ),
          {
            art: 'felt',
            ledetekst: 'Varsel før oppstart',
            tillegg: 'punkt 34.4',
            tekst: [
              sier(
                'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.'
              ),
            ],
          },
          begrunnelse('Byggherren', 'P2', begrunnelsen),
        ]),
        postrute(2, [
          felt(
            'Oppgjør',
            sier('Byggherren aksepterer ikke tilbudet.'),
            ' Byggherren mener kontraktens enhetspriser er anvendelige (punkt 34.3.1).'
          ),
          begrunnelse(
            'Byggherren',
            'P3',
            'Armering og betong har priser i post 03.2 og 03.4 i kontrakten.'
          ),
        ]),
        postrute(3, [
          {
            art: 'felt',
            ledetekst: 'Særskilt varsel',
            tillegg: 'punkt 34.1.3 tredje ledd',
            tekst: [
              sier('Byggherren gjør gjeldende at det særskilte varselet kom for sent'),
              t(
                ' og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet.'
              ),
            ],
            verdi: [kr(0)],
          },
          begrunnelse(
            'Byggherren',
            'P4:34.1.3',
            'Ventetiden var over 30. september. Varselet kom 1. oktober.'
          ),
          godkjent(kr(30000), 'hvis varselet etter punkt 34.1.3 kom i tide'),
          begrunnelse('Byggherren', 'P4', 'Bare to av de seks dagene skyldes omleggingen.'),
        ]),
      ]),
    ],
    {
      merknad: 'Beløp eks. mva.',
      viser_til: [
        {
          etikett: 'Svarer på',
          linjer: [
            ledd([
              'Krav om vederlagsjustering i ',
              tidligere('K201-KOE-017-03 av 1. oktober 2026'),
            ]),
          ],
        },
      ],
    }
  );

// ---------- Eksempel 4 og 11: flere frister ----------

const FRISTENE = [
  ['ferdig', 'Ferdigstillelse'],
  ['d2', 'Delfrist D2 Tett bygg'],
] as const;

function fristtabell(
  kolonner: Extract<Blankettrute, { art: 'tabell' }>['kolonner'],
  svarene: number[][],
  fotnoter: { merke: string; tekst: Blankettledd[] }[]
): Blankettrute {
  return {
    art: 'tabell',
    gjelder: 'frist',
    kolonner: [{ overskrift: 'Frist' }, { overskrift: 'Krevd' }, ...kolonner],
    rader: FRISTENE.map(([noekkel, navn], i) => ({
      noekkel,
      celler: [celle(navn), ...svarene[i]!.map((d) => celle(dager(d)))],
    })),
    ...(fotnoter.length ? { fotnoter } : {}),
  };
}

const fristgrunner = (grunner: string[]): Blankettradrute => ({
  art: 'utdypning',
  ledetekst: 'Byggherrens begrunnelse',
  tekster: grunner.flatMap((tekst, i) => {
    const [noekkel, navn] = FRISTENE[i]!;
    return tekst ? [{ noekkel, navn, tekst }] : [];
  }),
});

const fristsvar = (nummer: string, viserTil: string[], brevtekst: Avsnitt[]) =>
  blankettrad('BH', nummer, 'Svar på krav om fristforlengelse i sak KOE-25', brevtekst, {
    sak: { etikett: 'Sak', verdier: ['KOE-25 Forsinket levering av takelementer'] },
    viser_til: [{ etikett: 'Svarer på', linjer: viserTil.map((x) => [tidligere(x)]) }],
  });

/** Eksempel 4: kolonneoverskriften har vilkåret, og bare den ene fristen har en begrunnelse. */
export const svarMedToFrister = (): Journalrad =>
  fristsvar(
    'K201-KOE-025-05',
    ['Krav om fristforlengelse i K201-KOE-025-04 av 12. oktober 2026'],
    [
      delen('s', 'fristforlengelsen', '1 Fristforlengelse', [
        rute(
          sier('Byggherren gjør gjeldende at kravet om antall dager kom for sent.'),
          ' Kravet er derfor begrenset til den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på (punkt 33.6.1).'
        ),
        fristtabell(
          [
            { overskrift: 'Godkjent' },
            { overskrift: 'Hvis kravet kom i tide', vilkaar: 'overskriften' },
          ],
          [
            [10, 3, 6],
            [6, 0, 6],
          ],
          []
        ),
        fristgrunner(['', 'Varselet gjaldt bare ferdigstillelsen.']),
      ]),
    ]
  );

export const FRISTGRUNNER = [
  'Byggherren kunne se tre dagers stans på byggeplassen. Fremdriftsplanen som fulgte kravet viser seks dagers forsinkelse på kritisk linje. Fire av de ti dagene kunne arbeidet fortsette i vestfløyen.',
  'Varselet gjaldt bare ferdigstillelsen. Først da vi fikk planen sammen med kravet, så vi at tett bygg også ble forsinket med seks dager.',
];

/** Eksempel 11: to subsidiære kolonner med hver sin fotnote. */
export const svarMedTreInnsigelser = (grunner = FRISTGRUNNER): Journalrad =>
  fristsvar(
    'K201-KOE-025-05',
    [
      'Varsel om fristforlengelse i K201-KOE-025-03 av 21. september 2026',
      'Krav om fristforlengelse i K201-KOE-025-04 av 12. oktober 2026',
    ],
    [
      delen('s', 'forholdet', '1 Forholdet', [
        rute(
          'I ',
          tidligere('brev 2 av 4. september 2026'),
          ' bestred byggherren å ha risikoen for leveringen av takelementene (punkt 22, jf. punkt 33.1 b). ',
          sier('Byggherren avslår derfor kravet om fristforlengelse.')
        ),
      ]),
      delen('s', 'varselet', '2 Varsel om fristforlengelse', [
        rute(
          'Hvis byggherren har risikoen for leveringen (del ',
          del(1),
          '), ',
          sier('gjør byggherren gjeldende at varselet i '),
          { ...tidligere('brev 3 av 21. september 2026'), standpunkt: true },
          sier(' kom for sent.'),
          ' Byggherren mener derfor at kravet om fristforlengelse er tapt (punkt 33.4).'
        ),
        begrunnelse(
          'Byggherren',
          '33.4',
          'Totalentreprenøren kjente til forsinkelsen 1. september, men ventet til 21. september med å varsle om fristforlengelse.'
        ),
        forutsetning(
          [3, 4],
          'Del ',
          del(3),
          ' og ',
          del(4),
          ' gjelder bare hvis byggherren har risikoen for leveringen og varselet etter punkt 33.4 kom i tide.'
        ),
      ]),
      delen('s', 'vilkaarene', '3 Vilkår for fristforlengelse', [
        rute(
          'Byggherren legger til grunn at den forsinkede leveringen hindret fremdriften (punkt 33.1 b).'
        ),
        rute(
          sier('Byggherren gjør gjeldende at kravet om antall dager kom for sent.'),
          ' Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på (punkt 33.6.1).'
        ),
        begrunnelse(
          'Byggherren',
          '33.6.1',
          'Elementene kom 23. september. Da kunne totalentreprenøren beregne forsinkelsen. Først 12. oktober oppga og begrunnet totalentreprenøren antall dager.'
        ),
      ]),
      delen('s', 'fristforlengelsen', '4 Fristforlengelse', [
        fristtabell(
          ['*', '**'].map((merke) => ({ overskrift: 'Subsidiært', merke, vilkaar: 'fotnoten' })),
          [
            [10, 3, 6],
            [6, 0, 6],
          ],
          [
            {
              merke: '*',
              tekst: ledd([
                'Hvis byggherren har risikoen og varselet kom i tide (del ',
                del(1),
                ' og ',
                del(2),
                '), med begrensningen i punkt 33.6.1.',
              ]),
            },
            {
              merke: '**',
              tekst: ledd(['Hvis i tillegg kravet om antall dager kom i tide (del ', del(3), ').']),
            },
          ]
        ),
        fristgrunner(grunner),
      ]),
    ]
  );

// ---------- Eksempel 10: samlet brev ----------

export const samletBrev = (): Journalrad =>
  blankettrad(
    'TE',
    'K201-KOE-024-01',
    'Påberopelse av svikt i byggherrens prosjektering og krav om vederlagsjustering og fristforlengelse i sak KOE-24',
    [
      delen('e1', 'sammendrag', 'Sammendrag', [
        {
          art: 'tabell',
          gjelder: 'del',
          kolonner: [
            { overskrift: 'Del' },
            { overskrift: 'Totalentreprenørens påberopelse og krav' },
          ],
          rader: [
            {
              noekkel: 'forholdet',
              celler: [
                celle(del(1), ' Forholdet'),
                celle('Svikt i byggherrens prosjektering (punkt 24.1)'),
              ],
            },
            {
              noekkel: 'vederlagsjustering',
              celler: [celle(del(2), ' Vederlagsjustering'), celle(kr(36000))],
            },
            {
              noekkel: 'fristforlengelsen',
              celler: [celle(del(3), ' Fristforlengelse'), celle('Ferdigstillelse ', dager(3))],
            },
          ],
        },
      ]),
      delen('f', 'forholdet', '1 Forholdet', [
        rute(
          sier('Totalentreprenøren påberoper svikt i byggherrens prosjektering'),
          ' etter NS 8407 punkt 24.1, jf. punkt 33.1 b og 34.1.2.'
        ),
        felt('Totalentreprenøren ble klar over forholdet', '5. oktober 2026'),
        {
          art: 'utdypning',
          ledetekst: 'Totalentreprenørens beskrivelse',
          tekster: [
            {
              noekkel: 'beskrivelse',
              tekst:
                'Byggherrens bindende byggegropsplan angir bunnen 30 cm høyere enn snittet gjennom fundamentene. Dagens kontrollmåling viste avviket.',
            },
          ],
        },
      ]),
      delen('v', 'vederlagsjustering', '2 Vederlagsjustering', [
        rute(
          'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2. ',
          sier('Totalentreprenøren krever justering av vederlaget.')
        ),
        {
          art: 'post',
          gjelder: 'kravpost',
          rad: {
            noekkel: 'P1',
            celler: [
              { ledetekst: 'Nr.', ...celle('P1') },
              { ledetekst: 'Kravpost', ...celle('Ekstra utgraving') },
              { ledetekst: 'Oppgjør', ...celle('Spesifisert tilbud'), tillegg: 'punkt 34.2.1' },
              { ledetekst: 'Krevd', ...celle(kr(36000)) },
            ],
            ruter: [
              begrunnelse(
                'Totalentreprenøren',
                'P1',
                '120 m³ ekstra masse à 300 kr for utgraving, transport og deponering.'
              ),
            ],
          },
        },
      ]),
      delen('d', 'fristforlengelsen', '3 Fristforlengelse', [
        rute(
          'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt 33.4. ',
          sier('Totalentreprenøren krever fristforlengelse etter punkt 33.6.1.')
        ),
        {
          art: 'post',
          gjelder: 'frist',
          rad: {
            noekkel: 'ferdig',
            celler: [
              { ledetekst: 'Frist', ...celle('Ferdigstillelse') },
              { ledetekst: 'Krevd', ...celle(dager(3)) },
            ],
            ruter: [
              begrunnelse(
                'Totalentreprenøren',
                'ferdig',
                'Vi kan grave ut og kjøre bort 40 m³ per dag. Støpen må vente til massene er ute. Den ligger på kritisk linje uten ledig tid.'
              ),
            ],
          },
        },
      ]),
    ],
    {
      merknad: 'Beløp eks. mva.',
      sak: { etikett: 'Sak', verdier: ['KOE-24 Feil høyde på byggegropsplanen'] },
      kopi: {
        etikett: 'Kopi',
        verdier: ['Liv Dahl, Byggherren KF', 'Anne Vik, Totalentreprenøren AS'],
      },
    }
  );

// ---------- Eksempel 12: de to svarene på forespørselen ----------

const foresporselssvar = (tittel: string, ruter: Blankettrute[]) =>
  blankettrad(
    'TE',
    'K201-KOE-026-04',
    tittel,
    [delen('d', 'svaret', '1 Fristforlengelse', ruter)],
    {
      viser_til: [
        {
          etikett: 'Svarer på',
          linjer: [[tidligere('Forespørsel i K201-KOE-026-03 av 9. oktober 2026')]],
        },
      ],
    }
  );

/** A: totalentreprenøren krever dager. */
export const svarMedDager = () =>
  foresporselssvar('Krav om fristforlengelse i sak KOE-26', [
    rute(sier('Totalentreprenøren krever fristforlengelse etter punkt 33.6.2 a.')),
    {
      art: 'post',
      gjelder: 'frist',
      rad: {
        noekkel: 'ferdig',
        celler: [celle('Ferdigstillelse'), { ledetekst: 'Krevd', ...celle(dager(4)) }],
        ruter: [
          begrunnelse(NAVN.TE, 'ferdig', 'Gulvet kunne ikke legges før salen var tilgjengelig.'),
        ],
      },
    },
  ]);

/** B: totalentreprenøren begrunner hvorfor grunnlaget mangler. */
export const svarUtenGrunnlag = () =>
  foresporselssvar('Begrunnelse for manglende grunnlag i sak KOE-26', [
    rute(
      sier('Totalentreprenøren har ikke grunnlag for å beregne kravet ennå'),
      ' (punkt 33.6.2 b).'
    ),
    begrunnelse(NAVN.TE, '33.6.2', 'Byggherren har ikke opplyst når salen blir tilgjengelig.'),
  ]);

/** Alle brevene med navnene fra prototypen. */
export const BLANKETTENE: [navn: string, lag: () => Journalrad][] = [
  ['kravet med fire poster (eksempel 3)', kravMedPoster],
  ['svaret med fire poster (eksempel 3)', svarMedPoster],
  ['svaret med to frister (eksempel 4)', svarMedToFrister],
  ['det samlede brevet (eksempel 10)', samletBrev],
  ['svaret med tre innsigelser (eksempel 11)', svarMedTreInnsigelser],
  ['svaret på forespørselen med dager (eksempel 12 A)', svarMedDager],
  ['svaret på forespørselen uten grunnlag (eksempel 12 B)', svarUtenGrunnlag],
];
