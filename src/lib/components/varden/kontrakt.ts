import { projectStore } from '#lib/stores/project.svelte.ts';
import { SAKEN } from './tekster';

/** Prosjektet og partene, fra demoruta eller prosjektet (#1398). */
export type Kontrakt = {
  prosjekt?: string;
  kontraktsform?: string;
  byggherre?: string;
  entreprenoer?: string;
};

/** Prosjektet og partene slik prosjektet oppgir dem. Serveren gir ikke kontraktsformen (#1398). */
export function kontraktFraProsjektet(): Kontrakt {
  const p = projectStore.current;
  const c = p?.settings.contract;
  return {
    prosjekt: p?.name,
    byggherre: c?.byggherre_navn,
    entreprenoer: c?.totalentreprenor_navn,
  };
}

const ETIKETTEN: Record<keyof Kontrakt, string> = {
  prosjekt: SAKEN.prosjekt,
  kontraktsform: SAKEN.kontraktsform,
  byggherre: SAKEN.byggherre,
  entreprenoer: SAKEN.entreprenoer,
};

/** Radene med etiketten og navnet for feltene i rekkefølgen, uten de som er tomme (#1398, #1909). */
export const kontraktsrader = (k: Kontrakt, felt: (keyof Kontrakt)[]): [string, string][] =>
  felt.flatMap((f) => (k[f] ? [[ETIKETTEN[f], k[f]] as [string, string]] : []));
