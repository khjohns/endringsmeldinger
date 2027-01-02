import { kroner } from '#kjerne/innganger/blankett.ts';
import type { MenerOmVarselet, Standpunkt } from '#kjerne/typer.ts';
import type { Varselstandpunktet } from '../innsigelser';
import type { Brevref } from '../lesing';
import type { Standpunktliste, Vilkaaret } from '../svarvilkaar';
import type { Posten } from '../vederlagsoversikt';
import { VEDERLAGET } from './vederlaget';
import { brevref } from './felles';
import { dato, haerdet, hjemmelsmerke, medSkille, oppramset, punkt } from './format';
import { grunntekst, standpunkttekst } from './standpunkt';

interface Standpunktrad {
  tema: string;
  standpunkt: string;
  merknad?: string;
  vilkaar?: string;
  /** Varselet standpunktet gjelder, som de tidligere svarene står ved. */
  varselet?: Varselstandpunktet;
}

export const BYGGHERRENS_STANDPUNKT = 'Byggherrens standpunkt';
/** Svaret før endringsordren, som er byggherrens svar nå (EO-U80, #3720). */
export const tidligereSvarI = (svar: Brevref) => `Tidligere svar i ${brevref(svar)}`;
/**
 * Kolonnen med det godkjente i et tidligere svar: «Godkjent i brev 4» (#3728). En kolonne som heter
 * etter et vilkår, står slik brevet har den.
 */
export const kolonnenITidligereSvar = (kolonne: string, svar: Brevref) =>
  kolonne.startsWith('Godkjent') ? `${kolonne} i ${brevref(svar)}` : kolonne;

/** Kortformen i BF-44 U-2 og BF-45 U-3, med brevets ord for en grunn fra forholdet. */
export function standpunktoverskrift({ vilkaar, heller }: Vilkaaret): string {
  if (!vilkaar.length) return BYGGHERRENS_STANDPUNKT;
  if (vilkaar.length === 1 && !heller) return VEDERLAGET.vilkaarVedSummen(vilkaar);
  return VEDERLAGET.lagetVilkaar(vilkaar, heller);
}

/** Det byggherren mener om varselet, i kortform (VS-U146 punkt 12 og 14). */
export const OM_VARSELET: Record<MenerOmVarselet, string> = {
  for_sent: 'For sent',
  mangler: 'Mangler',
  for_sent_og_mangler: 'Mangler og uansett kom for sent',
};

/**
 * Varslene innsigelsen gjelder, når den ikke gjelder alle kravposten bygger på etter bestemmelsen
 * (VS-U146 punkt 15).
 */
function bareNoenAvVarslene(
  s: Extract<Standpunkt, { art: 'rettidighet' }>,
  post: Posten | undefined
): string | undefined {
  const varslene = (post?.besvart?.post.varsler ?? []).filter((v) => v.hjemmel === s.hjemmel);
  const mot = varslene.filter((v) => s.motVarslene?.includes(v.id));
  if (!s.motVarslene || mot.length === varslene.length) return undefined;
  return `Innsigelsen gjelder bare ${oppramset(
    mot.map((v) =>
      v.gjelder === undefined
        ? `varselet sendt ${dato(v.henvisning.dato)}`
        : `varselet om «${v.gjelder}»`
    )
  )}`;
}

/** Oppgjørsformen byggherren mener, når TEs oppgjørsform ikke godtas (oppdragsgiver 03.12, #2584). */
const OENSKET = { enhetspriser: 'Enhetspriser', regningsarbeid: 'Regningsarbeid' } as const;

const standpunktrad = haerdet(
  (
    { standpunkt: s, brev }: Standpunktliste['standpunkter'][number],
    poster: readonly Posten[]
  ): Standpunktrad | null => {
    const post = poster.find((p) => 'gjelder' in s && p.kravpost.id === s.gjelder);
    const forPosten = post && poster.length > 1 ? ` for ${post.navn}` : '';
    switch (s.art) {
      case 'rettidighet': {
        const hjemmel = hjemmelsmerke(s.hjemmel);
        const utenInnsigelsen = poster.filter((p) => p.utenHovedinnsigelsen);
        const tema =
          s.hjemmel === '33.6.2'
            ? `Svaret på forespørselen etter ${hjemmel}`
            : `Varselet etter ${hjemmel}${forPosten}`;
        return {
          tema: brev ? `${tema}, ${brevref(brev)}` : tema,
          standpunkt: s.iTide ? 'Ingen innsigelse' : OM_VARSELET[s.mener ?? 'for_sent'],
          merknad:
            medSkille(
              bareNoenAvVarslene(s, post) ?? null,
              s.hjemmel === '34.1.2' && utenInnsigelsen.length
                ? `Innsigelsen gjelder ikke ${oppramset(utenInnsigelsen.map((p) => p.post))}`
                : null,
              s.begrenset === undefined ? null : `Begrenset til ${kroner(s.begrenset)}`
            ) || undefined,
        };
      }
      case 'oppgjoersform':
        if (post?.oppgjoersform === 'regningsarbeid' && s.aksepterer) return null;
        return {
          tema: `Oppgjørsform${forPosten}`,
          standpunkt: s.aksepterer
            ? s.hjemmel === '34.2.2'
              ? 'Godkjent'
              : 'Godtatt'
            : s.oensket
              ? s.oensketJustert
                ? 'Justerte enhetspriser'
                : OENSKET[s.oensket]
              : s.hjemmel === '34.2.2'
                ? 'Ikke godkjent'
                : 'Ikke godtatt',
          merknad: s.kreverTilbud
            ? standpunkttekst(s, false, undefined, forPosten ? post?.navn : undefined)
            : undefined,
        };
      case 'justering':
        return {
          tema: `Justeringen av enhetsprisene${forPosten} (${hjemmelsmerke(s.hjemmel)})`,
          standpunkt: s.godtar ? 'Godtatt' : 'Bestridt',
        };
      case 'beloep': {
        if (!post || post.godkjent === null) return null;
        return {
          tema: post.navn,
          standpunkt: kroner(post.godkjent),
          merknad:
            post.beloepsresultat === 'delvis_godkjent'
              ? `Delvis godkjent av ${kroner(post.krevd!)}`
              : undefined,
        };
      }
      case 'hindring':
        return {
          tema: 'Hindringen',
          standpunkt: s.oppfylt ? 'Lagt til grunn' : 'Ikke lagt til grunn',
          merknad: s.oppfylt
            ? 'Fremdriften er hindret, og hindringen skyldes forholdet'
            : 'Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet',
        };
      case 'spesifisering':
        return {
          tema: `Spesifiseringen av kravet (${hjemmelsmerke(s.hjemmel)})`,
          standpunkt: s.iTide ? 'Ingen innsigelse' : 'For sent',
        };
      case 'ikke_svar':
        return {
          tema: 'Svaret på forespørselen',
          standpunkt: 'Bestridt',
          merknad: `Byggherren gjør gjeldende at begrunnelsen ikke er et svar etter ${punkt(s.hjemmel)} annet ledd`,
        };
      case 'forhold':
      case 'dager':
        return null;
    }
  }
);

function varselstandpunktet(
  s: Standpunkt,
  poster: readonly Posten[]
): Varselstandpunktet | undefined {
  if (s.art !== 'rettidighet' && s.art !== 'spesifisering' && s.art !== 'ikke_svar')
    return undefined;
  const post = poster.find((p) => p.kravpost.id === s.gjelder)?.kravpost.betegnelse;
  return { hjemmel: s.hjemmel, ...(post === undefined ? {} : { post }) };
}

export function standpunktlisten(
  liste: Standpunktliste,
  poster: readonly Posten[]
): Standpunktrad[] {
  return [
    ...liste.grunner.map(({ grunn, brev }) => ({
      tema: `Forholdet, ${brevref(brev)}`,
      standpunkt: grunn === 'avslaatt' ? 'Avslått' : 'Innsigelse mot varselet',
      merknad: grunn === 'prekludert' ? grunntekst(grunn, false, brev) : undefined,
    })),
    ...liste.standpunkter.flatMap((s) => {
      const rad = standpunktrad(s, poster);
      if (!rad) return [];
      return [
        {
          ...rad,
          varselet: varselstandpunktet(s.standpunkt, poster),
          vilkaar: s.vilkaar
            ? VEDERLAGET.lagetVilkaar(s.vilkaar.vilkaar, s.vilkaar.heller)
            : undefined,
        },
      ];
    }),
  ];
}
