/**
 * Det skjemaene sender, og hvordan det blir data i brevet. Kommandoen har ingen aktør, tid eller ID
 * for noe nytt. Ett brev er én kommando med de delene brevet har. Prøvekode.
 */
import type { Regelsett } from '../regler/regelsett.ts';
import { feilI, ID, KALENDERDAG, liste, objekt, TEKST, type Skjema } from '../format/skjema.ts';
import type {
  Dokumentart,
  Dokument,
  Innsigelse,
  Ledd,
  Minst1,
  OmVederlaget,
  Part,
  Postsvar,
  Sted,
  Utgift,
  Varsel,
  Vederlagshjemmel,
  Vederlagspost,
} from './format.ts';
import type { Fristsvarutkast, Fristutkast } from './frist.ts';
import type { Stilling } from './utfall.ts';

/** Kravet selv er varselet (P9). Ellers ID-en til et varsel i saken. */
export const DETTE_BREVET = 'dette_brevet';
export type Varselvalg = Partial<Record<Vederlagshjemmel, string[]>>;

export interface Postutkast {
  /** Kravposten i det forrige kravet, når dette er en ny versjon av den. */
  id?: string;
  betegnelse: string;
  beskrivelse: string;
  beloep: number;
  saerskilt?: Utgift;
  varsler: Varselvalg;
}
export type Mening = Innsigelse['mener'] | 'ingen';
export interface Postsvarutkast {
  post: string;
  /** Beløpet hvis innsigelsen mot varslene etter bestemmelsen fører fram. Ikke for punkt 34.1.2. */
  hvis?: Partial<Record<Vederlagshjemmel, number>>;
  ellers: number;
}
export interface Svarutkast {
  forhold?: { paaberopelse: string; resultat: 'godkjent' | 'avslaatt' };
  vederlag?: {
    krav: string;
    /** Byggherren tar stilling til hvert varsel (P12). `poster` når innsigelsen bare gjelder noen. */
    varsler: { varsel: string; mener: Mening; poster?: string[] }[];
    poster: Postsvarutkast[];
  };
  frist?: Fristsvarutkast;
}
export interface SendBrev {
  type: 'send_brev';
  paaberopelse?: { hovedkategori: string; underkategori: string; klar_over_forholdet: string };
  varsler?: (
    | { hjemmel: '34.1.2' }
    | { hjemmel: '33.4'; gjelder: string }
    | { hjemmel: '34.1.3'; utgifter: Utgift; klar_over_utgiftene?: string }
  )[];
  krav?: { poster: Postutkast[] };
  frist?: Fristutkast;
  /** Varselet etter punkt 33.4 byggherren ber om dagene for. */
  foresporsel?: string;
  svar?: Svarutkast;
  aksept?: { svar: string; foerst_gitt?: string };
  /** Partens begrunnelser, etter punktet i brevet. */
  begrunnelser?: Record<string, string>;
  /** Den låste teksten avsenderen har sett (MM-U58). Kreves når brevet sendes. */
  vist?: string[];
}
export interface LeggTilDokument {
  type: 'legg_til_dokument';
  sendt: string;
  korrespondansetype: Dokument['korrespondansetype'];
  beskrivelse?: string;
  innhold: { avsender: Part; art: Dokumentart; spor?: 'forhold' | 'vederlag' }[];
}
export type Kommando = SendBrev | LeggTilDokument;

const TALL: Skjema = { type: 'number' };
const UTGIFT: Skjema = { enum: ['produktivitet', 'rigg_og_drift'] };
const HJEMLER = ['34.1.2', '34.1.3', '34.3.3', '34.4'];
const perHjemmel = (s: Skjema) => objekt(Object.fromEntries(HJEMLER.map((h) => [h, s])), []);
const DELER = liste(objekt({ varsel: ID, dager: TALL }, ['varsel', 'dager']));
const DAGENE: Skjema = { anyOf: [TALL, DELER] };
const FRISTUTKAST = objekt(
  {
    frist: objekt({ frist_id: TALL, nummer: TEKST, navn: TEKST }, ['frist_id', 'nummer', 'navn']),
    dager: TALL,
    varsler: liste(ID),
    svarte_dager: DELER,
  },
  ['frist', 'dager', 'varsler']
);
const FRISTSVARUTKAST = objekt(
  {
    krav: ID,
    varsler: liste(
      objekt({ varsel: ID, mener: { enum: ['ingen', 'for_sent', 'mangler'] } }, ['varsel', 'mener'])
    ),
    poster: liste(
      objekt(
        {
          post: ID,
          hvis: objekt({ '33.4': DAGENE, '33.6.1': DAGENE, '33.6.2': DAGENE }, []),
          ellers: DAGENE,
        },
        ['post', 'ellers']
      )
    ),
  },
  ['krav', 'varsler', 'poster']
);
const SKJEMA: Record<Kommando['type'], Skjema> = {
  send_brev: objekt(
    {
      type: { const: 'send_brev' },
      paaberopelse: objekt(
        { hovedkategori: TEKST, underkategori: TEKST, klar_over_forholdet: KALENDERDAG },
        ['hovedkategori', 'underkategori', 'klar_over_forholdet']
      ),
      varsler: liste({
        anyOf: [
          objekt({ hjemmel: { const: '34.1.2' } }, ['hjemmel']),
          objekt({ hjemmel: { const: '33.4' }, gjelder: TEKST }, ['hjemmel', 'gjelder']),
          objekt(
            { hjemmel: { const: '34.1.3' }, utgifter: UTGIFT, klar_over_utgiftene: KALENDERDAG },
            ['hjemmel', 'utgifter']
          ),
        ],
      }),
      krav: objekt(
        {
          poster: liste(
            objekt(
              {
                id: ID,
                betegnelse: TEKST,
                beskrivelse: TEKST,
                beloep: TALL,
                saerskilt: UTGIFT,
                varsler: perHjemmel(liste(ID)),
              },
              ['betegnelse', 'beskrivelse', 'beloep', 'varsler']
            )
          ),
        },
        ['poster']
      ),
      svar: objekt(
        {
          forhold: objekt({ paaberopelse: ID, resultat: { enum: ['godkjent', 'avslaatt'] } }, [
            'paaberopelse',
            'resultat',
          ]),
          vederlag: objekt(
            {
              krav: ID,
              varsler: {
                type: 'array',
                items: objekt(
                  {
                    varsel: ID,
                    mener: { enum: ['ingen', 'for_sent', 'mangler'] },
                    poster: liste(ID),
                  },
                  ['varsel', 'mener']
                ),
              },
              poster: liste(
                objekt({ post: ID, hvis: perHjemmel(TALL), ellers: TALL }, ['post', 'ellers'])
              ),
            },
            ['krav', 'varsler', 'poster']
          ),
          frist: FRISTSVARUTKAST,
        },
        []
      ),
      frist: objekt({ poster: liste(FRISTUTKAST) }, ['poster']),
      foresporsel: ID,
      aksept: objekt({ svar: ID, foerst_gitt: ID }, ['svar']),
      begrunnelser: { type: 'object', additionalProperties: TEKST },
      vist: liste(TEKST),
    },
    ['type']
  ),
  legg_til_dokument: objekt(
    {
      type: { const: 'legg_til_dokument' },
      sendt: KALENDERDAG,
      korrespondansetype: { enum: ['brev', 'e_post', 'moetereferat'] },
      beskrivelse: TEKST,
      innhold: liste(
        objekt(
          {
            avsender: { enum: ['TE', 'BH'] },
            art: { enum: ['varsel', 'krav', 'svar', 'godtakelse', 'annet'] },
            spor: { enum: ['forhold', 'vederlag'] },
          },
          ['avsender', 'art']
        )
      ),
    },
    ['type', 'sendt', 'korrespondansetype', 'innhold']
  ),
};

export function formfeil(kommando: unknown): string[] {
  const type = (kommando as { type?: unknown } | null)?.type;
  const skjema = type === 'send_brev' || type === 'legg_til_dokument' ? SKJEMA[type] : null;
  return skjema ? feilI(kommando, skjema) : ['$.type: ukjent kommando'];
}

/** Bestemmelsene kravposten trenger et varsel etter (tabellen V5–V8, OV-U89 for rigg og drift). */
export function varsleneKreves(
  post: Pick<Vederlagspost, 'saerskilt'>,
  hovedkategori: string,
  regler: Pick<Regelsett, 'gjelderVarslingspliktenForVederlag'>
): Vederlagshjemmel[] {
  return [
    ...(regler.gjelderVarslingspliktenForVederlag(hovedkategori) ? (['34.1.2'] as const) : []),
    ...(post.saerskilt === 'produktivitet' ? (['34.1.3'] as const) : []),
  ];
}

/** Rekkefølgen på leddene i svaret: V5, V6, V7 (P15). */
export const REKKEFOELGEN: readonly Vederlagshjemmel[] = ['34.1.2', '34.1.3', '34.3.3'];
/** Kravet er tapt når innsigelsen fører fram (V5). Byggherren oppgir da ikke noe beløp. */
export const TAPER_KRAVET: ReadonlySet<Vederlagshjemmel> = new Set(['34.1.2']);

/** Kravpostene og varslene i brevet, av det skjemaet sender. */
export function byggKravet(
  utkast: readonly Postutkast[],
  iSaken: readonly Varsel[],
  her: Sted,
  nyId: () => string
): { varsler: Varsel[]; poster: Vederlagspost[] } {
  const varsler: Varsel[] = [];
  const nye = new Map<string, Varsel>();
  const varselet = (hjemmel: Vederlagshjemmel, valg: string, p: Postutkast): string => {
    if (valg !== DETTE_BREVET) {
      const v = iSaken.find((x) => x.id === valg)!;
      if (!varsler.includes(v)) varsler.push(v);
      return v.id;
    }
    // Poster med det samme varselet i brevet deler det: ett etter 34.1.2, og ett per type utgifter.
    const noekkel = `${hjemmel}:${hjemmel === '34.1.3' ? p.saerskilt : ''}`;
    let v = nye.get(noekkel);
    if (!v) {
      v =
        hjemmel === '34.1.3'
          ? { id: nyId(), hjemmel, sted: her, utgifter: p.saerskilt! }
          : { id: nyId(), hjemmel: '34.1.2', sted: her };
      nye.set(noekkel, v);
      varsler.push(v);
    }
    return v.id;
  };
  const poster = utkast.map((p): Vederlagspost => {
    const valgte = Object.entries(p.varsler).flatMap(([h, valg]) =>
      (valg ?? []).map((x) => varselet(h as Vederlagshjemmel, x, p))
    );
    return {
      id: p.id ?? nyId(),
      betegnelse: p.betegnelse,
      beskrivelse: p.beskrivelse,
      oppgjoersform: 'tilbud',
      beloep: p.beloep,
      ...(p.saerskilt ? { saerskilt: p.saerskilt } : {}),
      ...(valgte.length ? { varsler: valgte as Minst1<string> } : {}),
    };
  });
  return { varsler, poster };
}

/** Innsigelsene mot kravposten, etter bestemmelsen, i rekkefølgen i P15. */
export function innsigelseneMot(
  post: Vederlagspost,
  svar: NonNullable<Svarutkast['vederlag']>,
  varsler: readonly Varsel[]
): [Vederlagshjemmel, Minst1<Innsigelse>][] {
  return REKKEFOELGEN.flatMap((hjemmel) => {
    const mot = svar.varsler.flatMap(({ varsel, mener, poster }): Innsigelse[] =>
      mener !== 'ingen' &&
      varsler.find((v) => v.id === varsel)?.hjemmel === hjemmel &&
      post.varsler?.includes(varsel) &&
      (!poster || poster.includes(post.id))
        ? [{ varsel, mener }]
        : []
    );
    return mot.length ? [[hjemmel, mot as Minst1<Innsigelse>]] : [];
  });
}

/** Svaret på kravpostene som ledd, av det skjemaet sender for hvert varsel og hver kravpost. */
export function byggPostsvarene(
  svar: NonNullable<Svarutkast['vederlag']>,
  krav: NonNullable<Stilling['vederlag']['krav']>
): Postsvar[] {
  return krav.poster.map((p) => {
    const u = svar.poster.find((x) => x.post === p.id)!;
    const ledd = innsigelseneMot(p, svar, krav.varsler ?? []).map(
      ([hjemmel, innsigelser]): Ledd<OmVederlaget> => ({
        hvis: 'varselet',
        innsigelser,
        godkjenner: TAPER_KRAVET.has(hjemmel) ? { ingenting: true } : { beloep: u.hvis![hjemmel]! },
      })
    );
    return {
      post: p.id,
      ...(ledd.length ? { ledd: ledd as Minst1<Ledd<OmVederlaget>> } : {}),
      ellers: { beloep: u.ellers },
    };
  });
}
