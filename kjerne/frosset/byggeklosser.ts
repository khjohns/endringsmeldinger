/**
 * Byggeklossene svaret i hvert spor fryses med: lagene og plassene i brevet, hvilke
 * påberopelser som kan ha virkning, og vurderingene i kommandoen. De felles modulene og
 * sporene bruker dem (#1783).
 */

import { etikett } from './ordlyd.ts';
import { ukjenteFelt } from '../format/skjema.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import {
  utenGren,
  type Enighetsgrunnlag,
  type Hjemmel,
  type Innsigelseshjemmel,
  type Krav,
  type Spor,
  type Standpunkt,
  type Standpunktsvirkning,
  type Svar,
  type Utfall,
  type Virkning,
} from '../typer.ts';
import type { Foresporselsrelasjon } from '../spor/frist/frysing.ts';
import { kategori } from '../spor/forhold/format.ts';

/** Det i et svar virkningene regnes av: sporet, standpunktene og serverens utregning. */
export type Svarinnhold = Pick<Svar, 'spor' | 'standpunkter' | 'utregning'>;

/** Varslingsplikten i § 32.2 gjelder kategorien i påberopelsen (GR-U11). */
export function gjelderVarslingsplikten(
  krav: Pick<Krav, 'innhold'> | null | undefined,
  regler: Regelsett
): boolean {
  const { hovedkategori, underkategori } = kategori(krav);
  return regler.gjelderVarslingsplikten(hovedkategori, underkategori);
}

/**
 * VS-U3: påberopelsen etter hjemmelen kan ha virkning for kravet. § 33.4 gjelder
 * alltid i fristen, § 32.2 der varslingsplikten gjelder kategorien, § 34.1.2
 * for svikt og andre forhold byggherren har risikoen for, og § 34.1.3 for forhold
 * etter både § 34.1.1 og § 34.1.2 (#1047, kommentaren 6348199156).
 */
export function hjemmelenGjelder(
  hjemmel: Hjemmel,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett
): boolean {
  if (hjemmel === '33.4' || hjemmel === '33.6.2' || hjemmel === '34.1.3') return true;
  if (hjemmel === '34.1.2')
    return regler.gjelderVarslingspliktenForVederlag(kategori(paaberopelse).hovedkategori);
  return gjelderVarslingsplikten(paaberopelse, regler);
}

export const prinsipalt = (v: Standpunktsvirkning[]) => v.find((p) => p.virkning === 1);

/** Laget i brevet og etiketten for det, eller `null` for et standpunkt uten lag (OV-U32). */
export interface Plass {
  lag: number | null;
  etikett: string | null;
}

/**
 * Plassen hvert standpunkt i svaret har i brevet, og plassen til hver grunn fra svaret på
 * forholdet som står foran sporet (OV-U32, OV-U33). `forskyvning` er lagene de grunnene opptar
 * (`forskyvningIBrevet`), og 0 for forholdet selv. Etiketten følger brevteksten: bare når
 * svaret har mer enn ett lag. `grunn(i)` er den i-te grunnen, fra 0.
 */
export function plassene(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  forskyvning: number
): { standpunkt: (id: string) => Plass; grunn: (i: number) => Plass } {
  const lagI = (id: string) => {
    const virkning = v.find((p) => p.standpunkt === id)?.virkning;
    const lag = virkning === undefined ? null : laget(virkning);
    return lag === null ? null : lag + forskyvning;
  };
  const ordnet = forskyvning > 1 || svar.standpunkter.some((s) => (lagI(s.id) ?? 0) > 1);
  const plass = (lag: number | null): Plass => ({
    lag,
    etikett: ordnet && lag !== null ? etikett(lag) : null,
  });
  return { standpunkt: (id) => plass(lagI(id)), grunn: (i) => plass(i + 1) };
}

export function standpunktet<A extends Standpunkt['art']>(svar: Svarinnhold, art: A) {
  return svar.standpunkter.find((s): s is Extract<Standpunkt, { art: A }> => s.art === art);
}

/** Laget standpunktet står i, eller `null` når det er upåvirket eller uten virkning (OV-U32). */
export const laget = (virkning: Virkning): number | null =>
  typeof virkning === 'number' ? virkning : null;

export { etikett };

export interface Svarvurdering {
  resultat?: unknown;
  grunnlag_varslet_i_tide?: unknown;
  hovedkrav_varslet_i_tide?: unknown;
  /** Svaret på hver kravpost, som en liste med `Kravpostvurdering` (KA-U57 (c) og (d), KA-U59). */
  kravposter?: unknown;
  produktivitet_vurdering?: unknown;
  produktivitet_godkjent_beloep?: unknown;
  produktivitet_blir_null?: unknown;
  produktivitet_varslet_i_tide?: unknown;
  produktivitet_begrenset_beloep?: unknown;
  /** OV-U106: standpunktet til oppgjørsformen for den særskilte posten, som for en kravpost. */
  produktivitet_aksepterer?: unknown;
  produktivitet_oensket_oppgjoersform?: unknown;
  produktivitet_krever_tilbud?: unknown;
  rigg_vurdering?: unknown;
  rigg_varslet_i_tide?: unknown;
  hold_tilbake?: unknown;
  frist_varsel_ok?: unknown;
  spesifisert_krav_ok?: unknown;
  foresporsel_svar_ok?: unknown;
  begrunnelse_ikke_svar?: unknown;
  vilkar_oppfylt?: unknown;
  /** Vurderingen av dagene for hver frist i kravet (`Fristvurdering` i `spor/frist/frysing.ts`). */
  frister?: unknown;
}

/**
 * Et felt kjernen ikke leser i vurderingene, ville blitt godtatt uten virkning, så det avvises
 * (MM-U2; kravet i #1663 og #1732).
 */
export function avvisUkjenteFelt(
  v: Svarvurdering,
  lest: ReadonlySet<string>,
  svaretPaa: string
): void {
  const ukjente = ukjenteFelt(v, lest);
  if (ukjente.length)
    throw new UgyldigVurdering(
      Object.fromEntries(
        ukjente.map((felt) => [felt, `kjernen leser ikke feltet i svaret på ${svaretPaa}`])
      )
    );
}

/** Varselet etter `hjemmel` posten `gjelder` i kravet trenger. */
export interface VarselIKravet {
  gjelder: string;
  hjemmel: Innsigelseshjemmel;
}

/**
 * Et varsel svaret ikke sier noe om (`tausOmVarselet`). `gjelder` er `null` for et varsel som
 * gjelder hele kravet: svaret leses med innsigelsen mot varselet etter bestemmelsen, uansett
 * hvilket brev varselet står i (VS-U119).
 */
export interface TaustVarsel {
  gjelder: string | null;
  hjemmel: Innsigelseshjemmel;
}

/**
 * Innsigelsene fra svarene før (`foer`) som svaret leses med, for varslene svaret ikke sier noe om
 * (`taus`). Et varsel for hele kravet (`gjelder` er `null`) leses bare med innsigelsen der
 * bestemmelsen gjelder kravet (`gjelderKravet`, VS-U98, VS-U119).
 */
export function innsigelserSomTies(
  taus: readonly TaustVarsel[],
  foer: readonly VarselIKravet[],
  gjelderKravet: (hjemmel: Innsigelseshjemmel) => boolean
): VarselIKravet[] {
  return taus.flatMap((t): VarselIKravet[] =>
    foer
      .filter(
        (x) =>
          x.hjemmel === t.hjemmel &&
          (t.gjelder === null ? gjelderKravet(t.hjemmel) : x.gjelder === t.gjelder)
      )
      .map(({ gjelder, hjemmel }) => ({ gjelder, hjemmel }))
  );
}

/** Frysingen i ett spor, som `frosset/standpunkt.ts` slår opp gjennom `FRYSING` (#1783). */
export interface Svarsfrysing {
  /**
   * Virkningen av hvert standpunkt (`virkninger` i `frosset/standpunkt.ts`), med innsigelsene
   * fra svarene før som svaret leses med (`staar`, VS-U81).
   */
  virkninger(
    svar: Svarinnhold,
    paaberopelse: Krav | null | undefined,
    regler: Regelsett,
    forskyvning: number,
    staar: readonly VarselIKravet[]
  ): Standpunktsvirkning[];
  /**
   * Det svaret gir i sporet. `prekludert` er at et standpunkt i første lag avviser kravet, og
   * `staar` innsigelsene fra svarene før som svaret leses med (VS-U120).
   */
  utfall(
    svar: Svarinnhold,
    v: Standpunktsvirkning[],
    prekludert: boolean,
    staar?: readonly VarselIKravet[]
  ): Utfall;
  /** Svaret godkjenner hele kravet, når ikke et standpunkt i første lag avviser det. */
  godkjennerHeleKravet(svar: Svarinnhold, v: Standpunktsvirkning[]): boolean;
  /**
   * Varslene svaret ikke sier noe om, der svaret leses med partens tidligere standpunkt
   * (`innsigelserSvaretLesesMed` i `frosset/standpunkt.ts`). `krav` er kravet svaret gjelder,
   * og mangler for et svar på et varsel som står alene. Varslene for hele kravet er med bare for et
   * svar lagt til (`lagtTil`, VS-U119).
   */
  tausOmVarselet?(
    svar: Svarinnhold,
    krav: Krav | null | undefined,
    lagtTil: boolean
  ): TaustVarsel[];
  /** Vilkåret for enigheten om svaret (GR-U7, `enighetsgrunnlag`). */
  vilkaar: Enighetsgrunnlag['vilkaar'];
}

/** Det serverens utregning av svaret regnes av (`regnUtSvar` i `frosset/utregning.ts`). */
export interface Utregningsgrunnlag {
  krav: Krav;
  paaberopelse: Krav | null;
  foresporsel: Foresporselsrelasjon | null;
  /**
   * Varslene der byggherrens innsigelse fra et svar før står (`standpunkteneTilVarslene`). En
   * kravpost svaret ikke sier noe om varselet for, regnes med innsigelsen (VS-U80, VS-U81).
   */
  staar: readonly VarselIKravet[];
  /**
   * Svaret er lagt til, og kan la være å si noe om varselet for hele kravet (VS-U119). Det regnes
   * da med innsigelsen i `staar` der den står.
   */
  lagtTil: boolean;
}

/** Utregningen i ett spor, som `frosset/utregning.ts` slår opp gjennom `UTREGNING` (#1783). */
export interface Svarsutregning {
  /** Serverens utregning av svaret (`regnUtSvar`). */
  regnUt(
    v: Svarvurdering,
    grunnlag: Utregningsgrunnlag,
    regler: Regelsett
  ): Record<string, unknown>;
  /** En vurdering kjernen ennå ikke har et standpunkt for (`utenforOmfanget`). */
  utenforOmfanget(v: Record<string, unknown>): string | null;
}

/**
 * Innslaget for sporet i en rolle som slår opp i sporene (#1783). Et spor uten innslag kaster,
 * som en gren som mangler (`utenGren`).
 */
export function iSporet<T extends Record<Spor, unknown>, S extends Spor>(tabell: T, spor: S): T[S] {
  return Object.hasOwn(tabell, spor) ? tabell[spor] : utenGren(spor as never);
}

/** Virkningen av standpunktet `id`, som svaret har en virkning for. */
export const virkningen = (v: Standpunktsvirkning[], id: string): Virkning =>
  v.find((p) => p.standpunkt === id)!.virkning;

/**
 * Plassen til en innsigelse blant standpunktene i forholdet og fristen: varselet etter § 32.2 og
 * § 33.4 først, så § 33.6.2, så hindringen, så § 33.6.1 (VS-U88 punkt 16), og til sist dagene.
 */
export const plassenForVarselet = (hjemmel: Innsigelseshjemmel): number =>
  hjemmel === '32.2' || hjemmel === '33.4'
    ? 0
    : hjemmel === '33.6.2'
      ? 1
      : hjemmel === '33.6.1'
        ? 3
        : 2;

const plassenForStandpunktet = (s: Standpunkt): number =>
  s.art === 'rettidighet' || s.art === 'ikke_svar' || s.art === 'spesifisering'
    ? plassenForVarselet(s.hjemmel)
    : s.art === 'dager'
      ? 4
      : 2;

/** Varslene for hele kravet et svar lagt til kan leses med innsigelsen mot (VS-U119). */
const FOR_HELE_KRAVET: readonly Innsigelseshjemmel[] = ['32.2', '33.4', '33.6.2', '34.1.2'];

/**
 * Laget hver innsigelse mot et varsel svaret leses med, står i. Et varsel for hele kravet står i et
 * lag uten standpunkt, i rekkefølgen standpunktene til varslene ville stått
 * (`virkningerIForholdetOgFristen`, `vederlagsvirkninger`, VS-U119). Begrensningen etter § 34.1.3
 * står i laget foran den særskilte posten i `standpunkter`, som også kan ha standpunktene til de
 * andre postene (VS-U120). Innsigelsen etter § 33.6.1 står i laget foran dagene, som også kan ha
 * standpunktet om at fremdriften ble hindret (LV-U85 punkt 11). Linjen og lagene i svarutkastet og i
 * oversikten leser dem.
 */
export function innsigelserLestMedILagene(
  v: readonly Standpunktsvirkning[],
  staar: readonly VarselIKravet[],
  standpunkter?: readonly Standpunkt[]
): { hjemmel: Innsigelseshjemmel; lag: number }[] {
  const hjemlene = [...new Set(staar.map((x) => x.hjemmel))]
    .filter((h) => FOR_HELE_KRAVET.includes(h))
    .sort((a, b) => plassenForVarselet(a) - plassenForVarselet(b));
  const brukt = new Set(v.map((p) => p.virkning));
  const tomme: number[] = [];
  for (let lag = 1; tomme.length < hjemlene.length; lag++) if (!brukt.has(lag)) tomme.push(lag);
  const lest = hjemlene.map((hjemmel, i) => ({ hjemmel, lag: tomme[i]! }));
  if (staar.some((x) => x.hjemmel === '33.6.1'))
    return [...lest, { hjemmel: '33.6.1', lag: lagetForanDagene(v) }];
  if (!staar.some((x) => x.hjemmel === '34.1.3')) return lest;
  return [...lest, { hjemmel: '34.1.3', lag: lagetForanDenSaerskiltePosten(v, standpunkter) }];
}

function lagetForanDagene(v: readonly Standpunktsvirkning[]): number {
  const virkning = v.find((p) => p.art === 'dager')?.virkning;
  if (typeof virkning !== 'number')
    throw new Error('Innsigelsen etter § 33.6.1 svaret leses med, har ingen dager i laget etter.');
  return virkning - 1;
}

function lagetForanDenSaerskiltePosten(
  v: readonly Standpunktsvirkning[],
  standpunkter: readonly Standpunkt[] | undefined
): number {
  const iPosten = new Set(
    (standpunkter ?? []).flatMap((s) =>
      (s.art === 'beloep' || s.art === 'oppgjoersform') && s.saerskilt ? [s.id] : []
    )
  );
  const lagene = v.flatMap((p) =>
    iPosten.has(p.standpunkt) && typeof p.virkning === 'number' ? [p.virkning] : []
  );
  if (!lagene.length)
    throw new Error(
      'Innsigelsen etter § 34.1.3 svaret leses med, har ingen særskilt post i laget etter.'
    );
  return Math.min(...lagene) - 1;
}

/**
 * Lagene i forholdet og fristen: hver grunn med virkning åpner et nytt lag (`virkninger`).
 * `forskyvning` er lagene svaret på forholdet opptar foran sporet (`lagFraForholdet`), og 0 for
 * forholdet selv. `staar` er innsigelsene fra svarene før som svaret leses med (VS-U119, VS-U96
 * punkt 12): hver bestemmelse åpner laget der standpunktet til varselet ville stått, uten
 * standpunkt i laget (`dagerILaget`, linjen).
 */
export function virkningerIForholdetOgFristen(
  svar: Svarinnhold,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  staar: readonly VarselIKravet[] = []
): Standpunktsvirkning[] {
  const ut: Standpunktsvirkning[] = [];
  let lag = 1;
  let etterInnsigelseOmTap = false;
  const iLaget = () => lag;
  const igjen = [...new Set(staar.map((x) => x.hjemmel))].sort(
    (a, b) => plassenForVarselet(a) - plassenForVarselet(b)
  );
  const lesMedFoer = (plass: number) => {
    while (igjen.length && plassenForVarselet(igjen[0]!) < plass) {
      const hjemmel = igjen.shift()!;
      lag++;
      if (hjemmel === '33.4' || hjemmel === '33.6.2') etterInnsigelseOmTap = true;
    }
  };
  for (const s of svar.standpunkter) {
    lesMedFoer(plassenForStandpunktet(s));
    if (s.art === 'rettidighet') {
      const virker = !s.iTide && hjemmelenGjelder(s.hjemmel, paaberopelse, regler);
      const virkning = virker || etterInnsigelseOmTap ? iLaget() : 'uten_virkning';
      if (virker) lag++;
      // KA-U84, KA-U86: de øvrige standpunktene til fristkravet følger etter § 33.4 og § 33.6.2.
      if (virker && (s.hjemmel === '33.4' || s.hjemmel === '33.6.2')) etterInnsigelseOmTap = true;
      ut.push({ standpunkt: s.id, art: s.art, virkning });
    } else if (s.art === 'ikke_svar') {
      // VS-U95: standpunktet åpner ikke et lag. KA-U84, VS-U88 punkt 16: etter § 33.4 står det i laget.
      const virkning = etterInnsigelseOmTap ? iLaget() : 'uten_virkning';
      ut.push({ standpunkt: s.id, art: s.art, virkning });
    } else if (s.art === 'oppgjoersform' && s.aksepterer) {
      ut.push({ standpunkt: s.id, art: s.art, virkning: 'uten_virkning' });
    } else if (s.art === 'spesifisering') {
      // VS-U4: for sent spesifisert gir prinsipalt det byggherren mener at byggherren måtte forstå at TE hadde krav på.
      const virkning = s.iTide && !etterInnsigelseOmTap ? 'uten_virkning' : iLaget();
      if (!s.iTide) lag++;
      ut.push({ standpunkt: s.id, art: s.art, virkning });
    } else if (s.art === 'hindring') {
      // Vedtaket 05.10 (#211): uten fremdriftshindring står dagene som et videre subsidiært standpunkt.
      // LV-U85 punkt 11.
      const virkning =
        s.oppfylt && !etterInnsigelseOmTap && forskyvning === 0 ? 'uten_virkning' : iLaget();
      if (!s.oppfylt) lag++;
      ut.push({ standpunkt: s.id, art: s.art, virkning });
    } else if (
      s.art === 'forhold' ||
      s.art === 'beloep' ||
      s.art === 'oppgjoersform' ||
      s.art === 'justering' ||
      s.art === 'dager'
    ) {
      ut.push({ standpunkt: s.id, art: s.art, virkning: iLaget() });
    } else utenGren(s);
  }
  return ut;
}
