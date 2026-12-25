/**
 * Merket ved utfallet (punkt 8–10, 13 og 15). Leser brevene og de registrerte dokumentene og gir bare
 * merker, så den kan ikke endre utfallet.
 */

import type { SendtBrev } from './siste-ord.ts';
import type { Dag, Dokument, Part, Post, Registrert, Utfall, Utsagn } from './typer.ts';
import { omfatter } from './typer.ts';

/** Det et utsagn gjelder, og om det samme er sagt i et annet: forholdet, en post eller en innsigelse. */
export type Ting = 'forholdet' | `post:${string}` | `innsigelse:${string}`;

export function gjelder(u: Utsagn, ting: Ting, slag: string | null): boolean {
  const [art, id] = [ting.split(':')[0], ting.slice(ting.indexOf(':') + 1)];
  if (u.art === 'trekker_paaberopelsen') return art !== 'innsigelse';
  if (art === 'forholdet')
    return ['paaberoper', 'godtar_avslaget', 'svarer_forholdet'].includes(u.art);
  if (art === 'innsigelse')
    return (
      (u.art === 'om_innsigelsen' || u.art === 'godtar_innsigelsen') &&
      (id === u.innsigelse ||
        (id.startsWith(`${u.innsigelse}:`) && omfatter(u.for, id.slice(u.innsigelse.length + 1))))
    );
  if (u.art === 'trekker_alt') return u.slag === slag;
  return 'post' in u && typeof u.post === 'object' && u.post.id === id;
}

/** Tingene utsagnet gjelder, hver med sitt eget merke. Varsler får ikke merket (punkt 8). */
export function tingene(u: Utsagn, kjente: readonly Post[]): Ting[] {
  switch (u.art) {
    case 'paaberoper':
    case 'trekker_paaberopelsen':
    case 'godtar_avslaget':
    case 'svarer_forholdet':
      return ['forholdet'];
    case 'krever':
    case 'trekker':
    case 'godtar':
    case 'svarer':
      return [`post:${u.post.id}`];
    case 'trekker_alt':
      return kjente.filter((p) => p.slag === u.slag).map((p): Ting => `post:${p.id}`);
    case 'om_innsigelsen':
      return u.for === 'alle'
        ? [`innsigelse:${u.innsigelse}`]
        : u.for.map((p) => `innsigelse:${u.innsigelse}:${p}` as Ting);
    default:
      return [];
  }
}

const slaget = (u: Utsagn): string | null =>
  'post' in u && typeof u.post === 'object' ? u.post.slag : u.art === 'trekker_alt' ? u.slag : null;
const postene = (brev: readonly SendtBrev[]): Post[] => [
  ...new Map(
    brev
      .flatMap((b) => [...b.utsagn, ...b.tarOpp.flatMap((o) => o.utsagn)])
      .flatMap((u) => ('post' in u && typeof u.post === 'object' ? [[u.post.id, u.post] as const] : []))
  ).values(),
];

/**
 * Parten har ikke sagt noe nyere om det samme i et brev: ikke samme dag eller senere (punkt 10). Den
 * andre parten kan da ta det opp.
 */
export const kanTasOpp = (
  d: Registrert,
  u: Utsagn,
  brev: readonly SendtBrev[],
  bare: readonly Post[] = postene(brev)
): boolean =>
  !d.ikkeKlart &&
  d.lagtTilAv === d.part &&
  tingene(u, bare).every((t) => !harSagt(brev, d.part, t, slaget(u), (dag) => dag >= d.dag));

const harSagt = (
  brev: readonly SendtBrev[],
  part: Part,
  t: Ting,
  slag: string | null,
  naar: (dag: Dag, nr: number) => boolean
) =>
  brev.some((b, i) => b.part === part && naar(b.dag, i) && b.utsagn.some((u) => gjelder(u, t, slag)));

export interface Merke {
  dokument: string;
  dag: Dag;
  ting: Ting;
  utsagn: Utsagn;
}

export function merkene(
  brev: readonly SendtBrev[],
  dokumenter: readonly Dokument[],
  u: Utfall
): Merke[] {
  if (u.stengt) return [];
  return dokumenter.flatMap((d) => {
    if (d.kanal !== 'registrert' || d.lagtTilAv !== d.part || d.ikkeKlart) return [];
    return d.utsagn.flatMap((x) =>
      tingene(x, postene(brev))
        // Punkt 9: et brev etter registreringen, eller et fra en senere dag før den.
        .filter((t) => !harSagt(brev, d.part, t, slaget(x), (dag, i) => i >= d.brevFoer || dag > d.dag))
        // Punkt 10: den andre parten har tatt opp standpunktet.
        .filter(
          (t) =>
            !brev.some((b) =>
              b.tarOpp.some(
                (o) => o.dokument === d.id && o.utsagn.some((y) => (y.art === x.art || y.art === 'trekker') && gjelder(y, t, slaget(x)))
              )
            )
        )
        .filter(() => !alleredeMed(x, brev))
        .map((ting) => ({ dokument: d.id, dag: d.dag, ting, utsagn: x }))
    );
  });
}

/** Punkt 8: en innsigelse byggherren alt har gjort i et brev og ikke frafalt, får ikke merket. */
const alleredeMed = (x: Utsagn, brev: readonly SendtBrev[]): boolean => {
  if (x.art !== 'om_innsigelsen') return false;
  const om = brev.flatMap((b) =>
    b.utsagn.filter(
      (u) =>
        u.art === 'om_innsigelsen' &&
        u.innsigelse === x.innsigelse &&
        (u.for === 'alle' || (x.for !== 'alle' && x.for.every((p) => u.for.includes(p))))
    )
  );
  const siste = om.at(-1);
  return siste?.art === 'om_innsigelsen' && siste.staar === x.staar && x.staar;
};
