/**
 * TEs krav om justering av vederlaget i Varden (BF-14, økt 3 i #1663): valgene i skjemaet,
 * kommandoen kjernen tar imot (`vederlagsinnhold` i `kjerne/spor/vederlag/format.ts`) og det som
 * mangler før brevet kan vises. Kjernen setter `id` og betegnelsen på en ny kravpost (KA-U53),
 * avgjør om kravet er varselet for en post (VS-U49) og lager brevet.
 */

import { innholdIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { Krav, Kravpost, Oppgjoersform } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { type Varselet, varseletKanOppgis } from '#lib/kjernesak/vederlagskrav.ts';
import { lesKroner, visKroner } from '#lib/utils/belop.ts';
import { vedleggskart } from './nysak';
import { beloepet, definert } from './kommandoer';
import {
  korrespondansefeilene,
  korrespondansenoekkel,
  kanRegistreres,
  registreringen,
  tomKorrespondanse,
  type Korrespondansevalg,
} from './korrespondansen';
import { kraveneMedTrukne, utgangspunktet, type Eldrekrav } from '#lib/kjernesak/eldrekrav.ts';
import { KRAVSKJEMA, KUNNSKAPSDATO } from './tekster';
import type { Mangel } from './mangler';
import type { Kravgrunnlag } from './oppdatertkrav';

/**
 * Det TE oppgir om varselet for en kravpost som kravet ellers er varselet for (VS-U50, D-19):
 * `kravet` er normalsvaret, `saken` et varsel i saken etter samme bestemmelse, `dokument` et
 * dokument sendt utenfor løsningen som legges til i saken (VS-U51, VS-U53), og `samme` det samme
 * dokumentet som for kravposten `som` (VS-U52, oppdragsgiver 11.11). `ingen` er «Ingen av dem.
 * Dette kravet er varselet» når skjemaet spør hvilket av varslene uten kravpost posten gjelder
 * (U-7 i BF-37, VS-U87 punkt 23).
 */
export interface Varselvalg extends Korrespondansevalg {
  art: 'kravet' | 'saken' | 'dokument' | 'samme' | 'ingen';
  varsel: string | null;
  som: string | null;
}

/**
 * Oppgjørsformen i en kravpost eller den særskilte vederlagsjusteringen, med beløpet, anslaget og
 * overslaget som TE skrev dem. Beløpene leses med `lesKroner` (KA-U72, OV-U106).
 */
export interface Oppgjoersvalg {
  form: Oppgjoersform | null;
  beloep: string;
  anslag: string;
  overslag: string;
}

/** Én kravpost i skjemaet. */
export interface Kravpostvalg extends Oppgjoersvalg {
  /** Nøkkelen i skjemaet: `id` for en post fra forrige versjon, ellers `ny-<n>`. */
  noekkel: string;
  /** Kravpostens `id` og betegnelse fra en tidligere versjon (KA-U56, KA-U75). */
  id: string | null;
  betegnelse: string | null;
  beskrivelse: string;
  /** Justerte enhetspriser etter § 34.3.2, for enhetspriser (KA-U68). */
  justert: boolean | null;
  pns: string;
  /** TE trekker posten fra forrige versjon (KA-U56). */
  trukket: boolean;
  varsel: Varselvalg;
}

/** Varslene i kravet som ikke hører til en kravpost: hele kravet og den særskilte posten. */
export type Kravetsvarsel = '34.1.2' | '34.1.3';
export const KRAVETS_VARSLER = ['34.1.2', '34.1.3'] as const satisfies readonly Kravetsvarsel[];

/** Et varsel gitt før, som følger kravet i kommandoen (`varsler` i kjernen). */
export interface VarseletFoerKravet {
  hjemmel: Kravetsvarsel;
  klar_over_utgiftene?: string;
  dokument: ReturnType<typeof registreringen>;
}

/** Det siste valget på raden, og dokumentet TE sist fylte ut der. */
interface Beholdtvarsel {
  valg: Varselvalg;
  dokument: Varselvalg | null;
}

export interface Kravvalg extends Kravgrunnlag {
  poster: Kravpostvalg[];
  /** Varslene etter punkt 34.1.2 og 34.1.3 gitt før (U-8 i BF-51). */
  varsler?: Partial<Record<Kravetsvarsel, Varselvalg>>;
  /**
   * Det TE fylte ut om et varsel gitt før, når valget er angret eller byttet (U-8 i BF-51).
   * Nøkkelen er kravposten eller bestemmelsen. Kommandoen leser det ikke.
   */
  beholdt?: Record<string, Beholdtvarsel>;
  /** Kravet etter § 34.1.3 annet ledd, eller `null` uten posten. */
  saerskilt: Saerskiltpostvalg | null;
  /** TE trekker den særskilte vederlagsjusteringen fra forrige versjon (KA-U83). */
  trekkerSaerskilt?: boolean;
  /** Forbeholdet i kravet (LV-U74, LV-U95). */
  forbehold: string;
  /** Teller for nøklene til nye poster. */
  nye: number;
}

/**
 * Den særskilte vederlagsjusteringen: én post med én oppgjørsform som en kravpost (OV-U106,
 * OV-U107). `klarOver` er datoen TE ble klar over at utgiftene ville påløpe, når kravet gir
 * varselet (U-1 i BF-48).
 */
export interface Saerskiltpostvalg extends Oppgjoersvalg {
  klarOver?: string;
}

export const tomtOppgjoer = (): Oppgjoersvalg => ({
  form: null,
  beloep: '',
  anslag: '',
  overslag: '',
});

/** Den særskilte posten i `Mangel.post`, ved siden av nøklene til kravpostene. */
export const SAERSKILT = 'saerskilt';

export const tomtVarselvalg = (): Varselvalg => ({
  ...tomKorrespondanse(),
  art: 'kravet',
  varsel: null,
  som: null,
});

const tekst = (n: number | undefined) => (n === undefined ? '' : visKroner(n));

/** En ny, tom kravpost. */
export function nyKravpost(v: Kravvalg): Kravpostvalg {
  v.nye += 1;
  return {
    noekkel: `ny-${v.nye}`,
    id: null,
    betegnelse: null,
    beskrivelse: '',
    ...tomtOppgjoer(),
    justert: null,
    pns: '',
    trukket: false,
    varsel: tomtVarselvalg(),
  };
}

/** Oppgjørsformen og tallene i en post fra en tidligere versjon. */
export const fraOppgjoer = (
  p: Pick<Kravpost, 'oppgjoersform' | 'beloep' | 'anslag' | 'kostnadsoverslag'>
): Oppgjoersvalg => ({
  form: p.oppgjoersform,
  beloep: tekst(p.beloep),
  anslag: tekst(p.anslag),
  overslag: tekst(p.kostnadsoverslag),
});

/** Kravposten fra en tidligere versjon slik den sto, så TE kan endre den (KA-U56, KA-U75). */
export const fraKravpost = (p: Kravpost): Kravpostvalg => ({
  noekkel: p.id,
  id: p.id,
  betegnelse: p.betegnelse,
  beskrivelse: p.beskrivelse,
  ...fraOppgjoer(p),
  justert: p.oppgjoersform === 'enhetspriser' ? (p.justert ?? false) : null,
  pns: p.pns ?? '',
  trukket: false,
  // Varselet en tidligere versjon viste til, står i den versjonen (VS-U54).
  varsel: tomtVarselvalg(),
});

/**
 * Skjemaet når det åpnes: alle kravpostene i gjeldende krav og den særskilte
 * vederlagsjusteringen, så ingen post forsvinner av at TE lar den stå (KA-U56, D-4), eller én
 * tom kravpost i det første kravet. Et krav sendt før det siste i sporet tar utgangspunkt i den
 * siste kravversjonen det prøves mot (OV-U118).
 */
export const startvalg = (u: Utledning, eldre: Eldrekrav | null = null): Kravvalg =>
  valgFraKravet(utgangspunktet(u, 'vederlag', eldre));

export function valgFraKravet(krav: Krav | null): Kravvalg {
  const v: Kravvalg = {
    bygger: krav?.id ?? null,
    poster: [],
    saerskilt: null,
    forbehold: '',
    nye: 0,
  };
  if (!krav) {
    v.poster.push(nyKravpost(v));
    return v;
  }
  v.poster = kravposterI(krav).map(fraKravpost);
  const post = innholdIVederlaget(krav).saerskilt.produktivitet;
  if (post) v.saerskilt = fraOppgjoer(post);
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

/**
 * Kravpostene i sporet en kravpost i et krav sendt før det siste kan være den samme som (OV-U119),
 * som de sto sist, uten postene i utgangspunktet, som skjemaet har eller trekker.
 */
export function kravposteneISporet(eldre: Eldrekrav): Kravpost[] {
  const iUtgangspunktet = new Set(
    (eldre.utgangspunkt ? kravposterI(eldre.utgangspunkt) : []).map((p) => p.id)
  );
  return sistePerPost([...eldre.tidligere, ...eldre.andre]).filter(
    (p) => !iUtgangspunktet.has(p.id)
  );
}

/**
 * Varselvalget som gjelder posten: valget selv, eller valget i posten med samme dokument. Har
 * saken varsler etter samme bestemmelse som ingen kravpost viser til (`vs.velges`), gjelder et av
 * dem eller `ingen`, og et enkelt varsel er forhåndsvalgt (U-7 i BF-37, D-5).
 */
export function gjeldendeVarselvalg(
  v: Kravvalg,
  p: Kravpostvalg,
  vs: Varselet | null = null
): Varselvalg {
  const velges = vs?.art === 'kravet' ? (vs.velges ?? []) : [];
  if (velges.length) {
    if (p.varsel.art === 'ingen') return p.varsel;
    if (p.varsel.art === 'saken' && velges.some((x) => x.id === p.varsel.varsel)) return p.varsel;
    return { ...tomtVarselvalg(), art: 'saken', varsel: velges.length === 1 ? velges[0].id : null };
  }
  if (p.varsel.art === 'ingen') return tomtVarselvalg();
  if (p.varsel.art !== 'samme') return p.varsel;
  return dokumentetFra(v, p.varsel.som);
}

/** Dokumentet en rad som er med i kravet, selv oppgir (VS-U53), eller `null`. */
function egetDokument(v: Kravvalg, rad: string | null): Varselvalg | null {
  const valg =
    postene(v).find((q) => q.noekkel === rad)?.varsel ??
    (rad === '34.1.2' || (rad === '34.1.3' && v.saerskilt) ? v.varsler?.[rad] : undefined);
  return valg?.art === 'dokument' ? valg : null;
}

/** Dokumentet «samme» viser til: det raden oppgir, eller det som er beholdt etter den (U-8 i BF-51). */
const dokumentetFra = (v: Kravvalg, som: string | null): Varselvalg =>
  egetDokument(v, som) ?? (som === null ? null : v.beholdt?.[som]?.dokument) ?? tomtVarselvalg();

/** Valget som gjelder for varselet etter punkt 34.1.2 eller 34.1.3, med «samme» løst opp. */
export function kravetsVarselvalg(v: Kravvalg, hjemmel: Kravetsvarsel): Varselvalg {
  const valg = v.varsler?.[hjemmel];
  if (!valg) return tomtVarselvalg();
  return valg.art === 'samme' ? dokumentetFra(v, valg.som) : valg;
}

/** Valget slik det står på raden, for en kravpost eller et varsel etter punkt 34.1.2 eller 34.1.3. */
export const varselvalgetPaa = (v: Kravvalg, rad: string): Varselvalg | undefined =>
  v.poster.find((p) => p.noekkel === rad)?.varsel ?? v.varsler?.[rad as Kravetsvarsel];

export function settVarselvalget(v: Kravvalg, rad: string, valg: Varselvalg) {
  const p = v.poster.find((q) => q.noekkel === rad);
  if (p) p.varsel = valg;
  else v.varsler = { ...v.varsler, [rad]: valg };
}

/** Beholder dokumentet på en rad som ikke lenger er med, så de andre varslene kan bruke det. */
export function beholdDokumentet(v: Kravvalg, rad: string) {
  const valg = varselvalgetPaa(v, rad);
  if (valg?.art !== 'dokument' || v.beholdt?.[rad]?.dokument === valg) return;
  v.beholdt = { ...v.beholdt, [rad]: { valg, dokument: valg } };
}

const dokumentnoekkel = (d: Varselvalg) =>
  JSON.stringify([d.type, d.dato, d.vedlegg.map((x) => x.vedlegg_id).sort()]);

/**
 * Dokumentene som er fylt ut for andre varsler i utkastet, også der varselet er angret eller posten
 * fjernet, hvert dokument én gang. Det `rad` alt viser til, er med også mens det endres.
 */
export function dokumenteneIUtkastet(v: Kravvalg, rad: string) {
  const naa = varselvalgetPaa(v, rad);
  const valgt = naa?.art === 'samme' ? naa.som : null;
  const rader = [
    ...KRAVETS_VARSLER,
    ...v.poster.map((p) => p.noekkel),
    ...Object.keys(v.beholdt ?? {}),
  ].filter((x) => x !== rad);
  const funnet = new Map<string, { som: string; dokument: Varselvalg }>();
  for (const som of new Set([...(valgt ? [valgt] : []), ...rader])) {
    const dokument = dokumentetFra(v, som);
    if (dokument.art !== 'dokument') continue;
    if (som !== valgt && !(dokument.type && dokument.dato && dokument.vedlegg.length)) continue;
    const n = dokumentnoekkel(dokument);
    if (!funnet.has(n)) funnet.set(n, { som, dokument });
  }
  return [...funnet.values()].sort((a, b) => rader.indexOf(a.som) - rader.indexOf(b.som));
}

/** Bytter valget på raden, og beholder det som sto der, i utkastet (U-8 i BF-51). */
export function byttVarselvalget(v: Kravvalg, rad: string, nytt: Varselvalg) {
  const valg = varselvalgetPaa(v, rad);
  if (valg && valg.art !== 'kravet') {
    const dokument = valg.art === 'dokument' ? valg : (v.beholdt?.[rad]?.dokument ?? null);
    v.beholdt = { ...v.beholdt, [rad]: { valg, dokument } };
  }
  settVarselvalget(v, rad, nytt);
}

/** Dokumentet TE sist fylte ut på raden, eller tomme felt. */
export const dokumentetPaaRaden = (v: Kravvalg, rad: string): Varselvalg =>
  v.beholdt?.[rad]?.dokument ?? { ...tomtVarselvalg(), art: 'dokument' };

/** Valget raden åpnes med når TE sier at varselet er gitt før: det TE hadde, ellers tomme felt. */
export function varselvalgetGittFoer(v: Kravvalg, rad: string): Varselvalg {
  const valg = v.beholdt?.[rad]?.valg;
  if (valg?.art === 'saken') return valg;
  if (valg?.art === 'samme' && dokumentetFra(v, valg.som).art === 'dokument') return valg;
  return dokumentetPaaRaden(v, rad);
}

/** Tar varselet ut av skjemaet når kravposten eller den særskilte posten fjernes. */
export function fjernVarselvalget(v: Kravvalg, rad: string) {
  beholdDokumentet(v, rad);
  if (v.varsler && rad in v.varsler) v.varsler = { ...v.varsler, [rad]: undefined };
}

/** Varslene kommandoen har med fordi de er gitt før kravet (D-9 i BF-51). `gis` er dem kravet ellers gir. */
export const varsleneFoerKravet = (
  v: Kravvalg,
  gis: readonly Kravetsvarsel[]
): VarseletFoerKravet[] =>
  gis.flatMap((hjemmel) => {
    const valg = kravetsVarselvalg(v, hjemmel);
    if (valg.art !== 'dokument') return [];
    const klarOver = hjemmel === '34.1.3' ? v.saerskilt?.klarOver : undefined;
    return [
      {
        hjemmel,
        ...(klarOver ? { klar_over_utgiftene: klarOver } : {}),
        dokument: registreringen(valg),
      },
    ];
  });

/** Feilene når dokumentet raden viser til, ikke står i en annen rad i skjemaet. */
function feileneISamme(v: Kravvalg, valg: Varselvalg, rad: string): [string, string][] {
  const dokument = dokumentetFra(v, valg.som);
  return dokument.art === 'dokument'
    ? korrespondansefeilene(dokument, 'varsel', { post: rad })
    : [[`varsel-${rad}`, KRAVSKJEMA.manglerSamme]];
}

/**
 * Det som mangler i varslene gitt før, som `manglerIKravet`. `oppgisSelv` sier om dokumentet står i
 * en annen rad i skjemaet, der feltene kontrolleres. Ellers står de i raden som viser til det.
 */
export function manglerIVarslene(
  v: Kravvalg,
  gis: readonly Kravetsvarsel[],
  prefiks: string,
  oppgisSelv: (rad: string) => boolean = (rad) => egetDokument(v, rad) !== null
): Mangel[] {
  return gis.flatMap((hjemmel) => {
    const valg = v.varsler?.[hjemmel];
    const feil: [string, string][] =
      valg?.art === 'dokument'
        ? korrespondansefeilene(valg, 'varsel', { post: hjemmel })
        : valg?.art === 'samme' && !oppgisSelv(valg.som ?? '')
          ? feileneISamme(v, valg, hjemmel)
          : [];
    return feil.map(([felt, t]) => ({
      felt: `${prefiks}-${felt}`,
      post: null,
      tekst: KRAVSKJEMA.iVarselet(hjemmel, t),
      ved: t,
    }));
  });
}

/**
 * Radene som oppgir samme dokument som en annen rad, med andre opplysninger om det. Kjernen avviser
 * det (VS-U51, D-11 i BF-51). `rader` er radene med varselet gitt før, og `navnet` gir betegnelsen på
 * en kravpost. Bare radene som viser feltene for dokumentet, er med.
 */
export function likeDokumenterOppgittUlikt(
  v: Kravvalg,
  rader: readonly string[],
  prefiks: string,
  navnet: (p: Kravpostvalg) => string
): Mangel[] {
  const oppgitt = rader.flatMap((rad) => {
    const valg = varselvalgetPaa(v, rad);
    const dokument =
      valg?.art === 'samme' && !egetDokument(v, valg.som) ? dokumentetFra(v, valg.som) : valg;
    if (dokument?.art !== 'dokument' || korrespondansefeilene(dokument, 'varsel').length) return [];
    const filene = new Set(dokument.vedlegg.map((x) => x.innhold_sha256));
    return [
      {
        rad,
        filene: JSON.stringify([...filene].sort()),
        opplysningene: JSON.stringify({ ...registreringen(dokument), dokumentasjon: null }),
      },
    ];
  });
  return oppgitt.flatMap(({ rad, filene, opplysningene }) => {
    const annen = oppgitt.find((x) => x.filene === filene && x.opplysningene !== opplysningene);
    if (!annen) return [];
    const p = v.poster.find((q) => q.noekkel === rad);
    const q = v.poster.find((x) => x.noekkel === annen.rad);
    const ved = KRAVSKJEMA.sammeOppgittUlikt(
      q ? KRAVSKJEMA.varseletFor(navnet(q)) : KRAVSKJEMA.kravetsvarselet[annen.rad as Kravetsvarsel]
    );
    return [
      {
        felt: `${prefiks}-${korrespondansenoekkel('varsel', 'dokument', rad)}`,
        post: p ? rad : null,
        tekst: p ? KRAVSKJEMA.iPosten(navnet(p), ved) : KRAVSKJEMA.iVarselet(rad, ved),
        ved,
      },
    ];
  });
}

/** Postene som er med i kravet, i rekkefølgen i skjemaet. */
export const postene = (v: Kravvalg) => v.poster.filter((p) => !p.trukket);

/**
 * Kommandoen for kravet. `varslene` er varselet hver post trenger, i rekkefølgen i
 * `postene(v)`, fra kjernen. Varselvalget sendes bare for en post kravet ellers er varselet for
 * (VS-U50) eller som viser til et varsel som var glemt (VS-U139), og datoen i posten etter § 34.1.3 bare når kravet gir det særskilte varselet
 * (`saerskiltVarsler`, VS-U86 punkt 12, D-2 i BF-48).
 */
export function vederlagskravet(
  v: Kravvalg,
  varslene: readonly (Varselet | null)[],
  saerskiltVarsler = false
) {
  const kravposter = postene(v).map((p, i) => {
    const valg = gjeldendeVarselvalg(v, p, varslene[i]);
    // VS-U87 punkt 23: valget sendes som varselet posten viser til. «Kravet er varselet» er
    // standardvalget i skjemaet og sendes bare når skjemaet spør om det (U-7 i BF-37, #2010).
    const gitt =
      !varseletKanOppgis(varslene[i]) || valg.art === 'kravet' || valg.art === 'ingen'
        ? undefined
        : valg.art === 'saken'
          ? (valg.varsel ?? undefined)
          : registreringen(valg);
    const varsel =
      varslene[i]?.art === 'kravet' && valg.art === 'ingen'
        ? ({ art: 'kravet' } as const)
        : gitt === undefined
          ? undefined
          : ({ art: 'gitt', varsel: gitt } as const);
    return definert({
      id: p.id ?? undefined,
      beskrivelse: p.beskrivelse.trim(),
      pns: p.pns.trim() || undefined,
      oppgjoersform: p.form ?? undefined,
      ...beloepene(p),
      justert: p.form === 'enhetspriser' ? (p.justert ?? undefined) : undefined,
      varsel,
    });
  });
  const trekker = v.poster.filter((p) => p.trukket && p.id).map((p) => p.id!);
  const s = v.saerskilt;
  const klarOver = (saerskiltVarsler && v.saerskilt?.klarOver) || undefined;
  const forbehold = v.forbehold.trim();
  return {
    type: 'krav' as const,
    spor: 'vederlag' as const,
    innhold: definert({
      kravposter: kravposter.length ? kravposter : undefined,
      saerskilt: s
        ? {
            produktivitet: definert({
              oppgjoersform: s.form ?? undefined,
              ...beloepene(s),
              klar_over_utgiftene: klarOver,
            }),
          }
        : undefined,
      trekker: trekker.length ? trekker : undefined,
      trekker_saerskilt: v.trekkerSaerskilt && !v.saerskilt ? ['produktivitet'] : undefined,
    }),
    ...(forbehold ? { forbehold } : {}),
  };
}

/** Oppgjøret i en skisse til kjernen, der beløpet ikke har betydning. */
export const SKISSEBELOEPET = { oppgjoersform: 'tilbud', beloep: 1 } as const;

/**
 * Vedleggene til skissen, der hver opplasting er et eget dokument. Datoene leses da også mens samme
 * fil er oppgitt ulikt på to rader, som kjernen avviser i kravet (`likeDokumenterOppgittUlikt`).
 */
export const hverForSeg = (vedlegg: ReturnType<typeof vedleggskart>): typeof vedlegg =>
  new Map(
    [...vedlegg].map(([nr, fil]) => {
      // Kjernen krever formen til en SHA-256. ID-en er en UUID med 32 heksadesimale tegn.
      const innhold_sha256 = nr.replaceAll('-', '').repeat(2);
      return [nr, { ...fil, innhold_sha256 }];
    })
  );

type Kravkommando = ReturnType<typeof vederlagskravet> & { varsler?: VarseletFoerKravet[] };

/**
 * Kravet slik kjernen trenger det for å lese varslene i dokumentene som er fylt ut, mens resten av
 * skjemaet kan være uferdig, eller `null` uten et slikt dokument.
 */
export function varselskissen({ innhold, varsler = [], ...krav }: Kravkommando) {
  // Beskrivelsen er fri tekst som ikke endrer hvilket varsel som er det første.
  const dokumentet = (d: ReturnType<typeof registreringen>) => ({ ...d, beskrivelse: 'x' });
  const gitt = varsler
    .filter((x) => kanRegistreres(x.dokument))
    .map(({ hjemmel, dokument }) => ({ hjemmel, dokument: dokumentet(dokument) }));
  const kravposter = innhold.kravposter?.map(
    ({ id, oppgjoersform = 'tilbud', justert, varsel }) => {
      const dokument = varsel?.art === 'gitt' && typeof varsel.varsel === 'object' && varsel.varsel;
      return definert({
        id,
        beskrivelse: 'x',
        ...(oppgjoersform === 'tilbud' ? SKISSEBELOEPET : { oppgjoersform }),
        justert: oppgjoersform === 'enhetspriser' ? (justert ?? false) : undefined,
        varsel: !dokument
          ? varsel
          : kanRegistreres(dokument)
            ? { art: 'gitt', varsel: dokumentet(dokument) }
            : undefined,
      });
    }
  );
  if (!gitt.length && !kravposter?.some((p) => typeof p.varsel?.varsel === 'object')) return null;
  return {
    type: krav.type,
    spor: krav.spor,
    innhold: definert({
      ...innhold,
      kravposter,
      saerskilt: innhold.saerskilt && { produktivitet: SKISSEBELOEPET },
    }),
    ...(gitt.length ? { varsler: gitt } : {}),
  };
}

/** Beløpet, anslaget eller overslaget oppgjørsformen tar, som i kommandoen (KA-U72, OV-U106). */
const beloepene = (p: Oppgjoersvalg) => ({
  beloep: p.form === 'tilbud' ? beloepet(p.beloep) : undefined,
  anslag: p.form === 'enhetspriser' ? beloepet(p.anslag) : undefined,
  kostnadsoverslag: p.form === 'regningsarbeid' ? beloepet(p.overslag) : undefined,
});

/** Vedleggene kommandoen viser til, så kjernen kan lage brevet før sendingen (VS-U53). */
export function vedleggIKravet(v: Kravvalg, varslene: readonly (Varselet | null)[]) {
  // Bare dokumentene kommandoen viser til, som i `vederlagskravet`.
  return vedleggskart(
    postene(v).flatMap((p, i) => {
      if (!varseletKanOppgis(varslene[i])) return [];
      const valg = gjeldendeVarselvalg(v, p, varslene[i]);
      return valg.art === 'dokument' ? valg.vedlegg : [];
    })
  );
}

/** Det som mangler i oppgjørsformen, som feltet og teksten (OV-U106, KA-U72). */
function oppgjoersfeil(p: Oppgjoersvalg): [string, string | null][] {
  if (p.form === null) return [['form', KRAVSKJEMA.manglerForm]];
  if (p.form === 'tilbud')
    return [['beloep', beloepsfeil(p.beloep, true, KRAVSKJEMA.manglerBeloep)]];
  if (p.form === 'enhetspriser') return [['anslag', beloepsfeil(p.anslag, false, '')]];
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
 * det samme med feltkoder (D-1, D-19, «Ugyldig valg» i BF-14). `sendes` er datoen brevet sendes,
 * eller ble sendt for et krav lagt til, når kravet gir det særskilte varselet etter § 34.1.3, og
 * datoen TE oppgir i posten kan ikke være senere (U-6 i BF-48, VS-U83). Med
 * `gittFoer` er det datoen varselet ble gitt. Med `oppgisSelv` kan en kravpost bruke et dokument som
 * bare står i utkastet (U-8 i BF-51), og den sier om dokumentet kontrolleres i en annen rad.
 */
export function manglerIKravet(
  v: Kravvalg,
  varslene: readonly (Varselet | null)[],
  prefiks: string,
  navnet: (p: Kravpostvalg) => string,
  sendes: string | null = null,
  {
    gittFoer = false,
    oppgisSelv,
  }: { gittFoer?: boolean; oppgisSelv?: (rad: string) => boolean } = {}
): Mangel[] {
  const ut: Mangel[] = [];
  const med = postene(v);
  if (!med.length && !v.saerskilt)
    ut.push({
      felt: `${prefiks}-legg-til`,
      post: null,
      tekst: KRAVSKJEMA.ingenPoster,
      ved: KRAVSKJEMA.ingenPoster,
    });
  med.forEach((p, i) => {
    // `noekkel` er hele nøkkelen for feltet når den er bygget av `korrespondansenoekkel`.
    const legg = (felt: string, t: string | null, noekkel = `${felt}-${p.noekkel}`) => {
      if (t)
        ut.push({
          felt: `${prefiks}-${noekkel}`,
          post: p.noekkel,
          tekst: KRAVSKJEMA.iPosten(navnet(p), t),
          ved: t,
        });
    };
    legg('beskrivelse', p.beskrivelse.trim() ? null : KRAVSKJEMA.manglerBeskrivelse);
    for (const [felt, t] of oppgjoersfeil(p)) {
      if (felt === 'anslag') legg('justert', p.justert === null ? KRAVSKJEMA.manglerJustert : null);
      legg(felt, t);
    }
    const vs = varslene[i];
    if (!varseletKanOppgis(vs)) return;
    const valg = gjeldendeVarselvalg(v, p, vs);
    if (vs.art === 'kravet' && vs.velges?.length) {
      legg(
        'varsel',
        valg.art === 'saken' && valg.varsel === null ? KRAVSKJEMA.manglerValget : null
      );
      return;
    }
    if (p.varsel.art === 'saken')
      legg('varsel', valg.varsel === null ? KRAVSKJEMA.manglerVarselet : null);
    // «Samme dokument» krever at den andre posten selv oppgir dokumentet, så feltene kontrolleres der.
    if (p.varsel.art === 'samme') {
      const kilde = med.findIndex((q) => q.noekkel === p.varsel.som);
      const kontrollert = oppgisSelv
        ? oppgisSelv(p.varsel.som ?? '')
        : varseletKanOppgis(varslene[kilde]) && valg.art === 'dokument';
      if (!kontrollert)
        for (const [noekkel, t] of oppgisSelv
          ? feileneISamme(v, p.varsel, p.noekkel)
          : [[`varsel-${p.noekkel}`, KRAVSKJEMA.manglerSamme] as const])
          legg(noekkel, t, noekkel);
    }
    // VS-U51, VS-U53: dokumentet med varselet for posten.
    if (p.varsel.art === 'dokument')
      for (const [noekkel, t] of korrespondansefeilene(valg, 'varsel', { post: p.noekkel }))
        legg(noekkel, t, noekkel);
  });
  if (v.saerskilt) {
    for (const [felt, t] of oppgjoersfeil(v.saerskilt))
      if (t)
        ut.push({
          felt: `${prefiks}-saerskilt-${felt}`,
          post: SAERSKILT,
          tekst: KRAVSKJEMA.iSaerskilt(t),
          ved: t,
        });
    const klarOver = v.saerskilt.klarOver;
    if (sendes && klarOver && klarOver > sendes) {
      const t = KUNNSKAPSDATO[gittFoer ? 'etterSendt' : 'etterBrevet'](klarOver, sendes);
      ut.push({ felt: `${prefiks}-klar-over`, post: null, tekst: t, ved: t });
    }
  }
  return ut;
}

/** De faste beløpene og anslagene eller overslaget i posten, i øre, så summen ikke får avrundingsfeil. */
function iOere(p: Oppgjoersvalg): { faste: number; anslag: number } {
  const oere = (t: string) => Math.round((beloepet(t) ?? 0) * 100);
  if (p.form === 'tilbud') return { faste: oere(p.beloep), anslag: 0 };
  if (p.form === 'enhetspriser') return { faste: 0, anslag: oere(p.anslag) };
  if (p.form === 'regningsarbeid') return { faste: 0, anslag: oere(p.overslag) };
  return { faste: 0, anslag: 0 };
}

/** Det TE krever: summen av de faste beløpene og av anslagene og overslagene, som ikke er krevd. */
export function summene(v: Kravvalg): { faste: number; iKravpostene: number; anslag: number } {
  let faste = 0;
  let anslag = 0;
  for (const p of postene(v)) {
    const s = iOere(p);
    faste += s.faste;
    anslag += s.anslag;
  }
  const s = v.saerskilt ? iOere(v.saerskilt) : { faste: 0, anslag: 0 };
  return {
    faste: (faste + s.faste) / 100,
    iKravpostene: faste / 100,
    anslag: (anslag + s.anslag) / 100,
  };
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
