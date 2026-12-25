/**
 * Det fristen har for seg selv i prøven (#3498): kravet med flere varsler etter punkt 33.4,
 * forespørselen om ett av dem (VS-U149), og svaret med deler for hvert varsel. Prøvekode.
 */
import type {
  Fristhjemmel,
  Fristkrav,
  Fristpost,
  Innsigelse,
  Ledd,
  Minst1,
  OmDagene,
  Postsvar,
  Sted,
  Varsel,
} from './format.ts';
import type { Mening } from './kommando.ts';
import type { Brudd } from './kontroll.ts';
import type { Saken } from './leser.ts';
import { tallet } from './utfall.ts';

/** Dagene totalt, eller fordelt på varslene etter punkt 33.4. */
export type Dagene = number | { varsel: string; dager: number }[];
export interface Fristutkast {
  poster: {
    frist: Fristpost['frist'];
    dager: number;
    /** Varslene etter punkt 33.4 dagene bygger på. */
    varsler: string[];
    svarte_dager?: { varsel: string; dager: number }[];
  }[];
}
export interface Fristsvarutkast {
  krav: string;
  varsler: { varsel: string; mener: Mening }[];
  poster: { post: string; hvis?: Partial<Record<Fristhjemmel, Dagene>>; ellers: Dagene }[];
}
/** V2, V4 og V3 (P15). Er kravet tapt etter punkt 33.4, oppgir byggherren likevel dagene for andre varsler. */
const REKKEFOELGEN: readonly Fristhjemmel[] = ['33.4', '33.6.2', '33.6.1'];

/** Forespørslene i saken som ikke er besvart. */
export const ubesvarte = (saken: Saken) => {
  const besvart = saken.varsler.flatMap((v) => (v.hjemmel === '33.6.2' ? [v.svarer_paa] : []));
  return saken.foresporsler.filter((f) => !besvart.includes(f.id));
};

export function foresporselenKanSendes(varsel: string, saken: Saken): Brudd | null {
  const v = saken.varsler.find((x) => x.id === varsel);
  if (v?.hjemmel !== '33.4')
    return { regel: 'UKJENT_VARSEL', melding: 'Velg et varsel etter punkt 33.4.' };
  if (saken.foresporsler.some((f) => f.varsel === varsel))
    return { regel: 'ALT_SPURT', melding: 'Byggherren har spurt om dette varselet.' };
  return saken.kravde.has(varsel)
    ? { regel: 'DAGENE_ER_KREVD', melding: 'Dagene som bygger på varselet, er krevd.' }
    : null;
}

export function kravetKanSendes(k: Fristutkast, saken: Saken): Brudd | null {
  if (!saken.stilling.forhold.paaberopt)
    return { regel: 'FORHOLDET_ER_IKKE_PAABEROPT', melding: 'Påberop forholdet først.' };
  const spurt = new Set(saken.foresporsler.map((f) => f.varsel));
  for (const p of k.poster) {
    if (!Number.isInteger(p.dager) || p.dager < 1)
      return { regel: 'UGYLDIGE_DAGER', melding: 'Skriv antall hele dager.' };
    if (!p.varsler.length)
      return { regel: 'VARSELET_ER_IKKE_VALGT', melding: 'Velg varselet dagene bygger på.' };
    if (p.varsler.some((v) => saken.varsler.find((x) => x.id === v)?.hjemmel !== '33.4'))
      return { regel: 'UKJENT_VARSEL', melding: 'Varselet står ikke i saken.' };
    const uten = p.varsler.find(
      (v) => spurt.has(v) && !p.svarte_dager?.some((d) => d.varsel === v)
    );
    if (uten)
      return {
        regel: 'SVARTE_DAGER_MANGLER',
        melding: 'Skriv hvor mange av dagene som bygger på varselet byggherren spurte om.',
      };
    if (p.svarte_dager?.some((d) => !spurt.has(d.varsel) || d.dager > p.dager))
      return { regel: 'UGYLDIGE_SVARTE_DAGER', melding: 'Kontroller dagene i svaret.' };
  }
  return null;
}

/** Kravet, med svaret på forespørselen og dagene som egne varsler i det samme brevet. */
export function byggFristkravet(k: Fristutkast, saken: Saken, her: Sted, nyId: () => string) {
  const varsler = new Map<string, Varsel>();
  const dagene: Varsel = { id: nyId(), hjemmel: '33.6.1', sted: her };
  const besvarer = ubesvarte(saken).map(
    (f) => [f.varsel, { id: nyId(), hjemmel: '33.6.2', sted: her, svarer_paa: f.id }] as const
  );
  const poster = k.poster.map((p): Fristpost => {
    const svar = [
      ...besvarer.filter(([v]) => p.varsler.includes(v)).map(([, x]) => x),
      // Et senere krav viser til svaret som er gitt.
      ...saken.varsler.filter(
        (v) =>
          v.hjemmel === '33.6.2' &&
          p.varsler.includes(saken.foresporsler.find((f) => f.id === v.svarer_paa)!.varsel)
      ),
    ];
    const paa = [
      ...p.varsler.map((id) => saken.varsler.find((v) => v.id === id)!),
      ...svar,
      dagene,
    ];
    for (const v of paa) varsler.set(v.id, v as Varsel);
    return {
      id: nyId(),
      frist: p.frist,
      dager: p.dager,
      varsler: paa.map((v) => v.id) as Minst1<string>,
      ...(p.svarte_dager?.length
        ? { svarte_dager: p.svarte_dager as Minst1<{ varsel: string; dager: number }> }
        : {}),
    };
  });
  return { varsler: [...varsler.values()], poster };
}

export function fristsvarene(s: Fristsvarutkast, krav: Fristkrav): Postsvar<OmDagene>[] {
  const om = (d: Dagene): OmDagene =>
    typeof d === 'number'
      ? { dager: d }
      : { deler: d as Minst1<{ varsel: string; dager: number }> };
  return krav.poster.map((p) => {
    const u = s.poster.find((x) => x.post === p.id)!;
    const ledd = REKKEFOELGEN.flatMap((hjemmel): Ledd<OmDagene>[] => {
      const innsigelser = innsigelsene(p, hjemmel, s, krav);
      return innsigelser.length
        ? [
            {
              hvis: 'varselet',
              innsigelser: innsigelser as Minst1<Innsigelse>,
              godkjenner: om(u.hvis![hjemmel]!),
            },
          ]
        : [];
    });
    return {
      post: p.id,
      ...(ledd.length ? { ledd: ledd as Minst1<Ledd<OmDagene>> } : {}),
      ellers: om(u.ellers),
    };
  });
}
const innsigelsene = (
  p: Fristpost,
  hjemmel: Fristhjemmel,
  s: Fristsvarutkast,
  krav: Fristkrav
): Innsigelse[] =>
  s.varsler.flatMap(({ varsel, mener }) =>
    mener !== 'ingen' &&
    p.varsler?.includes(varsel) &&
    krav.varsler?.find((v) => v.id === varsel)?.hjemmel === hjemmel
      ? [{ varsel, mener }]
      : []
  );

export function fristsvaretKanSendes(s: Fristsvarutkast, saken: Saken): Brudd | null {
  const krav = saken.stilling.frist.krav;
  if (!krav || krav.id !== s.krav)
    return { regel: 'ELDRE_KRAV', melding: 'Svaret gjelder ikke det siste kravet.' };
  if ((krav.varsler ?? []).some((v) => !s.varsler.some((x) => x.varsel === v.id)))
    return { regel: 'VARSELET_ER_UBESVART', melding: 'Svar på hvert varsel.' };
  for (const p of krav.poster) {
    const u = s.poster.find((x) => x.post === p.id);
    if (!u) return { regel: 'KRAVPOSTEN_ER_UBESVART', melding: `Svar for ${p.frist.navn}.` };
    const hjemler = REKKEFOELGEN.filter((h) => innsigelsene(p, h, s, krav).length);
    if (hjemler.some((h) => u.hvis?.[h] === undefined))
      return { regel: 'UGYLDIGE_DAGER', melding: 'Skriv dagene du godkjenner.' };
    const tall = [...hjemler.map((h) => sum(u.hvis![h]!)), sum(u.ellers)];
    if (tall.some((n, i) => n > (tall[i + 1] ?? p.dager)))
      return { regel: 'DAGENE_ER_FOR_MANGE', melding: 'Dagene er flere enn i linjen under.' };
    // V4 og V3: innsigelsen etter punkt 33.6.1 gjelder ikke dagene i svaret på forespørselen.
    if (
      hjemler.includes('33.6.1') &&
      (p.svarte_dager ?? []).some(
        (d) => delen(u.hvis!['33.6.1']!, d.varsel) < Math.min(d.dager, delen(u.ellers, d.varsel))
      )
    )
      return {
        regel: 'DAGENE_ER_VERNET',
        melding: 'Dagene i svaret på forespørselen kan ikke avslås etter punkt 33.6.1.',
      };
  }
  return null;
}
const sum = (d: Dagene) =>
  typeof d === 'number'
    ? d
    : (tallet({ deler: d as Minst1<{ varsel: string; dager: number }> }) ?? 0);

/** Delen for varselet, eller alle dagene når byggherren ikke har fordelt dem. */
const delen = (d: Dagene, varsel: string) =>
  typeof d === 'number' ? d : (d.find((x) => x.varsel === varsel)?.dager ?? 0);
