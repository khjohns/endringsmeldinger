/**
 * Oppgjøret av det som er bestridt (EO-U72–EO-U75, #3280): postene som står til en ny post erstatter
 * dem, det kravet eller den nye posten gjør dem til, og forskjellen. Et avslag endrer ikke noe av
 * det (EO-U73 ledd 1). En post, et fradrag og dager regnes likt.
 */

import { beloep, type Oere } from '../regler/beloep.ts';
import { dagsvarene, fristnoekkel, innholdIFristen, type Dagsvaret } from '../spor/frist/format.ts';
import {
  krevdIVederlaget,
  vederlagskravetErAvslaatt,
  type BeloepIPosten,
} from '../spor/vederlag/format.ts';
import type {
  Bestridelsesgruppe,
  BestridtUtsagn,
  Krav,
  Kravet,
  Postfrist,
  StaaendePost,
  Svar,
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

/** Utsagnene er det samme, eller har den samme posten bak seg (EO-U76 punkt 4). */
export function gjelderSammePost(a: BestridtUtsagn, b: BestridtUtsagn): boolean {
  const ider = new Set(erstattesMed([a]));
  return erstattesMed([b]).some((id) => ider.has(id));
}

/** Postene bak utsagnene `mine` som utsagnene `andre` også har bak seg. */
export function fellesPoster(
  mine: readonly BestridtUtsagn[],
  andre: readonly BestridtUtsagn[]
): StaaendePost[] {
  const ider = new Set(erstattesMed(andre));
  return somStaar(mine).filter((p) => ider.has(p.id));
}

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

/** De bestridte utsagnene fristkravet gjelder: dem kravet oppgir, ellers alle om fristen (EO-U96). */
export function bestridtAvFristkravet(
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>
): BestridtUtsagn[] {
  const { bestrider } = innholdIFristen(krav);
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  return bestrider ? omFristen.filter((b) => bestrider.includes(b.id)) : omFristen;
}

/** De bestridte utsagnene kravposten står mot (EO-U75). */
export const bestridtAvKravposten = (
  bestridt: readonly BestridtUtsagn[],
  { saerskilt, bestrider }: Pick<BeloepIPosten, 'saerskilt' | 'bestrider'>
): BestridtUtsagn[] => bestridtAvKravet(bestridt, { spor: 'vederlag', saerskilt }, bestrider);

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
 * Fristen gjelder utsagnet når posten bak det har dager for den. Et utsagn uten post, og en frist
 * ingen av postene om fristen har, kan ikke knyttes til én post: Da gjelder fristen utsagnet.
 */
function fristenGjelder(
  frist: Omit<Postfrist, 'dager'>,
  b: BestridtUtsagn,
  omFristen: readonly BestridtUtsagn[]
): boolean {
  const harFristen = (utsagn: readonly BestridtUtsagn[]) =>
    somStaar(utsagn).some((p) => gjelderFristen(p, frist));
  return !somStaar([b]).length || harFristen([b]) || !harFristen(omFristen);
}

/** Utsagnene i `mot`, som er dem fristkravet gjelder, en frist i kravet gjelder. */
export const utsagneneFristenGjelder = (
  frist: Omit<Postfrist, 'dager'>,
  mot: readonly BestridtUtsagn[]
): BestridtUtsagn[] => mot.filter((b) => fristenGjelder(frist, b, mot));

/**
 * En frist i et nytt fristkrav kan gjelde flere poster, og `erOver` sier at minst én av dem ikke lenger
 * er bestridt. Da må kravet oppgi hvilke det gjelder (EO-U76 punkt 4, EO-U96).
 */
export function uklartHvilkePoster(
  frister: readonly Omit<Postfrist, 'dager'>[],
  bestridt: readonly BestridtUtsagn[],
  erOver: (b: BestridtUtsagn) => boolean
): boolean {
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  return frister.some((f) => {
    const utsagnene = utsagneneFristenGjelder(f, omFristen);
    return utsagnene.some(erOver) && utsagnene.some((b) => !gjelderSammePost(b, utsagnene[0]!));
  });
}

/**
 * Bestridte utsagn `forrige` krav gjelder, og som fristkravet ikke gjelder når det oppgir andre. Kravet
 * for dem er trukket (EO-U76 punkt 1, EO-U96).
 */
export function ikkeLengerIFristkravet(
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>,
  forrige: Pick<Krav, 'innhold'> | null
): BestridtUtsagn[] {
  if (!forrige || !innholdIFristen(krav).bestrider) return [];
  const mot = bestridtAvFristkravet(bestridt, krav);
  return utsagneneDetGjelder(bestridt, { krav: { spor: 'frist', ...forrige } }).filter(
    (b) => !mot.some((x) => gjelderSammePost(b, x))
  );
}

/** En frist i kravet som står i en bestridt post, men ikke i noen av dem kravet oppgir (EO-U96). */
export function fristenIEnAnnenPost(
  krav: Pick<Krav, 'innhold'>,
  bestridt: readonly BestridtUtsagn[]
): Omit<Postfrist, 'dager'> | null {
  const mot = bestridtAvFristkravet(bestridt, krav);
  const krevd = new Set(innholdIFristen(krav).frister.map(fristnoekkel));
  return (
    fristeneI(somStaar(bestridt)).find(
      (f) => krevd.has(fristnoekkel(f)) && !mot.some((b) => fristenGjelder(f, b, bestridt))
    ) ?? null
  );
}

export function dageneSomStaar(bestridt: readonly BestridtUtsagn[]): ReadonlyMap<string, number> {
  const dager = new Map<string, number>();
  for (const f of fristeneI(somStaar(bestridt))) {
    const noekkel = fristnoekkel(f);
    dager.set(noekkel, (dager.get(noekkel) ?? 0) + f.dager);
  }
  return dager;
}

/**
 * Svarene på det som er krevd. En frist som står uendret i kravet, og som svaret lar stå, er ikke et
 * krav svaret kan avslå eller godkjenne (EO-U84).
 */
function svarenePaaKravet(
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): Dagsvaret[] {
  const staar = dageneSomStaar(bestridtAvKravet(bestridt, { spor: 'frist' }));
  return svarene.filter(
    (f) => staar.get(fristnoekkel(f)) !== f.krevd || !(f.avslaatt || f.dager === f.krevd)
  );
}

/**
 * Utsagnene om fristen der svaret avslår alt som er krevd mot dem (EO-U73 ledd 1, EO-U75). Er ikke
 * noe krevd mot utsagnet, gjelder ikke svaret det.
 */
export function avslaattOmFristen(
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): BestridtUtsagn[] {
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  const paaKravet = svarenePaaKravet(svarene, bestridt);
  return omFristen.filter((b) => {
    const beroert = paaKravet.filter((f) => fristenGjelder(f, b, omFristen));
    return beroert.length > 0 && beroert.every((f) => f.avslaatt);
  });
}

/** Postene som står når svaret avslår kravet mot dem, og det svaret gjør fristene som er krevd, til. */
export function dageneEtterSvaret(
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): { staar: StaaendePost[]; endringer: Oppgjoersendring[] } {
  const avslaatt = avslaattOmFristen(svarene, bestridt);
  const resten = bestridtAvKravet(bestridt, { spor: 'frist' }).filter((b) => !avslaatt.includes(b));
  const foer = dageneSomStaar(resten);
  const blir = svarenePaaKravet(svarene, bestridt).flatMap((f) => {
    const dager = f.avslaatt ? foer.get(fristnoekkel(f)) : f.dager;
    return dager === undefined ? [] : [{ ...f, dager }];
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
  /** `staar` er postene fristen gjelder. */
  | ({ spor: 'frist'; staar: StaaendePost[] } & Dagene);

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

/**
 * Dagene i et krav, eller i svaret på det, mot det som står. En frist kravet ikke nevner, er ikke
 * krevd, og er ikke med (EO-U84, EO-U97).
 */
function dageneIKravet(
  frister: readonly Postfrist[],
  bestridt: readonly BestridtUtsagn[]
): { staar: StaaendePost[]; dagene: Dagene[] } {
  const staar = somStaar(bestridtAvKravet(bestridt, { spor: 'frist' }));
  const nevnt = new Set(frister.map(fristnoekkel));
  const dagene = dageneMotDetSomStaar(frister, staar);
  return { staar, dagene: dagene.filter((d) => nevnt.has(fristnoekkel(d.frist))) };
}

/** Som `posteneBlir`, for dagene per frist. */
export function dageneBlir(
  frister: readonly Postfrist[],
  bestridt: readonly BestridtUtsagn[]
): Oppgjoersendring[] {
  const { staar, dagene } = dageneIKravet(frister, bestridt);
  if (!staar.length) return [];
  return dagene.map((d) => {
    const medFristen = staar.filter((p) => gjelderFristen(p, d.frist));
    return { spor: 'frist', staar: medFristen.length ? medFristen : staar, ...d };
  });
}

/** Utsagnene om fristen som `dagene` endrer. */
function medEndretFrist(
  bestridt: readonly BestridtUtsagn[],
  dagene: readonly Pick<Dagene, 'frist' | 'forskjellen'>[]
): BestridtUtsagn[] {
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  const endret = dagene.filter((d) => d.forskjellen !== 0);
  return omFristen.filter((b) => endret.some(({ frist }) => fristenGjelder(frist, b, omFristen)));
}

/** Et krav, svaret på det, eller avslaget i svaret. */
export type KravSvarEllerAvslag =
  | { krav: Pick<Krav, 'spor' | 'innhold'> }
  | { krav: Krav; svar: Pick<Svar, 'utregning'> }
  | { krav: Krav; avslag: Pick<Svar, 'standpunkter' | 'utregning'> };

/**
 * De bestridte utsagnene `x` gjelder:
 * - kravet: utsagnene det står mot. En frist som står uendret, er ikke et krav (EO-U84).
 * - svaret: utsagnene kravet gjelder, og dem svaret endrer dagene i (EO-U92 tilfelle 1, VS-U146
 *   punkt 12).
 * - avslaget: utsagnene kravet gjelder, der hele kravet er avslått (EO-U73 ledd 1).
 */
export function utsagneneDetGjelder(
  bestridt: readonly BestridtUtsagn[],
  x: KravSvarEllerAvslag
): BestridtUtsagn[] {
  const { krav } = x;
  if (krav.spor === 'forhold') return [];
  if (krav.spor === 'vederlag') {
    const kravene = krevdIVederlaget(krav);
    const avslag = 'avslag' in x ? x.avslag : null;
    return bestridt.filter((b) => {
      const mot = kravene.filter((k) => bestridtAvKravposten(bestridt, k).includes(b));
      return (
        mot.length > 0 &&
        (!avslag || mot.every((k) => vederlagskravetErAvslaatt(avslag, k.gjelder)))
      );
    });
  }
  const mot = bestridtAvFristkravet(bestridt, krav);
  if ('avslag' in x) return avslaattOmFristen(dagsvarene(x.krav, x.avslag), mot);
  const { dagene } = dageneIKravet(innholdIFristen(krav).frister, mot);
  const iKravet = medEndretFrist(mot, dagene);
  if (!('svar' in x)) return iKravet;
  const endringer = dageneEtterSvaret(dagsvarene(x.krav, x.svar), mot).endringer;
  const iSvaret = medEndretFrist(
    mot,
    endringer.flatMap((e) => (e.spor === 'frist' ? [e] : []))
  );
  return mot.filter((b) => iKravet.includes(b) || iSvaret.includes(b));
}
