/**
 * Verdien fullmakten for byggherrens svar regnes av (GFK-06 med presiseringen 24.09 og
 * GFK-U3). Kravene er kjernens kravversjoner (KA-U2, DT-02), og svarets beløp og dager
 * er kjernens utregning (B-13). Fristdagene verdsettes per frist med satsen og datoen i
 * fristtabellen (`server/kontraktsfrister.ts`).
 */
import { bortfalletISporet } from '../kjerne/utledning/bortfallet.ts';
import { faltBortIAapenSak } from '../kjerne/utledning/visning.ts';
import { svaretsVarsel } from '../kjerne/kommandoer/standpunkter.ts';
import {
  forholdetISvarbrevet,
  type Forholdsvilkaar,
  utregningForSvarutkast,
} from '../kjerne/kommandoer/nyttelast.ts';
import {
  innholdIFristen,
  innsigelsenIFristen,
  type InnsigelseIFristen,
  utregningIFristen,
} from '../kjerne/spor/frist/format.ts';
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
import { fasteBeloepIKravet, krevdSamlet } from '../kjerne/spor/vederlag/format.ts';
import type { Svarutkast } from '../kjerne/kommandoer/kommando.ts';
import { utfallIVederlagsutkastet } from '../kjerne/spor/vederlag/frysing.ts';
import { beloep, tilTall } from '../kjerne/regler/beloep.ts';
import type { Regelsett } from '../kjerne/regler/regelsett.ts';
import { type Kravspor, KRAVSPOR } from '../kjerne/typer.ts';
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
  /** Innsigelsene mot fristkravet som ikke må føre frem for at dagtallet skal gjelde. */
  innsigelser?: InnsigelseIFristen['innsigelse'][];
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
 * i rekkefølgen i brevet. Vilkårene for dagene og vederlaget står på hver sin linje.
 */
export interface Fullmaktsverdi extends Brevverdi {
  /** Felles vilkår for tallene i begge lag (VS-U169). */
  forhold?: Forholdsvilkaar;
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
  /** Vederlaget har et eget subsidiært beløp. For fristene står vilkårene ved dagene. */
  subsidiaert?: true;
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
 * Uten anslag er verdien ukjent når byggherren godtar eller selv mener en beregningsregel
 * i første ledd. Krav om tilbud og bare subsidiær godtakelse er unntatt (GFK-U36).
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
    subsidiaerdeler.push({
      ...del,
      ...(del.spor === 'vederlag' && s !== h ? { subsidiaert: true } : {}),
      beloep: sUkjent ? null : oere(s),
      ukjent: sUkjent,
    });
  };
  const hovedlinjer: Fristverdi[] = [];
  const subsidiaerlinjer: Fristverdi[] = [];
  /** Verdien i kroner, med linjen i `linjer`. */
  const verdsett = (
    fristId: number | undefined,
    dager: number,
    linjer: Fristverdi[],
    innsigelser?: Fristverdi['innsigelser']
  ): number => {
    const v = fristverdi(frister, fristId, dager);
    if (innsigelser?.length) v.innsigelser = innsigelser;
    linjer.push(v);
    return v.verdi ?? 0;
  };

  const gjenstaar = new Set(KRAVSPOR);
  for (const s of svar) {
    if (s.spor === 'forhold') continue;
    const del = { spor: s.spor, kilde: 'svaret' } as const;
    const krav = u.spor[s.spor].gjeldendeKrav;
    // Et svar på et eget varsel lar et gjeldende krav i samme spor stå ubesvart (VS-U163, GFK-U41).
    const varsel = svaretsVarsel(u, s);
    if (!varsel || !krav) gjenstaar.delete(s.spor);
    if (varsel || !krav) {
      tell(del, [0, 0], ['bare_varselet', 'bare_varselet']);
      continue;
    }
    const r = utregningForSvarutkast(s, krav, u, regler);
    if (s.spor === 'vederlag') {
      const utfall = utfallIVederlagsutkastet(r, s.vurderinger, krav);
      const ukjent = utfall.uten_fast_beloep?.length ? 'uten_fast_beloep' : null;
      const godkjent = utfall.beloep;
      const subsidiaer = (r.subsidiaert_godkjent_beloep ?? godkjent) as number;
      tell(del, [godkjent, subsidiaer], [ukjent, ukjent]);
      continue;
    }
    const fristId = new Map(innholdIFristen(krav).frister.map((f) => [f.id, f.frist_id]));
    const [fraHoved, fraSub] = [hovedlinjer.length, subsidiaerlinjer.length];
    let [h, sub] = [0, 0];
    for (const rad of utregningIFristen(r).frister) {
      const id = fristId.get(rad.gjelder);
      if (rad.godkjent_dager === undefined)
        throw new Error('Et svar fra løsningen oppgir dagene for fristen i det første laget');
      h += verdsett(id, rad.godkjent_dager, hovedlinjer);
      const dager = rad.subsidiaert_godkjent_dager ?? rad.godkjent_dager;
      sub += verdsett(
        id,
        dager,
        subsidiaerlinjer,
        dager === rad.godkjent_dager
          ? undefined
          : rad.innsigelser.flatMap((p) => innsigelsenIFristen(p)?.innsigelse ?? [])
      );
    }
    tell(
      del,
      [h, sub],
      [ikkeVerdsatt(hovedlinjer.slice(fraHoved)), ikkeVerdsatt(subsidiaerlinjer.slice(fraSub))]
    );
  }

  const { ubesvarteTeller, vilkaar } = forholdetISvarbrevet(svar, u);
  if (ubesvarteTeller) {
    for (const spor of gjenstaar) {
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
  // Ved lik verdi tar vi med alle kalenderdagene, også en søndag uten dagmulkt.
  const subsidiaerGjelder = hUkjent === subUkjent ? sub >= h : subUkjent;
  const verdi = Math.max(h, sub);
  return {
    beloep: hUkjent || subUkjent ? null : verdi,
    gulv: verdi,
    forhold: vilkaar,
    frister: subsidiaerGjelder ? subsidiaerlinjer : hovedlinjer,
    deler: subsidiaerGjelder ? subsidiaerdeler : hoveddeler,
  };
}

const ikkeVerdsatt = (linjer: readonly Fristverdi[]): UkjentVerdi | null =>
  linjer.some((l) => l.verdi === null) ? 'dager_ikke_verdsatt' : null;

/** Verdien av kravet brevet ikke svarer på: det kjente beløpet, grunnen når verdien er ukjent, og linjene. */
function kravverdi(
  u: Utledning,
  spor: Kravspor,
  verdsett: (fristId: number | undefined, dager: number, linjer: Fristverdi[]) => number
): [number, UkjentVerdi | null, Fristverdi[]] {
  // GFK-U54
  if (faltBortIAapenSak(u, spor)) return [0, 'krav_ikke_sendt', []];
  if (bortfalletISporet(u, spor)) return [0, null, []];
  const krav = u.spor[spor].gjeldendeKrav;
  if (!krav) return [0, 'krav_ikke_sendt', []];
  if (spor === 'vederlag')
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
