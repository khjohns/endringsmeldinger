/**
 * Brevet i blankettform, laget av dataene i brevet og stillingen før det. Bruker blankettdelene og
 * ordene dagens brev har, der meningen er den samme. Prøvekode.
 */
import { felt, ledd, standpunktsledd, type Setning } from '../frosset/blankettdeler.ts';
import { norskDato } from '../frosset/brevdeler.ts';
import { BLANKETTENS_ORDLYD, KORRESPONDANSETYPEN, liste, stor } from '../frosset/ordlyd.ts';
import { dager, kroner, medHardeMellomrom } from '../frosset/tekst.ts';
import { laastMedOppbygning } from '../format/brevet.ts';
import { VEDERLAGET_I_BLANKETTEN as ORD } from '../spor/vederlag/ordlyd.ts';
import { FORHOLDENES_NAVN } from '../spor/forhold/ordlyd.ts';
import type {
  Avsnitt,
  Blankettcelle,
  Blankettledd,
  Blankettradrute,
  Blankettrute,
} from '../typer.ts';
import {
  akseptI,
  vederlagskravI,
  vederlagssvarI,
  type Aksept,
  fristkravI,
  fristsvarI,
  type Brev,
  type Enighet,
  type Innsigelse,
  type Part,
  type Postsvar,
  type Sted,
  type Varsel,
  type Vederlagskrav,
  type Vederlagspost,
  type Vederlagssvar,
} from './format.ts';
import type { Saken } from './leser.ts';
import { fristkravet, fristsvaret } from './fristtekst.ts';
import { foerst, forholdetErAvklart, tallet } from './utfall.ts';

type Innhold = Omit<Brev, 'frosset'>;
export type Begrunnelser = Readonly<Record<string, string>>;

const beloepet = (n: number): Blankettledd => ({ art: 'beloep', beloep: n, tekst: kroner(n) });
const celle = (...tekst: Setning): Blankettcelle => ({ tekst: ledd(...tekst) });
const godkjent = (g: Enighet['enige_om']): Blankettledd => beloepet('beloep' in g ? g.beloep : 0);
const sum = (tallene: number[]) => beloepet(tallene.reduce((a, b) => a + b, 0));
const beloepetI = (g: Enighet['enige_om']) => ('beloep' in g ? g.beloep : 0);
const gittOppI = (e: Enighet) => (e.gitt_opp && 'beloep' in e.gitt_opp ? e.gitt_opp.beloep : 0);
const krevd = (p: Vederlagspost) => (p.oppgjoersform === 'tilbud' ? p.beloep : 0);

const VARSELET: Record<Varsel['hjemmel'], string> = {
  '33.4': 'varselet om fristforlengelse',
  '33.6.1': 'kravet om antall dager',
  '33.6.2': 'svaret på forespørselen',
  '34.1.2': 'varselet om vederlagsjustering',
  '34.1.3': 'varselet om særskilt vederlagsjustering',
  '34.3.3': 'varselet om justering av enhetsprisene',
  '34.4': 'varselet om regningsarbeid',
};
const MANGLER: Partial<Record<Varsel['hjemmel'], string>> = {
  '34.1.2': 'at kravet på vederlagsjustering derfor er tapt',
  '34.1.3':
    'at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet',
  '34.3.3': ORD.foelgen['34.3.3']('derfor'),
  '34.4': '',
};

/** Henvisningen til brevet eller dokumentet noe står i. */
export function henvisning(sted: Sted, saken: Saken): Blankettledd {
  const h = saken.hendelser.find((x) => x.id === sted.hendelse)!;
  const kilde = { dokument: sted.hendelse };
  const dato = norskDato(sted.dato);
  return h.type === 'brev'
    ? {
        art: 'brevhenvisning',
        tekst: BLANKETTENS_ORDLYD.brevet(h.frosset.brevnummer, dato),
        kilde,
      }
    : {
        art: 'brevhenvisning',
        tekst: `${KORRESPONDANSETYPEN[h.korrespondansetype === 'e_post' ? 'e_post' : h.korrespondansetype].ubestemt} ${dato}`,
        kilde,
      };
}

interface Del {
  punkt: string;
  gjelder: string;
  overskrift: string;
  ruter: Blankettrute[];
}

function begrunnelsen(noekkel: string, part: Part, b: Begrunnelser): Blankettradrute[] {
  const tekst = b[noekkel]?.trim();
  return tekst
    ? [
        {
          art: 'utdypning',
          ledetekst: BLANKETTENS_ORDLYD.begrunnelsen[part],
          tekster: [{ noekkel, tekst }],
        },
      ]
    : [];
}

const varselet = (v: Varsel, saken: Saken, her: string): Setning =>
  v.sted.hendelse === her
    ? [`${VARSELET[v.hjemmel]} i dette brevet`]
    : [`${VARSELET[v.hjemmel]} i `, henvisning(v.sted, saken)];

const oppramset = (deler: Setning[]): Setning =>
  deler.flatMap((d, i) => [i === 0 ? '' : i === deler.length - 1 ? ' og ' : ', ', ...d]);

const postnavn = (p: Vederlagspost): Blankettcelle[] => [
  celle(p.betegnelse),
  {
    ...celle(p.beskrivelse),
    ...(p.saerskilt === 'produktivitet' ? { tillegg: ORD.saerskiltTillegg } : {}),
  },
];

function kravdelen(k: Vederlagskrav, b: Innhold, saken: Saken, begr: Begrunnelser): Del {
  const forrige = saken.stilling.vederlag.krav;
  return {
    punkt: 'vederlag',
    gjelder: k.id,
    overskrift: ORD.overskrift,
    ruter: [
      felt(standpunktsledd(ORD.krever)),
      ...(k.erstatter && forrige
        ? [
            felt(
              ledd(...BLANKETTENS_ORDLYD.erstatter(henvisning(brevetMed(forrige.id, saken), saken)))
            ),
          ]
        : []),
      {
        art: 'tabell',
        gjelder: 'kravpost',
        kolonner: [
          { overskrift: ORD.kolonner.nummer },
          { overskrift: ORD.kolonner.post },
          { overskrift: ORD.kolonner.oppgjoer },
          { overskrift: ORD.kolonner.krevd },
        ],
        rader: k.poster.map((p) => ({
          noekkel: p.id,
          celler: [
            ...postnavn(p),
            { ...celle(ORD.formen.tilbud[0]), tillegg: ORD.formen.tilbud[1] },
            celle(beloepet(krevd(p))),
          ],
        })),
        sum: [celle(), celle(ORD.sumKrevd), celle(), celle(sum(k.poster.map(krevd)))],
      },
      ...varslingen(k, b, saken),
      ...begrunnelsen('vederlag', 'TE', begr),
    ],
  };
}

/** Varslene hver kravpost bygger på (P9). Kravpostene med de samme varslene står sammen. */
function varslingen(k: Vederlagskrav, b: Innhold, saken: Saken): Blankettrute[] {
  const varsler = k.varsler ?? [];
  return varsler.map((v) => {
    const poster = k.poster.filter((p) => p.varsler?.includes(v.id)).map((p) => p.betegnelse);
    return felt(
      v.sted.hendelse === b.id
        ? standpunktsledd(`${stor(VARSELET[v.hjemmel])} gis i dette brevet.`)
        : ledd('Varslet i ', henvisning(v.sted, saken), '.'),
      `${stor(VARSELET[v.hjemmel])} for ${liste(poster)}`,
      `punkt ${v.hjemmel}`
    );
  });
}

function innsigelsen(
  mot: readonly Innsigelse[],
  k: Vederlagskrav,
  b: Innhold,
  saken: Saken
): Blankettledd[] {
  const varslene = mot.map((i) => (k.varsler ?? []).find((v) => v.id === i.varsel)!);
  const hjemmel = varslene[0]!.hjemmel;
  const om = oppramset(varslene.map((v) => varselet(v, saken, b.id)));
  const kravbrevet = brevetMed(k.id, saken).hendelse;
  const iKravet = varslene.some((v) => v.sted.hendelse === kravbrevet);
  const foelgen = MANGLER[hjemmel];
  return standpunktsledd(
    'Byggherren gjør gjeldende at ',
    ...om,
    mot.every((i) => i.mener === 'mangler')
      ? ` ikke gjelder ${iKravet ? 'kravposten' : 'denne kravposten'}`
      : ' kom for sent',
    foelgen ? ` og ${foelgen}.` : '.'
  );
}

/** «hvis innsigelsen mot varselet … fører frem», og «ellers». */
const vilkaaret = (t: Postsvar, i: number, k: Vederlagskrav): string => {
  const hjemmelen = (n: number) =>
    `punkt ${(k.varsler ?? []).find((v) => v.id === t.ledd![n]!.innsigelser[0].varsel)!.hjemmel}`;
  const ledd = t.ledd ?? [];
  if (i < ledd.length)
    return `hvis innsigelsen etter ${hjemmelen(i)} fører frem${i > 0 ? `, og innsigelsen etter ${liste(ledd.slice(0, i).map((_, n) => hjemmelen(n)))} ikke gjør det` : ''}`;
  return ledd.length > 1
    ? 'hvis ingen av innsigelsene fører frem'
    : `hvis innsigelsen etter ${hjemmelen(0)} ikke fører frem`;
};

function svardelen(s: Vederlagssvar, b: Innhold, saken: Saken, begr: Begrunnelser): Del {
  const k = saken.stilling.vederlag.krav!;
  const svaret = (p: Vederlagspost) => s.poster.find((x) => x.post === p.id)!;
  const forbehold = k.poster.some((p) => svaret(p).ledd);
  // LV-U78: innsigelsen etter punkt 34.1.2 står foran postene når den gjelder alle.
  const foerste = k.poster.map((p) => svaret(p).ledd?.[0].innsigelser);
  const hele =
    k.poster.length > 1 &&
    foerste[0] &&
    k.varsler?.find((v) => v.id === foerste[0]![0].varsel)?.hjemmel === '34.1.2' &&
    foerste.every((f) => JSON.stringify(f) === JSON.stringify(foerste[0]))
      ? foerste[0]
      : null;
  return {
    punkt: 'vederlag',
    gjelder: s.id,
    overskrift: ORD.overskrift,
    ruter: [
      {
        art: 'tabell',
        gjelder: 'kravpost',
        kolonner: [
          { overskrift: ORD.kolonner.nummer },
          { overskrift: ORD.kolonner.post },
          { overskrift: ORD.kolonner.krevd },
          { overskrift: ORD.godkjent },
        ],
        rader: k.poster.map((p) => ({
          noekkel: p.id,
          celler: [
            ...postnavn(p),
            celle(beloepet(krevd(p))),
            { ...celle(godkjent(foerst(svaret(p)))), ...(svaret(p).ledd ? { merke: '*' } : {}) },
          ],
        })),
        sum: [
          celle(),
          celle(ORD.sum),
          celle(sum(k.poster.map(krevd))),
          celle(sum(k.poster.map((p) => beloepetI(foerst(svaret(p)))))),
        ],
        ...(forbehold
          ? {
              fotnoter: [
                {
                  merke: '*',
                  tekst: ledd(
                    ' Byggherren har en innsigelse mot varselet. Beløpet hvis innsigelsen ikke fører frem, står ved kravposten.'
                  ),
                },
              ],
            }
          : {}),
      },
      ...(hele
        ? [felt(innsigelsen(hele, k, b, saken), 'Innsigelse mot hele kravet', 'punkt 34.1.2')]
        : []),
      ...k.poster.map((p): Blankettrute => {
        const t = svaret(p);
        return {
          art: 'post',
          gjelder: 'kravpost',
          rad: {
            noekkel: p.id,
            celler: [
              ...postnavn(p),
              celle(ORD.formen.tilbud[0]),
              { ledetekst: ORD.kolonner.krevd, ...celle(beloepet(krevd(p))) },
            ],
            ruter: [
              ...(t.ledd ?? [])
                .slice(hele ? 1 : 0)
                .map((l) =>
                  felt(
                    innsigelsen(l.innsigelser, k, b, saken),
                    'Innsigelse',
                    `punkt ${(k.varsler ?? []).find((v) => v.id === l.innsigelser[0].varsel)!.hjemmel}`
                  )
                ),
              ...(t.ledd ?? []).map(
                (l, i): Blankettradrute => ({
                  art: 'tallrad',
                  ledetekst: ORD.godkjentBeloep,
                  vilkaar: vilkaaret(t, i, k),
                  verdi: [godkjent(l.godkjenner)],
                })
              ),
              {
                art: 'tallrad',
                ledetekst: ORD.godkjentBeloep,
                ...(t.ledd ? { vilkaar: vilkaaret(t, t.ledd.length, k) } : {}),
                verdi: [godkjent(t.ellers)],
              },
              ...begrunnelsen(`post:${p.id}`, 'BH', begr),
            ],
          },
        };
      }),
    ],
  };
}

function godtakelsen(a: Aksept, saken: Saken): Del {
  const k = saken.stilling.vederlag.krav!;
  const posten = (id: string) => k.poster.find((p) => p.id === id)!;
  const godtatte = [
    ...new Map(a.utfall.flatMap((e) => (e.godtar ?? []).map((i) => [i.varsel, i]))).values(),
  ];
  const gittOpp = a.utfall.reduce((n, e) => n + gittOppI(e), 0);
  return {
    punkt: 'vederlag',
    gjelder: a.id,
    overskrift: ORD.overskrift,
    ruter: [
      felt([
        ...standpunktsledd(
          'Totalentreprenøren godtar byggherrens svar på kravet om vederlagsjustering i ',
          henvisning(brevetMed(a.gjelder, saken), saken),
          '.'
        ),
        ...(a.foerst_gitt
          ? ledd(
              ' Totalentreprenøren godtok svaret først i ',
              henvisning(a.foerst_gitt.sted, saken),
              '.'
            )
          : []),
      ]),
      ...godtatte.map((i) => {
        const v = (k.varsler ?? []).find((x) => x.id === i.varsel)!;
        const poster = a.utfall
          .filter((e) => e.godtar?.some((x) => x.varsel === i.varsel))
          .map((e) => posten(e.post).betegnelse);
        return felt(
          standpunktsledd(
            'Totalentreprenøren godtar at ',
            ...varselet(v, saken, ''),
            i.mener === 'mangler' ? ' ikke gjelder kravposten.' : ' kom for sent.'
          ),
          `Innsigelsen mot ${liste(poster)}`,
          `punkt ${v.hjemmel}`
        );
      }),
      {
        art: 'tabell',
        gjelder: 'kravpost',
        kolonner: [
          { overskrift: ORD.kolonner.nummer },
          { overskrift: ORD.kolonner.post },
          { overskrift: ORD.kolonner.krevd },
          { overskrift: 'Enige om' },
          { overskrift: 'Gitt opp' },
        ],
        rader: a.utfall.map((e) => {
          const p = posten(e.post);
          return {
            noekkel: p.id,
            celler: [
              ...postnavn(p),
              celle(beloepet(krevd(p))),
              celle(godkjent(e.enige_om)),
              celle(beloepet(gittOppI(e))),
            ],
          };
        }),
        sum: [
          celle(),
          celle(ORD.sum),
          celle(sum(k.poster.map(krevd))),
          celle(sum(a.utfall.map((e) => beloepetI(e.enige_om)))),
          celle(beloepet(gittOpp)),
        ],
      },
      // KA-U88 punkt 6: godtakelsen er ikke enighet om ansvaret.
      ...(forholdetErAvklart(saken.stilling)
        ? []
        : [
            felt(
              ledd(
                'Beløpene gjelder hvis byggherren har risikoen for forholdet. Partene er ikke enige om det.'
              )
            ),
          ]),
    ],
  };
}

const RISIKO = {
  godkjent: 'Byggherren har risikoen for forholdet.',
  avslaatt: 'Byggherren har ikke risikoen for forholdet.',
  frafalt: 'Byggherren frafaller pålegget.',
};

function forholdsdelen(b: Innhold, begr: Begrunnelser): Del | null {
  const p = b.krav?.find((k) => k.spor === 'forhold');
  if (p?.spor === 'forhold')
    return {
      punkt: 'forhold',
      gjelder: p.id,
      overskrift: 'Forholdet',
      ruter: [
        felt(
          standpunktsledd(
            `Totalentreprenøren påberoper ${FORHOLDENES_NAVN[p.underkategori as keyof typeof FORHOLDENES_NAVN].toLowerCase()}.`
          )
        ),
        felt(ledd(norskDato(p.klar_over_forholdet)), 'Totalentreprenøren ble klar over forholdet'),
        ...begrunnelsen('forhold', 'TE', begr),
      ],
    };
  const s = b.svar?.find((x) => x.spor === 'forhold');
  if (s?.spor === 'forhold' && 'resultat' in s.ellers)
    return {
      punkt: 'forhold',
      gjelder: s.id,
      overskrift: 'Forholdet',
      ruter: [
        felt(standpunktsledd(RISIKO[s.ellers.resultat])),
        ...begrunnelsen('forhold', 'BH', begr),
      ],
    };
  return null;
}

const varseldelen = (v: Varsel, saken: Saken): Del => ({
  punkt: `varsel:${v.id}`,
  gjelder: v.id,
  overskrift: stor(VARSELET[v.hjemmel]),
  ruter: [
    felt(
      standpunktsledd(
        v.hjemmel === '34.1.2'
          ? ORD.varslerVederlag
          : v.hjemmel === '34.1.3'
            ? ORD.utsagnet(v.hjemmel, undefined)
            : `Totalentreprenøren varsler krav om fristforlengelse på grunn av ${'gjelder' in v ? v.gjelder : ''} (punkt 33.4).`
      )
    ),
    ...(v.hjemmel === '34.1.3' && v.klar_over_utgiftene
      ? [felt(ledd(norskDato(v.klar_over_utgiftene)), 'Totalentreprenøren ble klar over utgiftene')]
      : []),
    ...(saken.stilling.forhold.paaberopt
      ? [
          felt(
            ledd(henvisning(brevetMed(saken.stilling.forhold.paaberopt.id, saken), saken)),
            'Forholdet er påberopt i'
          ),
        ]
      : []),
  ],
});

const foresporselen = (u: { id: string; varsel: string }, saken: Saken): Del => {
  const v = saken.varsler.find((x) => x.id === u.varsel)!;
  return {
    punkt: 'foresporsel',
    gjelder: u.id,
    overskrift: 'Forespørsel om antall dager',
    ruter: [
      felt(
        standpunktsledd(
          'Byggherren ber totalentreprenøren oppgi dagene som bygger på ',
          ...varselet(v, saken, ''),
          ' (punkt 33.6.2).'
        )
      ),
    ],
  };
};
const fristgodtakelsen = (a: Aksept, saken: Saken): Del => ({
  punkt: 'frist',
  gjelder: a.id,
  overskrift: 'Fristforlengelse',
  ruter: [
    felt(
      standpunktsledd(
        'Totalentreprenøren godtar byggherrens svar på kravet om fristforlengelse i ',
        henvisning(brevetMed(a.gjelder, saken), saken),
        '.'
      )
    ),
    ...a.utfall.map((e) =>
      felt(
        ledd(
          `Partene er enige om ${dager(tallet(e.enige_om) ?? 0)}.`,
          e.gitt_opp && 'dager' in e.gitt_opp
            ? ` Totalentreprenøren gir opp ${dager(e.gitt_opp.dager)}.`
            : ''
        ),
        saken.stilling.frist.krav!.poster.find((p) => p.id === e.post)!.frist.navn
      )
    ),
  ],
});

/** Brevet et krav, et svar eller et utsagn står i, som et sted. */
export function brevetMed(id: string, saken: Saken): Sted {
  const b = saken.brev.find((x) =>
    [...(x.krav ?? []), ...(x.svar ?? []), ...(x.utsagn ?? [])].some((e) => e.id === id)
  )!;
  return { hendelse: b.id, dato: b.dato };
}

/** Avsnittene i brevet, med den låste teksten. */
export function lagBrevtekst(b: Innhold, saken: Saken, begrunnelser: Begrunnelser): Avsnitt[] {
  const krav = vederlagskravI(b as Brev);
  const svar = vederlagssvarI(b as Brev);
  const aksept = akseptI(b as Brev);
  const frist = fristkravI(b as Brev);
  const omFristen = fristsvarI(b as Brev);
  const deler = [
    forholdsdelen(b, begrunnelser),
    ...(b.utsagn ?? []).flatMap((u) => (u.art === 'varsel' ? [varseldelen(u, saken)] : [])),
    frist
      ? {
          punkt: 'frist',
          gjelder: frist.id,
          overskrift: 'Fristforlengelse',
          ruter: fristkravet(frist),
        }
      : null,
    omFristen
      ? {
          punkt: 'frist',
          gjelder: omFristen.id,
          overskrift: 'Fristforlengelse',
          ruter: fristsvaret(omFristen, saken.stilling.frist.krav!),
        }
      : null,
    ...(b.utsagn ?? []).flatMap((u) => (u.art === 'foresporsel' ? [foresporselen(u, saken)] : [])),
    krav ? kravdelen(krav, b, saken, begrunnelser) : null,
    svar ? svardelen(svar, b, saken, begrunnelser) : null,
    aksept
      ? aksept.gjelder === saken.stilling.frist.svar?.id
        ? fristgodtakelsen(aksept, saken)
        : godtakelsen(aksept, saken)
      : null,
  ].filter((d): d is Del => d !== null);
  return deler.map(({ overskrift, ruter, gjelder, punkt }, i): Avsnitt => {
    const a = haerdet({
      gjelder,
      punkt,
      overskrift: `${i + 1} ${overskrift}`,
      oppbygning: { art: 'blankett' as const, del: i + 1, ruter },
    });
    return { ...a, laast: laastMedOppbygning(a)! };
  });
}

/** Harde mellomrom i all tekst, unntatt partens egen. */
const haerdet = <T>(verdi: T): T => {
  if (typeof verdi === 'string') return medHardeMellomrom(verdi) as T;
  if (Array.isArray(verdi)) return verdi.map(haerdet) as T;
  if (typeof verdi !== 'object' || verdi === null) return verdi;
  if ('noekkel' in verdi && 'tekst' in verdi) return verdi;
  return Object.fromEntries(Object.entries(verdi).map(([k, v]) => [k, haerdet(v)])) as T;
};

/** Tittelen, og tittelen i brevtråden. */
export function titlene(b: Innhold): string {
  if (b.svar)
    return b.svar.length > 1
      ? 'Svar på påberopelsen og kravet om vederlagsjustering'
      : b.svar[0].spor === 'forhold'
        ? 'Svar på påberopelsen'
        : 'Svar på krav om vederlagsjustering';
  if (akseptI(b as Brev)) return 'Godtakelse av svaret på krav om vederlagsjustering';
  const varsler = (b.utsagn ?? []).flatMap((u) => (u.art === 'varsel' ? [u] : []));
  const paaberopt = b.krav?.some((k) => k.spor === 'forhold');
  if (vederlagskravI(b as Brev)) return 'Krav om vederlagsjustering';
  if (paaberopt)
    return varsler.length ? 'Påberopelse og varsel om vederlagsjustering' : 'Påberopelse';
  if (fristkravI(b as Brev)) return 'Krav om fristforlengelse';
  return varsler[0] ? stor(VARSELET[varsler[0].hjemmel]) : 'Forespørsel om antall dager';
}

/** «Svarer på» i hodet. */
export function viserTil(b: Innhold, saken: Saken) {
  const linjer = [
    ...(b.svar ?? []).map((s) =>
      ledd(
        s.spor === 'forhold' ? 'Påberopelsen i ' : 'Krav om vederlagsjustering i ',
        henvisning(brevetMed(s.gjelder, saken), saken)
      )
    ),
    ...(b.utsagn ?? []).flatMap((u) =>
      u.art === 'aksept'
        ? [ledd('Byggherrens svar i ', henvisning(brevetMed(u.gjelder, saken), saken))]
        : []
    ),
  ];
  return linjer.length ? [{ etikett: BLANKETTENS_ORDLYD.hode.svarerPaa, linjer }] : [];
}
