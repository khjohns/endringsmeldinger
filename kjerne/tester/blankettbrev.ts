/**
 * Eksempel 3, 9 og 11 i `docs/design/prototyper/brevblankett.html`, skrevet i blankettform (#3160).
 * Sakene er sendt gjennom `sak()`, og bare brevteksten og ordene rundt den er byttet ut. Tallene i
 * blanketten er prototypens.
 */

import { FORMAT_MED_BLANKETT } from '../format/format.ts';
import { laastMedOppbygning } from '../format/brevet.ts';
import type {
  Avsnitt,
  Blankettcelle,
  Blankettkolonne,
  Blankettledd,
  Blankettrad,
  Blankettradrute,
  Blankettramme,
  Blankettrute,
  Brevhode,
  Journalrad,
  Kilde,
} from '../typer.ts';
import {
  FRISTKRAV,
  PAABEROPELSE,
  gjeldendeKrav,
  sak,
  svar,
  tilbud,
  vederlagssvar,
} from './brevsak.ts';

export const t = (tekst: string): Blankettledd => ({ art: 'tekst', tekst });
export const kr = (beloep: number): Blankettledd => ({
  art: 'beloep',
  beloep,
  tekst: `${String(beloep).replace(/(\d)(?=(\d{3})+$)/g, '$1 ')} kr`,
});
export const dager = (antall: number): Blankettledd => ({
  art: 'dager',
  dager: antall,
  tekst: `${antall} dager`,
});
export const del = (nummer: number): Blankettledd => ({ art: 'delhenvisning', del: nummer });
export const brev = (tekst: string, kilde: Kilde): Blankettledd => ({
  art: 'brevhenvisning',
  tekst,
  kilde,
});
const felt = (ledetekst: string, ...tekst: Blankettledd[]): Blankettradrute => ({
  art: 'felt',
  ledetekst,
  tekst,
});
const tekstrute = (...tekst: Blankettledd[]): Blankettradrute => ({ art: 'felt', tekst });
const begrunnelse = (part: string, noekkel: string, tekst: string): Blankettradrute => ({
  art: 'utdypning',
  ledetekst: `${part}s begrunnelse`,
  tekster: [{ noekkel, tekst }],
});
export const celle = (...tekst: Blankettledd[]): Blankettcelle => ({ tekst });
export const rad = (noekkel: string, ...celler: Blankettcelle[]): Blankettrad => ({
  noekkel,
  celler,
});

/** En del i blankettform. Den låste teksten lages av oppbygningen. */
export function delen(
  gjelder: string,
  punkt: string,
  overskrift: string | null,
  ruter: Blankettrute[]
): Avsnitt {
  const nummer = overskrift === null ? NaN : parseInt(overskrift, 10);
  const a = {
    gjelder,
    punkt,
    ...(overskrift === null ? {} : { overskrift }),
    oppbygning: {
      art: 'blankett' as const,
      ...(Number.isNaN(nummer) ? {} : { del: nummer }),
      ruter,
    },
  };
  return { ...a, laast: laastMedOppbygning(a)! };
}

export const rammen = (
  merking: string,
  viserTil: Blankettramme['viser_til'],
  merknad: string | null = null
): Blankettramme => ({
  prosjekt: 'Nye Eksempel skole',
  kontrakt: 'K201 · Totalentreprise',
  merknad,
  sak: { etikett: 'Sak', verdier: ['KOE-17 Omlegging av fundamenter, akse 4–7'] },
  brev: { etikett: 'Brev', verdier: [merking] },
  dato: { etikett: 'Dato', verdier: ['8. oktober 2026'] },
  fra: { etikett: 'Fra', verdier: ['Byggherren KF (byggherren)', 'v/ Ola Berg'] },
  til: {
    etikett: 'Til',
    verdier: ['Totalentreprenøren AS (totalentreprenøren)', 'v/ Per Moen'],
  },
  viser_til: viserTil,
  underskrift: {
    overskrift: 'For Byggherren KF',
    navn: [
      { etikett: 'Utarbeidet av', navn: 'Kari Lund', stilling: 'Prosjektleder', telefon: null },
      { etikett: 'Godkjent av', navn: 'Ola Berg', stilling: null, telefon: null },
    ],
    bekreftelse: 'Dokumentet er elektronisk godkjent.',
  },
  vedlegg: null,
  kopi: { etikett: 'Kopi', verdier: ['Liv Dahl, Byggherren KF'] },
  bunntekst: ['Byggherren KF · Postboks 10, 0101 Oslo', 'Arkivsak 26/12345', merking],
});

/** Brevet `rad` skrevet i blankettform. */
export function iBlankettform(
  brevet: Journalrad,
  brevtekst: Avsnitt[],
  viserTil: Blankettramme['viser_til'],
  merknad: string | null = null
): Journalrad {
  const data = structuredClone(brevet.data);
  delete data.rammetekst;
  return {
    ...brevet,
    format: FORMAT_MED_BLANKETT,
    data: {
      ...data,
      brevtekst,
      blankettramme: rammen(String(data.merking), viserTil, merknad),
    },
  };
}

export interface Blankettsak {
  /** Saken med brevet i blankettform sist. */
  s: ReturnType<typeof sak>;
  journal: Journalrad[];
  brev: Journalrad;
  /** Opplysningene brevhodet i neste brev lages av. */
  brevhode: Brevhode;
}

function sist(
  { s, brevhode }: { s: ReturnType<typeof sak>; brevhode: Brevhode },
  brevet: Journalrad
): Blankettsak {
  s.journal[s.journal.length - 1] = brevet;
  return { s, journal: s.journal, brev: brevet, brevhode };
}

const svarIdI = (r: Journalrad) => (r.data.svar as { id: string }[])[0]!.id;

/** Saken til og med svaret på forholdet, som er brev 2. */
function medAvslag() {
  const part = { navn: null, organisasjon: 'Kontraktsparten AS' };
  const brevhode: Brevhode = {
    prosjektnavn: 'Nye Eksempel skole',
    kontraktsnavn: 'Totalentreprise',
    websak_saksnummer: '26/12345',
    avsender: {
      ...part,
      opplysninger: {
        organisasjonsnummer: null,
        organisasjonsform: null,
        forretningsadresse: null,
        postadresse: null,
        epost: null,
        telefon: null,
      },
    },
    mottaker: { ...part, stilling: null },
    kopi: [],
  };
  const s = sak(undefined, undefined, undefined, brevhode);
  s.send('TE', PAABEROPELSE);
  const avslaget = s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
    ],
  });
  return { s, avslaget, brevhode };
}

/**
 * Eksempel 3: innsigelsene mot hele kravet, vilkåret for del 3 og 4, og P4 med én begrunnelse for
 * innsigelsen etter punkt 34.1.3 og én for det alternative beløpet.
 */
export function eksempel3(): Blankettsak {
  const saken = medAvslag();
  const { s, avslaget } = saken;
  const kravet = s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(180000) });
  const svaret = s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, { P1: { vurdering: 'delvis', godkjent_beloep: 140000, aksepterer: true } }),
    ],
  });
  const id = svarIdI(svaret);
  const kolonner: Blankettkolonne[] = [
    { overskrift: 'Kravpost' },
    { overskrift: 'Krevd' },
    { overskrift: 'Subsidiært', merke: '*', vilkaar: 'fotnoten' },
  ];
  const brevtekst = [
    delen(id, 'forholdet', '1 Forholdet', [
      tekstrute(
        {
          art: 'tekst',
          tekst: 'Byggherren avslår kravet om vederlagsjustering.',
          standpunkt: true,
        },
        t(' I '),
        brev('brev 2 av 29. september 2026', {
          dokument: avslaget.event_id,
          element: svarIdI(avslaget),
        }),
        t(' bestred byggherren å ha risikoen for forholdet.')
      ),
    ]),
    delen(id, 'innsigelser', '2 Innsigelser mot hele kravet', [
      {
        art: 'felt',
        ledetekst: 'Varselet',
        tillegg: 'punkt 34.1.2 annet ledd',
        tekst: [t('Byggherren gjør gjeldende at varselet kom for sent.')],
      },
      begrunnelse('Byggherren', '34.1.2', 'Varselet kom 1. oktober.'),
    ]),
    delen(id, 'vederlagsjustering', '3 Vederlagsjustering', [
      {
        art: 'forutsetning',
        deler: [3, 4],
        tekst: [
          t('Del '),
          del(3),
          t(' og '),
          del(4),
          t(' gjelder bare dersom byggherren har risikoen for forholdet (del '),
          del(1),
          t(') og innsigelsen om for sent varsel (del '),
          del(2),
          t(') ikke fører frem.'),
        ],
      },
      {
        art: 'tabell',
        gjelder: 'kravpost',
        kolonner,
        rader: [
          rad('P1', celle(t('P1 Omprosjektering')), celle(kr(180000)), celle(kr(140000))),
          rad('P2', celle(t('P2 Utpumping')), celle(t('Etter regning')), celle()),
          rad('P4', celle(t('P4 Nedsatt produktivitet')), celle(kr(75000)), {
            tekst: [kr(0)],
            merke: '**',
          }),
        ],
        sum: [celle(t('Sum med fast beløp')), celle(kr(255000)), celle(kr(140000))],
        fotnoter: [
          {
            merke: '*',
            tekst: [
              t('Hvis innsigelsene i del '),
              del(1),
              t(' og '),
              del(2),
              t(' ikke fører frem.'),
            ],
          },
          {
            merke: '**',
            tekst: [kr(30000), t(' hvis også varselet etter punkt 34.1.3 kom i tide.')],
          },
        ],
      },
    ]),
    delen(id, 'kravpostene', '4 De enkelte kravpostene', [
      {
        art: 'post',
        gjelder: 'kravpost',
        rad: {
          noekkel: 'P1',
          celler: [
            celle(t('P1')),
            celle(t('Omprosjektering')),
            { ledetekst: 'Krevd', tekst: [kr(180000)] },
          ],
          ruter: [
            { art: 'tallrad', ledetekst: 'Godkjent beløp', verdi: [kr(140000)] },
            begrunnelse('Byggherren', 'P1', '120 timer er tilstrekkelig.'),
          ],
        },
      },
      {
        art: 'post',
        gjelder: 'kravpost',
        rad: {
          noekkel: 'P4',
          celler: [
            celle(t('P4')),
            {
              tekst: [t('Nedsatt produktivitet')],
              tillegg: 'Særskilt vederlagsjustering, punkt 34.1.3 annet ledd',
            },
            { ledetekst: 'Krevd', tekst: [kr(75000)] },
          ],
          ruter: [
            {
              art: 'felt',
              ledetekst: 'Særskilt varsel',
              tillegg: 'punkt 34.1.3 tredje ledd',
              tekst: [t('Byggherren gjør gjeldende at det særskilte varselet kom for sent.')],
              verdi: [kr(0)],
            },
            begrunnelse('Byggherren', 'P4:34.1.3', 'Ventetiden var over 30. september.'),
            {
              art: 'tallrad',
              ledetekst: 'Godkjent beløp',
              vilkaar: 'hvis varselet etter punkt 34.1.3 kom i tide',
              verdi: [kr(30000)],
            },
            begrunnelse('Byggherren', 'P4', 'Bare to av de seks dagene skyldes omleggingen.'),
          ],
        },
      },
    ]),
  ];
  return sist(
    saken,
    iBlankettform(
      svaret,
      brevtekst,
      [
        {
          etikett: 'Svarer på',
          linjer: [
            [
              t('Krav om vederlagsjustering i '),
              brev('K201-KOE-017-03 av 1. oktober 2026', {
                dokument: kravet.event_id,
                element: gjeldendeKrav(s.u(), 'vederlag').id,
              }),
            ],
          ],
        },
      ],
      'Beløp eks. mva.'
    )
  );
}

/** Den låste teksten og partens tekst i eksempel 3, skrevet for hånd etter prototypen. */
export const EKSEMPEL_3 = [
  '1 Forholdet',
  'Byggherren avslår kravet om vederlagsjustering. I brev 2 av 29. september 2026 bestred byggherren å ha risikoen for forholdet.',
  '2 Innsigelser mot hele kravet',
  'Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent.',
  'Byggherrens begrunnelse',
  'Varselet kom 1. oktober.',
  '3 Vederlagsjustering',
  'Del 3 og 4 gjelder bare dersom byggherren har risikoen for forholdet (del 1) og innsigelsen om for sent varsel (del 2) ikke fører frem.',
  [
    'Kravpost\tKrevd\tSubsidiært*',
    'P1 Omprosjektering\t180 000 kr\t140 000 kr',
    'P2 Utpumping\tEtter regning\t',
    'P4 Nedsatt produktivitet\t75 000 kr\t0 kr**',
    'Sum med fast beløp\t255 000 kr\t140 000 kr',
  ].join('\n'),
  '* Hvis innsigelsene i del 1 og 2 ikke fører frem.',
  '** 30 000 kr hvis også varselet etter punkt 34.1.3 kom i tide.',
  '4 De enkelte kravpostene',
  'P1\tOmprosjektering\tKrevd 180 000 kr',
  'Godkjent beløp 140 000 kr',
  'Byggherrens begrunnelse',
  '120 timer er tilstrekkelig.',
  'P4\tNedsatt produktivitet Særskilt vederlagsjustering, punkt 34.1.3 annet ledd\tKrevd 75 000 kr',
  'Særskilt varsel punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent. 0 kr',
  'Byggherrens begrunnelse',
  'Ventetiden var over 30. september.',
  'Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 30 000 kr',
  'Byggherrens begrunnelse',
  'Bare to av de seks dagene skyldes omleggingen.',
].join('\n\n');

/** Eksempel 9: den nye kravversjonen i brev 5 erstatter kravet i brev 3, og svaret er brev 4. */
export function eksempel9(): Blankettsak {
  const saken = medAvslag();
  const { s, avslaget } = saken;
  const foerste = s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(52000) });
  const foersteKrav = gjeldendeKrav(s.u(), 'vederlag').id;
  const svaret = s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, { P1: { vurdering: 'delvis', godkjent_beloep: 40000, aksepterer: true } }),
    ],
  });
  const ny = s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(48000) });
  const id = gjeldendeKrav(s.u(), 'vederlag').id;
  const brevtekst = [
    delen(id, 'forholdet', '1 Forholdet', [
      tekstrute(
        t('I '),
        brev('brev 2 av 10. september 2026', { dokument: avslaget.event_id }),
        t(' svarte byggherren på påberopelsen.')
      ),
    ]),
    delen(id, 'vederlagsjustering', '2 Vederlagsjustering', [
      tekstrute(t('Totalentreprenøren krever justering av vederlaget. '), t('Kravet erstatter '), {
        art: 'brevhenvisning',
        tekst: 'totalentreprenørens krav i brev 3 av 14. september 2026',
        kilde: { dokument: foerste.event_id, element: foersteKrav },
        erklaering: 'endrer',
      }),
      {
        art: 'post',
        gjelder: 'kravpost',
        rad: {
          noekkel: 'P1',
          celler: [
            { ledetekst: 'Nr.', tekst: [t('P1')] },
            { ledetekst: 'Kravpost', tekst: [t('Omlegging av ventilasjonskanal')] },
            {
              ledetekst: 'Oppgjør',
              tekst: [t('Spesifisert tilbud')],
              tillegg: 'punkt 34.2.1',
            },
            { ledetekst: 'Krevd', tekst: [kr(48000)] },
          ],
          ruter: [begrunnelse('Totalentreprenøren', 'P1', 'Vi har trukket fra fire timer.')],
        },
      },
    ]),
  ];
  return sist(
    saken,
    iBlankettform(ny, brevtekst, [
      {
        etikett: 'Svarer på',
        linjer: [
          [
            t('Byggherrens svar i '),
            brev('K201-KOE-017-04 av 17. september 2026', {
              dokument: svaret.event_id,
              element: svarIdI(svaret),
            }),
          ],
        ],
      },
    ])
  );
}

export const EKSEMPEL_9 = [
  '1 Forholdet',
  'I brev 2 av 10. september 2026 svarte byggherren på påberopelsen.',
  '2 Vederlagsjustering',
  'Totalentreprenøren krever justering av vederlaget. Kravet erstatter totalentreprenørens krav i brev 3 av 14. september 2026',
  'Nr. P1\tKravpost Omlegging av ventilasjonskanal\tOppgjør Spesifisert tilbud punkt 34.2.1\tKrevd 48 000 kr',
  'Totalentreprenørens begrunnelse',
  'Vi har trukket fra fire timer.',
].join('\n\n');

/** Eksempel 11: to frister med samme tall i den siste kolonnen, og et vilkår for hver kolonne. */
export function eksempel11(): Blankettsak {
  const saken = medAvslag();
  const { s, avslaget } = saken;
  const kravet = s.send('TE', FRISTKRAV);
  const svaret = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { frist_varsel_ok: true, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 },
        { resultat: 'godkjent', godkjent_dager: 20 }
      ),
    ],
  });
  const id = svarIdI(svaret);
  const brevtekst = [
    delen(id, 'forholdet', '1 Forholdet', [
      tekstrute(
        t('I '),
        {
          art: 'brevhenvisning',
          tekst: 'brev 2 av 4. september 2026',
          kilde: { dokument: avslaget.event_id, element: svarIdI(avslaget) },
          erklaering: 'fastholder',
        },
        t(' bestred byggherren å ha risikoen for leveringen av takelementene.')
      ),
      begrunnelse('Byggherren', 'forholdet', 'Totalentreprenøren skulle selv levere elementene.'),
    ]),
    delen(id, 'varselet', '2 Varsel om fristforlengelse', [
      tekstrute(
        t('Hvis byggherren har risikoen for leveringen (del '),
        del(1),
        t('), gjør byggherren gjeldende at varselet kom for sent.')
      ),
    ]),
    delen(id, 'forutsetningen', null, [
      {
        art: 'forutsetning',
        deler: [3, 4],
        tekst: [
          t('Del '),
          del(3),
          t(' og '),
          del(4),
          t(' gjelder bare hvis varselet etter punkt 33.4 kom i tide.'),
        ],
      },
    ]),
    delen(id, 'vilkaarene', '3 Vilkår for fristforlengelse', [
      felt('Kravet om antall dager', t('Byggherren gjør gjeldende at kravet kom for sent.')),
    ]),
    delen(id, 'fristforlengelsen', '4 Fristforlengelse', [
      {
        art: 'tabell',
        gjelder: 'frist',
        kolonner: [
          { overskrift: 'Frist' },
          { overskrift: 'Krevd' },
          { overskrift: 'Subsidiært', merke: '*', vilkaar: 'fotnoten' },
          { overskrift: 'Subsidiært', merke: '**', vilkaar: 'fotnoten' },
        ],
        rader: [
          rad(
            'ferdigstillelse',
            celle(t('Ferdigstillelse')),
            celle(dager(10)),
            celle(dager(3)),
            celle(dager(6))
          ),
          rad(
            'delfrist',
            celle(t('Delfrist D2 Tett bygg')),
            celle(dager(6)),
            celle(dager(0)),
            celle(dager(6))
          ),
        ],
        fotnoter: [
          {
            merke: '*',
            tekst: [
              t('Hvis varselet kom i tide (del '),
              del(2),
              t('), med begrensningen i punkt 33.6.1.'),
            ],
          },
          {
            merke: '**',
            tekst: [t('Hvis i tillegg kravet om antall dager kom i tide (del '), del(3), t(').')],
          },
        ],
      },
      {
        art: 'utdypning',
        ledetekst: 'Byggherrens begrunnelse',
        tekster: [
          {
            noekkel: 'ferdigstillelse',
            navn: 'Ferdigstillelse',
            tekst: 'Fremdriftsplanen viser seks dagers forsinkelse.',
          },
          {
            noekkel: 'delfrist',
            navn: 'Delfrist D2 Tett bygg',
            tekst: 'Varselet gjaldt bare ferdigstillelsen.',
          },
        ],
      },
    ]),
  ];
  return sist(
    saken,
    iBlankettform(svaret, brevtekst, [
      {
        etikett: 'Svarer på',
        linjer: [
          [
            t('Krav om fristforlengelse i '),
            brev('K201-KOE-017-03 av 12. oktober 2026', {
              dokument: kravet.event_id,
              element: s.krav('frist'),
            }),
          ],
        ],
      },
    ])
  );
}

export const EKSEMPEL_11 = [
  '1 Forholdet',
  'I brev 2 av 4. september 2026 bestred byggherren å ha risikoen for leveringen av takelementene.',
  'Byggherrens begrunnelse',
  'Totalentreprenøren skulle selv levere elementene.',
  '2 Varsel om fristforlengelse',
  'Hvis byggherren har risikoen for leveringen (del 1), gjør byggherren gjeldende at varselet kom for sent.',
  'Del 3 og 4 gjelder bare hvis varselet etter punkt 33.4 kom i tide.',
  '3 Vilkår for fristforlengelse',
  'Kravet om antall dager Byggherren gjør gjeldende at kravet kom for sent.',
  '4 Fristforlengelse',
  [
    'Frist\tKrevd\tSubsidiært*\tSubsidiært**',
    'Ferdigstillelse\t10 dager\t3 dager\t6 dager',
    'Delfrist D2 Tett bygg\t6 dager\t0 dager\t6 dager',
  ].join('\n'),
  '* Hvis varselet kom i tide (del 2), med begrensningen i punkt 33.6.1.',
  '** Hvis i tillegg kravet om antall dager kom i tide (del 3).',
  'Byggherrens begrunnelse',
  'Ferdigstillelse',
  'Fremdriftsplanen viser seks dagers forsinkelse.',
  'Delfrist D2 Tett bygg',
  'Varselet gjaldt bare ferdigstillelsen.',
].join('\n\n');
