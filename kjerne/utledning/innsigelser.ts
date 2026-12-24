/**
 * Byggherrens innsigelse mot et varsel (VS-U137): om den står, om byggherren må ta stilling, eller om den
 * bare vises. `vurderingen` avgjør det for alle bestemmelsene av det byggherren har sagt (`detSomErSagt`),
 * varselet og det fristen regnes fra (`FRISTEN_REGNES_FRA`).
 */

import { dagenSendt, dokumenterI, erRegistrert, foerDagen } from '../format/leser.ts';
import type {
  InnsigelseFoer,
  InnsigelseneISporene,
  StandpunktTilVarselet,
  UavklartFoer,
} from '../frosset/standpunkt.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import { varsleneForKravpostene } from '../spor/vederlag/utledning.ts';
import {
  erKravpostvarselhjemmel,
  erStandpunktTilVarsel,
  type Innsigelseshjemmel,
  type Kravpostvarselhjemmel,
  type Spor,
  SPOR,
  type Svar,
  type Varselhjemmel,
} from '../typer.ts';
import { kraveneI, sendtEtter, svareneI } from './bortfallet.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import { kravversjonenPaaDagen, varselEtter3412KrevesIkke } from './gjeldende.ts';
import { slikDenSto } from './slikdensto.ts';
import type { Enkeltvarselhjemmel, Varselet, VarseletVedSvaret } from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
interface SvaretFoer {
  s: Svar;
  dag: string;
  /** Brevet er lagt til (`erRegistrert`). */
  lagtTil: boolean;
}

/** VS-U137 punkt 2: det fristen for varselet regnes fra. */
const FRISTEN_REGNES_FRA: Record<Innsigelseshjemmel, 'saken' | 'varselet' | 'kravposten'> = {
  '32.2': 'saken',
  '33.4': 'saken',
  '33.6.1': 'saken',
  // Varselet er det første svaret på forespørselen, så en ny forespørsel har et annet.
  '33.6.2': 'varselet',
  '34.1.2': 'saken',
  // Bare den særskilte posten etter annet ledd varsles (OV-U24), så utgiftene er de samme.
  '34.1.3': 'saken',
  // Uten grunnen til justeringen (#3413) er den kjent bare for den samme kravposten.
  '34.3.3': 'kravposten',
  '34.4': 'kravposten',
};

/** Svaret med plassen det har blant svarene i sporet. */
interface SvaretIRekken extends SvaretFoer {
  nr: number;
}

/** Varselet med det fristen regnes fra. */
interface VarseletOgFristen extends Varselet {
  fristenFra: string;
}

/** Det siste byggherren har sagt om et varsel, for kravposten når varselet er for en. */
interface Uttalelsen extends VarseletOgFristen {
  /** `uavklart`: innsigelsen er gjort mot varselet etter at byggherren sa at den ikke gjaldt kravposten. */
  sier: 'for_sent' | 'i_tide' | 'gjelder_ikke' | 'uavklart';
  /** Svaret det først ble sagt i. */
  foerst: SvaretIRekken;
  /** Svaret det sist ble sagt i. */
  sist: SvaretIRekken;
}

interface Vurderingen {
  utfall: 'staar' | 'ta_stilling';
  innsigelsen: Uttalelsen;
}

/**
 * Er påberopelsen trukket, begynner fristen på nytt (VS-U137 punkt 6). Et varsel for en kravpost som er
 * besvart uten kravposten, sier ikke hvilken kravpost det gjelder.
 */
function medFristen<T extends Varselet>(
  { saken: { bortfall } }: SakenPaaDagen,
  v: T
): T & VarseletOgFristen {
  // Et krav kan være trukket for seg før påberopelsen (IM-55).
  const falt = bortfall[v.varsel];
  const trekket =
    falt &&
    Object.values(bortfall)
      .filter((x) => x.art === 'trekk' && x.spor === 'forhold' && x.versjon >= falt.versjon)
      .sort((a, b) => a.versjon - b.versjon)[0]?.utsagn;
  const fra = FRISTEN_REGNES_FRA[v.hjemmel];
  const punktet = fra === 'saken' ? fra : fra === 'varselet' ? v.varsel : (v.post ?? v.varsel);
  return { ...v, fristenFra: `${trekket ?? ''} ${punktet}` };
}

const sammeVarsel = (a: Varselet, b: Varselet): boolean =>
  a.hjemmel === b.hjemmel && a.varsel === b.varsel;
const sammeFrist = (a: VarseletOgFristen, b: VarseletOgFristen): boolean =>
  a.hjemmel === b.hjemmel && a.fristenFra === b.fristenFra;

/** Det byggherren har sagt om varselet `v`, med den samme fristen. */
const sagtOm = (sagt: readonly Uttalelsen[], v: VarseletOgFristen): Uttalelsen | undefined =>
  sagt.find((x) => sammeVarsel(x, v) && sammeFrist(x, v));

/** Uttalelsen om at varselet `v` kom i tide. */
const sagtITide = (sagt: readonly Uttalelsen[], v: Varselet): Uttalelsen | undefined =>
  sagt.find((x) => x.sier === 'i_tide' && x.post === v.post && sammeVarsel(x, v));

/** Svaret gjelder varselet for kravpostene, og ikke én av dem. */
const gjelderHverKravpost = (v: Varselet): boolean =>
  v.post === null && erKravpostvarselhjemmel(v.hjemmel);

/**
 * Beslutningstabellen i VS-U137 punkt 3–5 (IM-01 til IM-09): det byggherren har sagt om varselet,
 * gjelder. Ellers må byggherren ta stilling når enten varselet eller det fristen regnes fra, er det samme
 * som i en innsigelse. `null` er at ingen innsigelse gjelder varselet.
 */
function vurderingen(sagt: readonly Uttalelsen[], v: VarseletOgFristen): Vurderingen | null {
  const omVarselet = sagtOm(sagt, v);
  switch (omVarselet?.sier) {
    case 'for_sent':
      return { utfall: 'staar', innsigelsen: omVarselet };
    case 'uavklart':
      return { utfall: 'ta_stilling', innsigelsen: omVarselet };
    case 'i_tide':
    case 'gjelder_ikke':
      // Punkt 4: innsigelsen for en kravpost kan være gjort etter det byggherren sa om varselet.
      if (!gjelderHverKravpost(v)) return null;
  }
  const [innsigelsen] = sagt
    .filter((x) => x.sier === 'for_sent' && (sammeVarsel(x, v) || sammeFrist(x, v)))
    .sort((a, b) => a.foerst.nr - b.foerst.nr);
  if (!innsigelsen) return null;
  return { utfall: gjelderHverKravpost(v) ? 'staar' : 'ta_stilling', innsigelsen };
}

/**
 * Svaret sier ikke noe om varselet for kravposten `v`, men gjør innsigelse mot det for en annen. Da gjelder
 * den ikke `v` (VS-U137 punkt 7).
 */
const avgrensetTilAndre = (v: Varselet, forSent: readonly Varselet[]): boolean =>
  v.hjemmel === '34.4' && forSent.some((x) => sammeVarsel(x, v));

/** Standpunktet til varselet `v` i svaret. */
const standpunktetTil = (s: Svar, v: Varselet) =>
  s.standpunkter
    .filter(erStandpunktTilVarsel)
    .find((x) => x.hjemmel === v.hjemmel && x.gjelder === (v.post ?? v.varsel));

/** Varselet `v` ble gitt etter svaret (VS-U137 punkt 11 og 13). */
const gittEtter = (
  { saken }: SakenPaaDagen,
  { varsel, sendt }: Pick<VarseletVedSvaret, 'varsel' | 'sendt'>,
  svaret: SvaretFoer
): boolean =>
  foerDagen(svaret.dag, sendt) ||
  (sendt !== null && sendtEtter(saken, svaret.s.dokument, saken.elementer[varsel].hendelse));

/** Svaret er sendt samme dag som innsigelsen, og rekkefølgen er ukjent. Da står innsigelsen (OV-U104). */
const ukjentRekkefoelge = ({ sist }: Uttalelsen, dag: string, lagtTil: boolean): boolean =>
  sist.dag === dag && (sist.lagtTil || lagtTil);

/** Det svaret sier om varselet `v`, lest mot det byggherren hadde sagt før, eller `null`. */
function uttalelsen(
  p: SakenPaaDagen,
  svaret: SvaretIRekken,
  v: VarseletOgFristen & Pick<VarseletVedSvaret, 'sendt'>,
  foer: readonly Uttalelsen[],
  forSent: readonly Varselet[]
): Uttalelsen | null {
  const { s, dag, lagtTil } = svaret;
  const standpunktet = standpunktetTil(s, v);
  const vurdert = vurderingen(foer, v);
  const her = { ...v, foerst: svaret, sist: svaret };
  if (!standpunktet) {
    return !vurdert && !sagtOm(foer, v) && avgrensetTilAndre(v, forSent)
      ? { ...her, sier: 'gjelder_ikke' }
      : null;
  }
  if (standpunktet.iTide) {
    if (vurdert?.utfall === 'staar' && ukjentRekkefoelge(vurdert.innsigelsen, dag, lagtTil))
      return null;
    return { ...her, foerst: sagtITide(foer, v)?.foerst ?? svaret, sier: 'i_tide' };
  }
  const foerst = vurdert?.innsigelsen.foerst;
  const bevares = foerst && !(vurdert.utfall === 'ta_stilling' && gittEtter(p, v, foerst));
  return { ...her, foerst: bevares ? foerst : svaret, sier: 'for_sent' };
}

/** Uttalelsen `ny` erstatter `x`: den siste gjelder (VS-U137 punkt 4). */
const erstatter = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  sammeVarsel(ny, x) && ny.post === x.post;

/**
 * Innsigelsen i `x` er gitt opp med «i tide» i `ny` (VS-U137 punkt 12). For en kravpost er det bare når den
 * sto: må byggherren ta stilling, er «i tide» et nei, og innsigelsen står for det den alt gjaldt.
 */
function erGittOpp(x: Uttalelsen, ny: Uttalelsen, foer: readonly Uttalelsen[]): boolean {
  if (ny.sier !== 'i_tide' || (x.sier !== 'for_sent' && x.sier !== 'uavklart')) return false;
  if (ny.post === null) return sammeVarsel(ny, x) || sammeFrist(ny, x);
  const vurdert = vurderingen(foer, ny);
  return (
    vurdert?.utfall === 'staar' &&
    x.hjemmel === ny.hjemmel &&
    x.post === ny.post &&
    x.foerst === vurdert.innsigelsen.foerst
  );
}

/**
 * Innsigelsen `ny` er gjort mot varselet etter at byggherren sa at den ikke gjaldt kravposten i `x`. For den
 * er den fremsatt på nytt (VS-U137 punkt 12).
 */
const fremsettesPaaNytt = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  ny.post === null &&
  ny.sier === 'for_sent' &&
  sammeVarsel(ny, x) &&
  (x.sier === 'i_tide' || x.sier === 'gjelder_ikke');

/**
 * Det siste byggherren har sagt om hvert varsel i sporet, i svarene med virkning sendt til og med dagen, i rekkefølgen
 * de ble sendt, og samme dag i rekkefølgen i journalen (OV-U98, OV-U104).
 */
function detSomErSagt(p: SakenPaaDagen, spor: Spor): Uttalelsen[] {
  const { varsleneVedSvaret } = p.saken;
  const svarene = tilOgMedDagen(p, (s) => s.spor === spor && s.id in varsleneVedSvaret)
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0))
    .map((x, nr) => ({ ...x, nr }));
  let sagt: Uttalelsen[] = [];
  for (const svaret of svarene) {
    const varslene = varsleneVedSvaret[svaret.s.id].map((v) => medFristen(p, v));
    const forSent = varslene.filter((v) => standpunktetTil(svaret.s, v)?.iTide === false);
    const nye = varslene.flatMap((v) => uttalelsen(p, svaret, v, sagt, forSent) ?? []);
    const naa = (x: Uttalelsen, sier: Uttalelsen['sier']) => ({
      ...x,
      sier,
      foerst: svaret,
      sist: svaret,
    });
    const foer = sagt
      .filter((x) => !nye.some((ny) => erstatter(ny, x)))
      .map((x) => {
        if (nye.some((ny) => erGittOpp(x, ny, sagt))) return naa(x, 'i_tide');
        return nye.some((ny) => fremsettesPaaNytt(ny, x)) ? naa(x, 'uavklart') : x;
      });
    sagt = [...foer, ...nye];
  }
  return sagt;
}

/**
 * Varslene et nytt svar i sporet tar stilling til, på dagen `p`. `gjelder` er kravversjonen, eller varselet,
 * svaret gjelder, og ellers den versjonen som var gjeldende.
 */
function varsleneSvaretGjelder(p: SakenPaaDagen, spor: Spor, gjelder?: string): Varselet[] {
  const s = p.saken.spor[spor];
  const krav = kraveneI(s).find((k) => k.id === gjelder) ?? kravversjonenPaaDagen(p, spor);
  const varselet = (hjemmel: Innsigelseshjemmel, varsel: string | undefined): Varselet[] =>
    varsel === undefined ? [] : [{ post: null, hjemmel, varsel }];
  const foerste = (hjemmel: Enkeltvarselhjemmel): Varselet[] => {
    const eget = s.varsler[hjemmel]?.id;
    return varselet(hjemmel, eget === gjelder && eget ? eget : varseletFoerBrevet(p, hjemmel));
  };
  const alene = s.kravpostvarsler.find((v) => v.id === gjelder);
  switch (spor) {
    case 'forhold':
      return foerste('32.2');
    case 'frist':
      return [
        ...foerste('33.4'),
        ...varselet('33.6.2', foresporselForFristsvar(p.saken)?.gjelder ?? undefined),
        ...varselet('33.6.1', krav?.id),
      ];
    case 'vederlag':
      return [
        ...foerste('34.1.2'),
        ...foerste('34.1.3'),
        ...(alene ? varselet(alene.hjemmel, alene.id) : []),
        ...(krav && !alene ? varsleneForKravpostene(p, krav) : []),
      ];
  }
}

/** Det som er sagt i sporet, og vurderingen av hvert varsel et nytt svar tar stilling til. */
function lest(paaDagen: SakenPaaDagen, spor: Spor, gjelder?: string) {
  const p = slikDenSto(paaDagen);
  const sagt = detSomErSagt(p, spor);
  const varslene = varsleneSvaretGjelder(p, spor, gjelder).map((v) => {
    const vurdert = vurderingen(sagt, medFristen(p, v));
    return { ...v, gjelder: v.post ?? v.varsel, vurdert };
  });
  return { p, sagt, varslene };
}

/** Innsigelsen med brevet den først ble gjort gjeldende i. */
const innsigelsen = (
  { gjelder, hjemmel }: { gjelder: string; hjemmel: Innsigelseshjemmel },
  { foerst }: Uttalelsen
): InnsigelseFoer => ({ gjelder, hjemmel, dokument: foerst.s.dokument });

/** Byggherrens innsigelser som står før brevet. */
export const innsigelseneFoer = (
  p: SakenPaaDagen,
  spor: Spor,
  gjelder?: string
): InnsigelseFoer[] =>
  lest(p, spor, gjelder).varslene.flatMap((v) =>
    v.vurdert?.utfall === 'staar' ? [innsigelsen(v, v.vurdert.innsigelsen)] : []
  );

/** Byggherrens tidligere innsigelse ved varselet eller kravposten `gjelder`, som svarskjemaet viser (#3454). */
export interface TidligereInnsigelse extends UavklartFoer {
  /** `vises`: innsigelsen gjelder ikke varselet eller kravposten (VS-U137 punkt 5 og 6). */
  utfall: Vurderingen['utfall'] | 'vises';
  /** Det «i tide» i svaret gjør med innsigelsen (VS-U137 punkt 12), eller `null` når det ikke endrer den. */
  iTideBetyr: 'gir_opp' | 'gjelder_ikke' | null;
  /** Dagen brevet `dokument` ble sendt. */
  dag: string;
  /** Brevet med varselet den ble gjort gjeldende mot i brevet `dokument`, eller `null` uten et varsel. */
  motBrevet: string | null;
  /** Kravpostene den ble gjort gjeldende for i brevet `dokument` (MM-U50). */
  gjortGjeldendeFor: string[];
}

/** Innsigelsen byggherren ikke har gitt opp. */
const erInnsigelse = (x: Uttalelsen): boolean => x.sier === 'for_sent' || x.sier === 'uavklart';

/** To uttalelser om den samme innsigelsen, for hver sin kravpost. */
const sammeInnsigelse = (a: Uttalelsen, b: Uttalelsen): boolean =>
  sammeVarsel(a, b) && a.foerst.s.dokument === b.foerst.s.dokument;

/**
 * Innsigelsene ved hvert varsel et nytt svar tar stilling til, for alle bestemmelsene: dem etter samme
 * bestemmelse som ikke gjelder noe varsel i svaret, og til slutt den som står eller byggherren må ta stilling til.
 */
export function tidligereInnsigelser(
  paaDagen: SakenPaaDagen,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] {
  const { p, sagt, varslene } = lest(paaDagen, spor, svaretGjelder);
  const iBruk = varslene.flatMap((v) => (v.vurdert ? [v.vurdert.innsigelsen] : []));
  const utenVarsel = sagt.filter(
    (x, i) =>
      erInnsigelse(x) &&
      !iBruk.some((y) => sammeInnsigelse(x, y)) &&
      sagt.findIndex((y) => erInnsigelse(y) && sammeInnsigelse(x, y)) === i
  );
  // Etter et ja mot et annet varsel er `gjort.varsel` et annet enn det brevet gjaldt (VS-U137 punkt 11).
  const motBrevet = ({ varsel, post, hjemmel, foerst }: Uttalelsen): string | null => {
    const mot =
      p.saken.varsleneVedSvaret[foerst.s.id].find((x) => x.hjemmel === hjemmel && x.post === post)
        ?.varsel ?? varsel;
    return mot === post ? null : p.saken.elementer[mot].hendelse;
  };
  const vist = (
    v: Varselet & { gjelder: string },
    gjort: Uttalelsen,
    utfall: TidligereInnsigelse['utfall']
  ): TidligereInnsigelse => ({
    ...innsigelsen(v, gjort),
    utfall,
    // Som `erGittOpp`.
    iTideBetyr:
      utfall === 'vises'
        ? null
        : utfall === 'ta_stilling' && v.post !== null
          ? 'gjelder_ikke'
          : utfall === 'staar' && p.dag !== null && ukjentRekkefoelge(gjort, p.dag, true)
            ? null
            : 'gir_opp',
    dag: gjort.foerst.dag,
    motBrevet: motBrevet(gjort),
    gjortGjeldendeFor: p.saken.varsleneVedSvaret[gjort.foerst.s.id].flatMap((x) =>
      x.post !== null &&
      (sammeVarsel(x, gjort) || x.post === gjort.post) &&
      standpunktetTil(gjort.foerst.s, x)?.iTide === false
        ? [x.post]
        : []
    ),
    // Uten et varsel står kravposten i stedet (`varsleneForKravpostene`).
    annetVarsel:
      gjort.varsel === v.varsel || v.varsel === v.post
        ? null
        : p.saken.elementer[v.varsel].hendelse,
  });
  return varslene.flatMap((v) => {
    const her = medFristen(p, v);
    return [
      ...utenVarsel
        .filter((x) => x.hjemmel === v.hjemmel && !sammeVarsel(x, her) && !sammeFrist(x, her))
        .map((x) => vist(v, x, 'vises')),
      ...(v.vurdert ? [vist(v, v.vurdert.innsigelsen, v.vurdert.utfall)] : []),
    ];
  });
}

/** Innsigelsene byggherren må ta stilling til før et svar på kravet kan sendes (VS-U137 punkt 10). */
export const uavklarteInnsigelser = (
  p: SakenPaaDagen,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] =>
  tidligereInnsigelser(p, spor, svaretGjelder).filter((x) => x.utfall === 'ta_stilling');

/** Innsigelsene et «i tide» i et nytt svar er et svar på: de som står, og de som er uavklart. */
export const innsigelserAaSvarePaa = (
  p: SakenPaaDagen,
  spor: Spor,
  gjelder?: string
): InnsigelseFoer[] =>
  lest(p, spor, gjelder).varslene.flatMap((v) =>
    v.vurdert ? [innsigelsen(v, v.vurdert.innsigelsen)] : []
  );

/**
 * Byggherrens siste standpunkt til hvert varsel et nytt svar tar stilling til, også «i tide», som
 * visningen viser.
 */
export function standpunkteneTilVarslene(
  p: SakenPaaDagen,
  spor: Spor = 'vederlag',
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const { sagt, varslene } = lest(p, spor, svaretGjelder);
  return varslene.flatMap(({ gjelder, hjemmel, vurdert, ...v }): StandpunktTilVarselet[] => {
    if (vurdert)
      return vurdert.utfall === 'staar'
        ? [{ ...innsigelsen({ gjelder, hjemmel }, vurdert.innsigelsen), iTide: false }]
        : [];
    const iTide =
      sagtITide(sagt, { ...v, hjemmel }) ?? sagtITide(sagt, { ...v, hjemmel, post: null });
    return iTide ? [{ gjelder, hjemmel, iTide: true, dokument: iTide.sist.s.dokument }] : [];
  });
}

/**
 * En innsigelse mot varselet etter § 34.3.3 eller § 34.4 som ikke står mot noen kravpost, eller som
 * byggherren må ta stilling til for en kravpost (VS-U137 punkt 5).
 */
export interface InnsigelseUtenKravpost {
  hjemmel: Kravpostvarselhjemmel;
  /** Varselet innsigelsen gjelder, også et krav som selv var varselet. */
  varsel: string;
  /** Brevet den først ble gjort gjeldende i. */
  dokument: string;
  /** Kravpostene den gjelder. Tom når den bare gjelder varselet. */
  poster: string[];
  /**
   * Kravpostene i det gjeldende kravet som viser til varselet, med svaret byggherren ga opp innsigelsen
   * for dem i, eller `null` når den ikke er gitt opp for dem.
   */
  viserTil: { post: string; gittOppI: string | null }[];
  /** Kravpostene i kravet byggherren må ta stilling til innsigelsen for. */
  uavklartFor: string[];
}

/**
 * Innsigelsene byggherren ikke har gitt opp, som ikke står mot noen kravpost i det gjeldende vederlagskravet,
 * også fra før påberopelsen ble trukket, og dem byggherren må ta stilling til. Er partene enige om kravet, er det
 * ikke noe å ta stilling til (IV-55). Bare visningen leser dem.
 */
export function innsigelserUtenKravpost(paaDagen: SakenPaaDagen): InnsigelseUtenKravpost[] {
  const { gjeldendeKrav: kravet, enighet } = paaDagen.saken.spor.vederlag;
  if (!kravet) return [];
  const { sagt, varslene } = lest(paaDagen, 'vederlag', kravet.id);
  const iKravet = varslene.filter((v) => v.post !== null);
  const forSent = sagt.filter((x) => erInnsigelse(x) && erKravpostvarselhjemmel(x.hjemmel));
  return forSent.flatMap((x) => {
    const uttalelsene = forSent.filter((y) => sammeInnsigelse(x, y));
    if (uttalelsene[0] !== x || x.varsel === x.post) return [];
    const { hjemmel, varsel, foerst } = x;
    const medUtfall = (utfall: Vurderingen['utfall']) =>
      iKravet.flatMap(({ gjelder, vurdert }) =>
        vurdert?.utfall === utfall && uttalelsene.includes(vurdert.innsigelsen) ? [gjelder] : []
      );
    const uavklartFor = enighet ? [] : medUtfall('ta_stilling');
    if (medUtfall('staar').length && !uavklartFor.length) return [];
    return [
      {
        hjemmel: hjemmel as Kravpostvarselhjemmel,
        varsel,
        dokument: foerst.s.dokument,
        poster: uttalelsene.flatMap((y) => (y.sier === 'for_sent' ? (y.post ?? []) : [])),
        viserTil: iKravet
          .filter((v) => sammeVarsel(v, x))
          .map((v) => ({
            post: v.gjelder,
            gittOppI: sagtITide(sagt, v)?.foerst.s.dokument ?? null,
          })),
        uavklartFor,
      },
    ];
  });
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

/** Innsigelsene før brevet i hvert spor, som skrivingen gir frysingen og brevteksten. */
export const innsigelseneISporene = (
  p: SakenPaaDagen,
  svarene: readonly Pick<Svar, 'spor' | 'gjelder'>[]
): InnsigelseneISporene => {
  const gjelder = (spor: Spor) => svarene.find((s) => s.spor === spor)?.gjelder;
  const iSporet = (spor: Spor) => innsigelseneFoer(p, spor, gjelder(spor));
  return {
    forhold: iSporet('forhold'),
    vederlag: iSporet('vederlag'),
    frist: iSporet('frist'),
    uavklart: SPOR.flatMap((spor) => uavklarteInnsigelser(p, spor, gjelder(spor))),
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
