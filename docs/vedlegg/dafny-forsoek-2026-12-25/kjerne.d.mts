/** Typene for JavaScript fra Dafny. Dafny lager ingen typer, så denne fila er skrevet for hånd. */
export interface Tall {
  toFixed(): string;
}
export interface Seq<T> {
  readonly length: number;
  [Symbol.iterator](): Iterator<T>;
}
export interface Tegn {
  readonly value: number;
}
type Lager = Record<string, (...felt: unknown[]) => unknown>;
/** Et felt i en datatype. Navnet er `dtor_` og feltet i Modell.dfy. */
export type Verdi = { readonly [felt: string]: unknown };

export const BigNumber: new (tall: string) => Tall;
export const _dafny: {
  Seq: { of<T>(...verdier: T[]): Seq<T>; UnicodeFromString(tekst: string): Seq<Tegn> };
};
export const Modell: Record<
  | 'Punkt'
  | 'Innsigelse'
  | 'Tilfeller'
  | 'Form'
  | 'Oppgjoer'
  | 'Kravpost'
  | 'Handling'
  | 'Innhold'
  | 'Brev'
  | 'Hendelse',
  Lager
> & { __default: { Utfallet(erEndring: boolean, hendelser: Seq<unknown>): Verdi } };
