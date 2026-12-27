/**
 * TEs krav om justering av vederlaget i Varden (BF-14, økt 3 i #1663): valgene i skjemaet,
 * kommandoen kjernen tar imot (`vederlagsinnhold` i `kjerne/spor/vederlag/format.ts`) og det som
 * mangler før brevet kan vises. Kjernen setter `id` og betegnelsen på en ny kravpost (KA-U53),
 * avgjør om kravet er varselet for en post (VS-U49) og lager brevet.
 */

import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { Krav, Kravpost, Oppgjoersform } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { ValgbartIVederlaget, VarselvalgForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import { lesKroner, visKroner } from '#lib/utils/belop.ts';
import { beloepet, definert } from './kommandoer';
import { kraveneMedTrukne } from '#lib/kjernesak/kravene.ts';
import { KRAVSKJEMA, KUNNSKAPSDATO } from './tekster';
import type { Mangel } from './mangler';
import type { Kravgrunnlag, Utkastpost } from './oppdatertkrav';

/** Kravet selv er varselet, blant varslene totalentreprenøren krysser av (VS-U146 punkt 9). */
export const DETTE_KRAVET = 'kravet';

/** Beløpet, anslaget og overslaget slik totalentreprenøren skrev dem. De leses med `lesKroner` (KA-U72, OV-U106). */
export interface Oppgjoersvalg {
  form: Oppgjoersform | null;
  beloep: string;
  anslag: string;
  overslag: string;
}

/** Én kravpost i skjemaet. */
export interface Kravpostvalg extends Oppgjoersvalg, Utkastpost {
  /** Kravpostens `id` og betegnelse fra en tidligere versjon (KA-U56, KA-U75). */
  id: string | null;
  betegnelse: string | null;
  beskrivelse: string;
  /** Den særskilte vederlagsjusteringen, eller rigg og drift, som ikke har noen oppgjørsform (OV-U152). */
  saerskilt: Kravpost['saerskilt'] | null;
  /** Justerte enhetspriser etter § 34.3.2, for enhetspriser (KA-U68). */
  justert: boolean | null;
  /** VS-U136. */
  enhetspris: string;
  pns: string;
  /** TE trekker posten fra forrige versjon (KA-U56). */
  trukket: boolean;
  /** Varslene som er krysset av etter hver bestemmelse. Uten et valg gjelder `valgteVarsler`. */
  varsler: Partial<Record<VarselvalgForKravposten['hjemmel'], string[]>>;
  /** Når totalentreprenøren ble klar over utgiftene, når kravet er varselet etter § 34.1.3 (VS-U146 punkt 17). */
  klarOver: string;
}

export interface Kravvalg extends Kravgrunnlag {
  poster: Kravpostvalg[];
  /** Postene slik de sto i brevet TE sist åpnet eller sendte. Sendes ikke. */
  iBrevet?: Kravpostvalg[];
  /** Varslene etter § 34.1.2 som er krysset av (`valgteForKravet`). */
  viserTil?: string[];
  /** Forbeholdet i kravet (LV-U74, LV-U95). */
  forbehold: string;
  /** Teller for nøklene til nye poster. */
  nye: number;
}

const tekst = (n: number | undefined) => (n === undefined ? '' : visKroner(n));

/** En ny, tom kravpost. */
export function nyKravpost(v: Kravvalg, saerskilt: Kravpostvalg['saerskilt'] = null): Kravpostvalg {
  v.nye += 1;
  return {
    noekkel: `ny-${v.nye}`,
    id: null,
    betegnelse: null,
    beskrivelse: '',
    saerskilt,
    form: null,
    beloep: '',
    anslag: '',
    overslag: '',
    justert: null,
    enhetspris: '',
    pns: '',
    trukket: false,
    varsler: {},
    klarOver: '',
  };
}

/** Kravposten fra en tidligere versjon slik den sto, så TE kan endre den (KA-U56, KA-U75). */
export const fraKravpost = (p: Kravpost): Kravpostvalg => ({
  noekkel: p.id,
  id: p.id,
  betegnelse: p.betegnelse,
  beskrivelse: p.beskrivelse,
  saerskilt: p.saerskilt ?? null,
  form: p.oppgjoersform ?? null,
  beloep: tekst(p.beloep),
  anslag: tekst(p.anslag),
  overslag: tekst(p.kostnadsoverslag),
  justert: p.oppgjoersform === 'enhetspriser' ? (p.justert ?? false) : null,
  enhetspris: p.enhetspris ?? '',
  pns: p.pns ?? '',
  trukket: false,
  varsler: {},
  klarOver: '',
});

/**
 * Skjemaet når det åpnes: alle kravpostene i gjeldende krav, så ingen post forsvinner av at TE lar den stå
 * (KA-U56, D-4), eller én tom kravpost i det første kravet.
 */
export const startvalg = (u: Utledning): Kravvalg => valgFraKravet(u.spor.vederlag.gjeldendeKrav);

export function valgFraKravet(krav: Krav | null): Kravvalg {
  const v: Kravvalg = {
    bygger: krav?.id ?? null,
    poster: krav ? kravposterI(krav).map(fraKravpost) : [],
    forbehold: '',
    nye: 0,
  };
  if (!krav) v.poster.push(nyKravpost(v));
  return v;
}

/**
 * Kravpostene i tidligere versjoner og i trukne krav som ikke står i gjeldende krav, så TE kan ta dem med igjen
 * med samme betegnelse (KA-U75, VS-U137 punkt 22, D-18). Den siste versjonen posten sto i, gjelder.
 */
export function trukneKravposter(u: Utledning): Kravpost[] {
  const gjeldende = new Set(
    (u.spor.vederlag.gjeldendeKrav ? kravposterI(u.spor.vederlag.gjeldendeKrav) : []).map(
      (p) => p.id
    )
  );
  return sistePerPost(kraveneMedTrukne(u)).filter((p) => !gjeldende.has(p.id));
}

/** Kravpostene i kravversjonene, hver som den sto i den siste versjonen den er med i. */
function sistePerPost(krav: readonly Krav[]): Kravpost[] {
  const sist = new Map<string, Kravpost>();
  for (const k of krav) for (const p of kravposterI(k)) sist.set(p.id, p);
  return [...sist.values()];
}

/** Posten har et krevd beløp: fast sum, eller rigg og drift (OV-U89 punkt 17). */
export const harBeloep = (p: Pick<Kravpostvalg, 'form' | 'saerskilt'>): boolean =>
  p.saerskilt === 'rigg_og_drift' || p.form === 'tilbud';

/** Kravposten slik kjernen trenger den for å si hvilke varsler den bygger på (`varselvalgetForKravposten`). */
export const postenForVarslene = (p: Kravpostvalg) => ({
  oppgjoersform: p.form ?? undefined,
  justert: p.form === 'enhetspriser' ? (p.justert ?? undefined) : undefined,
  saerskilt: p.saerskilt ?? undefined,
});

/**
 * Varslene som er krysset av for posten. Før totalentreprenøren har valgt, er det dem posten bygger på i gjeldende
 * krav. Ellers er kravet selv varselet når kjernen ikke krever et valg.
 */
export function valgteVarsler(p: Kravpostvalg, valget: VarselvalgForKravposten): string[] {
  const valgt = p.varsler[valget.hjemmel];
  if (valgt)
    return valgt.filter(
      (x) => x === DETTE_KRAVET || valget.varslene.some((v) => v.valg.varsel === x)
    );
  const brukt = valget.varslene
    .filter((v) => p.id !== null && v.bruktAv.includes(p.id))
    .map((v) => v.valg.varsel);
  return brukt.length || valget.maaVelges ? brukt : [DETTE_KRAVET];
}

/**
 * Kravet bygger på varselet etter § 34.1.2 uansett: det er sendt i saken som et varsel eller et krav om vederlag, eller
 * totalentreprenøren har vist til det før (VS-U163 punkt 2, VS-U164).
 */
export const byggerKravetPaa = (u: Pick<Utledning, 'bortfall'>, v: ValgbartIVederlaget): boolean =>
  v.bruktAv.length > 0 ||
  ('hendelse' in v.sted &&
    !u.bortfall[v.valg.varsel] &&
    (v.hjemmel === '34.1.2' || (v.art === 'krav' && v.spor === 'vederlag')));

/** Varslene etter § 34.1.2 kravet kan vise til, og dem det bygger på uansett. */
export interface Henvisningsvalg {
  varslene: readonly ValgbartIVederlaget[];
  uansett: readonly string[];
}

/** Varslene etter § 34.1.2 som er krysset av, utenom dem kravet bygger på uansett. */
export function valgteForKravet(v: Kravvalg, { varslene, uansett }: Henvisningsvalg): string[] {
  if (!v.viserTil) return uansett.length ? [] : [DETTE_KRAVET];
  return v.viserTil.filter(
    (x) => x === DETTE_KRAVET || (!uansett.includes(x) && varslene.some((y) => y.valg.varsel === x))
  );
}

/** Henvisningene etter § 34.1.2 i kommandoen. Kjernen regner selv kravet som varselet når det ikke viser til et annet. */
function viserTil(v: Kravvalg, valget: Henvisningsvalg | null) {
  if (!valget) return undefined;
  const valgte = valgteForKravet(v, valget);
  const andre = valget.varslene.filter((x) => valgte.includes(x.valg.varsel)).map((x) => x.valg);
  const kravet = valgte.includes(DETTE_KRAVET) && (andre.length > 0 || valget.uansett.length > 0);
  const ut = [...andre, ...(kravet ? [{ kravet: true as const }] : [])];
  return ut.length ? ut : undefined;
}

/** Postene som er med i kravet, i rekkefølgen i skjemaet. */
export const postene = (v: Kravvalg) => v.poster.filter((p) => !p.trukket);

/** Kravet selv er varselet for utgiftene i posten, så datoen står i kravet. */
export const kanOppgiKlarOver = (
  p: Kravpostvalg,
  valgene: readonly VarselvalgForKravposten[]
): boolean =>
  valgene.some((x) => x.hjemmel === '34.1.3' && valgteVarsler(p, x).includes(DETTE_KRAVET));

function varsleneIKommandoen(p: Kravpostvalg, valgene: readonly VarselvalgForKravposten[]) {
  const ut = valgene.flatMap((x) => {
    const valgte = valgteVarsler(p, x);
    return [
      ...x.varslene
        .filter((v) => valgte.includes(v.valg.varsel))
        .map((v) => ({ hjemmel: x.hjemmel, ...v.valg })),
      ...(valgte.includes(DETTE_KRAVET)
        ? [
            definert({
              hjemmel: x.hjemmel,
              kravet: true as const,
              klar_over_utgiftene: (x.hjemmel === '34.1.3' && p.klarOver) || undefined,
            }),
          ]
        : []),
    ];
  });
  return ut.length ? ut : undefined;
}

/**
 * Kommandoen for kravet. `varslene` er varselvalget for hver post fra kjernen, i rekkefølgen i `postene(v)`, og
 * `henvisningen` det for hele kravet, eller `null` når saken ikke krever varselet etter § 34.1.2.
 */
export function vederlagskravet(
  v: Kravvalg,
  varslene: readonly (readonly VarselvalgForKravposten[])[],
  henvisningen: Henvisningsvalg | null = null
) {
  const kravposter = postene(v).map((p, i) =>
    definert({
      id: p.id ?? undefined,
      beskrivelse: p.beskrivelse.trim(),
      saerskilt: p.saerskilt ?? undefined,
      pns: p.pns.trim() || undefined,
      oppgjoersform: p.saerskilt === 'rigg_og_drift' ? undefined : (p.form ?? undefined),
      beloep: harBeloep(p) ? beloepet(p.beloep) : undefined,
      anslag: p.form === 'enhetspriser' ? beloepet(p.anslag) : undefined,
      kostnadsoverslag: p.form === 'regningsarbeid' ? beloepet(p.overslag) : undefined,
      justert: p.form === 'enhetspriser' ? (p.justert ?? undefined) : undefined,
      enhetspris: p.form === 'enhetspriser' ? p.enhetspris.trim() || undefined : undefined,
      varsler: varsleneIKommandoen(p, varslene[i] ?? []),
    })
  );
  const trekker = v.poster.filter((p) => p.trukket && p.id).map((p) => p.id!);
  const forbehold = v.forbehold.trim();
  return {
    type: 'krav' as const,
    spor: 'vederlag' as const,
    innhold: definert({
      kravposter,
      trekker: trekker.length ? trekker : undefined,
      viser_til: viserTil(v, henvisningen),
    }),
    ...(forbehold ? { forbehold } : {}),
  };
}

/** Oppgjøret i en skisse til kjernen, der beløpet ikke har betydning. */
export const SKISSEBELOEPET = { oppgjoersform: 'tilbud', beloep: 1 } as const;

/** Det som mangler i oppgjørsformen, som feltet og teksten (OV-U106, KA-U72). */
function oppgjoersfeil(p: Kravpostvalg): [string, string | null][] {
  if (harBeloep(p)) return [['beloep', beloepsfeil(p.beloep, true, KRAVSKJEMA.manglerBeloep)]];
  if (p.form === null) return [['form', KRAVSKJEMA.manglerForm]];
  if (p.form === 'enhetspriser')
    return [
      ['justert', p.justert === null ? KRAVSKJEMA.manglerJustert : null],
      // VS-U136: påkrevd bare for justerte enhetspriser.
      ['enhetspris', p.justert && !p.enhetspris.trim() ? KRAVSKJEMA.manglerEnhetspris : null],
      ['anslag', beloepsfeil(p.anslag, false, '')],
    ];
  return [['overslag', beloepsfeil(p.overslag, false, '')]];
}

/** Feilen i et beløpsfelt, eller `null`. `paakrevd` sier om feltet må fylles ut. */
function beloepsfeil(t: string, paakrevd: boolean, mangler: string): string | null {
  const lest = lesKroner(t);
  if ('feil' in lest) return lest.feil;
  if (lest.verdi === undefined) return paakrevd ? mangler : null;
  return lest.verdi > 0 ? null : KRAVSKJEMA.merEnnNull;
}

/**
 * Det som hindrer brevet, med skjemaets ord og ID-en til feltet etter `prefiks`. Kjernen avviser
 * det samme med feltkoder (D-1, D-19, «Ugyldig valg» i BF-14). `sendes` er datoen brevet sendes, og
 * totalentreprenøren kan ikke bli klar over utgiftene etter den (VS-U146 punkt 17).
 */
export function manglerIKravet(
  v: Kravvalg,
  varslene: readonly (readonly VarselvalgForKravposten[])[],
  prefiks: string,
  navnet: (p: Kravpostvalg) => string,
  sendes: string,
  henvisningen: Henvisningsvalg | null = null
): Mangel[] {
  const med = postene(v);
  if (!med.length) {
    const t = v.poster.length ? KRAVSKJEMA.alleTrekkes : KRAVSKJEMA.ingenPoster;
    return [{ felt: `${prefiks}-legg-til`, post: null, tekst: t, ved: t }];
  }
  const kravet =
    henvisningen && !henvisningen.uansett.length && !valgteForKravet(v, henvisningen).length
      ? [
          {
            felt: `${prefiks}-varsel-34.1.2`,
            post: null,
            tekst: KRAVSKJEMA.manglerVarselet('34.1.2'),
            ved: KRAVSKJEMA.manglerVarselet('34.1.2'),
          },
        ]
      : [];
  const iPostene = med.flatMap((p, i) => {
    const valgene = varslene[i] ?? [];
    const feil: [string, string | null][] = [
      ['beskrivelse', p.beskrivelse.trim() ? null : KRAVSKJEMA.manglerBeskrivelse],
      ...oppgjoersfeil(p),
    ];
    const ut = feil.map(([felt, t]) => ({ felt: `${felt}-${p.noekkel}`, t }));
    for (const x of valgene)
      if (!valgteVarsler(p, x).length)
        ut.push({
          felt: `varsel-${p.noekkel}-${x.hjemmel}`,
          t: KRAVSKJEMA.manglerVarselet(x.hjemmel),
        });
    if (p.klarOver > sendes && kanOppgiKlarOver(p, valgene))
      ut.push({
        felt: `klar-over-${p.noekkel}`,
        t: KUNNSKAPSDATO.etterBrevet(p.klarOver, sendes),
      });
    return ut.flatMap(({ felt, t }) =>
      t
        ? [
            {
              felt: `${prefiks}-${felt}`,
              post: p.noekkel,
              tekst: KRAVSKJEMA.iPosten(navnet(p), t),
              ved: t,
            },
          ]
        : []
    );
  });
  return [...iPostene, ...kravet];
}

/** Det faste beløpet og anslaget eller overslaget i posten, i øre, så summen ikke får avrundingsfeil. */
function iOere(p: Kravpostvalg): { faste: number; anslag: number } {
  const oere = (t: string) => Math.round((beloepet(t) ?? 0) * 100);
  if (harBeloep(p)) return { faste: oere(p.beloep), anslag: 0 };
  if (p.form === 'enhetspriser') return { faste: 0, anslag: oere(p.anslag) };
  if (p.form === 'regningsarbeid') return { faste: 0, anslag: oere(p.overslag) };
  return { faste: 0, anslag: 0 };
}

/** Det TE krever: summen av de faste beløpene og av anslagene og overslagene, som ikke er krevd. */
export function summene(v: Kravvalg): { faste: number; anslag: number } {
  const sum = (hva: 'faste' | 'anslag') => postene(v).reduce((n, p) => n + iOere(p)[hva], 0) / 100;
  return { faste: sum('faste'), anslag: sum('anslag') };
}

/** Fordelingen på PNS, med de faste beløpene og anslagene per kode (U-3 i BF-14). */
export function fordelingenPaaPns(v: Kravvalg): { pns: string; faste: number; anslag: number }[] {
  const per = new Map<string, { faste: number; anslag: number }>();
  for (const p of postene(v)) {
    const pns = p.pns.trim();
    if (!pns) continue;
    const r = per.get(pns) ?? { faste: 0, anslag: 0 };
    const s = iOere(p);
    per.set(pns, { faste: r.faste + s.faste, anslag: r.anslag + s.anslag });
  }
  return [...per]
    .sort(([a], [b]) => a.localeCompare(b, 'nb', { numeric: true }))
    .map(([pns, r]) => ({ pns, faste: r.faste / 100, anslag: r.anslag / 100 }));
}

/** Grensen for veiledningen om fordeling på PNS ved fakturering (Del II punkt 184, U-3 i BF-14). */
export const PNS_GRENSE = 300_000;
