/**
 * Dokumentene som ikke er sendt som brev, og det de sier om varslene og svarene (OV-U150 punkt 4).
 * Bare visningen leser dem. De endrer ikke utfallet.
 */
import type { Dokumentpunkt, Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Betegnelse, BrevetISporet } from '#kjerne/utledning/visning.ts';
import { endringsordrenFor } from './endringsordresvaret';
import {
  brevtraaden,
  harVarselEllerKrav,
  iDokument,
  sporetTilPunktet,
  varsleneEtterDato,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { vederlagsvarsleneI } from '#lib/kjernesak/vederlagskrav.ts';
import { dokumentene, erAvslag, erRettet, type Brevet, type Registreringen } from './lesing';

/** ID-ene til varslene i dokumenter som et brev bygger på, også etter et bytte (VS-U146 punkt 10 og 11). */
const varsleneIBrev = (u: Utledning): Set<string> =>
  new Set(
    [
      ...u.spor.forhold.krav.flatMap((k) => [...(k.varsler ?? []), ...varsleneEtterDato(u, k)]),
      ...dokumentene(u).flatMap(vederlagsvarsleneI),
    ].flatMap((v) => ('dokument' in v.henvisning ? [v.henvisning.element ?? v.id] : []))
  );

/** To registreringer av samme korrespondanse sier det samme når partene har oppgitt punktet likt. */
const noekkelen = (p: Dokumentpunkt) =>
  [p.avsender, p.art, p.spor, p.hjemmel, p.gjelder, p.svarer_paa?.hendelse].join('|');

/** Det registreringene av samme korrespondanse sier, uten det partene har oppgitt likt. */
export function punkteneIRegistreringene(
  registreringene: readonly Pick<Registreringen, 'punkter'>[]
): Dokumentpunkt[] {
  const ut = new Map<string, Dokumentpunkt>();
  for (const p of registreringene.flatMap((r) => r.punkter))
    if (!ut.has(noekkelen(p))) ut.set(noekkelen(p), p);
  return [...ut.values()];
}

export interface Dokumentraden {
  brev: Brevet;
  punkter: Dokumentpunkt[];
}

/**
 * Dokumentene med det som ikke er sendt som brev, det nyeste først. Samme korrespondanse står én gang
 * (OV-U132), og et dokument som er rettet, står ikke.
 */
export const ikkeSendtSomBrev = (
  u: Utledning,
  alle: readonly Brevet[],
  spor: Spor
): Dokumentraden[] => {
  const iBrev = varsleneIBrev(u);
  return alle
    .filter((b) => b.punkter.length > 0 && !erRettet(b) && b.vistI === null)
    .map((brev) => ({
      brev,
      punkter: punkteneIRegistreringene([brev, ...brev.ogsaaLagtTil]).filter(
        (p) =>
          (spor === 'forhold' || sporetTilPunktet(p) === spor) &&
          !(p.varsel_id && iBrev.has(p.varsel_id))
      ),
    }))
    .filter((x) => x.punkter.length > 0)
    .reverse();
};

/** Det et dokument sier i stedet for betegnelsen, eller `null` når betegnelsen står. */
export const dokumentetSier = (
  u: Utledning,
  spor: Spor,
  betegnelse: Betegnelse | null
): 'varslet' | 'besvart' | null =>
  betegnelse === 'ingen_varsel_eller_krav' && harVarselEllerKrav(iDokument(u, spor))
    ? 'varslet'
    : betegnelse === 'venter_paa_svar' && iDokument(u, spor).svar
      ? 'besvart'
      : null;

/** Brevets del i et spor i tråden. Kravet kan ha fått sitt siste svar i en endringsordre (#3728). */
export type Traaddel = BrevetISporet & {
  besvartIEndringsordren?: boolean;
  /** Svaret som er godtatt, avslår kravet eller forholdet (#3622). */
  avslag?: boolean;
};

/** Svaret i brevet avslår det det svarer på i sporet. */
const harAvslag = (u: Utledning, spor: Spor, dokument: string): boolean =>
  Object.values(u.svar).some(
    (x) => x.svar.spor === spor && x.svar.dokument === dokument && erAvslag(x.svar)
  );

/** Endringsordren er byggherrens siste svar, så svaret i brevet er ikke lenger det gjeldende. */
function medEndringsordren(u: Utledning, dokument: string, d: BrevetISporet): Traaddel {
  if (endringsordrenFor(u, d.spor) !== 'svaret') return d;
  // Kravet har endringsordren som siste svar også når partene var enige før den (EO-U49 punkt 70).
  if (d.art === 'krav' && u.spor[d.spor].gjeldendeKrav?.dokument === dokument)
    return { ...d, besvartIEndringsordren: true };
  return d.tilstand === 'gjeldende_svar' ? { ...d, tilstand: null } : d;
}

const medAvslaget = (u: Utledning, dokument: string, d: Traaddel): Traaddel => {
  const svaret = d.godtar ?? (d.godtattI && dokument);
  return svaret && harAvslag(u, d.spor, svaret) ? { ...d, avslag: true } : d;
};

/** Brevenes del i sporene. Et krav et dokument har svar på, står ikke som at det venter på svar. */
export const traaddelene = (u: Utledning): Map<string, Traaddel[]> =>
  new Map(
    [...brevtraaden(u)].map(([id, deler]) => [
      id,
      deler.map((d) =>
        'venterPaaSvar' in d && d.venterPaaSvar && iDokument(u, d.spor).svar
          ? { ...d, venterPaaSvar: false }
          : medAvslaget(u, id, medEndringsordren(u, id, d))
      ),
    ])
  );
