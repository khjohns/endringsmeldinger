/**
 * Linjene for varslene i tidslinja «Varsler og datoer» (U-3, U-8 og U-9 i BF-52): hvert varsel som
 * er gitt, også i et krav eller i påberopelsen, med dagen som gjelder og brevet. Hvilket varsel som
 * er gitt, og når, leses av kjernen. Modulen avgjør ingenting selv.
 */

import { gjelderVarslingsplikten } from '#kjerne/frosset/byggeklosser.ts';
import { GJELDENDE_REGLER, type Regelsett } from '#kjerne/regler/regelsett.ts';
import type { Krav, Kravspor, Spor, Varselhjemmel } from '#kjerne/typer.ts';
import {
  akseptfristen,
  datoenSomGjelder,
  datoEtterRettingene,
  sakenNaa,
  slikDenVises,
  type VarseletErGitt,
  varseletFoerBrevet,
  varsleneISporet,
  varsleneIVederlaget,
} from '#lib/kjernesak/kontekst.svelte.ts';
import {
  innsigelsenGjelderIkke,
  innsigelserUtenKravpost,
  type Aarsaken,
} from '#lib/kjernesak/vederlagskrav.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { oppgitteDatoer, type Brevet, type OppgittDato } from './lesing';
import { VARSLENE, oppramset, postenEllerVarselet } from './tekster';

/** En linje i tidslinja: et varsel som er gitt, med brevet (U-3 i BF-52). */
export interface Varsellinje {
  noekkel: string;
  /** Varselet, eller kravet som er varselet. */
  id: string;
  naar: string;
  hjemmel: Varselhjemmel;
  gitt: VarseletErGitt;
  arbeid: string | null;
  brev: Brevet;
}

type Varselet = Omit<Varsellinje, 'brev' | 'noekkel' | 'naar' | 'arbeid'> & {
  id: string;
  dokument: string;
  sendt: string | null;
  arbeid?: string | null;
  kravpost?: string;
};

/** Et varsel uten lesbar dato eller brev står ikke. */
function linjene(varslene: readonly Varselet[], alle: readonly Brevet[]): Varsellinje[] {
  const brev = new Map(alle.map((b) => [b.id, b]));
  return varslene.flatMap((v) => {
    const b = brev.get(v.dokument);
    return b && v.sendt !== null
      ? [
          {
            noekkel: `${v.id}:${v.hjemmel}:${v.kravpost ?? ''}`,
            id: v.id,
            naar: v.sendt,
            hjemmel: v.hjemmel,
            gitt: v.gitt,
            arbeid: v.arbeid ?? null,
            brev: b,
          },
        ]
      : [];
  });
}

/** Årsaken for én kravpost, med betegnelsen når innsigelsen gjaldt flere. */
export interface Aarsakslinje {
  art: Aarsaken['art'];
  post: string | null;
  brev: Brevet;
}

/**
 * Linja for en innsigelse som ikke står mot noen kravpost (VS-U137 punkt 5), eller som byggherren må ta stilling
 * til om også gjelder en annen kravpost (VS-U137 punkt 10).
 */
export interface Innsigelseslinje {
  noekkel: string;
  naar: string;
  hjemmel: '34.3.3' | '34.4';
  /** Navnet på kravpostene den gjaldt da den ble fremsatt. Tom når den bare gjaldt varselet. */
  kravposter: string[];
  /** Hvorfor den ikke står mot noen kravpost, med brevet det følger av. */
  aarsaker: Aarsakslinje[];
  /** Kravpostene, eller varslene de viser til nå, byggherren ikke har tatt stilling til innsigelsen for. */
  uavklartFor: string | null;
  /** Arbeidet varselet gjelder. */
  arbeid: string | null;
  brev: Brevet;
}

/** Det svaret i brevet `dokument` sa at innsigelsen ikke gjelder for kravposten, ellers `null`. */
export function innsigelsenGjaldtIkke(
  u: Utledning,
  dokument: string,
  post: { id: string; betegnelse: string }
): string | null {
  const x = innsigelsenGjelderIkke(u, dokument).get(post.id);
  return x ? postenEllerVarselet(post.betegnelse, x.annetVarsel !== null) : null;
}

/** Linjene for innsigelsene fra `innsigelserUtenKravpost`. */
export function innsigelseslinjene(u: Utledning, alle: readonly Brevet[]): Innsigelseslinje[] {
  const varslene = varsleneIVederlaget(u);
  const kravet = alle.find((b) => b.id === u.spor.vederlag.gjeldendeKrav?.dokument);
  return innsigelserUtenKravpost(u).flatMap((i) => {
    const { hjemmel, varsel, dokument, kravposter, gittOppFor, uavklartFor } = i;
    const brev = alle.find((b) => b.id === dokument);
    if (!brev) return [];
    const aarsaker = kravposter.flatMap(({ betegnelse, aarsak }): Aarsakslinje[] => {
      const b = aarsak && alle.find((x) => x.id === aarsak.dokument);
      return b
        ? [{ art: aarsak.art, post: kravposter.length > 1 ? betegnelse : null, brev: b }]
        : [];
    });
    if (!kravposter.length && kravet && !gittOppFor.length)
      aarsaker.push({ art: 'ingen_kravpost', post: null, brev: kravet });
    if (!kravposter.length) {
      const brevene = [...Map.groupBy(gittOppFor, (p) => p.dokument)];
      for (const [nr, [id, poster]] of brevene.entries()) {
        const b = alle.find((x) => x.id === id);
        const post = oppramset(poster.map((p) => p.betegnelse));
        const art = nr < brevene.length - 1 ? 'gitt_opp_i_flere_brev' : 'gitt_opp';
        if (b) aarsaker.push({ art, post, brev: b });
      }
    }
    return [
      {
        noekkel: `innsigelse:${hjemmel}:${varsel}:${dokument}`,
        naar: brev.sendt ?? brev.registrert,
        hjemmel,
        kravposter: kravposter.map((p) => p.navn),
        aarsaker,
        uavklartFor: uavklartFor.length
          ? oppramset(uavklartFor.map((p) => postenEllerVarselet(p.post, p.annetVarsel)))
          : null,
        arbeid: varslene.find((v) => v.id === varsel && v.hjemmel === hjemmel)?.arbeid ?? null,
        brev,
      },
    ];
  });
}

/** Kravet i sporet med ID-en, i rekken eller utenfor den. */
const kravet = (s: { krav: readonly Krav[]; kravUtenforRekken: readonly Krav[] }, id?: string) =>
  [...s.krav, ...s.kravUtenforRekken].find((x) => x.id === id);

/** U-3: varslene om vederlagsjustering, også de gitt i et krav (`varsleneIVederlaget`). */
export const varsellinjeneIVederlaget = (u: Utledning, alle: readonly Brevet[]) =>
  linjene(varsleneIVederlaget(u), alle);

/**
 * U-8: varselet om fristforlengelse, sendt, lagt til eller gitt med kravet. Kravet står bare når
 * det er varselet etter punkt 33.4 (`varseletFoerBrevet`, VS-U20).
 */
export function varsellinjeneIFristen(u: Utledning, alle: readonly Brevet[]): Varsellinje[] {
  const saken = slikDenVises(u);
  const egne = varsleneISporet(u, 'frist').map(
    (v): Varselet => ({
      ...v,
      gitt: v.oppgitt ? 'lagt_til' : 'sendt',
      sendt: datoEtterRettingene(u.rettinger, v.id, v.sendt),
    })
  );
  const k = kravet(saken.spor.frist, varseletFoerBrevet(sakenNaa(saken), '33.4'));
  const iKravet: Varselet[] = k
    ? [
        {
          id: k.id,
          dokument: k.dokument,
          hjemmel: '33.4',
          gitt: 'kravet',
          sendt: datoenSomGjelder(u, k),
        },
      ]
    : [];
  return linjene([...egne, ...iKravet], alle);
}

/**
 * U-9: varselet etter punkt 32.2, lagt til som korrespondanse eller gitt med påberopelsen.
 * Påberopelsen er varselet bare der varslingsplikten gjelder kategorien (GR-U11, GR-U31, svar B
 * 03.12 i #2601). Kategorien er den i påberopelsen som er varselet, fordi bare den første
 * påberopelsen sier at totalentreprenøren varsler etter punkt 32.2 (`kjerne/spor/forhold/tekst.ts`,
 * MM-U50).
 */
export function varsellinjeneIForholdet(
  u: Utledning,
  alle: readonly Brevet[],
  regler: Regelsett = GJELDENDE_REGLER
): Varsellinje[] {
  const saken = slikDenVises(u);
  const s = saken.spor.forhold;
  const id = varseletFoerBrevet(sakenNaa(saken), '32.2');
  const registrert = s.varsler['32.2'];
  const k = kravet(s, id);
  // Som i fristen står varselet lagt til alltid, og påberopelsen når den er varselet.
  const varselet: Varselet[] = [
    ...(registrert
      ? [{ ...registrert, gitt: 'lagt_til' as const, sendt: datoenSomGjelder(u, registrert) }]
      : []),
    ...(k && gjelderVarslingsplikten(k, regler)
      ? [{ ...k, hjemmel: '32.2' as const, gitt: 'kravet' as const, sendt: datoenSomGjelder(u, k) }]
      : []),
  ];
  return linjene(varselet, alle);
}

/** U-9: varslene i alle sporene, med varselet i forholdet først. */
export const varsellinjeneISaken = (u: Utledning, alle: readonly Brevet[], regler?: Regelsett) => [
  ...varsellinjeneIForholdet(u, alle, regler),
  ...varsellinjeneIFristen(u, alle),
  ...varsellinjeneIVederlaget(u, alle),
];

/** En frist i kontrakten i gruppen «Fristene i kontrakten» i tidslinja (BF-20 U-5). */
export interface Fristlinje {
  noekkel: string;
  naar: string;
  hva: string;
  kilde: string;
  krevd: boolean;
}

/**
 * Akseptfristen i byggherrens svar i hvert av sporene, med brevet (HF-U23, U-3 i BF-52). Med flere
 * spor sier linja hvilket krav svaret gjelder (U-9).
 */
export function akseptfristene(
  u: Utledning,
  sporene: readonly Kravspor[],
  alle: readonly Brevet[]
): Fristlinje[] {
  return sporene.flatMap((spor) => {
    const a = akseptfristen(u, spor);
    const b = a && alle.find((x) => x.id === a.brev);
    return a && b
      ? [
          {
            noekkel: `akseptfrist:${spor}`,
            naar: a.dato,
            hva: sporene.length > 1 ? VARSLENE.akseptfristPaaKravet[spor] : VARSLENE.akseptfrist,
            kilde: VARSLENE.akseptfristKilde(b),
            krevd: false,
          },
        ]
      : [];
  });
}

/**
 * Datoene partene har oppgitt i sporene (U-3 og U-9 i BF-52). Datoen et dokument lagt til ble
 * sendt, står ved varselet eller brevet, ikke som egen linje.
 */
export const datoeneITidslinja = (u: Utledning, sporene: readonly Spor[]): OppgittDato[] =>
  oppgitteDatoer(u).filter((d) => d.hva !== 'sendt' && d.spor.some((s) => sporene.includes(s)));
