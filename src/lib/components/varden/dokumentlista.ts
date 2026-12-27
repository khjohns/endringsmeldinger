/**
 * Dokumentene som ikke er sendt som brev, og det de sier om varslene og svarene (OV-U150 punkt 4).
 * Bare visningen leser dem. De endrer ikke utfallet.
 */
import { VARSELSPOR, type Dokumentpunkt, type Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Betegnelse, BrevetISporet } from '#kjerne/utledning/visning.ts';
import { brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
import { erRettet, type Brevet, type Registreringen } from './lesing';

/** Sporet punktet gjelder. Det som gjelder hele saken, står på siden for forholdet, som i brevtråden. */
const sporet = (p: Dokumentpunkt): Spor =>
  p.spor ?? (p.hjemmel ? VARSELSPOR[p.hjemmel] : 'forhold');

/** ID-ene til varslene i dokumenter som et brev bygger på (VS-U146 punkt 10). */
const varsleneIBrev = (u: Utledning): Set<string> =>
  new Set(
    u.spor.forhold.krav.flatMap((k) =>
      (k.varsler ?? []).flatMap((v) =>
        'dokument' in v.henvisning ? [v.henvisning.element ?? v.id] : []
      )
    )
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
          (spor === 'forhold' || sporet(p) === spor) && !(p.varsel_id && iBrev.has(p.varsel_id))
      ),
    }))
    .filter((x) => x.punkter.length > 0)
    .reverse();
};

const punkteneI = (u: Utledning, spor: Spor): Dokumentpunkt[] =>
  u.dokumentene
    .filter((d) => d.rettetAv === null)
    .flatMap((d) => d.innhold.filter((p) => sporet(p) === spor));

/** Et dokument har et varsel eller krav fra totalentreprenøren i sporet. */
export const varsletIDokument = (u: Utledning, spor: Spor): boolean =>
  punkteneI(u, spor).some((p) => p.avsender === 'TE' && (p.art === 'varsel' || p.art === 'krav'));

/** Et dokument har et svar fra byggherren i sporet. Et svar på et eldre krav teller ikke. */
export function besvartIDokument(u: Utledning, spor: Spor): boolean {
  const { krav, gjeldendeKrav } = u.spor[spor];
  const eldre = new Set(krav.filter((k) => k.id !== gjeldendeKrav?.id).map((k) => k.dokument));
  return punkteneI(u, spor).some(
    (p) =>
      p.avsender === 'BH' && p.art === 'svar' && !(p.svarer_paa && eldre.has(p.svarer_paa.hendelse))
  );
}

/** Det et dokument sier i stedet for betegnelsen, eller `null` når betegnelsen står. */
export const dokumentetSier = (
  u: Utledning,
  spor: Spor,
  betegnelse: Betegnelse | null
): 'varslet' | 'besvart' | null =>
  betegnelse === 'ingen_varsel_eller_krav' && varsletIDokument(u, spor)
    ? 'varslet'
    : betegnelse === 'venter_paa_svar' && besvartIDokument(u, spor)
      ? 'besvart'
      : null;

/** Brevenes del i sporene. Et krav et dokument har svar på, står ikke som at det venter på svar. */
export const traaddelene = (u: Utledning): Map<string, BrevetISporet[]> =>
  new Map(
    [...brevtraaden(u)].map(([id, deler]) => [
      id,
      deler.map((d) =>
        'venterPaaSvar' in d && d.venterPaaSvar && besvartIDokument(u, d.spor)
          ? { ...d, venterPaaSvar: false }
          : d
      ),
    ])
  );
