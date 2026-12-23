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
import type { Bortfall } from './typer.ts';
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

/** Standpunktet til et varsel fra kravpostene i et vederlagskrav som er trukket for seg. */
interface FraTrukketKrav {
  /** Svaret, bare med standpunktet til varselet. */
  svaret: SvaretFoer;
  trekket: Bortfall;
}

/**
 * Byggherrens siste standpunkt til varselet for kravpostene da vederlagskravet ble trukket for seg,
 * etter varselet. Kravpostene i den siste versjonen teller. Løsningen vet ikke hvilken kravpost i et
 * nytt krav som svarer til hvilken i det trukne. Sto innsigelsen mot én av dem, er det den. Er kravet
 * trukket flere ganger, er standpunktene regnet videre i hvert krav.
 */
function fraTrukneKrav(p: SakenPaaDagen): Map<string, FraTrukketKrav> {
  const { bortfall, bortfalt, spor } = p.saken;
  const ut = new Map<string, FraTrukketKrav>();
  const trukne = new Map<string, Krav[]>();
  for (const k of bortfalt.vederlag.krav) {
    const { spor: trukket, utsagn } = bortfall[k.id];
    if (trukket === 'vederlag') trukne.set(utsagn, [...(trukne.get(utsagn) ?? []), k]);
  }
  if (!trukne.size) return ut;
  const paaVarsler = spor.vederlag.svarPaaVarsler;
  const svarene = tilOgMedDagen(
    p,
    [...svarPaaKravTrukketForSeg(p, 'vederlag'), ...paaVarsler],
    paaVarsler
  );
  for (const krav of trukne.values()) {
    const siste = krav.at(-1)!;
    const trekket = bortfall[siste.id];
    if (p.dag !== null && foerDagen(p.dag, trekket.sendt)) continue;
    const daKravetSto: SakenPaaDagen = {
      ...p,
      saken: { ...p.saken, spor: { ...spor, vederlag: { ...bortfalt.vederlag, krav } } },
    };
    const standpunktene = medStandpunktene(
      daKravetSto,
      siste,
      ut,
      svarene.filter(
        (x) =>
          sendtFoerTrekket(p, trekket, x) &&
          (x.paaVarselet || bortfall[x.s.gjelder].utsagn === trekket.utsagn)
      )
    ).filter((x) => erKravpostvarselhjemmel(x.hjemmel));
    const perVarsel = new Map<string, StandpunktTilVarselet[]>();
    for (const { id } of kravposterI(siste)) {
      const varsel = varseletForKravposten(daKravetSto, siste, id);
      if (varsel === undefined || bortfall[varsel]) continue;
      const egne = standpunktene.filter((x) => x.gjelder === id);
      perVarsel.set(varsel, [...(perVarsel.get(varsel) ?? []), ...egne]);
    }
    for (const [varsel, egne] of perVarsel) {
      ut.delete(varsel);
      const innsigelsene = egne.filter((x) => !x.iTide);
      const iRekkefoelge = svarene.flatMap((svaret) => {
        const x = (innsigelsene.length ? innsigelsene : egne).find(
          (y) => y.dokument === svaret.s.dokument
        );
        const st = svaret.s.standpunkter.find(
          (y) => y.art === 'rettidighet' && y.hjemmel === x?.hjemmel
        );
        return st?.art === 'rettidighet'
          ? [{ ...svaret, s: { ...svaret.s, standpunkter: [{ ...st, iTide: x!.iTide }] } }]
          : [];
      });
      const svaret = innsigelsene.length ? iRekkefoelge[0] : iRekkefoelge.at(-1);
      if (svaret) ut.set(varsel, { svaret, trekket });
    }
  }
  return ut;
}

/** Svaret ble sendt før trekket, samme dag etter rekkefølgen i journalen (OV-U104). */
function sendtFoerTrekket({ saken }: SakenPaaDagen, trekket: Bortfall, { s, dag }: SvaretFoer) {
  const dokumentene = [...dokumenterI(saken.journal)].map((d) => d.id);
  return (
    foerDagen(dag, trekket.sendt) ||
    (!foerDagen(trekket.sendt, dag) &&
      dokumentene.indexOf(s.dokument) < dokumentene.indexOf(trekket.dokument))
  );
}

/**
 * Byggherrens siste standpunkt til varslene i `svarene`, og for hver kravpost i `kravet` som viser til
 * et varsel i `fra`, standpunktet der og svarene etter trekket (IV-31).
 */
function medStandpunktene(
  p: SakenPaaDagen,
  kravet: Krav | null,
  fra: ReadonlyMap<string, FraTrukketKrav>,
  svarene: SvaretFoer[]
): StandpunktTilVarselet[] {
  const alle = standpunkteneISvarene(p, svarene, kravet?.id);
  if (!kravet || !fra.size) return alle;
  const overfoert = new Map<string, StandpunktTilVarselet[]>();
  for (const { id } of kravposterI(kravet)) {
    const varsel = varseletForKravposten(p, kravet, id);
    const x = varsel === undefined ? undefined : fra.get(varsel);
    if (!x) continue;
    const { s } = x.svaret;
    const standpunkter = s.standpunkter.map((st) => ({ ...st, gjelder: id }) as Standpunkt);
    const senere = svarene.filter((y) => !sendtFoerTrekket(p, x.trekket, y));
    overfoert.set(
      id,
      standpunkteneISvarene(
        p,
        [{ ...x.svaret, s: { ...s, standpunkter } }, ...senere],
        kravet.id
      ).filter((y) => y.gjelder === id)
    );
  }
  return [...alle.filter((x) => !overfoert.has(x.gjelder)), ...[...overfoert.values()].flat()];
}

/**
 * Byggherrens siste standpunkt til varslene i vederlaget før brevet. `svaretGjelder` er kravversjonen
 * det nye svaret gjelder, ellers den som var gjeldende på dagen.
 */
function standpunkteneIVederlaget(
  p: SakenPaaDagen,
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const kravet =
    p.saken.spor.vederlag.krav.find((k) => k.id === svaretGjelder) ??
    kravversjonenPaaDagen(p, 'vederlag');
  return medStandpunktene(p, kravet, fraTrukneKrav(p), svareneFoer(p, 'vederlag'));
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
