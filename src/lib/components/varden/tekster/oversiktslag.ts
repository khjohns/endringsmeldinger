import { kroner } from '#kjerne/frosset/tekst.ts';
import { beloep } from '#kjerne/regler/beloep.ts';
import { erBeloepetGodkjentFullt } from '#kjerne/regler/vederlag.ts';
import type { Svarlaget } from '../svarlagene';
import type { Posten } from '../vederlagsoversikt';
import { FRISTEN } from './fristen';
import { VEDERLAGET } from './vederlaget';
import { brevref } from './felles';
import { haerdet, hjemmelsmerke, punkt } from './format';
import { grunntekst, standpunkttekst } from './standpunkt';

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

const saerskilt = 'Særskilt vederlagsjustering';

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
    { standpunkt: s, brev, gjelderIkke }: Svarlaget['standpunkter'][number],
    poster: readonly Posten[]
  ): Standpunktrad | null => {
    const post = poster.find((p) => p.kravpost && 'gjelder' in s && p.kravpost.id === s.gjelder);
    const forPosten =
      post && poster.filter((p) => p.kravpost).length > 1 ? ` for ${post.navn}` : '';
    switch (s.art) {
      case 'rettidighet': {
        const hjemmel = hjemmelsmerke(s.hjemmel);
        const tema =
          s.hjemmel === '33.6.2'
            ? `Svaret på forespørselen etter ${hjemmel}`
            : `Varselet etter ${hjemmel}${forPosten}`;
        return {
          tema: brev ? `${tema}, ${brevref(brev)}` : tema,
          standpunkt: gjelderIkke
            ? 'Innsigelsen gjelder ikke'
            : s.hjemmel === '34.4'
              ? s.iTide
                ? 'Gir opp innsigelsen'
                : 'Ikke gitt eller for sent'
              : s.iTide
                ? 'I tide'
                : 'For sent',
          merknad:
            s.begrenset === undefined
              ? undefined
              : `${saerskilt} begrenset til ${kroner(s.begrenset)}`,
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
              ? OENSKET[s.oensket]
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
        const belopsposten = s.saerskilt ? poster.find((p) => p.post === s.saerskilt) : post;
        if (!belopsposten || s.godkjent === undefined) return null;
        return {
          tema: belopsposten.navn,
          standpunkt: kroner(s.godkjent),
          merknad: delvisGodkjent(belopsposten.krevd, s.godkjent)
            ? `Delvis godkjent av ${kroner(belopsposten.krevd!)}`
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
