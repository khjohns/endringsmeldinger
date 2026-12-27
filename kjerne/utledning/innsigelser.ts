/**
 * Byggherrens innsigelse mot et varsel (VS-U137): om den står, om byggherren må ta stilling, eller om den
 * bare vises. `vurderingen` avgjør det for alle bestemmelsene av det byggherren har sagt (`detSomErSagt`),
 * varselet og det fristen regnes fra (`FRISTEN_REGNES_FRA`).
 */

import { dokumenterI, registrertDato } from '../format/leser.ts';
import type {
  InnsigelseFoer,
  InnsigelseneISporene,
  StandpunktTilVarselet,
  UavklartFoer,
} from '../frosset/standpunkt.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { varseletForForholdssvaret } from '../spor/forhold/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { varseletVedKravposten, varsleneForKravpostene } from '../spor/vederlag/utledning.ts';
import { svaretGjelderEtVarsel, varslenePostenTrenger } from '../spor/vederlag/format.ts';
import {
  erKravpostvarselhjemmel,
  erStandpunktTilVarsel,
  type Innsigelseshjemmel,
  type Krav,
  type Kravpostvarselhjemmel,
  type Spor,
  SPOR,
  type Svar,
} from '../typer.ts';
import { sendtEtter, varseletMedId } from './bortfallet.ts';
import type { Utledning, Varselet, VarseletVedSvaret } from './typer.ts';
import { varseletFoerBrevet, varsleneEtter3412 } from './varslene.ts';

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
interface SvaretFoer {
  s: Svar;
  dag: string;
}

/** VS-U137 punkt 2: det fristen for varselet regnes fra. */
const FRISTEN_REGNES_FRA: Record<Innsigelseshjemmel, 'saken' | 'varselet' | 'kravposten'> = {
  '32.2': 'saken',
  '33.4': 'saken',
  '33.6.1': 'saken',
  // Varselet er det første svaret på forespørselen, så en ny forespørsel har et annet.
  '33.6.2': 'varselet',
  '34.1.2': 'saken',
  // Et krav kan ha flere særskilte kravposter, med hver sine utgifter (OV-U152).
  '34.1.3': 'kravposten',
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
  /** Varselet svaret `foerst` gjaldt. Et ja mot et annet varsel endrer det ikke. */
  mot: string;
  /** Svaret det sist ble sagt i. */
  sist: SvaretIRekken;
}

interface Vurderingen {
  utfall: 'staar' | 'ta_stilling';
  innsigelsen: Uttalelsen;
}

/** Et varsel for en kravpost som er besvart uten kravposten, sier ikke hvilken kravpost det gjelder. */
function medFristen<T extends Varselet>(v: T): T & VarseletOgFristen {
  const fra = FRISTEN_REGNES_FRA[v.hjemmel];
  return {
    ...v,
    fristenFra: fra === 'saken' ? fra : fra === 'varselet' ? v.varsel : (v.post ?? v.varsel),
  };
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
  v.post === null && (v.hjemmel === '34.1.3' || erKravpostvarselhjemmel(v.hjemmel));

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
const standpunktetTil = (s: Svar, v: Varselet) => {
  const standpunkt = s.standpunkter
    .filter(erStandpunktTilVarsel)
    .find((x) => x.hjemmel === v.hjemmel && x.gjelder === (v.post ?? v.varsel));
  return standpunkt?.art === 'rettidighet' &&
    standpunkt.motVarslene?.length &&
    !standpunkt.motVarslene.includes(v.varsel)
    ? { ...standpunkt, iTide: true }
    : standpunkt;
};

/**
 * Varselet `v` ble gitt etter svaret (VS-U137 punkt 11 og 13). Et varsel i et dokument har bare datoen
 * totalentreprenøren har oppgitt (VS-U146 punkt 10).
 */
const gittEtter = (
  u: Utledning,
  { varsel, sendt }: Pick<VarseletVedSvaret, 'varsel' | 'sendt'>,
  svaret: SvaretFoer
): boolean => {
  if (sendt === null) return false;
  const { hendelse } = u.elementer[varsel];
  return [...dokumenterI(u.journal)].some((d) => d.id === hendelse)
    ? sendtEtter(u, svaret.s.dokument, hendelse)
    : sendt > svaret.dag;
};

/** Det svaret sier om varselet `v`, lest mot det byggherren hadde sagt før, eller `null`. */
function uttalelsen(
  p: Utledning,
  svaret: SvaretIRekken,
  v: VarseletOgFristen & Pick<VarseletVedSvaret, 'sendt'>,
  foer: readonly Uttalelsen[],
  forSent: readonly Varselet[]
): Uttalelsen | null {
  const standpunktet = standpunktetTil(svaret.s, v);
  const vurdert = vurderingen(foer, v);
  const her = { ...v, foerst: svaret, mot: v.varsel, sist: svaret };
  if (!standpunktet) {
    return !vurdert && !sagtOm(foer, v) && avgrensetTilAndre(v, forSent)
      ? { ...her, sier: 'gjelder_ikke' }
      : null;
  }
  if (standpunktet.iTide)
    return { ...her, foerst: sagtITide(foer, v)?.foerst ?? svaret, sier: 'i_tide' };
  const foerst = vurdert?.innsigelsen.foerst;
  // VS-U146 punkt 13: etter punkt 32.2 sier brevet når innsigelsen først ble gitt, også mot et annet varsel.
  const nyInnsigelse =
    v.hjemmel !== '32.2' && vurdert?.utfall === 'ta_stilling' && foerst && gittEtter(p, v, foerst);
  const bevares = foerst && !nyInnsigelse;
  const mot = bevares ? vurdert.innsigelsen.mot : v.varsel;
  return { ...her, foerst: bevares ? foerst : svaret, mot, sier: 'for_sent' };
}

/** Uttalelsen `ny` erstatter `x`: den siste gjelder (VS-U137 punkt 4). */
const erstatter = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  sammeVarsel(ny, x) && (ny.post === x.post || x.post === null);

/**
 * Svaret `s` på kravet svarer også på varselet etter § 34.1.2: kravet bygger på det. Et varsel sendt etter
 * kravet, og et svar bare på et annet varsel, berører det ikke (VS-U146 punkt 12, VS-U163 punkt 2, VS-U164).
 */
function besvartMedKravet(varsel: string, s: Svar, p: Utledning): boolean {
  if (svaretGjelderEtVarsel(s)) return false;
  const brevene = [...dokumenterI(p.journal)];
  const foerSvaret = brevene.slice(
    0,
    brevene.findIndex((d) => d.id === s.dokument)
  );
  const kravet = foerSvaret.findIndex((d) => d.krav.some((k) => k.id === s.gjelder));
  const viserTil = foerSvaret
    .slice(kravet)
    .flatMap((d) => d.utsagn)
    .some((x) => x.art === 'viser_til_varsel' && x.til.some((v) => v.id === varsel));
  return (
    viserTil ||
    varsleneEtter3412(foerSvaret.slice(0, kravet + 1), () => true).some((v) => v.id === varsel)
  );
}

/**
 * Innsigelsen i `x` er gitt opp med «i tide» i `ny` (VS-U137 punkt 12). For en kravpost er det bare når den
 * sto: må byggherren ta stilling, er «i tide» et nei, og innsigelsen står for det den alt gjaldt.
 */
function erGittOpp(
  x: Uttalelsen,
  ny: Uttalelsen,
  foer: readonly Uttalelsen[],
  p: Utledning
): boolean {
  if (ny.sier !== 'i_tide' || (x.sier !== 'for_sent' && x.sier !== 'uavklart')) return false;
  if (ny.hjemmel === '34.1.2' && !sammeVarsel(ny, x))
    return besvartMedKravet(x.varsel, ny.sist.s, p);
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
 * Det siste byggherren har sagt om hvert varsel i sporet, i rekkefølgen i journalen.
 */
function detSomErSagt(p: Utledning, spor: Spor): Uttalelsen[] {
  const { varsleneVedSvaret } = p;
  const svarene = [...dokumenterI(p.journal)]
    .flatMap((d) => d.svar.map((s) => ({ s, dag: registrertDato(d) })))
    .filter(({ s }) => s.spor === spor && s.id in varsleneVedSvaret)
    .map((x, nr) => ({ ...x, nr }));
  let sagt: Uttalelsen[] = [];
  for (const svaret of svarene) {
    const varslene = varsleneVedSvaret[svaret.s.id].map((v) => medFristen(v));
    const forSent = varslene.filter((v) => standpunktetTil(svaret.s, v)?.iTide === false);
    const nye = varslene.flatMap((v) => uttalelsen(p, svaret, v, sagt, forSent) ?? []);
    const naa = (x: Uttalelsen, sier: Uttalelsen['sier']) => ({
      ...x,
      sier,
      foerst: svaret,
      mot: x.varsel,
      sist: svaret,
    });
    const foer = sagt
      .filter((x) => !nye.some((ny) => erstatter(ny, x)))
      .map((x) => {
        if (nye.some((ny) => erGittOpp(x, ny, sagt, p))) return naa(x, 'i_tide');
        return nye.some((ny) => fremsettesPaaNytt(ny, x)) ? naa(x, 'uavklart') : x;
      });
    sagt = [...foer, ...nye];
  }
  return sagt;
}

/** Kravet `gjelder` med varslene det bygger på nå, eller det gjeldende (VS-U146 punkt 11). */
function kravetSvaretGjelder(p: Utledning, spor: Spor, gjelder?: string): Krav | null {
  const { gjeldendeKrav, krav } = p.spor[spor];
  return gjeldendeKrav?.id === gjelder
    ? gjeldendeKrav
    : (krav.find((k) => k.id === gjelder) ?? gjeldendeKrav);
}

/**
 * Varslene et nytt svar i sporet tar stilling til. `gjelder` er kravversjonen, eller varselet, svaret
 * gjelder, og ellers den gjeldende versjonen.
 */
function varsleneSvaretGjelder(p: Utledning, spor: Spor, gjelder?: string): Varselet[] {
  const krav = kravetSvaretGjelder(p, spor, gjelder);
  const varselet = (hjemmel: Innsigelseshjemmel, varsel: string | undefined): Varselet[] =>
    varsel === undefined ? [] : [{ post: null, hjemmel, varsel }];
  const alene = gjelder === undefined ? undefined : varseletMedId(p, spor, gjelder);
  const foerste = (hjemmel: '33.4' | '34.1.2'): Varselet[] =>
    varselet(hjemmel, alene?.hjemmel === hjemmel ? alene.id : varseletFoerBrevet(p, hjemmel));
  switch (spor) {
    case 'forhold':
      return varselet('32.2', varseletForForholdssvaret(p, krav));
    case 'frist':
      return [
        ...foerste('33.4'),
        ...varselet('33.6.2', foresporselForFristsvar(p)?.gjelder ?? undefined),
        ...varselet('33.6.1', krav?.id),
      ];
    case 'vederlag':
      return [
        ...foerste('34.1.2'),
        ...(alene && alene.hjemmel !== '34.1.2' ? varselet(alene.hjemmel, alene.id) : []),
        ...(krav && !alene ? varsleneForKravpostene(krav) : []),
      ];
  }
}

/** Varslene kravpostene ikke trenger, og som byggherren likevel har uttalt seg om (VS-U167). */
const varsleneUtenBehov = (sagt: readonly Uttalelsen[], krav: Krav | null): Varselet[] =>
  krav?.spor !== 'vederlag'
    ? []
    : kravposterI(krav).flatMap((post) =>
        (['34.1.3', '34.3.3'] as const)
          .filter(
            (hjemmel) =>
              !varslenePostenTrenger(post).includes(hjemmel) &&
              sagt.some((x) => x.post === post.id && x.hjemmel === hjemmel)
          )
          .map((hjemmel) => varseletVedKravposten(post, hjemmel))
      );

/** De andre varslene etter samme bestemmelse kravposten i `v` bygger på. */
const deAndreVarslene = (v: Varselet, krav: Krav | null): Varselet[] =>
  v.post === null || krav?.spor !== 'vederlag'
    ? []
    : (kravposterI(krav).find((p) => p.id === v.post)?.varsler ?? [])
        .filter((x) => x.hjemmel === v.hjemmel && x.id !== v.varsel)
        .map((x) => ({ ...v, varsel: x.id }));

/** Det som er sagt i sporet, og vurderingen av hvert varsel et nytt svar tar stilling til. */
function lest(p: Utledning, spor: Spor, gjelder?: string) {
  const sagt = detSomErSagt(p, spor);
  const iSvaret = varsleneSvaretGjelder(p, spor, gjelder);
  const krav = kravetSvaretGjelder(p, spor, gjelder);
  const vurder = (foerste: Varselet, trengs: boolean) => {
    // Bygger kravposten på flere varsler, kan innsigelsen gjelde et annet enn det første (VS-U146 punkt 15).
    const vurdert = [foerste, ...deAndreVarslene(foerste, krav)].map((v) => ({
      v,
      vurdert: vurderingen(sagt, medFristen(v)),
    }));
    const valgt =
      vurdert.find((x) => x.vurdert?.utfall === 'staar') ??
      vurdert.find((x) => x.vurdert) ??
      vurdert[0]!;
    return { ...valgt.v, gjelder: foerste.post ?? foerste.varsel, vurdert: valgt.vurdert, trengs };
  };
  const varslene = [
    ...iSvaret.map((v) => vurder(v, true)),
    ...varsleneUtenBehov(sagt, krav).map((v) => vurder(v, false)),
  ];
  return { sagt, varslene };
}

/** Innsigelsen med brevet den først ble gjort gjeldende i. */
const innsigelsen = (
  { gjelder, hjemmel }: { gjelder: string; hjemmel: Innsigelseshjemmel },
  { foerst }: Uttalelsen
): InnsigelseFoer => ({ gjelder, hjemmel, dokument: foerst.s.dokument });

/** VS-U146 punkt 16: byggherren har gjort en innsigelse mot dette varselet i et brev. */
export function harHattInnsigelseMotVarselet(
  u: Utledning,
  spor: Spor,
  varsel: string,
  hjemmel: Innsigelseshjemmel
): boolean {
  return [...dokumenterI(u.journal)].some((d) =>
    d.svar.some(
      (s) =>
        s.spor === spor &&
        s.standpunkter.some(
          (st) =>
            st.art === 'rettidighet' &&
            !st.iTide &&
            st.hjemmel === hjemmel &&
            (st.gjelder === varsel ||
              (st.motVarslene
                ? st.motVarslene.includes(varsel)
                : st.mener !== 'mangler' &&
                  u.varsleneVedSvaret[s.id]?.some(
                    (v) => v.varsel === varsel && v.post === st.gjelder && v.hjemmel === hjemmel
                  )))
        )
    )
  );
}

/** Byggherrens innsigelser som står før brevet. */
export const innsigelseneFoer = (p: Utledning, spor: Spor, gjelder?: string): InnsigelseFoer[] =>
  lest(p, spor, gjelder).varslene.flatMap((v) =>
    v.vurdert?.utfall === 'staar' ? [innsigelsen(v, v.vurdert.innsigelsen)] : []
  );

/** Innsigelsene et «i tide» i et nytt svar er et svar på: de som står, og de som er uavklart. */
export const innsigelserAaSvarePaa = (
  p: Utledning,
  spor: Spor,
  gjelder?: string
): InnsigelseFoer[] =>
  lest(p, spor, gjelder).varslene.flatMap((v) =>
    v.vurdert ? [innsigelsen(v, v.vurdert.innsigelsen)] : []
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
export const tidligereInnsigelser = (
  p: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] => innsigelseneFraFoer(p, spor, svaretGjelder, 'vises');

/** `utenBehov` er utfallet for et varsel kravposten ikke trenger, når byggherren ellers måtte tatt stilling. */
function innsigelseneFraFoer(
  p: Utledning,
  spor: Spor,
  svaretGjelder: string | undefined,
  utenBehov: 'vises' | 'ta_stilling'
): TidligereInnsigelse[] {
  const { sagt, varslene } = lest(p, spor, svaretGjelder);
  const iBruk = varslene.flatMap((v) => (v.vurdert ? [v.vurdert.innsigelsen] : []));
  const utenVarsel = sagt.filter(
    (x, i) =>
      erInnsigelse(x) &&
      !iBruk.some((y) => sammeInnsigelse(x, y)) &&
      sagt.findIndex((y) => erInnsigelse(y) && sammeInnsigelse(x, y)) === i
  );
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
          : 'gir_opp',
    dag: gjort.foerst.dag,
    motBrevet: gjort.mot === gjort.post ? null : p.elementer[gjort.mot].hendelse,
    gjortGjeldendeFor: p.varsleneVedSvaret[gjort.foerst.s.id].flatMap((x) =>
      x.post !== null &&
      (sammeVarsel(x, gjort) || x.post === gjort.post) &&
      standpunktetTil(gjort.foerst.s, x)?.iTide === false
        ? [x.post]
        : []
    ),
    // Uten et varsel står kravposten i stedet (`varsleneForKravpostene`).
    annetVarsel:
      gjort.varsel === v.varsel || v.varsel === v.post ? null : p.elementer[v.varsel].hendelse,
  });
  return varslene.flatMap((v) => {
    const her = medFristen(v);
    return [
      ...utenVarsel
        .filter((x) => x.hjemmel === v.hjemmel && !sammeVarsel(x, her) && !sammeFrist(x, her))
        .map((x) => vist(v, x, 'vises')),
      ...(v.vurdert
        ? [
            vist(
              v,
              v.vurdert.innsigelsen,
              v.vurdert.utfall === 'ta_stilling' && !v.trengs ? utenBehov : v.vurdert.utfall
            ),
          ]
        : []),
    ];
  });
}

/**
 * Innsigelsene brevet kan svare på: dem byggherren må ta stilling til, og dem mot et varsel kravposten ikke
 * trenger (VS-U146 punkt 13, VS-U167).
 */
export const innsigelserBrevetKanSvarePaa = (
  p: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] =>
  innsigelseneFraFoer(p, spor, svaretGjelder, 'ta_stilling').filter(
    (x) => x.utfall === 'ta_stilling'
  );

/**
 * Innsigelsene byggherren må ta stilling til før et svar på kravet kan sendes. Det gjelder bare varslene
 * kravet bygger på (VS-U146 punkt 12).
 */
export const uavklarteInnsigelser = (
  p: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] =>
  tidligereInnsigelser(p, spor, svaretGjelder).filter((x) => x.utfall === 'ta_stilling');

/**
 * Byggherrens siste standpunkt til hvert varsel et nytt svar tar stilling til, også «i tide», som
 * visningen viser.
 */
export function standpunkteneTilVarslene(
  p: Utledning,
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
export function innsigelserUtenKravpost(u: Utledning): InnsigelseUtenKravpost[] {
  const { gjeldendeKrav: kravet, enighet } = u.spor.vederlag;
  if (!kravet) return [];
  const { sagt, varslene } = lest(u, 'vederlag', kravet.id);
  const iKravet = varslene.filter((v) => v.post !== null);
  const forSent = sagt.filter((x) => erInnsigelse(x) && erKravpostvarselhjemmel(x.hjemmel));
  return forSent.flatMap((x) => {
    const uttalelsene = forSent.filter((y) => sammeInnsigelse(x, y));
    if (uttalelsene[0] !== x || x.varsel === x.post) return [];
    const { hjemmel, varsel, foerst } = x;
    const medUtfall = (utfall: Vurderingen['utfall']) =>
      iKravet.flatMap(({ gjelder, vurdert, trengs }) =>
        vurdert?.utfall === utfall &&
        (trengs || utfall === 'staar') &&
        uttalelsene.includes(vurdert.innsigelsen)
          ? [gjelder]
          : []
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

/** Innsigelsene før brevet i hvert spor, som skrivingen gir frysingen og brevteksten. */
export const innsigelseneISporene = (
  p: Utledning,
  svarene: readonly Pick<Svar, 'spor' | 'gjelder'>[]
): InnsigelseneISporene => {
  const gjelder = (spor: Spor) => svarene.find((s) => s.spor === spor)?.gjelder;
  const iSporet = (spor: Spor) => innsigelseneFoer(p, spor, gjelder(spor));
  return {
    forhold: iSporet('forhold'),
    vederlag: iSporet('vederlag'),
    frist: iSporet('frist'),
    uavklart: SPOR.flatMap((spor) => innsigelserBrevetKanSvarePaa(p, spor, gjelder(spor))),
  };
};
