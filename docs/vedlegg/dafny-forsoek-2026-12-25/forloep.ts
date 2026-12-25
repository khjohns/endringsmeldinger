/** Sammenligner ett forløp fra Forloep.lean med utfallet her. Kjører i Node og i nettleseren. */
import type { utfallet as Utfallet, Hendelse, Kravpost, Oppgjoer, Punkt, Svar, Tilfeller } from './bro.ts';

type LOppgjoer = number | 'enhetspriser' | 'regning';
type LTilfeller = LOppgjoer | { hvis: string; ja: LTilfeller; nei: LTilfeller };
type LPost = { navn: number; oppgjoer: LOppgjoer };
type LBrev = {
  nr: number;
  dato: number;
  fra: 'TE' | 'BH';
  vederlaget: unknown;
  foerstGitt: number[];
};
type Linje = {
  forloep: ({ brev: LBrev } | { dokument: LBrev })[];
  tatt: boolean;
  utfall: { krav: LPost[] | null; svar: LTilfeller[] | null; godtatt: boolean; enighet: LPost[] | null };
};

const PUNKT: Record<string, Punkt> = { p34_1_2: '34.1.2', p34_1_3: '34.1.3', p34_3_3: '34.3.3', p34_4: '34.4' };
const dato = (n: number) => new Date(Date.UTC(2026, 9, n)).toISOString().slice(0, 10);
const oppgjoer = (o: LOppgjoer): Oppgjoer => (typeof o === 'number' ? { oere: BigInt(o) } : { form: o });
const tilfeller = (t: LTilfeller): Tilfeller<Oppgjoer> =>
  typeof t === 'object' ? { hvis: PUNKT[t.hvis]!, ja: tilfeller(t.ja), nei: tilfeller(t.nei) } : { alltid: oppgjoer(t) };
const poster = (l: LPost[]): Kravpost[] => l.map((p) => ({ navn: String(p.navn), oppgjoer: oppgjoer(p.oppgjoer) }));
const svar = (l: LTilfeller[]): Svar => l.map(tilfeller);

function hendelse(h: Linje['forloep'][number]): Hendelse {
  const b = 'brev' in h ? h.brev : h.dokument;
  const felles = { nr: b.nr, dato: dato(b.dato), foerstGitt: b.foerstGitt.map(dato) };
  let brev;
  if (b.fra === 'BH') brev = { ...felles, fra: 'BH' as const, svar: svar(b.vederlaget as LTilfeller[]) };
  else if (typeof b.vederlaget === 'string')
    brev = { ...felles, fra: 'TE' as const, handling: b.vederlaget as 'trekker' | 'godtar' };
  else {
    const { krever, trekkerKravposter } = b.vederlaget as { krever: LPost[]; trekkerKravposter: number[] };
    brev = { ...felles, fra: 'TE' as const, krever: poster(krever), trekkerKravposter: trekkerKravposter.map(String) };
  }
  return 'brev' in h ? { brev } : { dokument: brev };
}

/** Verdien som tekst. Rekkefølgen på feltene er den samme på begge sider. */
const somTekst = (v: unknown) => JSON.stringify(v, (_, x: unknown) => (typeof x === 'bigint' ? `${x}n` : x));

export type Teller = { antall: number; tatt: number; enige: number; ulike: number; foerste?: string; koder: Record<string, number> };
export const nyTeller = (): Teller => ({ antall: 0, tatt: 0, enige: 0, ulike: 0, koder: {} });

export function sammenlign(rad: string, utfallet: typeof Utfallet, erEndring: boolean, n: Teller): void {
  const l = JSON.parse(rad) as Linje;
  const { avvist, krav, svar: gitt, godtatt, enighet } = utfallet(erEndring, l.forloep.map(hendelse));
  const fasit = [
    l.utfall.krav && poster(l.utfall.krav),
    l.utfall.svar && svar(l.utfall.svar),
    l.utfall.godtatt,
    l.utfall.enighet && poster(l.utfall.enighet),
  ];
  const her = somTekst([krav, gitt, godtatt, enighet]);
  n.antall++;
  if (l.tatt) n.tatt++;
  if (l.utfall.enighet) n.enige++;
  if (avvist) n.koder[avvist.kode] = (n.koder[avvist.kode] ?? 0) + 1;
  if ((avvist === null) !== l.tatt || her !== somTekst(fasit)) {
    n.ulike++;
    n.foerste ??= `${rad}\nHer: ${her}, avvist: ${avvist?.kode ?? 'nei'}`;
  }
}
