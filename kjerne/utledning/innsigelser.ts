/**
 * Innsamleren for byggherrens innsigelser mot varslene som sto før brevet (#2750, MM-U60 punkt 3
 * og 19, VS-U81). Den velger svarene innsigelsene leses av, og gir dem til regelen i sporet:
 * `sisteStandpunktTilVarslene` i vederlaget og `paaberopelsenSomStaar` i fristen og forholdet.
 * Skrivingen regner den én gang per svar og gir den til frysingen og brevteksten. Kommandoen,
 * utkastlaget og nyttelasten leser den samme.
 */

import { dagenSendt, dokumenterI, erRegistrert, foerDagen } from '../format/leser.ts';
import type { InnsigelseFoer, StandpunktTilVarselet } from '../frosset/standpunkt.ts';
import { paaberopelsenSomStaar } from '../spor/frist/frysing.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { standpunkteneISvarene, varseletForKravposten } from '../spor/vederlag/utledning.ts';
import {
  erKravpostvarselhjemmel,
  erVarselhjemmel,
  type Innsigelseshjemmel,
  type Krav,
  type Kravspor,
  type Spor,
  type Standpunkt,
  type Svar,
  type Varselhjemmel,
} from '../typer.ts';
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
 * Svarene i sporet som står før brevet: svarene med virkning, sendt til og med dagen (OV-U104), i
 * rekkefølgen i journalen. Svarene på et varsel som står alene, er med, også kjeden over
 * `erstatter` (VS-U96 punkt 33), og det svarene på et krav som er trukket for seg, sier om varsler
 * som står (punkt 6 og 7). Et svar uten virkning gir ikke opp en innsigelse (MM-U43 punkt 9).
 */
export function svareneFoer(p: SakenPaaDagen, spor: Spor): SvaretFoer[] {
  const { svar, svarUtenforRekken, svarPaaVarsler } = p.saken.spor[spor];
  const falt = spor === 'forhold' ? [] : svarPaaKravTrukketForSeg(p, spor);
  const iFalt = new Set(falt.map((s) => s.id));
  return tilOgMedDagen(
    p,
    [...svar, ...svarUtenforRekken, ...svarPaaVarsler, ...falt],
    svarPaaVarsler
  ).flatMap((x) => (iFalt.has(x.s.id) ? omVarselSomStaar(p, x) : [x]));
}

const svarPaaKravTrukketForSeg = ({ saken }: SakenPaaDagen, spor: Kravspor): Svar[] => {
  const { svar, svarUtenforRekken } = saken.bortfalt[spor];
  return [...svar, ...svarUtenforRekken].filter((s) => saken.bortfall[s.gjelder]?.spor === spor);
};

/** Svaret med det det sier om varslene for hele kravet som står. Kravpostene tas i `fraTrukneKrav`. */
function omVarselSomStaar({ saken }: SakenPaaDagen, x: SvaretFoer): SvaretFoer[] {
  const standpunkter = x.s.standpunkter.filter(
    (st) =>
      st.art === 'rettidighet' &&
      erVarselhjemmel(st.hjemmel) &&
      !erKravpostvarselhjemmel(st.hjemmel) &&
      !saken.bortfall[st.gjelder]
  );
  return standpunkter.length ? [{ ...x, s: { ...x.s, standpunkter } }] : [];
}

/** Et standpunkt til varselet for en kravpost, med svaret det står i og det det er regnet til og med. */
interface Foerstandpunkt {
  /** Svaret, bare med standpunktet til varselet. */
  svaret: SvaretFoer;
  /** Trekket, eller svaret når det gjelder et krav som står. Svarene etterpå kommer i tillegg. */
  tilOgMed: { dokument: string; sendt: string | null };
}

/** Standpunktene fra vederlagskrav som er trukket for seg, etter kravposten og varselet. */
type FraTrukneKrav = ReadonlyMap<string, ReadonlyMap<string, Foerstandpunkt | null>>;

/** Kravversjonene en kravpost leses i, fram til den svaret gjelder, og svarene i vederlaget. */
interface Rekken {
  p: SakenPaaDagen;
  versjonene: readonly Krav[];
  fra: FraTrukneKrav;
  svarene: readonly SvaretFoer[];
}

/**
 * Byggherrens siste standpunkt til varslene for kravpostene da vederlagskravet ble trukket for seg
 * (VS-U132). Hvert varsel en kravpost har vist til, er med. Er kravet trukket flere ganger, er
 * standpunktene regnet videre i hvert krav.
 */
function fraTrukneKrav(p: SakenPaaDagen): FraTrukneKrav {
  const { bortfall, bortfalt, spor } = p.saken;
  const ut = new Map<string, Map<string, Foerstandpunkt | null>>();
  const trukne = new Map<string, Krav[]>();
  for (const k of bortfalt.vederlag.krav) {
    const { spor: trukket, utsagn } = bortfall[k.id];
    if (trukket === 'vederlag') trukne.set(utsagn, [...(trukne.get(utsagn) ?? []), k]);
  }
  if (!trukne.size) return ut;
  const paaVarsler = spor.vederlag.svarPaaVarsler;
  const alle = tilOgMedDagen(
    p,
    [...svarPaaKravTrukketForSeg(p, 'vederlag'), ...paaVarsler],
    paaVarsler
  );
  for (const krav of trukne.values()) {
    const trekket = bortfall[krav[0].id];
    if (p.dag !== null && foerDagen(p.dag, trekket.sendt)) continue;
    const daKravetSto: SakenPaaDagen = {
      ...p,
      saken: { ...p.saken, spor: { ...spor, vederlag: { ...bortfalt.vederlag, krav } } },
    };
    const svarene = alle.filter(
      (x) =>
        sendtTilOgMed(p, trekket, x) &&
        (x.paaVarselet || bortfall[x.s.gjelder].utsagn === trekket.utsagn)
    );
    const nye: [string, string, Foerstandpunkt | null][] = [];
    krav.forEach((k, i) => {
      const rekken = { p: daKravetSto, versjonene: krav.slice(0, i + 1), fra: ut, svarene };
      for (const { id } of kravposterI(k)) {
        const varsel = varseletForKravposten(daKravetSto, k, id);
        if (varsel === undefined || bortfall[varsel]) continue;
        const x = standpunktetForPosten(rekken, id, varsel);
        nye.push([id, varsel, x && { ...x, tilOgMed: trekket }]);
      }
    });
    // IV-45: er innsigelsen gitt opp mot de nye kravpostene, er den gitt opp for kravposten den gjaldt.
    const tattMed = new Set(krav.flatMap(kravposterI).map((q) => q.id));
    const rekken = { p: daKravetSto, versjonene: krav, fra: ut, svarene };
    for (const [id, varslene] of ut)
      for (const varsel of tattMed.has(id) ? [] : varslene.keys()) {
        const x = fraTrukketKrav(rekken, id, varsel);
        nye.push([id, varsel, x && { ...x, tilOgMed: trekket }]);
      }
    for (const [id, varsel, x] of nye) ut.set(id, new Map([...(ut.get(id) ?? []), [varsel, x]]));
  }
  return ut;
}

/** Svaret ble sendt før `grensen`, samme dag etter rekkefølgen i journalen (OV-U104). */
function sendtTilOgMed(
  { saken }: SakenPaaDagen,
  grensen: Foerstandpunkt['tilOgMed'],
  { s, dag }: SvaretFoer
): boolean {
  const dokumentene = [...dokumenterI(saken.journal)].map((d) => d.id);
  return (
    foerDagen(dag, grensen.sendt) ||
    (!foerDagen(grensen.sendt, dag) &&
      dokumentene.indexOf(s.dokument) < dokumentene.indexOf(grensen.dokument))
  );
}

/** Standpunktet til varselet for kravposten i den siste versjonen, eller `null` uten noe standpunkt. */
function standpunktetForPosten(rekken: Rekken, id: string, varsel: string): Foerstandpunkt | null {
  const { p, versjonene, svarene } = rekken;
  const foer = fraTrukketKrav(rekken, id, varsel);
  const x = standpunkteneISvarene(
    p,
    foer
      ? [
          { ...foer.svaret, s: medStandpunktetTil(foer.svaret.s, id) },
          ...svarene.filter((y) => !sendtTilOgMed(p, foer.tilOgMed, y)),
        ]
      : svarene,
    versjonene.at(-1)!.id
  ).find((y) => y.gjelder === id && erKravpostvarselhjemmel(y.hjemmel));
  if (!x) return null;
  const svaret = [...(foer ? [foer.svaret] : []), ...svarene].find(
    (y) => y.s.dokument === x.dokument
  )!;
  const st = svaret.s.standpunkter.find(
    (y) => y.art === 'rettidighet' && y.hjemmel === x.hjemmel
  ) as Extract<Standpunkt, { art: 'rettidighet' }>;
  return {
    svaret: { ...svaret, s: { ...svaret.s, standpunkter: [{ ...st, iTide: x.iTide }] } },
    tilOgMed: { dokument: svaret.s.dokument, sendt: svaret.dag },
  };
}

const medStandpunktetTil = (s: Svar, id: string): Svar => ({
  ...s,
  standpunkter: s.standpunkter.map((st) => ({ ...st, gjelder: id }) as Standpunkt),
});

/**
 * VS-U132: standpunktet kravposten har med seg fra et trukket krav. Det følger kravposten når den tas
 * med igjen. Er kravposten med innsigelsen ikke tatt med, står innsigelsen mot de nye kravpostene som
 * viser til varselet. Er den gitt opp mot dem, følger den ikke kravposten når den tas med senere.
 */
function fraTrukketKrav(rekken: Rekken, id: string, varsel: string): Foerstandpunkt | null {
  const { p, versjonene, fra, svarene } = rekken;
  const medPosten = (q: string) =>
    versjonene.findIndex((k) => kravposterI(k).some((x) => x.id === q));
  if (!fra.has(id)) {
    // Gjentok byggherren innsigelsen før kravposten den gjaldt, ble tatt med, står den med brevet den
    // først ble gjort gjeldende i (VS-U96 punkt 6).
    const besvart = versjonene.findIndex((k) =>
      svarene.some(
        ({ s }) =>
          s.gjelder === k.id &&
          s.standpunkter.some((st) => st.art === 'rettidighet' && st.gjelder === id)
      )
    );
    const gjelder = (q: string) =>
      medPosten(q) === -1 || (besvart !== -1 && besvart < medPosten(q));
    return samlet(
      p,
      [...fra].flatMap(([q, x]) => (gjelder(q) ? (x.get(varsel) ?? []) : []))
    );
  }
  const egen = fra.get(id)!.get(varsel) ?? null;
  if (!egen || iTide(egen)) return egen;
  const uten = {
    ...rekken,
    versjonene: medPosten(id) === -1 ? versjonene : versjonene.slice(0, medPosten(id)),
  };
  const kravet = uten.versjonene.at(-1);
  if (!kravet) return egen;
  const motNye = kravposterI(kravet).flatMap((q) =>
    !fra.has(q.id) && varseletForKravposten(p, kravet, q.id) === varsel
      ? (standpunktetForPosten(uten, q.id, varsel) ?? [])
      : []
  );
  return motNye.length && motNye.every(iTide) ? samlet(p, motNye) : egen;
}

const iTide = ({ svaret }: Foerstandpunkt): boolean =>
  svaret.s.standpunkter.some((st) => st.art === 'rettidighet' && st.iTide);

/** Den første innsigelsen, ellers det siste standpunktet, i rekkefølgen svarene ble sendt (OV-U104). */
function samlet(p: SakenPaaDagen, alle: readonly Foerstandpunkt[]): Foerstandpunkt | null {
  const innsigelsene = alle.filter((x) => !iTide(x));
  const foerst = (a: Foerstandpunkt, b: Foerstandpunkt) =>
    sendtTilOgMed(p, { dokument: b.svaret.s.dokument, sendt: b.svaret.dag }, a.svaret) ? a : b;
  if (innsigelsene.length) return innsigelsene.reduce(foerst);
  return alle.length ? alle.reduce((a, b) => (foerst(a, b) === a ? b : a)) : null;
}

/**
 * Byggherrens siste standpunkt til varslene i vederlaget før brevet. `svaretGjelder` er kravversjonen
 * det nye svaret gjelder, ellers den som var gjeldende på dagen. En kravpost med et standpunkt fra et
 * trukket krav leses med det (`fraTrukketKrav`).
 */
function standpunkteneIVederlaget(
  p: SakenPaaDagen,
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const { krav } = p.saken.spor.vederlag;
  const kravet = krav.find((k) => k.id === svaretGjelder) ?? kravversjonenPaaDagen(p, 'vederlag');
  const svarene = svareneFoer(p, 'vederlag');
  const alle = standpunkteneISvarene(p, svarene, kravet?.id);
  const fra = fraTrukneKrav(p);
  if (!kravet || !fra.size) return alle;
  const rekken = { p, versjonene: krav.slice(0, krav.indexOf(kravet) + 1), fra, svarene };
  const poster = kravposterI(kravet).flatMap(({ id }) => {
    const varsel = varseletForKravposten(p, kravet, id);
    if (varsel === undefined || !fraTrukketKrav(rekken, id, varsel)) return [];
    return [{ id, x: standpunktetForPosten(rekken, id, varsel) }];
  });
  const lest = new Set(poster.map(({ id }) => id));
  return [
    ...alle.filter((x) => !lest.has(x.gjelder)),
    ...poster.flatMap(({ id, x }) =>
      (x?.svaret.s.standpunkter ?? []).flatMap((st) =>
        st.art === 'rettidighet' && erKravpostvarselhjemmel(st.hjemmel)
          ? [{ gjelder: id, hjemmel: st.hjemmel, iTide: st.iTide, dokument: x!.svaret.s.dokument }]
          : []
      )
    ),
  ];
}

/**
 * Svarene på kravene i sporet som står før brevet: svarene med virkning på et krav, sendt til og
 * med dagen (OV-U98), i rekkefølgen i journalen. Sperren for svaret på varselet leser dem (VS-U96
 * punkt 33), og svarene på et varsel som står alene, er ikke med.
 */
export const svarenePaaKravFoer = (p: SakenPaaDagen, spor: Spor): SvaretFoer[] => {
  const { svar, svarUtenforRekken } = p.saken.spor[spor];
  return tilOgMedDagen(p, [...svar, ...svarUtenforRekken], []);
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
 * (`standpunkteneISvarene`). Innsigelsen etter § 33.6.1 gjelder dagene i kravversjonen, så `gjelder`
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
 * visningen viser (`standpunkteneISvarene`). Svarene velges som i `svareneFoer`.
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
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0))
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
