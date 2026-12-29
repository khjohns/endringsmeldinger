/**
 * Oppgjøret av det som er bestridt (EO-U72–EO-U75, #3280): postene som står til en ny post erstatter
 * dem, det kravet eller den nye posten gjør dem til, og forskjellen. Et avslag endrer ikke noe av
 * det (EO-U73 ledd 1). En post, et fradrag og dager regnes likt.
 */

import { beloep, type Oere } from '../regler/beloep.ts';
import { fristnoekkel, type Dagsvaret } from '../spor/frist/format.ts';
import type { BeloepIPosten } from '../spor/vederlag/format.ts';
import type {
  Bestridelsesgruppe,
  BestridtUtsagn,
  Kravet,
  Postfrist,
  StaaendePost,
} from '../typer.ts';

/**
 * Et fradrag: en post om vederlag under 0 kr, eller uten beløp etter enhetsprisene (GFK-U37,
 * GFK-U38). Et avslag har ikke spor og er aldri et fradrag.
 */
export const erFradrag = (p: { spor?: string; fradrag?: boolean; beloep?: number }): boolean =>
  p.spor === 'vederlag' && (p.fradrag === true || (p.beloep !== undefined && p.beloep < 0));

/** Postene bak de bestridte utsagnene, hver én gang. */
export const somStaar = (bestridt: readonly BestridtUtsagn[]): StaaendePost[] => [
  ...new Map(bestridt.flatMap((b) => b.staar ?? []).map((p) => [p.id, p])).values(),
];

/** Det en post som svarer på kravet mot de bestridte utsagnene, erstatter: utsagnene og postene bak dem. */
export const erstattesMed = (bestridt: readonly BestridtUtsagn[]): string[] => [
  ...new Set([...bestridt, ...somStaar(bestridt)].map((x) => x.id)),
];

/** Postene som står når byggherren avslår kravet mot dem, uten dem en post i samme endringsordre erstatter. */
export const staarEtterAvslaget = (
  bestridt: readonly BestridtUtsagn[],
  erstattet: ReadonlySet<string>
): StaaendePost[] => somStaar(bestridt).filter((p) => !erstattet.has(p.id));

/** Gruppen det bestridte utsagnet hører til (EO-U49 punkt 23, EO-U59 regel 6). */
export const gruppen = (b: Pick<Kravet, 'spor' | 'saerskilt'>): Bestridelsesgruppe =>
  b.spor === 'frist' ? 'frist' : b.saerskilt ? 'produktivitet' : 'vederlagsjustering';

const iGruppen = (bestridt: readonly BestridtUtsagn[], g: Bestridelsesgruppe) =>
  bestridt.filter((b) => gruppen(b) === g);

/** Utsagnet kravposten bestrider: det totalentreprenøren oppgir, eller det eneste i gruppen (EO-U75). */
export function utsagnetKravpostenBestrider(
  bestridt: readonly BestridtUtsagn[],
  oppgitt: string | undefined,
  saerskilt?: Kravet['saerskilt']
): string | undefined {
  const utsagnene = iGruppen(bestridt, gruppen({ spor: 'vederlag', saerskilt }));
  return oppgitt ?? (utsagnene.length === 1 ? utsagnene[0].id : undefined);
}

/**
 * De bestridte utsagnene kravet står mot: det kravposten oppgir (EO-U75), og alle i gruppen for
 * fristen, som har ett krav.
 */
export function bestridtAvKravet(
  bestridt: readonly BestridtUtsagn[],
  kravet: Pick<Kravet, 'spor' | 'saerskilt'>,
  bestrider?: string
): BestridtUtsagn[] {
  const utsagnene = iGruppen(bestridt, gruppen(kravet));
  if (kravet.spor === 'frist') return utsagnene;
  const id = utsagnetKravpostenBestrider(bestridt, bestrider, kravet.saerskilt);
  return utsagnene.filter((b) => b.id === id);
}

/** Vederlagskravet for det som står bak ett eller flere bestridte utsagn. */
export interface KravetOmPosten<K> {
  staar: StaaendePost[];
  krav: K[];
}

/**
 * Kravpostene i vederlagskravet, samlet for det de står mot. Utsagn med den
 * samme posten bak seg, som to avslag på hver sin kravpost, er ett oppgjør.
 */
export function vederlagskravetPerPost<K extends Pick<BeloepIPosten, 'saerskilt' | 'bestrider'>>(
  bestridt: readonly BestridtUtsagn[],
  kravene: readonly K[]
): KravetOmPosten<K>[] {
  const perPost = new Map<string, KravetOmPosten<K>>();
  for (const krav of kravene) {
    const mot = bestridtAvKravet(
      bestridt,
      { spor: 'vederlag', saerskilt: krav.saerskilt },
      krav.bestrider
    );
    if (!mot.length) continue;
    const staar = somStaar(mot);
    const noekkel = (staar.length ? staar : mot).map((x) => x.id).join();
    const foer = perPost.get(noekkel);
    perPost.set(noekkel, { staar, krav: [...(foer?.krav ?? []), krav] });
  }
  return [...perPost.values()];
}

/** Summen, eller `null` når et av beløpene er ukjent. */
export const summenAv = (beloepene: readonly (Oere | null)[]): Oere | null =>
  beloepene.reduce<Oere | null>((sum, b) => (sum === null || b === null ? null : sum + b), 0n);

/** Beløpet som står, i øre: 0 uten noen post, og `null` når en post er uten beløp. */
export const beloepetSomStaar = (staar: readonly StaaendePost[]): Oere | null =>
  summenAv(
    staar.map((p) => (p.spor === 'vederlag' && p.beloep !== undefined ? beloep(p.beloep) : null))
  );

/** Det postene skal bli, det som står, og forskjellen, i øre. `null` når det er ukjent. */
export interface Oppgjoeret {
  foer: Oere | null;
  blir: Oere | null;
  forskjellen: Oere | null;
}

/**
 * Kravet, eller beløpet byggherren godkjenner i et svar på det, mot det som står (EO-U73 ledd 2).
 * Mot et fradrag er kravet det totalentreprenøren krever i tillegg (EO-U58, EO-U72), og ellers er
 * det beløpet posten skal bli.
 */
export function kravetMotDetSomStaar(
  krevd: Oere | null,
  staar: readonly StaaendePost[]
): Oppgjoeret {
  const foer = beloepetSomStaar(staar);
  const blir = staar.some(erFradrag) ? summenAv([foer, krevd]) : krevd;
  return { foer, blir, forskjellen: blir === null || foer === null ? null : blir - foer };
}

/** Dagene en frist skal bli, og forskjellen fra det som står. */
export interface Dagene {
  frist: Omit<Postfrist, 'dager'>;
  blir: number;
  forskjellen: number;
}

const fristeneI = (postene: readonly StaaendePost[]): Postfrist[] =>
  postene.flatMap((p) => (p.spor === 'frist' ? p.frister : []));

/** Posten har dager for fristen. */
export const gjelderFristen = (p: StaaendePost, frist: Omit<Postfrist, 'dager'>): boolean =>
  fristeneI([p]).some((f) => fristnoekkel(f) === fristnoekkel(frist));

/**
 * Utsagnene om fristen der svaret avslår hele kravet mot posten bak dem (EO-U73 ledd 1, EO-U75):
 * kravet om fristene i posten, og om fristene ingen av de bestridte postene har. Er det ingen av
 * dem, er det hele kravet som er avslått.
 */
export function avslaattOmFristen(
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): BestridtUtsagn[] {
  if (!svarene.length) return [];
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  const harFristen = (utsagn: readonly BestridtUtsagn[], f: Dagsvaret) =>
    somStaar(utsagn).some((p) => gjelderFristen(p, f));
  return omFristen.filter((b) => {
    const beroert = svarene.filter((f) => harFristen([b], f) || !harFristen(omFristen, f));
    return (beroert.length ? beroert : svarene).every((f) => f.avslaatt);
  });
}

export function dageneSomStaar(bestridt: readonly BestridtUtsagn[]): ReadonlyMap<string, number> {
  const dager = new Map<string, number>();
  for (const f of fristeneI(somStaar(bestridt))) {
    const noekkel = fristnoekkel(f);
    dager.set(noekkel, (dager.get(noekkel) ?? 0) + f.dager);
  }
  return dager;
}

/** Postene som står når svaret avslår kravet mot dem, og det svaret gjør dagene i de andre til. */
export function dageneEtterSvaret(
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): { staar: StaaendePost[]; endringer: Oppgjoersendring[] } {
  const avslaatt = avslaattOmFristen(svarene, bestridt);
  const resten = bestridtAvKravet(bestridt, { spor: 'frist' }).filter((b) => !avslaatt.includes(b));
  const foer = dageneSomStaar(resten);
  const blir = svarene.flatMap(({ avslaatt: avslag, dager, ...frist }) => {
    const dagene = avslag ? foer.get(fristnoekkel(frist)) : dager;
    return dagene === undefined ? [] : [{ ...frist, dager: dagene }];
  });
  return {
    staar: somStaar(avslaatt),
    endringer: dageneBlir(blir, resten),
  };
}

/**
 * Dagene per frist mot det som står (EO-U73 ledd 2). En frist bare den ene siden har, er 0 dager i
 * den andre, og dagene i flere poster for samme frist legges sammen.
 */
export function dageneMotDetSomStaar(
  blir: readonly Postfrist[],
  staar: readonly StaaendePost[]
): Dagene[] {
  const dagene = new Map<string, Dagene>();
  for (const { dager, ...frist } of blir) {
    const k = fristnoekkel(frist);
    const sum = (dagene.get(k)?.blir ?? 0) + dager;
    dagene.set(k, { frist, blir: sum, forskjellen: sum });
  }
  for (const { dager, ...frist } of fristeneI(staar)) {
    const k = fristnoekkel(frist);
    const { blir: nye, forskjellen } = dagene.get(k) ?? { blir: 0, forskjellen: 0 };
    dagene.set(k, { frist, blir: nye, forskjellen: forskjellen - dager });
  }
  return [...dagene.values()];
}

/** Det et krav eller et svar gjør med det som står: beløpet i øre for postene, eller dagene for én frist. */
export type Oppgjoersendring =
  | { spor: 'vederlag'; staar: StaaendePost[]; blir: Oere; foer: Oere; forskjellen: Oere }
  | ({ spor: 'frist' } & Dagene);

/**
 * Hva kravet, eller beløpene byggherren godkjenner i svaret på det, gjør postene det gjelder til.
 * Uten et beløp å regne med, eller uten en post som står, er det ingen endring.
 */
export const posteneBlir = (
  kravene: readonly BeloepIPosten[],
  bestridt: readonly BestridtUtsagn[]
): Oppgjoersendring[] =>
  vederlagskravetPerPost(bestridt, kravene).flatMap(({ staar, krav }) => {
    const { blir, foer, forskjellen } = kravetMotDetSomStaar(
      summenAv(krav.map((k) => k.beloep)),
      staar
    );
    return staar.length && blir !== null && foer !== null && forskjellen !== null
      ? [{ spor: 'vederlag', staar, blir, foer, forskjellen }]
      : [];
  });

/** Som `posteneBlir`, for dagene per frist. */
export function dageneBlir(
  frister: readonly Postfrist[],
  bestridt: readonly BestridtUtsagn[]
): Oppgjoersendring[] {
  const staar = somStaar(bestridtAvKravet(bestridt, { spor: 'frist' }));
  return staar.length
    ? dageneMotDetSomStaar(frister, staar).map((d) => ({ spor: 'frist', ...d }))
    : [];
}
