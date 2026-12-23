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
  type Spor,
  type Svar,
  type Varselhjemmel,
} from '../typer.ts';
import { kraveneI } from './bortfallet.ts';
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
 * `erstatter` (VS-U96 punkt 33). Et svar uten virkning gir ikke opp en innsigelse (MM-U43 punkt 9).
 */
export const svareneFoer = (p: SakenPaaDagen, spor: Spor): SvaretFoer[] => {
  const { svar, svarUtenforRekken, svarPaaVarsler } = p.saken.spor[spor];
  return [
    ...svarOmVarselSomStaar(p, spor),
    ...tilOgMedDagen(p, [...svar, ...svarUtenforRekken, ...svarPaaVarsler], svarPaaVarsler),
  ];
};

/**
 * Svarene på et krav totalentreprenøren har trukket for seg, med det de sier om varsler som står.
 * Innsigelsen gjelder varselet og står mot hver senere kravversjon (VS-U96 punkt 6 og 7).
 */
function svarOmVarselSomStaar(p: SakenPaaDagen, spor: Spor): SvaretFoer[] {
  const { bortfall, bortfalt } = p.saken;
  if (spor === 'forhold') return [];
  const { svar, svarUtenforRekken } = bortfalt[spor];
  return tilOgMedDagen(
    p,
    [...svar, ...svarUtenforRekken].filter((s) => bortfall[s.gjelder]?.spor === spor),
    []
  ).flatMap((x) => {
    const standpunkter = x.s.standpunkter.flatMap((st) => {
      if (st.art !== 'rettidighet' || !erVarselhjemmel(st.hjemmel)) return [];
      const gjelder = erKravpostvarselhjemmel(st.hjemmel)
        ? posteneMedSammeVarsel(p, x.s, st.gjelder)
        : [st.gjelder];
      return gjelder.filter((id) => !bortfall[id]).map((id) => ({ ...st, gjelder: id }));
    });
    return standpunkter.length ? [{ ...x, s: { ...x.s, standpunkter } }] : [];
  });
}

/**
 * Kravpostene i kravet som gjelder på dagen, som viser til det samme varselet som `post` i kravet
 * `svaret` gjelder. Det kravet er falt bort, og var det selv varselet, er det ingen.
 */
function posteneMedSammeVarsel(p: SakenPaaDagen, svaret: Svar, post: string): string[] {
  const { bortfalt } = p.saken;
  const besvart = kraveneI(bortfalt.vederlag).find((k) => k.id === svaret.gjelder);
  const kravet = kravversjonenPaaDagen(p, 'vederlag');
  if (!besvart || !kravet) return [];
  const daKravetSto = { ...p, saken: { ...p.saken, spor: bortfalt } };
  const varselet = varseletForKravposten(daKravetSto, besvart, post);
  if (varselet === undefined) return [];
  return kravposterI(kravet)
    .map((q) => q.id)
    .filter((id) => varseletForKravposten(p, kravet, id) === varselet);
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
  const svarene = svareneFoer(p, spor);
  if (spor === 'vederlag')
    return standpunkteneISvarene(p, svarene, svaretGjelder).flatMap(
      ({ gjelder, hjemmel, iTide, dokument }) => (iTide ? [] : [{ gjelder, hjemmel, dokument }])
    );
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
  standpunkteneISvarene(p, svareneFoer(p, 'vederlag'));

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
