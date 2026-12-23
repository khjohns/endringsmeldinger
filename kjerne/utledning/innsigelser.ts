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
  type InnsigelseneISporene,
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
  type Spor,
  type Svar,
  type Varselhjemmel,
  type Vederlagsvarselhjemmel,
} from '../typer.ts';
import { falletVedEgetTrekk, svareneI } from './bortfallet.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import { kravversjonenPaaDagen, varselEtter3412KrevesIkke } from './gjeldende.ts';
import { slikDenSto } from './slikdensto.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
export interface SvaretFoer {
  s: Svar;
  dag: string;
  /** Brevet er lagt til (`erRegistrert`). */
  lagtTil: boolean;
}

/** Bestemmelsene innsigelsen leses etter i fristen. */
const PAABEROPELSENE_I_FRISTEN: readonly Innsigelseshjemmel[] = ['33.4', '33.6.2', '33.6.1'];

/**
 * Svarene i sporet som står før brevet, lest av journalen: svarene med virkning, sendt til og med dagen, i
 * rekkefølgen de ble sendt, og samme dag i rekkefølgen i journalen (OV-U98, OV-U104). Svarene på et varsel
 * som står alene, er med, også kjeden over `erstatter` (VS-U96 punkt 33). Er påberopelsen falt bort, er
 * svaret bare med når det gjelder et varsel et krav som står, viser til (OV-U144 punkt 4). Er bare
 * kravet trukket, er det svaret sier uavhengig av kravet, med (`uavhengigAvKravet`). Et svar uten
 * virkning gir ikke opp en innsigelse (MM-U43 punkt 9). `p` er saken slik den sto på dagen
 * (`slikDenSto`).
 */
function svareneFoer(p: SakenPaaDagen, spor: Spor): SvaretFoer[] {
  const { forstaatt, bortfall, utenVirkning } = p.saken;
  if (!forstaatt) return [];
  const uten = new Set(utenVirkning.map((x) => x.element));
  const vistTil = new Set(spor === 'vederlag' ? henvisningeneI([p]).map((h) => h.varsel) : []);
  return tilOgMedDagen(p, (s) => s.spor === spor && !uten.has(s.id))
    .flatMap((x) => {
      const falt = bortfall[x.s.gjelder];
      if (!falt || vistTil.has(x.s.gjelder)) return [x];
      return falt.spor === 'forhold' ? [] : [{ ...x, s: uavhengigAvKravet(p, x.s) }];
    })
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
}

/**
 * Det svaret på et trukket krav sier som ikke gjelder kravet selv (KA-U51 punkt 2): standpunktene til
 * varslene som står (OV-U148), og til svaret på en forespørsel som står (VS-U88 punkt 9).
 */
function uavhengigAvKravet({ saken: { bortfall, spor } }: SakenPaaDagen, s: Svar): Svar {
  const svarene = new Set(spor.frist.foresporsler.map((f) => f.svar));
  return {
    ...s,
    standpunkter: s.standpunkter.filter(
      (st) =>
        st.art === 'rettidighet' &&
        (st.hjemmel === '33.6.2'
          ? svarene.has(st.gjelder)
          : erVarselhjemmel(st.hjemmel) && !bortfall[st.gjelder])
    ),
  };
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
  /**
   * Kravpostene byggherren har svart på uten å si noe om varselet (`besvartMed`), så innsigelsen for
   * en annen kravpost gjelder dem ikke (VS-U132 punkt 2).
   */
  besvart: Set<string>;
}

/** Hvert krav med saken slik den var mens kravet sto: kravene som er trukket for seg, og sist det som står. */
function vederlagskravene(p: SakenPaaDagen): SakenPaaDagen[] {
  const { bortfall, bortfalt, spor } = p.saken;
  const trukne = new Map<string, Krav[]>();
  for (const k of bortfalt.vederlag.krav) {
    if (!falletVedEgetTrekk(p.saken, 'vederlag', k.id)) continue;
    const { utsagn } = bortfall[k.id];
    trukne.set(utsagn, [...(trukne.get(utsagn) ?? []), k]);
  }
  const kravene = [...trukne.values()].map((krav) => ({
    ...p,
    saken: { ...p.saken, spor: { ...spor, vederlag: { ...bortfalt.vederlag, krav } } },
  }));
  return [...kravene, p];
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

/** Kravposten har vist til varselet i en kravversjon, eller i versjonen `id`. */
const viserTil = (
  { henvisninger }: Lesningen,
  hjemmel: Kravpostvarselhjemmel,
  post: string,
  varsel: string,
  id?: string
): boolean =>
  henvisninger.some(
    (h) =>
      h.post === post &&
      h.varsel === varsel &&
      h.hjemmel === hjemmel &&
      (id === undefined || h.id === id)
  );

/**
 * Byggherrens siste standpunkt til varselet for kravposten i versjonen: det som er sagt om
 * kravposten, ellers det som er sagt om varselet (VS-U96 punkt 34).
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
  if (!viserTil(l, hjemmel, post, varsel)) return undefined;
  return siste(varsel);
}

const besvartMed = (post: string, hjemmel: Kravpostvarselhjemmel, varsel: string): string =>
  `${post} ${hjemmel} ${varsel}`;

/**
 * VS-U132 punkt 2: innsigelsen mot varselet for en annen kravpost, som byggherren må ta stilling til om
 * også gjelder kravposten `post`, der den ble gjort gjeldende først. `undefined` når byggherren har svart
 * for kravposten, eller innsigelsen er gitt opp for hver kravpost den gjelder.
 */
function uavklartFor(
  l: Lesningen,
  v: Versjonen,
  hjemmel: Kravpostvarselhjemmel,
  post: string,
  varsel: string | undefined
): Standpunktet | undefined {
  if (varsel === undefined || l.besvart.has(besvartMed(post, hjemmel, varsel))) return undefined;
  if (!viserTil(l, hjemmel, post, varsel)) return undefined;
  const eget = standpunktetTil(l, v, hjemmel, post, varsel);
  if (eget && (!eget.iTide || eget.gjelder === post)) return undefined;
  return staarForKravpostene(l, hjemmel, varsel).sort(
    (a, b) => a.foerst - b.foerst || (a.dag < b.dag ? 1 : a.dag > b.dag ? -1 : 0)
  )[0];
}

/** Innsigelsene mot varselet som er gjort gjeldende for en kravpost og ikke gitt opp for den. */
function staarForKravpostene(
  { standpunkter }: Lesningen,
  hjemmel: Vederlagsvarselhjemmel,
  varsel: string
): Standpunktet[] {
  const sisteForHver = new Map(
    standpunkter
      .filter((x) => x.hjemmel === hjemmel && x.varsel === varsel && x.gjelder !== varsel)
      .map((x) => [x.gjelder, x])
  );
  return [...sisteForHver.values()].filter((x) => !x.iTide);
}

/**
 * VS-U96 punkt 10 og 33: byggherren har gitt opp innsigelsen mot varselet når den er gitt opp for hver
 * kravpost som har vist til det.
 */
function giOppForVarselet(l: Lesningen, v: Versjonen, nytt: Standpunktet): void {
  const { hjemmel, varsel } = nytt;
  if (varsel === undefined || !erKravpostvarselhjemmel(hjemmel)) return;
  const paaVarselet = sisteAv(l, (x) => x.hjemmel === hjemmel && x.gjelder === varsel);
  if (!paaVarselet || paaVarselet.iTide) return;
  const erOppgitt = (post: string) => standpunktetTil(l, v, hjemmel, post, varsel)?.iTide === true;
  if (posteneMed(l, v, hjemmel, varsel).every(erOppgitt))
    l.standpunkter.push({ ...nytt, gjelder: varsel });
}

/**
 * Kravpostene svaret avklarer uten å si noe om varselet for dem: hver kravpost i kravet svaret gjelder,
 * unntatt en byggherren må ta stilling til (VS-U132 punkt 2 og 4). Et svar bare på
 * varselet i kravet avklarer bare kravpostene etter § 34.4 som kravet er varselet for (VS-U133). For
 * § 34.3.3 er det ikke avgjort (Å-16), så VS-U132 punkt 2 gjelder.
 */
function avklartUtenStandpunkt(l: Lesningen, v: Versjonen, svaret: Svar): string[] {
  const sagt = (post: string, hjemmel: Kravpostvarselhjemmel) =>
    svaret.standpunkter.some(
      (st) => st.art === 'rettidighet' && st.gjelder === post && st.hjemmel === hjemmel
    );
  return l.henvisninger.flatMap(({ id, post, hjemmel, varsel }) => {
    if (id !== svaret.gjelder || !hjemmel || varsel === undefined || sagt(post, hjemmel)) return [];
    if (svaret.bareVarselet && !(hjemmel === '34.4' && viserTil(l, hjemmel, post, varsel, varsel)))
      return [];
    return uavklartFor(l, v, hjemmel, post, varsel) ? [] : [besvartMed(post, hjemmel, varsel)];
  });
}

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
  const foer =
    uavklartFor(l, v, hjemmel, gjelder, varsel) ?? standpunktetTil(l, v, hjemmel, gjelder, varsel);
  return [{ gjelder, varsel, foer }];
}

/**
 * Leser svarene ett for ett i rekkefølgen de ble sendt (VS-U87 punkt 8–12, 30–34, OV-U103–OV-U105), for
 * et svar på versjonen `til`.
 */
function lesStandpunktene(
  p: SakenPaaDagen,
  kravene: readonly SakenPaaDagen[],
  til: Versjonen
): Lesningen {
  const l: Lesningen = {
    henvisninger: henvisningeneI(kravene),
    standpunkter: [],
    besvart: new Set(),
  };
  const versjonene = kravene.flatMap((x, krav) =>
    x.saken.spor.vederlag.krav.map(({ id }, versjon) => ({ id, krav, versjon }))
  );
  const plass = new Map([...dokumenterI(p.saken.journal)].map((d, i) => [d.id, i]));
  // A3 i #2509.
  const eldre = kravene.map((x) => ({
    naa: varslerIEldreKrav(x),
    vedSvaret: varslerIEldreKravVedSvarene(x.saken),
  }));
  const svarene = svareneFoer(p, 'vederlag');
  for (const [nr, { s: svaret, dag, lagtTil }] of svarene.entries()) {
    const besvart = versjonene.find((x) => x.id === svaret.gjelder);
    const omEtVarsel = l.henvisninger.some((h) => h.varsel === svaret.gjelder);
    if (!besvart && !omEtVarsel && p.saken.bortfall[svaret.gjelder]) continue;
    const v = besvart ?? { krav: kravene.length - 1, versjon: Infinity };
    const { naa, vedSvaret } = eldre[v.krav];
    const s = utenStandpunkterForanEldreKrav(svaret, naa, plass, vedSvaret[svaret.id]);
    const nye = s.standpunkter.flatMap((st): Standpunktet[] => {
      if (st.art !== 'rettidighet' || !erVederlagsvarselhjemmel(st.hjemmel)) return [];
      const { hjemmel, iTide } = st;
      // VS-U130: innsigelsen etter § 34.1.2 og § 34.1.3 i svaret på kravet står mot de senere versjonene.
      const iSenereVersjon =
        !erKravpostvarselhjemmel(hjemmel) &&
        besvart?.krav === til.krav &&
        besvart.versjon > til.versjon;
      return gjelderIStandpunktet(l, v, svaret, { hjemmel, gjelder: st.gjelder }).flatMap(
        ({ gjelder, varsel, foer }) => {
          const staar = foer && !foer.iTide ? foer : undefined;
          const forKravposten = staar && (staar.gjelder === gjelder || staar.gjelder === varsel);
          if (forKravposten && staar.dag === dag && (staar.lagtTil || lagtTil)) return [];
          // VS-U77 punkt 6.
          const gjentatt = iTide ? undefined : staar;
          if (iSenereVersjon && !iTide && !gjentatt) return [];
          const { dokument, foerst } = gjentatt ?? { dokument: s.dokument, foerst: nr };
          return [
            { hjemmel, gjelder, varsel, krav: v.krav, iTide, dokument, foerst, dag, lagtTil },
          ];
        }
      );
    });
    const avklarte = avklartUtenStandpunkt(l, v, svaret);
    l.standpunkter.push(...nye);
    for (const x of nye) if (x.iTide) giOppForVarselet(l, v, x);
    for (const x of avklarte) l.besvart.add(x);
  }
  return l;
}

/**
 * Svarene på vederlaget før brevet, lest én gang for alle bestemmelsene og kravene, også kravene som er
 * trukket for seg (VS-U96 punkt 6–10, VS-U132). `svaretGjelder` er kravversjonen det nye svaret gjelder,
 * ellers den som var gjeldende på dagen, og `varslene` er varselet for hver kravpost i kravet, også en som
 * er trukket i en senere versjon (OV-U103).
 */
function lestFor(paaDagen: SakenPaaDagen, svaretGjelder?: string) {
  const p = slikDenSto(paaDagen);
  const kravene = vederlagskravene(p);
  const sto = kravene[kravene.length - 1];
  const { krav, kravUtenforRekken } = sto.saken.spor.vederlag;
  const kravet =
    krav.find((k) => k.id === svaretGjelder) ?? kravversjonenPaaDagen(sto, 'vederlag') ?? undefined;
  const v = {
    krav: kravene.length - 1,
    versjon: kravet ? krav.findIndex((k) => k.id === kravet.id) : Infinity,
  };
  const l = lesStandpunktene(p, kravene, v);
  const varslene = new Map<string, string | undefined>(
    kravUtenforRekken.flatMap((k) =>
      kravposterI(k).map(({ id }) => [id, varseletPostenGjelder(sto.saken, k, id)] as const)
    )
  );
  for (const h of l.henvisninger) if (h.krav === v.krav) varslene.set(h.post, h.varsel);
  for (const h of l.henvisninger) if (h.id === kravet?.id) varslene.set(h.post, h.varsel);
  return { l, v, varslene };
}

/** Byggherrens siste standpunkt til varslene i vederlaget før brevet (`lestFor`). */
function standpunkteneIVederlaget(
  p: SakenPaaDagen,
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const { l, v, varslene } = lestFor(p, svaretGjelder);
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

/**
 * En innsigelse mot varselet etter § 34.3.3 eller § 34.4 som ikke står mot noen kravpost, eller som
 * byggherren må ta stilling til om også gjelder en annen kravpost (VS-U132).
 */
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
  /** Kravpostene i kravet byggherren må ta stilling til innsigelsen for (VS-U132 punkt 2). */
  uavklartFor: string[];
}

/**
 * Innsigelsene byggherren ikke har gitt opp, som ikke står mot noen kravpost i det gjeldende
 * vederlagskravet (IV-25, IV-32 og IV-39), og dem byggherren må ta stilling til for en annen kravpost.
 * Er partene enige om kravet, er det ikke noe å ta stilling til (IV-55). Bare visningen leser dem.
 */
export function innsigelserUtenKravpost(saken: SakenPaaDagen): InnsigelseUtenKravpost[] {
  const { gjeldendeKrav: kravet, enighet } = saken.saken.spor.vederlag;
  if (!kravet) return [];
  const { l, v } = lestFor(saken, kravet.id);
  const noekkel = (x: Standpunktet) => `${x.hjemmel} ${x.varsel} ${x.dokument}`;
  const iKravet = l.henvisninger.filter((h) => h.id === kravet.id);
  const staar = new Set(
    iKravet.flatMap((h) => {
      const x = h.hjemmel && standpunktetTil(l, v, h.hjemmel, h.post, h.varsel);
      return x && !x.iTide ? [noekkel(x)] : [];
    })
  );
  const siste = new Map(
    l.standpunkter.map((x) => [`${x.hjemmel} ${x.gjelder} ${x.varsel}`, x] as const)
  );
  const uavklarte = iKravet.flatMap(({ hjemmel, post, varsel }) => {
    const x = !enighet && hjemmel && uavklartFor(l, v, hjemmel, post, varsel);
    return x ? [{ post, innsigelsen: noekkel(x) }] : [];
  });
  const uavklartI = (x: Standpunktet) =>
    uavklarte.flatMap(({ post, innsigelsen }) => (innsigelsen === noekkel(x) ? [post] : []));
  const uten = [...siste.values()].filter(
    (x) => !x.iTide && (!staar.has(noekkel(x)) || uavklartI(x).length > 0)
  );
  const ut = new Map<string, InnsigelseUtenKravpost>();
  for (const x of uten) {
    const { hjemmel, varsel, dokument } = x;
    if (varsel === undefined || !erKravpostvarselhjemmel(hjemmel)) continue;
    const poster = uten.flatMap((y) =>
      noekkel(y) === noekkel(x) && y.gjelder !== varsel ? [y.gjelder] : []
    );
    const viserTil = iKravet
      .filter((h) => h.hjemmel === hjemmel && h.varsel === varsel)
      .map(({ post }) => {
        const sagt = l.standpunkter.filter(
          (y) => y.hjemmel === hjemmel && y.gjelder === post && y.varsel === varsel
        );
        const gittOpp = sagt[sagt.map((y) => y.iTide).lastIndexOf(false) + 1];
        return { post, gittOppI: gittOpp?.dokument ?? null };
      });
    ut.set(noekkel(x), { hjemmel, varsel, dokument, poster, viserTil, uavklartFor: uavklartI(x) });
  }
  return [...ut.values()];
}

/**
 * Svarene på kravene i sporet som står før brevet: svarene med virkning på et krav, sendt til og
 * med dagen (OV-U98), i rekkefølgen i journalen. Sperren for svaret på varselet leser dem (VS-U96
 * punkt 33), og svarene på et varsel som står alene, er ikke med.
 */
export const svarenePaaKravFoer = (paaDagen: SakenPaaDagen, spor: Spor): SvaretFoer[] => {
  const p = slikDenSto(paaDagen);
  const paaKrav = new Set(svareneI(p.saken.spor[spor]).map((s) => s.id));
  return tilOgMedDagen(p, (s) => paaKrav.has(s.id));
};

function tilOgMedDagen(
  { saken, dag: sendt }: SakenPaaDagen,
  erMed: (s: Svar) => boolean
): SvaretFoer[] {
  return [...dokumenterI(saken.journal)].flatMap((d) =>
    d.svar
      .filter(erMed)
      .map((s) => ({
        s,
        dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '',
        lagtTil: erRegistrert(d.opplysninger),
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
  paaDagen: SakenPaaDagen,
  spor: Spor,
  svaretGjelder?: string
): InnsigelseFoer[] {
  if (spor === 'vederlag')
    return standpunkteneIVederlaget(paaDagen, svaretGjelder).flatMap(
      ({ gjelder, hjemmel, iTide, dokument }) => (iTide ? [] : [{ gjelder, hjemmel, dokument }])
    );
  const p = slikDenSto(paaDagen);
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

/** Innsigelsen byggherren må ta stilling til om også gjelder kravposten `gjelder`. */
export interface UavklartInnsigelse extends InnsigelseFoer {
  hjemmel: Kravpostvarselhjemmel;
  /** Kravpostene den er gjort gjeldende for uten å være gitt opp. */
  gjortGjeldendeFor: string[];
}

/**
 * Innsigelsene byggherren må ta stilling til om også gjelder kravposten `gjelder`, fordi de er gjort
 * gjeldende mot det samme varselet for en annen kravpost (VS-U132 punkt 2). `dokument` er brevet
 * innsigelsen først ble gjort gjeldende i.
 */
export function uavklarteInnsigelser(
  p: SakenPaaDagen,
  svaretGjelder?: string
): UavklartInnsigelse[] {
  const { l, v, varslene } = lestFor(p, svaretGjelder);
  return [...varslene].flatMap(([gjelder, varsel]) =>
    KRAVPOSTVARSELHJEMLENE.flatMap((hjemmel) => {
      const x = uavklartFor(l, v, hjemmel, gjelder, varsel);
      if (!x || varsel === undefined) return [];
      const { dokument } = x;
      const gjortGjeldendeFor = staarForKravpostene(l, hjemmel, varsel).flatMap((y) =>
        y.dokument === dokument ? [y.gjelder] : []
      );
      return [{ gjelder, hjemmel, dokument, gjortGjeldendeFor }];
    })
  );
}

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
  const svarene = svareneFoer(slikDenSto(p), 'frist');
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
): InnsigelseneISporene => {
  const gjelder = svarene.find((s) => s.spor === 'vederlag')?.gjelder;
  return {
    forhold: innsigelseneFoer(p, 'forhold'),
    vederlag: innsigelseneFoer(p, 'vederlag', gjelder),
    frist: innsigelseneFoer(p, 'frist'),
    uavklart: uavklarteInnsigelser(p, gjelder),
  };
};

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
