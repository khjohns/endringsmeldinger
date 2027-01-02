/**
 * Oppgjøret av det som er bestridt (EO-U72–EO-U75, #3280): postene som står til en ny post erstatter
 * dem, det kravet eller den nye posten gjør dem til, og forskjellen. Et avslag endrer ikke noe av
 * det (EO-U73 ledd 1). En post, et fradrag og dager regnes likt.
 */

import { beloep, type Oere } from '../regler/beloep.ts';
import {
  dagsvarene,
  fristnoekkel,
  innholdIFristen,
  type Dagsvaret,
  type FristIKravet,
} from '../spor/frist/format.ts';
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
 * De bestridte utsagnene i gruppen til kravet: det kravposten oppgir (EO-U75), og alle om fristen.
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

/** De bestridte utsagnene en frist i kravet gjelder (EO-U73, EO-U96). */
export const bestridtAvFristen = (
  bestridt: readonly BestridtUtsagn[],
  { bestrider }: Pick<FristIKravet, 'bestrider'>
): BestridtUtsagn[] => bestridt.filter((b) => bestrider?.includes(b.id));

const bestridtAvFristene = (
  bestridt: readonly BestridtUtsagn[],
  frister: readonly Pick<FristIKravet, 'bestrider'>[]
): BestridtUtsagn[] => bestridt.filter((b) => frister.some((f) => f.bestrider?.includes(b.id)));

/** De bestridte utsagnene fristene i kravet gjelder. En post uten en frist i kravet er bestridt uten krav (EO-U97). */
export const bestridtAvFristkravet = (
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>
): BestridtUtsagn[] => bestridtAvFristene(bestridt, innholdIFristen(krav).frister);

/** Kravet gjelder ikke alt saken bestrider om fristen (EO-U96). */
const gjelderBareNoe = (
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>
): boolean =>
  bestridtAvFristkravet(bestridt, krav).length <
  bestridtAvKravet(bestridt, { spor: 'frist' }).length;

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

const harFristen = (b: BestridtUtsagn, frist: Omit<Postfrist, 'dager'>): boolean =>
  somStaar([b]).some((p) => gjelderFristen(p, frist));

/**
 * Utsagnene en frist i et nytt krav gjelder når totalentreprenøren ikke oppgir dem: postene med fristen,
 * samlet (EO-U73), eller det eneste som er bestridt. `null` når det kan være flere, eller når `erOver` sier
 * at noe av det ikke lenger er bestridt (EO-U96).
 */
export function utsagneneFristenGjelder(
  frist: Omit<Postfrist, 'dager'>,
  bestridt: readonly BestridtUtsagn[],
  erOver: (b: BestridtUtsagn) => boolean
): BestridtUtsagn[] | null {
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  const med = omFristen.filter((b) => harFristen(b, frist));
  const mulige = med.length
    ? [...med, ...omFristen.filter((b) => !somStaar([b]).length)]
    : omFristen;
  const ettOppgjoer = mulige.every((b) => gjelderSammePost(b, mulige[0]!));
  return ettOppgjoer || (med.length === mulige.length && !mulige.some(erOver)) ? mulige : null;
}

/** Hva brevet med fristkravet sier at kravet gjelder. Det som er klart av postene, sies ikke. */
export interface KravetGjelder {
  /** Alt kravet gjelder, når det bare er noe av det som er bestridt om fristen, eller når det er uklart. */
  kravet: BestridtUtsagn[] | null;
  /** Fristene som gjelder noe annet enn de andre fristene i kravet, når postene ikke viser det. */
  fristene: FristIKravet[];
}

export function kravetGjelder(
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>
): KravetGjelder {
  const { frister } = innholdIFristen(krav);
  const iKravet = bestridtAvFristkravet(bestridt, krav);
  const uklare = frister.filter((f) => {
    const klart = utsagneneFristenGjelder(f, bestridt, () => false);
    const mot = bestridtAvFristen(bestridt, f);
    return klart?.length !== mot.length || mot.some((b) => !klart.includes(b));
  });
  const gjelderDetSamme = frister.every(
    (f) => bestridtAvFristen(bestridt, f).length === iKravet.length
  );
  const nevnes = gjelderBareNoe(bestridt, krav) || (gjelderDetSamme && uklare.length > 0);
  return { kravet: nevnes ? iKravet : null, fristene: gjelderDetSamme ? [] : uklare };
}

/**
 * Setningen om dagene sier hvilke poster endringen gjelder: Kravet gjelder ikke alt som er bestridt, andre
 * bestridte poster har dager for den samme fristen, eller ingen har den (EO-U96).
 */
export function posteneMaaNevnes(
  { staar, frist }: Fristendring,
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>
): boolean {
  if (gjelderBareNoe(bestridt, krav)) return true;
  const alle = somStaar(bestridtAvKravet(bestridt, { spor: 'frist' }));
  const medFristen = alle.filter((p) => gjelderFristen(p, frist));
  return staar.length < (medFristen.length ? medFristen : alle).length;
}

/** Fristen står i en bestridt post, men ikke i noen av dem den er oppgitt å gjelde (EO-U96). */
export function fristenErIEnAnnenPost(
  frist: Omit<FristIKravet, 'id' | 'dager'>,
  bestridt: readonly BestridtUtsagn[]
): boolean {
  const mot = bestridtAvFristen(bestridt, frist);
  return (
    bestridt.some((b) => harFristen(b, frist)) &&
    !mot.some((b) => !somStaar([b]).length || harFristen(b, frist))
  );
}

/**
 * Bestridte utsagn `forrige` krav gjelder, og som det nye fristkravet ikke gjelder. Kravet for dem er
 * trukket (EO-U76 punkt 1, EO-U96).
 */
export function ikkeLengerIFristkravet(
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'innhold'>,
  forrige: Pick<Krav, 'innhold'> | null
): BestridtUtsagn[] {
  if (!forrige) return [];
  const mot = bestridtAvFristkravet(bestridt, krav);
  return bestridtAvFristkravet(bestridt, forrige).filter(
    (b) => !mot.some((x) => gjelderSammePost(b, x))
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

/** Dagene som står for fristen i utsagnene den gjelder, til sammen, når en post har den. */
export const dageneFristenHar = (
  frist: Omit<FristIKravet, 'id' | 'dager'>,
  bestridt: readonly BestridtUtsagn[]
): number | undefined =>
  dageneSomStaar(bestridtAvFristen(bestridt, frist)).get(fristnoekkel(frist));

/** Utsagnene der svaret avslår alle fristene som er krevd mot dem (EO-U73 ledd 1, EO-U75). */
export const avslaattOmFristen = (
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): BestridtUtsagn[] =>
  bestridt.filter((b) => {
    const mot = svarene.filter((f) =>
      bestridtAvFristen(bestridt, f).some((x) => gjelderSammePost(b, x))
    );
    return mot.length > 0 && mot.every((f) => f.avslaatt);
  });

/** Det en frist i kravet, eller i svaret på det, gjør dagene i postene den gjelder til (EO-U73 ledd 2). */
export function dageneBlir(
  frister: readonly Dagfrist[],
  bestridt: readonly BestridtUtsagn[]
): Fristendring[] {
  return frister.map((f) => {
    const poster = somStaar(bestridtAvFristen(bestridt, f));
    const medFristen = poster.filter((p) => gjelderFristen(p, f));
    return {
      spor: 'frist',
      staar: medFristen.length ? medFristen : poster,
      // Et krav som ikke er sendt, mangler navnet på en registrert frist.
      frist: fristeneI(medFristen).find((x) => fristnoekkel(x) === fristnoekkel(f)) ?? f,
      blir: f.dager,
      forskjellen: f.dager - (dageneFristenHar(f, bestridt) ?? 0),
    };
  });
}

/** Dagene i postene bak `bestridt` som ingen av `endringer` gjelder, per frist. De står uendret (EO-U84). */
export function dageneUtenEndring(
  bestridt: readonly BestridtUtsagn[],
  endringer: readonly Fristendring[]
): Fristendring[] {
  const perFrist = new Map<string, Fristendring>();
  for (const post of somStaar(bestridt))
    for (const { dager, ...frist } of fristeneI([post])) {
      const noekkel = fristnoekkel(frist);
      const endres = endringer.some(
        (e) => fristnoekkel(e.frist) === noekkel && e.staar.some((p) => p.id === post.id)
      );
      if (endres) continue;
      const foer = perFrist.get(noekkel);
      perFrist.set(noekkel, {
        spor: 'frist',
        staar: [...(foer?.staar ?? []), post],
        frist,
        blir: (foer?.blir ?? 0) + dager,
        forskjellen: 0,
      });
    }
  return [...perFrist.values()];
}

/**
 * Dagene etter svaret: postene som står når svaret avslår alt som er krevd mot dem, det svaret gjør
 * fristene i de andre postene til, og dagene i de postene som det ikke er krevd noe for. Avslås bare noe
 * av det som er krevd mot en post, står dagene for den fristen.
 */
export function dageneEtterSvaret(
  svarene: readonly Dagsvaret[],
  bestridt: readonly BestridtUtsagn[]
): { staar: StaaendePost[]; endringer: Fristendring[]; uendret: Fristendring[] } {
  const avslaatt = avslaattOmFristen(svarene, bestridt);
  const resten = bestridt.filter((b) => !avslaatt.includes(b));
  const blir = svarene.flatMap((f) => {
    if (!f.avslaatt) return [f];
    const mot = bestridtAvFristen(bestridt, f);
    return mot.length && mot.every((b) => avslaatt.includes(b))
      ? []
      : [{ ...f, dager: dageneFristenHar(f, resten) ?? 0 }];
  });
  const endringer = dageneBlir(blir, resten);
  return {
    staar: somStaar(avslaatt),
    endringer,
    uendret: dageneUtenEndring(bestridtAvFristene(resten, svarene), endringer),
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
  | Fristendring;

/** `staar` er postene fristen gjelder, og tom når det bestridte ikke har noen post bak seg. */
export type Fristendring = { spor: 'frist'; staar: StaaendePost[] } & Dagene;

/** En frist i kravet, eller i svaret på det, med dagene den skal bli. */
type Dagfrist = Omit<FristIKravet, 'id'>;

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

/** Et krav, eller avslaget i svaret på det. */
export type KravEllerAvslag =
  | { krav: Pick<Krav, 'spor' | 'innhold'> }
  | { krav: Krav; avslag: Pick<Svar, 'standpunkter' | 'utregning'> };

/** De bestridte utsagnene kravet gjelder, eller dem der svaret avslår hele kravet (EO-U73 ledd 1). */
export function utsagneneDetGjelder(
  bestridt: readonly BestridtUtsagn[],
  x: KravEllerAvslag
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
  if ('avslag' in x) return avslaattOmFristen(dagsvarene(x.krav, x.avslag), bestridt);
  return bestridtAvFristkravet(bestridt, krav);
}
