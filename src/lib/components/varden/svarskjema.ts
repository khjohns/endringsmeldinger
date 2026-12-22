import type { Innsigelsen } from './svarlagene';

/**
 * Det svarskjemaene for forholdet, vederlaget og fristen deler (#1925, #2009): punktene som får en begrunnelse,
 * det som mangler, brevet svaret gjelder, og tekstene i skallet. Spørsmålene er sporets egne.
 */

import { medHardeMellomrom, punkteneMedBegrunnelse } from '#kjerne/frosset/tekst.ts';
import type { Tema } from '#kjerne/frosset/brevdeler.ts';
import type { Avsnitt, Spor } from '#kjerne/typer.ts';
import type { Enkeltvarselhjemmel, Utledning } from '#kjerne/utledning/typer.ts';
import {
  medRettingenePaaDagen,
  varseletFoerBrevet,
  type SakenPaaDagen,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { brevet, rettetDato, utenNummeret, type Brevet } from './lesing';
import type { Mangel } from './mangler';
import { SKJEMA } from './tekster';

/**
 * Feltene som mangler et svar, med starten `prefiks` på ID-en. `tekst` er `null` for et felt som
 * er besvart.
 */
export const manglene = (
  prefiks: string,
  felt: readonly { felt: string; post: string | null; tekst: string | null }[]
): Mangel[] =>
  felt.flatMap((m) => (m.tekst ? [{ ...m, felt: `${prefiks}-${m.felt}`, tekst: m.tekst }] : []));

/**
 * Om kjernen sier at spørsmålet er påkrevd og ubesvart i utkastet (`ubesvart` i `Utkastlag`,
 * #2025), for hele kravet eller for posten eller fristen `gjelder`. `false` uten lag.
 */
export const ubesvart = <S extends string>(
  lag: { ubesvart: readonly { spoersmaal: S; gjelder?: string }[] } | null,
  spoersmaal: S,
  gjelder?: string
): boolean =>
  lag?.ubesvart.some((x) => x.spoersmaal === spoersmaal && x.gjelder === gjelder) ?? false;

/**
 * Om kjernen avviser svaret på spørsmålet i utkastet (`ugyldig` i `Utkastlag`), for hele kravet
 * eller for posten eller fristen `gjelder`. `false` uten lag.
 */
export const ugyldig = <S extends string>(
  lag: { ugyldig: readonly { spoersmaal: S; gjelder?: string }[] } | null,
  spoersmaal: S,
  gjelder?: string
): boolean =>
  lag?.ugyldig.some((x) => x.spoersmaal === spoersmaal && x.gjelder === gjelder) ?? false;

/**
 * Om kjernen stiller spørsmålet i utkastet, besvart eller ikke (`stilt` i `Utkastlag`, #2156, #2279),
 * for hele kravet eller for posten eller fristen `gjelder`. `true` uten lag, så spørsmålet står til kjernen har
 * svart.
 */
export const stilt = <S extends string>(
  lag: { stilt: readonly { spoersmaal: S; gjelder?: string }[] } | null,
  spoersmaal: S,
  gjelder?: string
): boolean => lag?.stilt.some((x) => x.spoersmaal === spoersmaal && x.gjelder === gjelder) ?? true;

/**
 * Om kjernen sier at spørsmålet er valgfri (`valgfri` i svaret på et varsel, #2821): stilt, men
 * ikke påkrevd. `false` uten lag.
 */
export const valgfri = <S extends string>(
  lag: { valgfri?: readonly { spoersmaal: S; gjelder?: string }[] } | null,
  spoersmaal: S,
  gjelder?: string
): boolean =>
  lag?.valgfri?.some((x) => x.spoersmaal === spoersmaal && x.gjelder === gjelder) ?? false;

/**
 * Om et svar i utkastet er forutsetning for et standpunkt i et senere lag (`forutsetninger` i
 * `Utkastlag`), så svarene under er subsidiære (#3024). `blant` avgrenser til standpunktene om én
 * kravpost. `false` uten lag.
 */
export const rammerSvarUnder = <S extends { forutsetninger: readonly unknown[] }>(
  lag: { standpunkter: readonly S[] } | null,
  er: (f: S['forutsetninger'][number]) => boolean,
  blant: (s: S) => boolean = () => true
): boolean => lag?.standpunkter.some((s) => blant(s) && s.forutsetninger.some(er)) ?? false;

/** Forutsetningen er innsigelsen `innsigelse` (`forutsetninger` i `Utkastlag`). */
export const erInnsigelsen =
  (innsigelse: string) =>
  (f: object): boolean =>
    'innsigelse' in f && f.innsigelse === innsigelse;

/**
 * Om innsigelsen mot varselet etter `hjemmel` står i en av listene over spørsmålene under, så
 * svarene under er subsidiære (#3024). Listene er det `Gjelderhvis.svelte` viser.
 */
export const varseletRammer = (
  lister: readonly (readonly Innsigelsen[])[],
  hjemmel: string
): boolean => lister.some((l) => l.some((i) => i.art === 'varsel' && i.hjemmel === hjemmel));

/**
 * Om standpunktet om rettidighet etter `punkt`, en hjemmel eller «spesifisering», i utkastet ikke
 * står i brevet (`iBrevet` i `Utkastlag`, VS-U108). Punktet har da ikke noe felt for begrunnelsen (#2736). `false` uten lag.
 */
export const utenforBrevet = (
  lag: { standpunkter: readonly { art: string; hjemmel?: string; iBrevet: boolean }[] } | null,
  punkt: string
): boolean =>
  lag?.standpunkter.some(
    (s) =>
      !s.iBrevet &&
      (s.art === 'rettidighet' ? s.hjemmel === punkt : s.art === 'spesifisering' && s.art === punkt)
  ) ?? false;

/** Lista over postene, så oppsummeringen kan åpne posten et felt står i (`Postliste`). */
export interface Postvelger {
  erAapen(id: string): boolean;
  aapne(id: string, fokus?: string): Promise<void>;
  velg(id: string): void;
}

/** Et punkt i brevet som får et felt for begrunnelsen, med navnet feltet har. */
export interface Begrunnelsespunkt {
  punkt: string;
  navn: string;
}

/** Et felt under et punkt i skjemaet. Navnet kommer fra temaet i brevteksten. */
export interface BegrunnelseISkjemaet extends Begrunnelsespunkt {
  besvart: boolean;
}

/** En linje i et punkt i panelet, med laget og vilkåret når svaret har flere lag. */
export interface Skjemalinje {
  tekst: string;
  lag: string | null;
  vilkaar?: Innsigelsen[];
  heller?: boolean;
}

/** Et punkt i panelet med svaret eller statusen slik den står i skjemaet. */
export interface Skjemapunkt {
  punkt: string;
  navn: string;
  /** Det som står etter overskriften i brevet, som kravposten «P1» (KA-U53). */
  tillegg?: string;
  linjer?: readonly Skjemalinje[];
  aktiv?: boolean;
  /** ID-en til avsnittet i skjemaet punktet i panelet lenker til. Uten den står punktet uten lenke. */
  anker?: string;
}

/**
 * Brevets punkter i brevets rekkefølge, med brevets egne nummer og ordlyd der punktet har
 * overskrift. Med flere kravposter har bare den første posten overskriften (KA-U53), og de
 * andre står under den uten. I en blankett gjelder overskriften hele delen, så punktene har den
 * bare når delen har ett punkt.
 */
export const punktoverskriftene = (avsnitt: readonly Avsnitt[] = []) => {
  const punktene = new Map<string, string | undefined>();
  avsnitt.forEach((a, i) => {
    if (!a.punkt || punktene.get(a.punkt)) return;
    const neste = avsnitt[i + 1];
    const blankett = a.oppbygning?.art === 'blankett';
    const felles = blankett && neste && !neste.overskrift && neste.punkt !== a.punkt;
    punktene.set(a.punkt, (!felles && a.overskrift) || undefined);
    // Fristene og kravpostene i en tabell er egne punkter i skjemaet.
    for (const { punkt } of blankett ? punkteneMedBegrunnelse([a]) : [])
      if (!punktene.has(punkt)) punktene.set(punkt, undefined);
  });
  return punktene;
};

/**
 * Overskriftene uten brevets nummer, til seksjonene og panelet i svarskjemaet: numrene står i
 * brevet og brevkontrollen (svar A i #2719).
 */
export const utenNumrene = (
  overskrifter: ReadonlyMap<string, string | undefined>
): Map<string, string | undefined> =>
  new Map([...overskrifter].map(([punkt, o]) => [punkt, o && utenNummeret(o)]));

/** Punktene i brevet i rekkefølge, uten brevets navn på dem. */
export const utenNavn = (
  overskrifter: ReadonlyMap<string, string | undefined>
): Map<string, string | undefined> =>
  new Map([...overskrifter.keys()].map((punkt) => [punkt, undefined]));

/**
 * Punktene i panelet i brevets rekkefølge. Et punkt med overskrift i brevet har brevets navn,
 * og står også før skjemaet har svaret. Punktene brevet ikke har, står sist.
 */
export function panelpunktene(
  punkter: readonly Skjemapunkt[],
  overskrifter: ReadonlyMap<string, string | undefined>
): Skjemapunkt[] {
  return [
    ...[...overskrifter].flatMap(([punkt, navn]) => {
      const p = punkter.find((q) => q.punkt === punkt);
      if (navn) return [{ ...p, punkt, navn: p?.tillegg ? `${navn} · ${p.tillegg}` : navn }];
      return p ? [p] : [];
    }),
    ...punkter.filter((p) => !overskrifter.has(p.punkt)),
  ];
}

/** #2359: før brevet kan lages, står punktet med ordene brevet gir det (temaet i kjernen), uten nummer. */
export const temanavn = (temaene: readonly Tema[], punkt: string): string =>
  medHardeMellomrom(temaene.find((t) => t.punkt === punkt)?.overskrift ?? punkt);

/** Svarene på et varsel der kravet tapes, med virkningen i nei-svaret (#3016, #3018). */
export const SVAR_OM_VARSELET: { verdi: boolean; tekst: string }[] = [
  { verdi: true, tekst: SKJEMA.ja },
  { verdi: false, tekst: SKJEMA.neiKravetTapt },
];

/**
 * Henvisningen til NS 8407 står dempet ved overskriften, ikke i den (#3016, OV-U75), også i
 * panelet, der kravposten kan stå etter henvisningen («… (punkt 34.1.2) · P2» og
 * «… (punkt 34.4): Regningsarbeid …», #3021).
 */
export const medHenvisningen = (tittel: string) => {
  const m = tittel.match(/^(.*?)\s*\(punkt\s+([^)]+)\)((?: · |: ).*)?$/u);
  return m ? { tittel: m[1] + (m[3] ?? ''), hjemmel: [m[2]] } : { tittel, hjemmel: undefined };
};

export const begrunnelserForTemaene = (
  temaene: readonly Tema[],
  besvart: (punkt: string) => boolean
): BegrunnelseISkjemaet[] =>
  temaene.flatMap(({ punkt, overskrift }) =>
    overskrift === null ? [] : [{ punkt, navn: overskrift, besvart: besvart(punkt) }]
  );

/**
 * LV-U71: ett felt for begrunnelsen per punkt i brevet, i brevets rekkefølge, lest av brevet
 * kjernen lager uten begrunnelsene, så et felt aldri gjelder et punkt brevet ikke har. KA-U53:
 * med flere kravposter sier feltet hvilken kravpost det gjelder.
 */
export const begrunnelsespunktene = (avsnitt: readonly Avsnitt[]): Begrunnelsespunkt[] =>
  punkteneMedBegrunnelse(avsnitt).map((p) => ({
    punkt: p.punkt,
    navn: p.overskrift ? utenNummeret(p.overskrift) : p.foerstIPunktet,
  }));

/** Brevet med gjeldende krav i sporet, som svaret gjelder. */
export const kravbrevetI = (u: Utledning, spor: Spor): Brevet =>
  brevet(u, u.spor[spor].gjeldendeKrav!.dokument)!;

/**
 * Datoen kravet ble sendt: for registrert korrespondanse datoen TE oppgir, ikke når brevet ble
 * registrert (LV-U45, OV-U85, #1596). `null` når TE ikke har oppgitt den.
 */
export const kravetSendt = (b: Brevet): string | null =>
  b.sendt ?? (b.art === 'registrert' ? null : b.registrert);

/**
 * Datoene som er rettet for kravet og for varselet etter `hjemmel`, slik svaret leser dem på
 * `paaDagen`. Er varselet kravet selv, er det ikke med en gang til (U-6 i BF-50, MM-U63).
 * `egetVarsel` er varselet når det ikke er kravet, også uten en rettet dato.
 */
export function rettedeDatoer(
  paaDagen: SakenPaaDagen,
  kravId: string | undefined,
  hjemmel: Enkeltvarselhjemmel
) {
  const medDatoene = medRettingenePaaDagen(paaDagen);
  const krav = kravId ? rettetDato(medDatoene, kravId) : null;
  const varselet = varseletFoerBrevet(paaDagen, hjemmel);
  const egetVarsel = varselet !== kravId ? varselet : undefined;
  const varsel = egetVarsel ? rettetDato(medDatoene, egetVarsel) : null;
  return { krav, varsel, egetVarsel };
}
