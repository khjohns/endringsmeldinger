/** Pakkene siden for saken viser som kort, og historikken for dem (U-15, U-22 og U-26 i BF-56). */
import type { Fullmakt, Sakspakke } from '#lib/api/godkjenning.ts';
import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
import { hjemmelForFristutkast } from '#kjerne/utledning/varslene.ts';
import type { Spor } from '#kjerne/typer.ts';
import { fullmaktsord } from './fullmakten.ts';

type Kommando = Record<string, unknown>;
type Svaret = Pick<Svarutkast, 'spor' | 'gjelder' | 'vurderinger'>;
/** Kjernen har godtatt kommandoen, så svarene har formen. */
export const svarene = (kommando: Kommando) =>
  ([kommando.svar].flat() as (Svaret | undefined)[]).filter((s) => s !== undefined);

/** Kravet og flere varsler kan ha samme ID etter trekk (VS-U146 punkt 16). */
export function varseletISvaret({ spor, vurderinger }: Svaret) {
  if (!vurderinger || spor === 'forhold') return null;
  if (spor === 'frist') return vurderinger.frister ? null : hjemmelForFristutkast(vurderinger);
  return vurderinger.kravposter ? null : 'varsel';
}

/** Tittelen på brevet uten saken, som står på siden for saken. */
export const brevnavnet = ({ brevtittel }: Pick<Sakspakke, 'brevtittel'>): string =>
  brevtittel?.replace(/ i sak \S+$/, '') ?? T.brevet;

/** Det kommandoen svarer på: sporet og kravet, varselet eller påberopelsen svaret gjelder. */
const besvart = (kommando: Kommando): string[] =>
  svarene(kommando).map((s) => `${s.spor}:${s.gjelder}:${varseletISvaret(s) ?? ''}`);

/** Sporet det første svaret i pakken gjelder. */
export const sporet = (p: Sakspakke): Spor => svarene(p.kommando)[0]!.spor;

export function venterISammeSpor(pakker: readonly Sakspakke[], kommando: Kommando) {
  const spor = new Set(svarene(kommando).map((s) => s.spor));
  return pakker.find((p) => !p.handling && svarene(p.kommando).some((s) => spor.has(s.spor)));
}

/** Sporene med et svar som venter på godkjenning, også når det bare gjelder et varsel (GFK-U40). */
export const sporeneSomVenter = (pakker: readonly Sakspakke[]): Spor[] =>
  pakker.filter((p) => !p.handling).flatMap((p) => svarene(p.kommando).map((s) => s.spor));

/** Det siste som skjedde med et svar på det samme som `kommando`, eller `null`. `pakker` har den nyeste først. */
export function forrigePakke(pakker: readonly Sakspakke[], kommando: Kommando): Sakspakke | null {
  const her = new Set(besvart(kommando));
  return pakker.find((p) => besvart(p.kommando).some((b) => her.has(b))) ?? null;
}

/**
 * Pakkene som venter, og de som er returnert eller tatt tilbake når ingen nyere svarer på det samme.
 * `kanSendes` er kjernens svar på om brevet fortsatt kan sendes i saken.
 */
export function kortpakkene(
  pakker: readonly Sakspakke[],
  kanSendes: (kommando: Kommando) => boolean
): Sakspakke[] {
  return pakker.filter((p, i) => {
    if (!p.handling) return true;
    return (
      p.handling.handling !== 'godkjent' &&
      !forrigePakke(pakker.slice(0, i), p.kommando) &&
      kanSendes(p.kommando)
    );
  });
}

export interface Historikkrad {
  tidspunkt: string;
  tekst: string;
  kommentar: string | null;
}
export interface Brevhistorikk {
  /** ID-en til den første pakken. */
  id: string;
  tittel: string;
  rader: Historikkrad[];
}

const fullmakten = (f: Fullmakt | null): string =>
  !f || (f.art === 'beloep' && f.beloep === 0)
    ? T.historikk.fullmakten
    : f.art === 'ubegrenset'
      ? fullmaktsord(f)
      : T.medFullmaktTil(fullmaktsord(f));

function handlingen(h: NonNullable<Sakspakke['handling']>): string {
  switch (h.handling) {
    case 'trukket':
      return T.historikk.trukket(h.av);
    case 'returnert':
      return (h.grunn === 'fullmakt' ? T.historikk.utenFullmakt : T.historikk.returnert)(h.av);
    case 'godkjent':
      return T.historikk.godkjent(h.av, fullmakten(h.fullmakt));
  }
}

/** Hvert brev det har skjedd noe med etter framleggingen, det eldste først. */
export function historikken(pakker: readonly Sakspakke[]): Brevhistorikk[] {
  const brevene: (Brevhistorikk & { siste: Sakspakke })[] = [];
  for (const p of pakker.toReversed()) {
    const tidligere = brevene.findLast((b) => forrigePakke([b.siste], p.kommando));
    const paaNytt = !!tidligere && tidligere.siste.handling?.handling !== 'godkjent';
    const rader = [
      {
        tidspunkt: p.lagt_fram,
        tekst: T.historikk.fram(p.saksbehandler, p.godkjenner, paaNytt),
        kommentar: p.kommentar,
      },
      ...(p.handling
        ? [
            {
              tidspunkt: p.handling.tidspunkt,
              tekst: handlingen(p.handling),
              kommentar: p.handling.kommentar,
            },
          ]
        : []),
    ];
    const tittel = brevnavnet(p);
    if (tidligere && paaNytt) {
      tidligere.rader.push(...rader);
      Object.assign(tidligere, { tittel, siste: p });
    } else brevene.push({ id: p.pakke_id, tittel, rader, siste: p });
  }
  return brevene
    .filter((b) => b.rader.length > 1)
    .map(({ id, tittel, rader }) => ({ id, tittel, rader }));
}
