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
} from '../frosset/standpunkt.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import { varsleneForKravpostene } from '../spor/vederlag/utledning.ts';
import {
  erKravpostvarselhjemmel,
  type Innsigelseshjemmel,
  type Kravpostvarselhjemmel,
  type Spor,
  SPOR,
  type Svar,
  type Varselhjemmel,
} from '../typer.ts';
import { kraveneI, svareneI } from './bortfallet.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import { kravversjonenPaaDagen, varselEtter3412KrevesIkke } from './gjeldende.ts';
import { slikDenSto } from './slikdensto.ts';
import type { Enkeltvarselhjemmel, Varselet, VarseletVedSvaret } from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
export interface SvaretFoer {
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

/** Varselet med det fristen regnes fra. */
interface VarseletOgFristen extends Varselet {
  fristenFra: string;
}

/** Det siste byggherren har sagt om et varsel, for kravposten når varselet er for en. */
interface Uttalelsen extends VarseletOgFristen {
  /** `uavklart`: innsigelsen er gjort mot varselet etter at byggherren sa at den ikke gjaldt kravposten. */
  sier: 'for_sent' | 'i_tide' | 'gjelder_ikke' | 'uavklart';
  /** Svaret det først ble sagt i, med datoen og plassen til det. */
  foerst: { dokument: string; dag: string; nr: number };
  /** Svaret det sist ble sagt i. */
  sist: SvaretFoer;
}

interface Vurderingen {
  utfall: 'staar' | 'ta_stilling';
  innsigelsen: Uttalelsen;
}

/**
 * Er påberopelsen trukket, begynner fristen på nytt (VS-U137 punkt 6). Et varsel for en kravpost som er
 * besvart uten kravposten, sier ikke hvilken kravpost det gjelder.
 */
function medFristen({ saken: { bortfall } }: SakenPaaDagen, v: Varselet): VarseletOgFristen {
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

/** Svaret gjelder varselet for kravpostene, og ikke én av dem. */
const gjelderHverKravpost = (v: Varselet): boolean =>
  v.post === null && erKravpostvarselhjemmel(v.hjemmel);

/**
 * Beslutningstabellen i VS-U137 punkt 3–5 (IM-01 til IM-09): det byggherren har sagt om varselet,
 * gjelder. Ellers må byggherren ta stilling når enten varselet eller det fristen regnes fra, er det samme
 * som i en innsigelse. `null` er at ingen innsigelse gjelder varselet.
 */
function vurderingen(sagt: readonly Uttalelsen[], v: VarseletOgFristen): Vurderingen | null {
  const omVarselet = sagt.find((x) => sammeVarsel(x, v) && sammeFrist(x, v));
  switch (omVarselet?.sier) {
    case 'for_sent':
      return { utfall: 'staar', innsigelsen: omVarselet };
    case 'uavklart':
      return { utfall: 'ta_stilling', innsigelsen: omVarselet };
    case 'i_tide':
    case 'gjelder_ikke':
      return null;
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
  s.standpunkter.find(
    (x) =>
      (x.art === 'rettidighet' || x.art === 'spesifisering') &&
      x.hjemmel === v.hjemmel &&
      x.gjelder === (v.post ?? v.varsel)
  ) as { iTide: boolean } | undefined;

const brevet = ({ s, dag }: Pick<SvaretFoer, 's' | 'dag'>, nr: number): Uttalelsen['foerst'] => ({
  dokument: s.dokument,
  dag,
  nr,
});

/** Det svaret sier om varselet `v`, lest mot det byggherren hadde sagt før, eller `null`. */
function uttalelsen(
  svaret: SvaretFoer,
  nr: number,
  v: VarseletOgFristen & Pick<VarseletVedSvaret, 'sendt'>,
  foer: readonly Uttalelsen[],
  forSent: readonly Varselet[]
): Uttalelsen | null {
  const { s, dag, lagtTil } = svaret;
  const standpunktet = standpunktetTil(s, v);
  const vurdert = vurderingen(foer, v);
  const her = { ...v, foerst: brevet({ s, dag }, nr), sist: svaret };
  if (!standpunktet) {
    const sagt = foer.some((x) => sammeVarsel(x, v) && sammeFrist(x, v));
    return !vurdert && !sagt && avgrensetTilAndre(v, forSent)
      ? { ...her, sier: 'gjelder_ikke' }
      : null;
  }
  if (standpunktet.iTide) {
    // OV-U104: er rekkefølgen samme dag ukjent, står innsigelsen.
    const sist = vurdert?.utfall === 'staar' ? vurdert.innsigelsen.sist : null;
    if (sist?.dag === dag && (sist.lagtTil || lagtTil)) return null;
    const alt = foer.find((x) => x.sier === 'i_tide' && sammeVarsel(x, v) && x.post === v.post);
    return { ...her, foerst: alt?.foerst ?? her.foerst, sier: 'i_tide' };
  }
  // VS-U137 punkt 11: en innsigelse kan ikke være gjort før varselet ble gitt.
  const foerst = vurdert?.innsigelsen.foerst;
  const bevares = foerst && !(vurdert.utfall === 'ta_stilling' && foerDagen(foerst.dag, v.sendt));
  return { ...her, foerst: bevares ? foerst : her.foerst, sier: 'for_sent' };
}

/** Uttalelsen `ny` erstatter `x`: den siste gjelder (VS-U137 punkt 4). */
const erstatter = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  (sammeVarsel(ny, x) && ny.post === x.post) ||
  (ny.post === null && ny.sier === 'i_tide' && (sammeVarsel(ny, x) || sammeFrist(ny, x)));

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
  const svarene = tilOgMedDagen(p, (s) => s.spor === spor && s.id in varsleneVedSvaret).sort(
    (a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0)
  );
  let sagt: Uttalelsen[] = [];
  for (const [nr, svaret] of svarene.entries()) {
    const varslene = varsleneVedSvaret[svaret.s.id].map((v) => ({
      ...medFristen(p, v),
      sendt: v.sendt,
    }));
    const forSent = varslene.filter((v) => standpunktetTil(svaret.s, v)?.iTide === false);
    const nye = varslene.flatMap((v) => uttalelsen(svaret, nr, v, sagt, forSent) ?? []);
    const staar = sagt
      .filter((x) => !nye.some((ny) => erstatter(ny, x)))
      .map((x) =>
        nye.some((ny) => fremsettesPaaNytt(ny, x))
          ? { ...x, sier: 'uavklart' as const, foerst: brevet(svaret, nr), sist: svaret }
          : x
      );
    sagt = [...staar, ...nye];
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
  const foerste = (hjemmel: Enkeltvarselhjemmel): Varselet[] => {
    const eget = s.varsler[hjemmel]?.id;
    const varsel = (eget === gjelder ? eget : undefined) ?? varseletFoerBrevet(p, hjemmel);
    return varsel === undefined ? [] : [{ post: null, hjemmel, varsel }];
  };
  const alene = s.kravpostvarsler.find((v) => v.id === gjelder);
  switch (spor) {
    case 'forhold':
      return foerste('32.2');
    case 'frist': {
      const svaret = foresporselForFristsvar(p.saken)?.gjelder;
      return [
        ...foerste('33.4'),
        ...(svaret ? [{ post: null, hjemmel: '33.6.2' as const, varsel: svaret }] : []),
        ...(krav ? [{ post: null, hjemmel: '33.6.1' as const, varsel: krav.id }] : []),
      ];
    }
    case 'vederlag':
      return [
        ...foerste('34.1.2'),
        ...foerste('34.1.3'),
        ...(alene ? [{ post: null, hjemmel: alene.hjemmel, varsel: alene.id }] : []),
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

const medUtfallet = (
  { varslene }: ReturnType<typeof lest>,
  utfall: Vurderingen['utfall']
): (InnsigelseFoer & Varselet)[] =>
  varslene.flatMap(({ vurdert, ...v }) =>
    vurdert?.utfall === utfall ? [{ ...v, dokument: vurdert.innsigelsen.foerst.dokument }] : []
  );

/** Byggherrens innsigelser som står før brevet, med brevet hver først ble gjort gjeldende i. */
export const innsigelseneFoer = (
  p: SakenPaaDagen,
  spor: Spor,
  gjelder?: string
): InnsigelseFoer[] =>
  medUtfallet(lest(p, spor, gjelder), 'staar').map(({ gjelder, hjemmel, dokument }) => ({
    gjelder,
    hjemmel,
    dokument,
  }));

/** En innsigelse byggherren må ta stilling til om gjelder varselet eller kravposten `gjelder`. */
export interface UavklartInnsigelse extends InnsigelseFoer {
  /** Kravpostene den ble gjort gjeldende for i brevet `dokument`. */
  gjortGjeldendeFor: string[];
}

/** Innsigelsene byggherren må ta stilling til før et svar på kravet kan sendes (VS-U137 punkt 10). */
export function uavklarteInnsigelser(
  paaDagen: SakenPaaDagen,
  spor: Spor,
  svaretGjelder?: string
): UavklartInnsigelse[] {
  const l = lest(paaDagen, spor, svaretGjelder);
  return medUtfallet(l, 'ta_stilling').map(({ gjelder, hjemmel, dokument }) => ({
    gjelder,
    hjemmel,
    dokument,
    gjortGjeldendeFor: posteneIBrevet(l.p, dokument, hjemmel),
  }));
}

/** Kravpostene innsigelsen etter `hjemmel` ble gjort gjeldende for i brevet (MM-U50). */
const posteneIBrevet = (
  p: SakenPaaDagen,
  dokument: string,
  hjemmel: Innsigelseshjemmel
): string[] =>
  [...dokumenterI(p.saken.journal)]
    .filter((d) => d.id === dokument)
    .flatMap((d) => d.svar)
    .flatMap((s) =>
      p.saken.varsleneVedSvaret[s.id].flatMap((v) =>
        v.post !== null && v.hjemmel === hjemmel && standpunktetTil(s, v)?.iTide === false
          ? [v.post]
          : []
      )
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
        ? [{ gjelder, hjemmel, iTide: false, dokument: vurdert.innsigelsen.foerst.dokument }]
        : [];
    const iTide = sagt.find(
      (x) => x.sier === 'i_tide' && x.post === v.post && sammeVarsel(x, { ...v, hjemmel })
    );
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
  const forSent = sagt.filter(
    (x) => (x.sier === 'for_sent' || x.sier === 'uavklart') && erKravpostvarselhjemmel(x.hjemmel)
  );
  const sammeInnsigelse = (x: Uttalelsen) =>
    forSent.filter((y) => sammeVarsel(x, y) && x.foerst.dokument === y.foerst.dokument);
  return forSent.flatMap((x) => {
    const uttalelsene = sammeInnsigelse(x);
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
        dokument: foerst.dokument,
        poster: uttalelsene.flatMap((y) => (y.sier === 'for_sent' ? (y.post ?? []) : [])),
        viserTil: iKravet
          .filter((v) => sammeVarsel(v, x))
          .map((v) => {
            const gittOpp = sagt.find(
              (y) => y.sier === 'i_tide' && y.post === v.post && sammeVarsel(y, v)
            );
            return { post: v.gjelder, gittOppI: gittOpp?.foerst.dokument ?? null };
          }),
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
