/**
 * Rekkefølgen og søket i prosjektvelgeren (#2966, valgene 3, 4, 5 og 8 i designvalgene 15.12).
 * Listen er alltid den serveren ga. Sist åpnet endrer bare rekkefølgen.
 */

import type { Project } from '#lib/types/project.ts';

/** Søket vises først fra så mange prosjekter. */
export const SOK_FRA = 8;

export interface Prosjektrad {
  prosjekt: Project;
  /** «kontraktsforkortelse · beskrivelse», med bare leddene som finnes. Tom når begge mangler. */
  underlinje: string;
  sistAapnet: boolean;
}

export interface Prosjektgrupper {
  aktive: Prosjektrad[];
  avsluttede: Prosjektrad[];
  treff: number;
}

const kontraktsforkortelse = (p: Project) =>
  p.settings?.contract?.kontraktsforkortelse?.trim() ?? '';
const beskrivelse = (p: Project) => p.description?.trim() ?? '';

export function underlinje(p: Project): string {
  return [kontraktsforkortelse(p), beskrivelse(p)].filter(Boolean).join(' · ');
}

function passer(p: Project, sok: string): boolean {
  if (!sok) return true;
  return [p.name, kontraktsforkortelse(p), beskrivelse(p)]
    .join(' ')
    .toLocaleLowerCase('nb')
    .includes(sok);
}

/**
 * Sist åpnet står først, også når prosjektet er avsluttet. Resten står alfabetisk etter norsk
 * sortering, de avsluttede for seg nederst. En ID som ikke er i listen, brukes ikke.
 */
export function grupperProsjekter(
  prosjekter: Project[],
  sistAapnetId: string | null,
  sok: string
): Prosjektgrupper {
  const tekst = sok.trim().toLocaleLowerCase('nb');
  const rader = prosjekter
    .filter((p) => passer(p, tekst))
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'))
    .map((prosjekt) => ({
      prosjekt,
      underlinje: underlinje(prosjekt),
      sistAapnet: prosjekt.id === sistAapnetId,
    }));
  const sist = rader.filter((r) => r.sistAapnet);
  const ovrige = rader.filter((r) => !r.sistAapnet);
  return {
    aktive: [...sist, ...ovrige.filter((r) => r.prosjekt.is_active)],
    avsluttede: ovrige.filter((r) => !r.prosjekt.is_active),
    treff: rader.length,
  };
}

export function antallTekst(treff: number, antall: number, soker: boolean): string {
  const prosjekter = antall === 1 ? 'prosjekt' : 'prosjekter';
  return soker ? `${treff} av ${antall} ${prosjekter}` : `${antall} ${prosjekter}`;
}

export function initialer(navn: string): string {
  const ord = navn.trim().split(/\s+/).filter(Boolean);
  if (ord.length === 0) return '';
  const forste = ord[0][0];
  const siste = ord.length > 1 ? ord[ord.length - 1][0] : '';
  return (forste + siste).toLocaleUpperCase('nb');
}
