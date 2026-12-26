/**
 * Verdien fullmakten for byggherrens svar regnes av (GFK-06 med presiseringen 24.09 og
 * GFK-U3). Kravene er kjernens kravversjoner (KA-U2, DT-02), og svarets beløp og dager
 * er kjernens utregning (B-13). Fristdagene verdsettes per frist med satsen og datoen i
 * fristtabellen (`server/kontraktsfrister.ts`).
 */
import { bortfalletISporet } from '../kjerne/utledning/bortfallet.ts';
import { regnUtSvar } from '../kjerne/frosset/utregning.ts';
import { innholdIFristen } from '../kjerne/spor/frist/format.ts';
import { foresporselForFristsvar } from '../kjerne/spor/frist/utledning.ts';
import { hverdagerIForlengelsen } from '../kjerne/regler/hverdager.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import type { Foresp } from './datalag.ts';
import { lesKontraktsfrister, type Fristtabell } from './kontraktsfrister.ts';
import {
  forlengelseneI,
  lesForlengelsene,
  lesUtledeteSaker,
  type UtledetSak,
} from './forlengelser.ts';
import { datoenEtterForlengelsene, type SakensForlengelse } from '../kjerne/spor/frist/visning.ts';
import {
  fasteBeloepIKravet,
  krevdSamlet,
  produktivitetspostI,
} from '../kjerne/spor/vederlag/format.ts';
import type { Svarutkast } from '../kjerne/kommandoer/kommando.ts';
import type { Svarvurdering } from '../kjerne/frosset/byggeklosser.ts';
import { kravpostvurderinger } from '../kjerne/spor/vederlag/frysing.ts';
import { beloep, tilTall } from '../kjerne/regler/beloep.ts';
import type { Regelsett } from '../kjerne/regler/regelsett.ts';
import {
  etterBeregningsregel,
  type Kravspor,
  KRAVSPOR,
  type Fristrad,
  type Krav,
  type Kravpost,
} from '../kjerne/typer.ts';
import type { Utledning } from '../kjerne/utledning/typer.ts';

/**
 * Verdien brevet gir byggherren ansvar for, i kroner. `beloep` er `null` når noe i
 * brevet ikke kan verdsettes; da må godkjenneren ha ubegrenset fullmakt (GFK-U34
 * punkt 1). `gulv` er det som lar seg verdsette.
 */
export interface Brevverdi {
  beloep: number | null;
  gulv: number;
}

/** Hele øre, rundet som reglene runder beløp (`beloep`), ikke som flyttallet. */
const oere = (kr: number) => tilTall(beloep(kr)!);

/**
 * Det en frist i fristtabellen verdsettes med: datoen hverdagene telles fra, og satsen.
 * `dato` er `null` når forlengelsene i de andre sakene ikke kan leses.
 */
export interface Fristgrunnlag {
  dato: string | null;
  dagmulktbelagt: boolean;
  /**
   * Kroner per dag i fristtabellen, eller `null` når satsen ikke kan regnes (GFK-U3). Dager for en
   * frist som ikke er dagmulktbelagt, verdsettes ikke, uansett sats (GFK-U20).
   */
  sats: number | null;
  /**
   * Dagene for fristen i de andre sakene som forlenger den for fullmakten: avtalt og godkjent
   * (GFK-U26). Skjemaet tar bare med de avtalte (`fristtabellsvaret` i `kjerne/spor/frist/visning.ts`).
   */
  tattMed: SakensForlengelse[];
  /** Dagene for fristen som ikke er tatt med, for utregningen (svaret på spørsmål 4 i
   * `docs/vedlegg/fristen-del2-pr3-2026-11-14/sporsmal.md`). */
  ikkeTattMed: SakensForlengelse[];
}

/**
 * Fristgrunnlaget for verdien, og sakene utregningen nevner: forlengelsene per frist, og
 * sakene kjernen ikke forstår eller ikke har skrevet (MM-U2), som gjør datoen ukjent.
 */
export interface Fristgrunnlaget {
  frister: Map<number, Fristgrunnlag>;
  ikkeForstaatt: string[];
}

/** Hvorfor dagene for en frist ikke kan verdsettes (KA-U79, GFK-U20, GFK-U3, MM-U2). */
export type IkkeVerdsatt =
  | 'ikke_registrert'
  | 'ikke_dagmulktbelagt'
  | 'sats_mangler'
  | 'dato_ukjent';

/** Verdien av dagene for én frist i brevet (GFK-U17, GFK-U21, U-10 i BF-45). */
export interface Fristverdi {
  /** Fristen i fristtabellen, eller `null` når kravet viser til en frist som ikke er registrert. */
  fristId: number | null;
  /** Kalenderdagene. */
  dager: number;
  /** Hverdagene i forlengelsen (GFK-U24), eller `null` når dagene ikke kan verdsettes. */
  hverdager: number | null;
  /** Kroner per dag, eller `null` når dagene ikke kan verdsettes. */
  sats: number | null;
  /** Kroner, eller `null` når dagene ikke kan verdsettes. */
  verdi: number | null;
  ikkeVerdsatt: IkkeVerdsatt | null;
}

/**
 * Verdien av brevet med linjene den er regnet av: dagene for hver frist i laget som gir verdien,
 * i rekkefølgen i brevet. `lag` er standpunktet som gir den største verdien (presiseringen 24.09).
 * Har bare ett av standpunktene dager som ikke kan verdsettes, er `lag` det, fordi verdien der kan
 * være den største (GFK-U4).
 */
export interface Fullmaktsverdi extends Brevverdi {
  lag: 'prinsipalt' | 'subsidiaert';
  frister: Fristverdi[];
  deler: Verdidel[];
}

/** Hvorfor et spor i brevet ikke har en kjent verdi (GFK-U29 punkt 2 og 9, GFK-U36). */
export type UkjentVerdi =
  | 'krav_ikke_sendt'
  | 'uten_fast_beloep'
  | 'dager_ikke_verdsatt'
  | 'bare_varselet';

/**
 * Verdien av ett spor i laget som gir verdien. `kilde` er svaret i brevet, eller kravet når brevet
 * godkjenner forholdet uten å svare på kravet (GFK-U41).
 */
export interface Verdidel {
  spor: Kravspor;
  kilde: 'svaret' | 'kravet';
  /** Kroner, eller `null` når verdien er ukjent. */
  beloep: number | null;
  ukjent: UkjentVerdi | null;
}

/** Dagene for fristen `fristId` verdsatt med fristgrunnlaget (GFK-U17, GFK-U19–GFK-U21, GFK-U24). */
function fristverdi(
  frister: ReadonlyMap<number, Fristgrunnlag>,
  fristId: number | undefined,
  dager: number
): Fristverdi {
  const g = fristId === undefined ? undefined : frister.get(fristId);
  const linje = { fristId: fristId ?? null, dager };
  if (dager === 0)
    return {
      ...linje,
      hverdager: 0,
      sats: g?.dagmulktbelagt ? g.sats : null,
      verdi: 0,
      ikkeVerdsatt: null,
    };
  const ikke = (ikkeVerdsatt: IkkeVerdsatt): Fristverdi => ({
    ...linje,
    hverdager: null,
    sats: null,
    verdi: null,
    ikkeVerdsatt,
  });
  if (!g) return ikke('ikke_registrert');
  if (!g.dagmulktbelagt) return ikke('ikke_dagmulktbelagt');
  if (g.sats === null) return ikke('sats_mangler');
  if (g.dato === null) return ikke('dato_ukjent');
  const hverdager = hverdagerIForlengelsen(g.dato, dager);
  return { ...linje, hverdager, sats: g.sats, verdi: oere(g.sats * hverdager), ikkeVerdsatt: null };
}

/**
 * Verdien av svarene i ett brev. Et spor som besvares i brevet, har verdien i svaret.
 * Godkjenner brevet forholdet, har et kravspor som ikke besvares, verdien i TEs
 * gjeldende krav: et krav som ikke er sendt, kan ikke verdsettes, og et trukket krav
 * er 0. Avslått og frafalt ansvar er 0 (presiseringen 24.09). Hovedstandpunktet og det
 * subsidiære summeres hver for seg, og det største gjelder; alternativene legges ikke sammen.
 *
 * Dagene for hver frist verdsettes for seg og summeres (GFK-U21): satsen for fristen ganger
 * hverdagene i forlengelsen fra datoen i `frister` (GFK-U17, GFK-U19, GFK-U24). Dager for en
 * frist som ikke er registrert, ikke er dagmulktbelagt, mangler sats eller dato, kan ikke
 * verdsettes (GFK-U3, GFK-U20, KA-U79). Null dager har verdien 0 for enhver frist.
 *
 * En kravpost etter en beregningsregel har ikke noe beløp. Godtar byggherren regelen, eller mener
 * byggherren selv at den gjelder, er verdien ukjent, også når kravet ikke besvares (GFK-U36).
 *
 * Svarene må være kontrollert av kjernen først. Kaster det kjernens utregning
 * kaster (`regnUtSvar`): `UgyldigVurdering` og `UgyldigBeloep`, og `Error` for et krevd
 * beløp som ikke kan leses.
 */
export function fullmaktsverdi(
  svar: readonly Svarutkast[],
  u: Utledning,
  frister: ReadonlyMap<number, Fristgrunnlag>,
  regler: Regelsett
): Fullmaktsverdi {
  let hoved = 0;
  let subsidiaert = 0;
  const hoveddeler: Verdidel[] = [];
  const subsidiaerdeler: Verdidel[] = [];
  /** Sporet i begge lagene. Det kjente beløpet er med i gulvet også når verdien er ukjent. */
  const tell = (
    del: Pick<Verdidel, 'spor' | 'kilde'>,
    [h, s]: readonly [number, number],
    [hUkjent, sUkjent]: readonly [UkjentVerdi | null, UkjentVerdi | null]
  ) => {
    hoved += h;
    subsidiaert += s;
    hoveddeler.push({ ...del, beloep: hUkjent ? null : oere(h), ukjent: hUkjent });
    subsidiaerdeler.push({ ...del, beloep: sUkjent ? null : oere(s), ukjent: sUkjent });
  };
  const hovedlinjer: Fristverdi[] = [];
  const subsidiaerlinjer: Fristverdi[] = [];
  /** Verdien i kroner, med linjen i `linjer`. */
  const verdsett = (fristId: number | undefined, dager: number, linjer: Fristverdi[]): number => {
    const v = fristverdi(frister, fristId, dager);
    linjer.push(v);
    return v.verdi ?? 0;
  };

  for (const s of svar) {
    if (s.spor === 'forhold') continue;
    const del = { spor: s.spor, kilde: 'svaret' } as const;
    const krav = u.spor[s.spor].gjeldendeKrav;
    if (s.bare_varselet || !krav || krav.id !== s.gjelder) {
      tell(del, [0, 0], ['bare_varselet', 'bare_varselet']);
      continue;
    }
    const r = regnUtSvar(
      s.spor,
      s.vurderinger,
      {
        krav,
        paaberopelse: u.spor.forhold.gjeldendeKrav,
        foresporsel: foresporselForFristsvar(u),
      },
      regler
    );
    if (s.spor === 'vederlag') {
      const ukjent = medBeregningsregel(krav, s.vurderinger) ? 'uten_fast_beloep' : null;
      const godkjent = r.godkjent_beloep as number;
      const subsidiaer = (r.subsidiaert_godkjent_beloep ?? godkjent) as number;
      tell(del, [godkjent, subsidiaer], [ukjent, ukjent]);
      continue;
    }
    const fristId = new Map(innholdIFristen(krav).frister.map((f) => [f.id, f.frist_id]));
    const [fraHoved, fraSub] = [hovedlinjer.length, subsidiaerlinjer.length];
    let [h, sub] = [0, 0];
    for (const rad of (r.frister ?? []) as Fristrad[]) {
      const id = fristId.get(rad.gjelder);
      if (rad.godkjent_dager === undefined)
        throw new Error('Et svar fra løsningen oppgir dagene for fristen i det første laget');
      h += verdsett(id, rad.godkjent_dager, hovedlinjer);
      sub += verdsett(id, rad.subsidiaert_godkjent_dager ?? rad.godkjent_dager, subsidiaerlinjer);
    }
    tell(
      del,
      [h, sub],
      [ikkeVerdsatt(hovedlinjer.slice(fraHoved)), ikkeVerdsatt(subsidiaerlinjer.slice(fraSub))]
    );
  }

  const forhold = svar.find((s) => s.spor === 'forhold');
  if (forhold?.vurderinger.resultat === 'godkjent') {
    const besvart = new Set(svar.map((s) => s.spor));
    for (const spor of KRAVSPOR) {
      if (besvart.has(spor)) continue;
      const [verdi, ukjent, linjer] = kravverdi(u, spor, verdsett);
      hovedlinjer.push(...linjer);
      subsidiaerlinjer.push(...linjer);
      tell({ spor, kilde: 'kravet' }, [verdi, verdi], [ukjent, ukjent]);
    }
  }

  const [h, sub] = [oere(hoved), oere(subsidiaert)];
  const [hUkjent, subUkjent] = [hoveddeler, subsidiaerdeler].map((l) =>
    l.some((d) => d.ukjent !== null)
  );
  const subsidiaerGjelder = hUkjent === subUkjent ? sub > h : subUkjent;
  const lag: Fullmaktsverdi['lag'] = subsidiaerGjelder ? 'subsidiaert' : 'prinsipalt';
  const verdi = Math.max(h, sub);
  return {
    beloep: hUkjent || subUkjent ? null : verdi,
    gulv: verdi,
    lag,
    frister: lag === 'prinsipalt' ? hovedlinjer : subsidiaerlinjer,
    deler: lag === 'prinsipalt' ? hoveddeler : subsidiaerdeler,
  };
}

const ikkeVerdsatt = (linjer: readonly Fristverdi[]): UkjentVerdi | null =>
  linjer.some((l) => l.verdi === null) ? 'dager_ikke_verdsatt' : null;

/** Svaret på oppgjørsformen for én post. */
interface Oppgjoerssvar {
  aksepterer?: unknown;
  oensket_oppgjoersform?: unknown;
  krever_tilbud?: unknown;
}

/**
 * Om svaret godtar en beregningsregel for en post, eller byggherren selv mener at den gjelder. Krever
 * byggherren et spesifisert tilbud, har posten ingen verdi ennå (GFK-U36).
 */
function medBeregningsregel(krav: Krav, v: Svarvurdering): boolean {
  const produktiviteten = produktivitetspostI(krav);
  const poster: [Pick<Kravpost, 'oppgjoersform'>, Oppgjoerssvar][] = [
    ...kravpostvurderinger(v, krav).map(
      ({ post, svar }): [Pick<Kravpost, 'oppgjoersform'>, Oppgjoerssvar] => [post, svar]
    ),
    ...(produktiviteten
      ? [
          [
            produktiviteten,
            {
              aksepterer: v.produktivitet_aksepterer,
              oensket_oppgjoersform: v.produktivitet_oensket_oppgjoersform,
              krever_tilbud: v.produktivitet_krever_tilbud,
            },
          ] satisfies [Pick<Kravpost, 'oppgjoersform'>, Oppgjoerssvar],
        ]
      : []),
  ];
  return poster.some(
    ([post, svar]) =>
      svar.krever_tilbud !== true &&
      (!!svar.oensket_oppgjoersform || (etterBeregningsregel(post) && svar.aksepterer === true))
  );
}

/** Verdien av kravet brevet ikke svarer på: det kjente beløpet, grunnen når verdien er ukjent, og linjene. */
function kravverdi(
  u: Utledning,
  spor: Kravspor,
  verdsett: (fristId: number | undefined, dager: number, linjer: Fristverdi[]) => number
): [number, UkjentVerdi | null, Fristverdi[]] {
  // OV-U144: et krav som er falt bort, har verdien 0.
  if (bortfalletISporet(u, spor)) return [0, null, []];
  const krav = u.spor[spor].gjeldendeKrav;
  if (!krav) return [0, 'krav_ikke_sendt', []];
  if (spor === 'vederlag')
    // OV-U23: vederlagskravet er justeringen ellers og posten etter § 34.1.3 annet ledd.
    return [
      tilTall(krevdSamlet(krav)),
      fasteBeloepIKravet(krav).utenFastBeloep > 0 ? 'uten_fast_beloep' : null,
      [],
    ];
  const linjer: Fristverdi[] = [];
  const verdi = innholdIFristen(krav).frister.reduce(
    (sum, f) => sum + verdsett(f.frist_id, f.dager, linjer),
    0
  );
  return [verdi, ikkeVerdsatt(linjer), linjer];
}

/**
 * Fristene i fristtabellen med datoen etter forlengelsene i de andre sakene (GFK-U19,
 * GFK-U26) og satsen. Forstår ikke kjernen en av sakene, kan datoen ikke regnes, fordi saken
 * kan ha forlenget fristen (MM-U2).
 */
export function fristgrunnlaget(
  tabell: Fristtabell,
  {
    tattMed: alleTattMed,
    ikkeTattMed,
  }: { tattMed: readonly SakensForlengelse[]; ikkeTattMed: readonly SakensForlengelse[] },
  ikkeForstaatt: readonly string[]
): Fristgrunnlaget {
  // EO-U50: en KOE-sak i en endringsordre er tatt ut for fullmakten.
  const tattMed = alleTattMed.filter((f) => !f.ikkeForFullmakten);
  const forFristen = (fristId: number, l: readonly SakensForlengelse[]) =>
    l.filter((x) => x.fristId === fristId);
  return {
    frister: new Map(
      tabell.frister.map((f) => [
        f.fristId,
        {
          dato: datoenEtterForlengelsene(f.dato, f.fristId, tattMed, ikkeForstaatt),
          dagmulktbelagt: f.dagmulktbelagt,
          sats: f.sats,
          tattMed: forFristen(f.fristId, tattMed),
          ikkeTattMed: forFristen(f.fristId, ikkeTattMed),
        },
      ])
    ),
    ikkeForstaatt: [...ikkeForstaatt],
  };
}

/**
 * Fristgrunnlaget for verdien for fullmakten i saken `sakId`: fristtabellen og forlengelsene i de andre
 * sakene i prosjektet (GFK-U26). Leses når svaret legges fram og igjen når det godkjennes, for et brev
 * i en annen sak kan ha endret verdien (GFK-U43).
 */
export async function lesFristgrunnlaget(
  foresp: Foresp,
  sakId: string,
  kjerne: Kjerne
): Promise<Fristgrunnlaget> {
  const tabell = await lesKontraktsfrister(foresp);
  const { tattMed, ikkeTattMed, ikkeForstaatt } = await lesForlengelsene(foresp, kjerne, sakId);
  return fristgrunnlaget(tabell, { tattMed, ikkeTattMed }, ikkeForstaatt);
}

/** Sakene i prosjektet, lest én gang, og fristgrunnlaget for hver av dem (`lesFristgrunnlaget`). */
export async function lesFristgrunnlagene(
  foresp: Foresp,
  kjerne: Kjerne
): Promise<{
  sakene: ReadonlyMap<string, UtledetSak>;
  fristgrunnlagetFor: (sakId: string) => Fristgrunnlaget;
}> {
  const tabell = await lesKontraktsfrister(foresp);
  const saker = await lesUtledeteSaker(foresp, kjerne);
  return {
    sakene: new Map(saker.map((s) => [s.sakId, s])),
    fristgrunnlagetFor: (sakId) => {
      const f = forlengelseneI(saker.filter((s) => s.sakId !== sakId));
      return fristgrunnlaget(tabell, f, f.ikkeForstaatt);
    },
  };
}
