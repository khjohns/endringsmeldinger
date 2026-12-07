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
import { standpunkteneISvarene } from '../spor/vederlag/utledning.ts';
import type { Hjemmel, Spor, Svar } from '../typer.ts';
import type { Utledning } from './utled.ts';

/** Når brevet sendes, og hva av saken før det innsamleren leser. */
export interface Tidspunktet {
  /** Dagen et brev lagt til ble sendt (OV-U98), og `null` for et brev fra løsningen. */
  sendt: string | null;
  /** Svarene sendt samme dag leses med (OV-U104). */
  medSammeDag?: boolean;
  /** Bare brevene før dette brevet, slik løsningen kjente dem ved registreringen (MM-U60 punkt 19). */
  kjentFoer?: string;
}

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
export interface SvaretFoer {
  s: Svar;
  dag: string;
  /** Brevet er lagt til (`erRegistrert`). */
  lagtTil: boolean;
  /** Svaret gjelder et varsel som står alene, eller bare varselet i kravet. */
  paaVarselet: boolean;
}

/** Bestemmelsene innsigelsen mot varselet leses etter i fristen og forholdet. */
const PAABEROPELSENE: Record<'frist' | 'forhold', readonly Hjemmel[]> = {
  frist: ['33.4', '33.6.2'],
  forhold: ['32.2'],
};

/**
 * Svarene i sporet som står før brevet: svarene med virkning, sendt før dagen `sendt`, eller til og
 * med den dagen med `medSammeDag`, i rekkefølgen i journalen. Svarene på et varsel som står alene,
 * er med, også kjeden over `erstatter` (VS-U96 punkt 33). Et svar uten virkning gir ikke opp en
 * innsigelse (MM-U43 punkt 9).
 */
export function svareneFoer(
  u: Utledning,
  spor: Spor,
  { sendt, medSammeDag = false, kjentFoer }: Tidspunktet
): SvaretFoer[] {
  const sporet = u.spor[spor];
  const medVirkning = new Set(
    [...sporet.svar, ...sporet.svarUtenforRekken, ...sporet.svarPaaVarsler].map((s) => s.id)
  );
  const paaVarsler = new Set(sporet.svarPaaVarsler.map((s) => s.id));
  const dokumenter = [...dokumenterI(u.journal)];
  const slutt =
    kjentFoer === undefined ? dokumenter.length : dokumenter.findIndex((d) => d.id === kjentFoer);
  if (slutt === -1) throw new Error(`Brevet ${kjentFoer} er ikke i saken.`);
  return dokumenter.slice(0, slutt).flatMap((d) =>
    d.svar
      .filter((s) => medVirkning.has(s.id))
      .map((s) => ({
        s,
        dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '',
        lagtTil: erRegistrert(d.opplysninger),
        paaVarselet: paaVarsler.has(s.id),
      }))
      .filter(
        ({ dag }) => sendt === null || foerDagen(dag, sendt) || (medSammeDag && dag === sendt)
      )
  );
}

/**
 * Byggherrens innsigelser mot varslene i sporet som står før brevet, med brevet hver først ble
 * gjort gjeldende i.
 */
export function innsigelseneFoer(u: Utledning, spor: Spor, t: Tidspunktet): InnsigelseFoer[] {
  const svarene = svareneFoer(u, spor, t);
  if (spor === 'vederlag')
    return standpunkteneISvarene(u, svarene, t).flatMap(({ gjelder, hjemmel, iTide, dokument }) =>
      iTide ? [] : [{ gjelder, hjemmel, dokument }]
    );
  const hjemler = PAABEROPELSENE[spor];
  const varslene = new Map<string, { gjelder: string; hjemmel: Hjemmel }>();
  for (const { s } of svarene)
    for (const p of s.standpunkter)
      if (p.art === 'rettidighet' && hjemler.includes(p.hjemmel))
        varslene.set(`${p.hjemmel} ${p.gjelder}`, { gjelder: p.gjelder, hjemmel: p.hjemmel });
  return [...varslene.values()].flatMap(({ gjelder, hjemmel }) => {
    const dokument = paaberopelsenSomStaar(svarene, hjemmel as '32.2' | '33.4' | '33.6.2', gjelder);
    return dokument === undefined ? [] : [{ gjelder, hjemmel, dokument }];
  });
}

/**
 * Byggherrens siste standpunkt til hvert varsel i vederlaget før brevet, også «i tide», som
 * visningen viser (`standpunkteneISvarene`). Svarene velges som i `svareneFoer`.
 */
export const standpunkteneTilVarslene = (
  u: Utledning,
  sendt: string | null,
  medSammeDag = false,
  kjentFoer?: string
): StandpunktTilVarselet[] => {
  const t = { sendt, medSammeDag, kjentFoer };
  return standpunkteneISvarene(u, svareneFoer(u, 'vederlag', t), t);
};

/** Innsigelsene før brevet i hvert spor, som skrivingen gir frysingen og brevteksten. */
export const innsigelseneISporene = (
  u: Utledning,
  t: Tidspunktet
): Record<Spor, InnsigelseFoer[]> => ({
  forhold: innsigelseneFoer(u, 'forhold', t),
  vederlag: innsigelseneFoer(u, 'vederlag', t),
  frist: innsigelseneFoer(u, 'frist', t),
});
