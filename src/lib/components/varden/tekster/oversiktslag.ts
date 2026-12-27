import { stor } from '#kjerne/frosset/brevdeler.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import type { MenerOmVarselet, Standpunkt } from '#kjerne/typer.ts';
import { beloep } from '#kjerne/regler/beloep.ts';
import { erBeloepetGodkjentFullt } from '#kjerne/regler/vederlag.ts';
import type { Svarlaget } from '../svarlagene';
import type { Posten } from '../vederlagsoversikt';
import { FRISTEN } from './fristen';
import { VEDERLAGET } from './vederlaget';
import { brevref } from './felles';
import { dato, haerdet, hjemmelsmerke, medSkille, oppramset, punkt } from './format';
import { grunntekst, standpunkttekst } from './standpunkt';
import { FEILET_VED_VARSELET } from './svaret';

interface Standpunktrad {
  tema: string;
  standpunkt: string;
  merknad?: string;
  vilkaar?: string;
}

/** Kortformen i BF-44 U-2 og BF-45 U-3, med brevets ord for en grunn fra forholdet. */
export function lagoverskrift({ vilkaar, heller }: Pick<Svarlaget, 'vilkaar' | 'heller'>): string {
  if (!vilkaar.length) return 'Byggherrens standpunkt';
  if (vilkaar.some((i) => i.art === 'beregningsregel'))
    return VEDERLAGET.lagetVilkaar(vilkaar, heller);
  return FRISTEN.radnavn(vilkaar, heller, true);
}

/** Det byggherren mener om varselet, i kortform (VS-U146 punkt 12 og 14). */
const OM_VARSELET: Record<MenerOmVarselet, string> = {
  for_sent: 'For sent',
  mangler: stor(FEILET_VED_VARSELET.mangler),
  for_sent_og_mangler: stor(FEILET_VED_VARSELET.for_sent_og_mangler),
};

/**
 * Varslene innsigelsen gjelder, når den ikke gjelder alle kravposten bygger på etter bestemmelsen
 * (VS-U146 punkt 15).
 */
function bareNoenAvVarslene(
  s: Extract<Standpunkt, { art: 'rettidighet' }>,
  post: Posten | undefined
): string | undefined {
  const varslene = (post?.kravpost.varsler ?? []).filter((v) => v.hjemmel === s.hjemmel);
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

/** Resultatet for posten, ikke for svaret samlet, som i brevet (kjerne/spor/vederlag/tekst.ts). */
function delvisGodkjent(krevd: number | null, godkjent: Parameters<typeof beloep>[0]): boolean {
  const k = krevd === null ? null : beloep(krevd);
  const g = beloep(godkjent);
  return k !== null && g !== null && g > 0n && !erBeloepetGodkjentFullt(k, g);
}

/** Oppgjørsformen byggherren mener, når TEs oppgjørsform ikke godtas (oppdragsgiver 03.12, #2584). */
const OENSKET = { enhetspriser: 'Enhetspriser', regningsarbeid: 'Regningsarbeid' } as const;

const standpunktrad = haerdet(
  (
    { standpunkt: s, brev }: Svarlaget['standpunkter'][number],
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
          // Punkt 34.4 har ikke noe lag og kommer ikke hit.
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
        if (!post || s.godkjent === undefined) return null;
        return {
          tema: post.navn,
          standpunkt: kroner(s.godkjent),
          merknad: delvisGodkjent(post.krevd, s.godkjent)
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
          standpunkt: s.iTide ? 'I tide' : 'For sent',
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

export function standpunktlisten(lag: Svarlaget, poster: readonly Posten[]): Standpunktrad[] {
  return [
    ...lag.grunner.map(({ grunn, brev }) => ({
      tema: `Forholdet, ${brevref(brev)}`,
      standpunkt: grunn === 'avslaatt' ? 'Avslått' : 'Varselet for sent',
      merknad: grunn === 'prekludert' ? grunntekst(grunn, false, brev) : undefined,
    })),
    ...lag.standpunkter.flatMap((s) => {
      const rad = standpunktrad(s, poster);
      if (!rad) return [];
      return [
        {
          ...rad,
          vilkaar: s.vilkaar
            ? VEDERLAGET.lagetVilkaar(s.vilkaar.vilkaar, s.vilkaar.heller)
            : undefined,
        },
      ];
    }),
  ];
}
