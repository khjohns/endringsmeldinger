/**
 * Byggherrens innsigelser mot varslene som sto før brevet (#2750, MM-U60 punkt 3 og 19, VS-U81), og
 * svarene de leses av. Regelen for vederlaget står her (`lesStandpunktene`), og for fristen og
 * forholdet i `paaberopelsenSomStaar`.
 * Skrivingen regner den én gang per svar og gir den til frysingen og brevteksten. Kommandoen,
 * utkastlaget og nyttelasten leser den samme.
 */

import { dagenSendt, dokumenterI, erRegistrert, foerDagen } from '../format/leser.ts';
import {
  type InnsigelseFoer,
  type StandpunktTilVarselet,
  utenStandpunkterForanEldreKrav,
} from '../frosset/standpunkt.ts';
import { paaberopelsenSomStaar } from '../spor/frist/frysing.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import { kravposterI, varselhjemmel } from '../spor/vederlag/format.ts';
import {
  varseletForKravposten,
  varseletPostenGjelder,
  varslerIEldreKrav,
  varslerIEldreKravVedSvarene,
} from '../spor/vederlag/utledning.ts';
import {
  erKravpostvarselhjemmel,
  erVarselhjemmel,
  erVederlagsvarselhjemmel,
  type Innsigelseshjemmel,
  type Krav,
  type Kravpostvarselhjemmel,
  type Kravspor,
  type Spor,
  type Svar,
  type Varselhjemmel,
  type Vederlagsvarselhjemmel,
} from '../typer.ts';
import { falletVedEgetTrekk, svareneI } from './bortfallet.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import { kravversjonenPaaDagen, varselEtter3412KrevesIkke } from './gjeldende.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
export interface SvaretFoer {
  s: Svar;
  dag: string;
  /** Brevet er lagt til (`erRegistrert`). */
  lagtTil: boolean;
  /** Svaret gjelder et varsel som står alene, eller bare varselet i kravet. */
  paaVarselet: boolean;
}

/** Bestemmelsene innsigelsen leses etter i fristen. */
const PAABEROPELSENE_I_FRISTEN: readonly Innsigelseshjemmel[] = ['33.4', '33.6.2', '33.6.1'];

/**
 * Svarene i sporet som står før brevet: svarene med virkning, sendt til og med dagen, i rekkefølgen de
 * ble sendt, og samme dag i rekkefølgen i journalen (OV-U98, OV-U104). Svarene på et varsel som står alene, er med, også kjeden over
 * `erstatter` (VS-U96 punkt 33), og det svarene på et krav som er trukket for seg, sier om varsler
 * som står (punkt 6 og 7). Et svar uten virkning gir ikke opp en innsigelse (MM-U43 punkt 9).
 */
function svareneFoer(p: SakenPaaDagen, spor: Spor): SvaretFoer[] {
  const s = p.saken.spor[spor];
  const falt = spor === 'forhold' ? [] : svarPaaKravTrukketForSeg(p, spor);
  const iFalt = new Set(falt.map((s) => s.id));
  return tilOgMedDagen(p, [...svareneI(s), ...s.svarPaaVarsler, ...falt], s.svarPaaVarsler)
    .flatMap((x) => (iFalt.has(x.s.id) ? omVarselSomStaar(p, x) : [x]))
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
}

const svarPaaKravTrukketForSeg = ({ saken }: SakenPaaDagen, spor: Kravspor): Svar[] =>
  svareneI(saken.bortfalt[spor]).filter((s) => falletVedEgetTrekk(saken, spor, s.gjelder));

/** Svaret med det det sier om varslene som står. */
function omVarselSomStaar({ saken }: SakenPaaDagen, x: SvaretFoer): SvaretFoer[] {
  const standpunkter = x.s.standpunkter.filter(
    (st) => st.art === 'rettidighet' && erVarselhjemmel(st.hjemmel) && !saken.bortfall[st.gjelder]
  );
  return standpunkter.length ? [{ ...x, s: { ...x.s, standpunkter } }] : [];
}

const KRAVPOSTVARSELHJEMLENE: readonly Kravpostvarselhjemmel[] = ['34.3.3', '34.4'];

/** Kravposten i en versjon av et vederlagskrav, med varselet den viser til der. */
interface Henvisning {
  /** Plassen til kravet: hvert krav som er trukket for seg, og sist det som står. */
  krav: number;
  /** Plassen til versjonen i kravet. */
  versjon: number;
  id: string;
  post: string;
  hjemmel: Kravpostvarselhjemmel | null;
  varsel: string | undefined;
}

type Versjonen = Pick<Henvisning, 'krav' | 'versjon'>;

/** Et standpunkt til et varsel, slik det sto etter svaret. */
interface Standpunktet {
  hjemmel: Vederlagsvarselhjemmel;
  /** Kravposten, eller varselet når standpunktet gjelder hver kravpost som viser til det. */
  gjelder: string;
  varsel: string | undefined;
  /** Plassen til kravet svaret gjelder. */
  krav: number;
  iTide: boolean;
  /** Brevet innsigelsen først ble gjort gjeldende i (VS-U96 punkt 6), og plassen til det. */
  dokument: string;
  foerst: number;
  dag: string;
  lagtTil: boolean;
}

/** Vederlagskravene og standpunktene til varslene i rekkefølgen svarene ble sendt. */
interface Lesningen {
  henvisninger: readonly Henvisning[];
  standpunkter: Standpunktet[];
}

/** Hvert krav med saken slik den var mens kravet sto: kravene som er trukket for seg, og det som står. */
function vederlagskravene(p: SakenPaaDagen): SakenPaaDagen[] {
  const { bortfall, bortfalt, spor } = p.saken;
  const trukne = new Map<string, Krav[]>();
  for (const k of bortfalt.vederlag.krav) {
    if (!falletVedEgetTrekk(p.saken, 'vederlag', k.id)) continue;
    const trekket = bortfall[k.id];
    if (p.dag !== null && foerDagen(p.dag, trekket.sendt)) continue;
    trukne.set(trekket.utsagn, [...(trukne.get(trekket.utsagn) ?? []), k]);
  }
  return [
    ...[...trukne.values()].map((krav) => ({
      ...p,
      saken: { ...p.saken, spor: { ...spor, vederlag: { ...bortfalt.vederlag, krav } } },
    })),
    p,
  ];
}

const henvisningeneI = (kravene: readonly SakenPaaDagen[]): Henvisning[] =>
  kravene.flatMap((p, krav) =>
    p.saken.spor.vederlag.krav.flatMap((k, versjon) =>
      kravposterI(k).map((q) => ({
        krav,
        versjon,
        id: k.id,
        post: q.id,
        hjemmel: varselhjemmel(q),
        varsel: varseletForKravposten(p, k, q.id),
      }))
    )
  );

const sisteAv = (
  { standpunkter }: Lesningen,
  passer: (x: Standpunktet) => boolean
): Standpunktet | undefined => standpunkter.filter(passer).at(-1);

/** Kravpostene som har vist til varselet, til og med versjonen. */
const posteneMed = (
  { henvisninger }: Lesningen,
  v: Versjonen,
  hjemmel: Kravpostvarselhjemmel,
  varsel: string
): string[] => [
  ...new Set(
    henvisninger
      .filter((h) => h.hjemmel === hjemmel && h.varsel === varsel)
      .filter((h) => h.krav < v.krav || (h.krav === v.krav && h.versjon <= v.versjon))
      .map((h) => h.post)
  ),
];

/**
 * Byggherrens siste standpunkt til varselet for kravposten i versjonen: det som er sagt om
 * kravposten, ellers det som er sagt om varselet (VS-U96 punkt 34) og innsigelsene for de utelatte
 * kravpostene (VS-U132). Den første innsigelsen gjelder (VS-U96 punkt 6).
 */
function standpunktetTil(
  l: Lesningen,
  v: Versjonen,
  hjemmel: Kravpostvarselhjemmel,
  post: string,
  varsel: string | undefined
): Standpunktet | undefined {
  const siste = (gjelder: string) =>
    sisteAv(
      l,
      (x) =>
        x.hjemmel === hjemmel &&
        x.gjelder === gjelder &&
        (x.varsel === varsel ||
          (x.krav === v.krav && (x.varsel === undefined || varsel === undefined)))
    );
  const eget = siste(post);
  if (eget || varsel === undefined) return eget;
  if (!l.henvisninger.some((h) => h.post === post && h.varsel === varsel && h.hjemmel === hjemmel))
    return undefined;
  const paaVarselet = siste(varsel);
  const innsigelsene = [
    ...(paaVarselet && !paaVarselet.iTide ? [paaVarselet] : []),
    ...innsigelserFraUtelatte(l, v, hjemmel, post, varsel),
  ];
  return innsigelsene.length
    ? innsigelsene.reduce((a, b) => (b.foerst < a.foerst ? b : a))
    : paaVarselet;
}

/**
 * VS-U96 punkt 10 og 33: byggherren har gitt opp innsigelsen mot varselet når den er gitt opp for hver
 * kravpost som har vist til det. Ellers står den, også for de utelatte kravpostene (VS-U132).
 */
function giOppForVarselet(l: Lesningen, v: Versjonen, nytt: Standpunktet): void {
  const { hjemmel, varsel } = nytt;
  if (varsel === undefined || !erKravpostvarselhjemmel(hjemmel)) return;
  const paaVarselet = sisteAv(l, (x) => x.hjemmel === hjemmel && x.gjelder === varsel);
  const erOppgitt = (post: string) => standpunktetTil(l, v, hjemmel, post, varsel)?.iTide === true;
  const oppgitt =
    paaVarselet && !paaVarselet.iTide
      ? posteneMed(l, v, hjemmel, varsel).every(erOppgitt)
        ? [varsel]
        : []
      : utelatteOppgitt(l, v, hjemmel, varsel, erOppgitt);
  l.standpunkter.push(...oppgitt.map((gjelder) => ({ ...nytt, gjelder })));
}

// VS-U132 er relasjonen mellom en utelatt kravpost og de nye: de tre funksjonene under.

/** Kravpostene fra et trukket krav som har en innsigelse og ikke er tatt med igjen i versjonen. */
const utelatteMedInnsigelse = (
  { henvisninger, standpunkter }: Lesningen,
  v: Versjonen,
  hjemmel: Kravpostvarselhjemmel,
  varsel: string
): (Standpunktet & { erNy: (post: string) => boolean })[] => {
  const kravene = (post: string) => henvisninger.filter((h) => h.post === post);
  const erTattMed = (post: string) =>
    kravene(post).some((h) => h.krav === v.krav && h.versjon <= v.versjon);
  const siste = new Map(
    standpunkter
      .filter((x) => x.hjemmel === hjemmel && x.varsel === varsel && x.gjelder !== varsel)
      .map((x) => [x.gjelder, x])
  );
  return [...siste.values()]
    .filter((x) => !x.iTide && !erTattMed(x.gjelder))
    .map((x) => {
      const trukketMed = kravene(x.gjelder)
        .filter((h) => h.krav < v.krav)
        .at(-1)!.krav;
      return { ...x, erNy: (post) => kravene(post)[0].krav > trukketMed };
    });
};

/** Innsigelsene en ny kravpost har fordi kravposten de gjaldt, ikke er tatt med igjen. */
const innsigelserFraUtelatte = (
  l: Lesningen,
  v: Versjonen,
  hjemmel: Kravpostvarselhjemmel,
  post: string,
  varsel: string
): Standpunktet[] => utelatteMedInnsigelse(l, v, hjemmel, varsel).filter((x) => x.erNy(post));

/** IV-45: kravpostene som har fått innsigelsen gitt opp fordi den er gitt opp for hver ny kravpost. */
const utelatteOppgitt = (
  l: Lesningen,
  v: Versjonen,
  hjemmel: Kravpostvarselhjemmel,
  varsel: string,
  erOppgitt: (post: string) => boolean
): string[] =>
  utelatteMedInnsigelse(l, v, hjemmel, varsel).flatMap(({ gjelder, erNy }) => {
    const nye = posteneMed(l, v, hjemmel, varsel).filter(erNy);
    return nye.length && nye.every(erOppgitt) ? [gjelder] : [];
  });

/**
 * Det standpunktet `st` i svaret gjelder, med det siste standpunktet før svaret: varselet etter § 34.1.2
 * eller § 34.1.3, kravposten, eller varselet for kravpostene og hver kravpost det er sagt noe om (VS-U96
 * punkt 34).
 */
function gjelderIStandpunktet(
  l: Lesningen,
  v: Versjonen,
  { gjelder: besvart }: Svar,
  { hjemmel, gjelder }: { hjemmel: Vederlagsvarselhjemmel; gjelder: string }
): (Pick<Standpunktet, 'gjelder' | 'varsel'> & { foer: Standpunktet | undefined })[] {
  const medSiste = (post: string, varsel: string | undefined) => ({
    gjelder: post,
    varsel,
    foer: sisteAv(l, (y) => y.hjemmel === hjemmel && y.gjelder === post && y.varsel === varsel),
  });
  if (!erKravpostvarselhjemmel(hjemmel)) return [medSiste(gjelder, undefined)];
  if (gjelder === besvart) {
    const omVarselet = l.standpunkter.filter((y) => y.hjemmel === hjemmel && y.varsel === gjelder);
    return [...new Set([gjelder, ...omVarselet.map((y) => y.gjelder)])].map((post) =>
      medSiste(post, gjelder)
    );
  }
  const varsel = l.henvisninger.find((h) => h.id === besvart && h.post === gjelder)?.varsel;
  return [{ gjelder, varsel, foer: standpunktetTil(l, v, hjemmel, gjelder, varsel) }];
}

/** Leser svarene ett for ett i rekkefølgen de ble sendt (VS-U87 punkt 8–12, 30–34, OV-U103–OV-U105). */
function lesStandpunktene(
  p: SakenPaaDagen,
  kravene: readonly SakenPaaDagen[],
  kravet: Krav | undefined
): Lesningen {
  const l: Lesningen = { henvisninger: henvisningeneI(kravene), standpunkter: [] };
  const plass = new Map([...dokumenterI(p.saken.journal)].map((d, i) => [d.id, i]));
  // A3 i #2509.
  const eldre = kravene.map((x) => ({
    naa: varslerIEldreKrav(x),
    vedSvaret: varslerIEldreKravVedSvarene(x.saken),
  }));
  const svarene = svareneFoer(p, 'vederlag');
  for (const [nr, { s: svaret, dag, lagtTil, paaVarselet }] of svarene.entries()) {
    const besvart = l.henvisninger.find((h) => h.id === svaret.gjelder);
    if (!besvart && p.saken.bortfall[svaret.gjelder]) continue;
    const v = besvart ?? { krav: kravene.length - 1, versjon: Infinity };
    const { naa, vedSvaret } = eldre[v.krav];
    const s = utenStandpunkterForanEldreKrav(svaret, naa, plass, vedSvaret[svaret.id]);
    const nye = s.standpunkter.flatMap((st): Standpunktet[] => {
      if (st.art !== 'rettidighet' || !erVederlagsvarselhjemmel(st.hjemmel)) return [];
      const { hjemmel, iTide } = st;
      // Etter § 34.1.2 og § 34.1.3 (#3207).
      const barePaaKravet =
        !erKravpostvarselhjemmel(hjemmel) && !paaVarselet && svaret.gjelder !== kravet?.id;
      return gjelderIStandpunktet(l, v, svaret, { hjemmel, gjelder: st.gjelder }).flatMap(
        ({ gjelder, varsel, foer }) => {
          const staar = foer && !foer.iTide ? foer : undefined;
          if (staar?.dag === dag && (staar.lagtTil || lagtTil)) return [];
          // VS-U77 punkt 6.
          const gjentatt = iTide ? undefined : staar;
          if (barePaaKravet && !iTide && !gjentatt) return [];
          const { dokument, foerst } = gjentatt ?? { dokument: s.dokument, foerst: nr };
          return [
            { hjemmel, gjelder, varsel, krav: v.krav, iTide, dokument, foerst, dag, lagtTil },
          ];
        }
      );
    });
    l.standpunkter.push(...nye);
    for (const x of nye) if (x.iTide) giOppForVarselet(l, v, x);
  }
  return l;
}

/**
 * Byggherrens siste standpunkt til varslene i vederlaget før brevet, lest én gang for alle bestemmelsene
 * og kravene, også kravene som er trukket for seg (VS-U96 punkt 6–10, VS-U132). `svaretGjelder` er
 * kravversjonen det nye svaret gjelder, ellers den som var gjeldende på dagen.
 */
function standpunkteneIVederlaget(
  p: SakenPaaDagen,
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const { krav } = p.saken.spor.vederlag;
  const kravet =
    krav.find((k) => k.id === svaretGjelder) ?? kravversjonenPaaDagen(p, 'vederlag') ?? undefined;
  const kravene = vederlagskravene(p);
  const l = lesStandpunktene(p, kravene, kravet);
  const siste = kravene.length - 1;
  // OV-U103: også en kravpost som er trukket i en senere versjon.
  const varslene = new Map<string, string | undefined>(
    p.saken.spor.vederlag.kravUtenforRekken.flatMap((k) =>
      kravposterI(k).map(({ id }) => [id, varseletPostenGjelder(p.saken, k, id)] as const)
    )
  );
  for (const h of l.henvisninger) if (h.krav === siste) varslene.set(h.post, h.varsel);
  for (const h of l.henvisninger) if (h.id === kravet?.id) varslene.set(h.post, h.varsel);
  const v = { krav: siste, versjon: kravet ? krav.indexOf(kravet) : Infinity };
  const alene = new Map(
    l.standpunkter
      .filter((x) => !erKravpostvarselhjemmel(x.hjemmel) || x.gjelder === x.varsel)
      .map((x) => [`${x.hjemmel} ${x.gjelder}`, x])
  );
  return [
    ...alene.values(),
    ...[...varslene].flatMap(([post, varsel]) =>
      KRAVPOSTVARSELHJEMLENE.flatMap((hjemmel) => {
        const x = standpunktetTil(l, v, hjemmel, post, varsel);
        return x ? [{ ...x, gjelder: post }] : [];
      })
    ),
  ].map(({ gjelder, hjemmel, iTide, dokument }) => ({ gjelder, hjemmel, iTide, dokument }));
}

/** En innsigelse mot varselet etter § 34.3.3 eller § 34.4 som ikke står mot noen kravpost. */
export interface InnsigelseUtenKravpost {
  hjemmel: Kravpostvarselhjemmel;
  /** Varselet innsigelsen gjelder, også et krav som selv var varselet. */
  varsel: string;
  /** Brevet den først ble gjort gjeldende i. */
  dokument: string;
  /** Kravpostene den er gjort gjeldende for uten å være gitt opp. Tom når den bare gjelder varselet. */
  poster: string[];
  /**
   * Kravpostene i det gjeldende kravet som viser til varselet, med svaret byggherren ga opp innsigelsen
   * for dem i (VS-U96 punkt 34), eller `null` når en annen innsigelse står mot dem.
   */
  viserTil: { post: string; gittOppI: string | null }[];
}

/**
 * Innsigelsene byggherren ikke har gitt opp, som ikke står mot noen kravpost i det gjeldende
 * vederlagskravet (IV-25, IV-32 og IV-39). Bare visningen leser dem.
 */
export function innsigelserUtenKravpost(saken: SakenPaaDagen): InnsigelseUtenKravpost[] {
  const kravet = saken.saken.spor.vederlag.gjeldendeKrav;
  if (!kravet) return [];
  const kravene = vederlagskravene(saken);
  const l = lesStandpunktene(saken, kravene, kravet);
  const v = {
    krav: kravene.length - 1,
    versjon: saken.saken.spor.vederlag.krav.findIndex((k) => k.id === kravet.id),
  };
  const noekkel = (x: Standpunktet) => `${x.hjemmel} ${x.varsel} ${x.dokument}`;
  const staar = new Set(
    l.henvisninger
      .filter((h) => h.id === kravet.id)
      .flatMap((h) => {
        const x = h.hjemmel && standpunktetTil(l, v, h.hjemmel, h.post, h.varsel);
        return x && !x.iTide ? [noekkel(x)] : [];
      })
  );
  const siste = new Map(
    l.standpunkter.map((x) => [`${x.hjemmel} ${x.gjelder} ${x.varsel}`, x] as const)
  );
  const uten = [...siste.values()].filter((x) => !x.iTide && !staar.has(noekkel(x)));
  const ut = new Map<string, InnsigelseUtenKravpost>();
  for (const x of uten) {
    const { hjemmel, varsel, dokument } = x;
    if (varsel === undefined || !erKravpostvarselhjemmel(hjemmel)) continue;
    const poster = uten.flatMap((y) =>
      noekkel(y) === noekkel(x) && y.gjelder !== varsel ? [y.gjelder] : []
    );
    const viserTil = l.henvisninger
      .filter((h) => h.id === kravet.id && h.hjemmel === hjemmel && h.varsel === varsel)
      .map(({ post }) => {
        const sagt = l.standpunkter.filter(
          (y) => y.hjemmel === hjemmel && y.gjelder === post && y.varsel === varsel
        );
        const gittOpp = sagt[sagt.map((y) => y.iTide).lastIndexOf(false) + 1];
        return { post, gittOppI: gittOpp?.dokument ?? null };
      });
    ut.set(noekkel(x), { hjemmel, varsel, dokument, poster, viserTil });
  }
  return [...ut.values()];
}

/**
 * Svarene på kravene i sporet som står før brevet: svarene med virkning på et krav, sendt til og
 * med dagen (OV-U98), i rekkefølgen i journalen. Sperren for svaret på varselet leser dem (VS-U96
 * punkt 33), og svarene på et varsel som står alene, er ikke med.
 */
export const svarenePaaKravFoer = (p: SakenPaaDagen, spor: Spor): SvaretFoer[] => {
  return tilOgMedDagen(p, svareneI(p.saken.spor[spor]), []);
};

function tilOgMedDagen(
  { saken, dag: sendt }: SakenPaaDagen,
  utvalget: readonly Svar[],
  svarPaaVarsler: readonly Svar[]
): SvaretFoer[] {
  const med = new Set(utvalget.map((s) => s.id));
  const paaVarsler = new Set(svarPaaVarsler.map((s) => s.id));
  return [...dokumenterI(saken.journal)].flatMap((d) =>
    d.svar
      .filter((s) => med.has(s.id))
      .map((s) => ({
        s,
        dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '',
        lagtTil: erRegistrert(d.opplysninger),
        paaVarselet: paaVarsler.has(s.id),
      }))
      .filter(({ dag }) => sendt === null || !foerDagen(sendt, dag))
  );
}

/**
 * Byggherrens innsigelser mot varslene i sporet som står før brevet, med brevet hver først ble
 * gjort gjeldende i. `svaretGjelder` er det det nye svaret i vederlaget gjelder
 * (`standpunkteneIVederlaget`). Innsigelsen etter § 33.6.1 gjelder dagene i kravversjonen, så `gjelder`
 * er kravet, og den står ikke mot en senere kravversjon (VS-U96 punkt 6 og 9, #3207).
 */
export function innsigelseneFoer(
  p: SakenPaaDagen,
  spor: Spor,
  svaretGjelder?: string
): InnsigelseFoer[] {
  if (spor === 'vederlag')
    return standpunkteneIVederlaget(p, svaretGjelder).flatMap(
      ({ gjelder, hjemmel, iTide, dokument }) => (iTide ? [] : [{ gjelder, hjemmel, dokument }])
    );
  const svarene = svareneFoer(p, spor);
  if (spor === 'forhold') return innsigelsenIForholdet(p, svarene);
  const varslene = new Map<string, { gjelder: string; hjemmel: Innsigelseshjemmel }>();
  for (const { s } of svarene)
    for (const st of s.standpunkter)
      if (
        (st.art === 'rettidighet' || st.art === 'spesifisering') &&
        PAABEROPELSENE_I_FRISTEN.includes(st.hjemmel)
      )
        varslene.set(`${st.hjemmel} ${st.gjelder}`, { gjelder: st.gjelder, hjemmel: st.hjemmel });
  return [...varslene.values()].flatMap(({ gjelder, hjemmel }) => {
    const dokument = paaberopelsenSomStaar(
      svarene,
      hjemmel as Parameters<typeof paaberopelsenSomStaar>[1],
      gjelder
    );
    return dokument === undefined ? [] : [{ gjelder, hjemmel, dokument }];
  });
}

/**
 * Innsigelsene byggherren må ta stilling til om også gjelder kravposten `gjelder`, fordi de er gjort
 * gjeldende mot det samme varselet for en annen kravpost (VS-U132 punkt 2). `dokument` er brevet
 * innsigelsen først ble gjort gjeldende i.
 */
export const uavklarteInnsigelser = (
  _p: SakenPaaDagen,
  _svaretGjelder?: string
): InnsigelseFoer[] => [];

/**
 * Innsigelsen etter § 32.2 følger bestemmelsen (svaret 22.12 i #1600): den står mot varselet som er det
 * første før brevet, også når den ble gjort gjeldende mot et annet.
 */
function innsigelsenIForholdet(p: SakenPaaDagen, svarene: readonly SvaretFoer[]): InnsigelseFoer[] {
  const dokument = paaberopelsenSomStaar(svarene, '32.2', null);
  if (dokument === undefined) return [];
  const gjelder = varseletFoerBrevet(p, '32.2');
  return gjelder === undefined ? [] : [{ gjelder, hjemmel: '32.2', dokument }];
}

/**
 * Byggherrens siste standpunkt til hvert varsel i vederlaget før brevet, også «i tide», som
 * visningen viser (`standpunkteneIVederlaget`). Svarene velges som i `svareneFoer`.
 */
export const standpunkteneTilVarslene = (p: SakenPaaDagen): StandpunktTilVarselet[] =>
  standpunkteneIVederlaget(p);

/**
 * Byggherrens standpunkt til varselet `gjelder` etter § 33.4 før brevet, som visningen viser: en
 * innsigelse som står, med brevet den først ble gjort gjeldende i (`paaberopelsenSomStaar`), ellers
 * «i tide» i det siste svaret, i rekkefølgen svarene ble sendt (OV-U123), eller `null`.
 */
export function standpunktetTilFristvarselet(
  p: SakenPaaDagen,
  gjelder: string
): { iTide: boolean; dokument: string } | null {
  const svarene = svareneFoer(p, 'frist');
  const innsigelsen = paaberopelsenSomStaar(svarene, '33.4', gjelder);
  if (innsigelsen !== undefined) return { iTide: false, dokument: innsigelsen };
  const siste = svarene
    .filter(({ s }) =>
      s.standpunkter.some(
        (x) => x.art === 'rettidighet' && x.hjemmel === '33.4' && x.gjelder === gjelder
      )
    )
    .at(-1);
  return siste ? { iTide: true, dokument: siste.s.dokument } : null;
}

/** Innsigelsene før brevet i hvert spor, som skrivingen gir frysingen og brevteksten. */
export const innsigelseneISporene = (
  p: SakenPaaDagen,
  svarene: readonly Pick<Svar, 'spor' | 'gjelder'>[]
): Record<Spor, InnsigelseFoer[]> => ({
  forhold: innsigelseneFoer(p, 'forhold'),
  vederlag: innsigelseneFoer(p, 'vederlag', svarene.find((s) => s.spor === 'vederlag')?.gjelder),
  frist: innsigelseneFoer(p, 'frist'),
});

/**
 * VS-U100: kan svaret på varselet også ta stilling etter § 34.1.2? Ikke når byggherren har svart
 * på et vederlagskrav til og med dagen (`svarenePaaKravFoer`).
 */
export const varseletGjelderOgsaa3412 = (
  p: SakenPaaDagen,
  gjelder: string,
  hjemmel: Varselhjemmel | null
): boolean =>
  (hjemmel === null || varslerOgsaaEtter3412(hjemmel)) &&
  !varselEtter3412KrevesIkke(p) &&
  varseletFoerBrevet(p, '34.1.2') === gjelder &&
  !svarenePaaKravFoer(p, 'vederlag').length;
