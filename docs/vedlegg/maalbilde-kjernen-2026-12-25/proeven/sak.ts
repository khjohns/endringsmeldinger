/** En sak i et forløp: brevene og de registrerte dokumentene, og utfallet i begge prøvene. */

import { deepStrictEqual } from 'node:assert';
import { merkene } from './merkene.ts';
import { Avvist, sendBrevet } from './sending.ts';
import { type SendtBrev, utfallet } from './siste-ord.ts';
import { utfalletFraTilstanden } from './tilstand.ts';
import type { Brev, Dokument, Linje, Part, Post, Postutfall, Registrert, Utsagn, Utfall } from './typer.ts';

/** «3.10» som en dag som kan sorteres. */
const dag = (d: string) => d.split('.').reverse().map((x) => x.padStart(2, '0')).join('-');

export class Sak {
  journal: Dokument[] = [];
  sendte: SendtBrev[] = [];
  /** Forskjellene mellom de to utfallsfunksjonene. */
  static uenige: string[] = [];

  /** Forholdet er påberopt og godkjent i brev, slik forløpene forutsetter. */
  static godkjent(): Sak {
    const s = new Sak();
    const p = s.te('1.1', { art: 'paaberoper' });
    s.bh('1.1', { art: 'svarer_forholdet', paa: p, svar: 'godkjent' });
    return s;
  }
  kopi(): Sak {
    const s = new Sak();
    s.journal = [...this.journal];
    s.sendte = [...this.sendte];
    return s;
  }
  #brev(part: Part, d: string, utsagn: Utsagn[]): string {
    const b: Brev = { id: `${part} ${d} nr. ${this.journal.length + 1}`, kanal: 'brev', part, dag: dag(d), utsagn };
    const sendt = sendBrevet(b, this.sendte, this.journal);
    this.sendte.push(sendt);
    this.journal.push(b);
    return b.id;
  }
  te = (d: string, ...u: Utsagn[]) => this.#brev('TE', d, u);
  bh = (d: string, ...u: Utsagn[]) => this.#brev('BH', d, u);
  registrer(part: Part, d: string, u: Utsagn[], resten: Partial<Registrert> = {}): string {
    const r: Registrert = {
      id: `e-post ${part} ${d} nr. ${this.journal.length + 1}`,
      kanal: 'registrert',
      part,
      lagtTilAv: part,
      dag: dag(d),
      brevFoer: this.sendte.length,
      utsagn: u,
      ...resten,
    };
    this.journal.push(r);
    return r.id;
  }
  teReg = (d: string, ...u: Utsagn[]) => this.registrer('TE', d, u);
  bhReg = (d: string, ...u: Utsagn[]) => this.registrer('BH', d, u);
  /** Datoen på et registrert dokument rettes. */
  rett(id: string, d: string) {
    this.journal = this.journal.map((x) => (x.id === id ? { ...x, dag: dag(d) } : x));
  }

  get utfall(): Utfall {
    const u = utfallet(this.sendte);
    const t = utfalletFraTilstanden(this.sendte, this.journal);
    try {
      deepStrictEqual(sortert(t), sortert(u));
    } catch (e) {
      Sak.uenige.push((e as Error).message);
    }
    return u;
  }
  les = (post: string): string => lesPosten(this.utfall.poster[post]);
  get merker(): string {
    return merkene(this.sendte, this.journal, this.utfall)
      .map((m) => m.ting)
      .join(', ');
  }
  /** Om brevet kan sendes. Saken er uendret. */
  kan(part: Part, d: string, ...u: Utsagn[]): string {
    try {
      this.kopi().#brev(part, d, u);
      return 'ja';
    } catch (e) {
      if (e instanceof Avvist) return `nei: ${e.message}`;
      throw e;
    }
  }
}

const sortert = (u: Utfall): unknown => ({
  ...u,
  poster: Object.fromEntries(
    Object.entries(u.poster)
      // En post som aldri er krevd i et brev, finnes bare i den ene prøven.
      .filter(([, p]) => p.krav || p.trukket)
      .map(([k, p]) => [
        k,
        {
          ...p,
          varsler: [...p.varsler].sort(),
          linjer: p.linjer.map((l) => JSON.stringify({ ...l, hvis: [...l.hvis].sort(), hvisIkke: [...l.hvisIkke].sort() })).sort(),
        },
      ])
      .sort(([a], [b]) => String(a).localeCompare(String(b)))
  ),
});

const kort = (i: string) => i.replace('varsel:', '').replace(/^dagene:.*/, 'dagene');

/**
 * Utfallet som tekst: «500: 200 (+V) | 400 (−V) godtatt». «+V» er at innsigelsen mot varselet V fører
 * fram, og «−V» at den ikke gjør det.
 */
export function lesPosten(p: Postutfall | undefined): string {
  if (!p) return 'ikke krevd';
  if (p.trukket) return 'trukket';
  if (!p.krav) return 'ikke krevd';
  const linjen = (l: Postutfall['linjer'][number]) => {
    const vilkaar = [...l.hvis.map((i) => `+${kort(i)}`), ...l.hvisIkke.map((i) => `−${kort(i)}`)];
    return `${l.beloep ?? 'uten beløp'}${vilkaar.length ? ` (${vilkaar.join(', ')})` : ''}${l.godtatt ? ' godtatt' : ''}`;
  };
  return [
    `${p.krevd ?? 'form'}: ${p.svar ? p.linjer.map(linjen).join(' | ') : 'ubesvart'}`,
    ...(p.sammenfall ? ['sammenfall'] : []),
    ...(p.formen ? ['enige om formen'] : []),
    ...(p.hvisForholdet ? ['hvis forholdet gir rett'] : []),
    ...(p.iSummen ? ['i summen'] : []),
    ...(p.nyereKrav ? ['nyere krav'] : []),
  ].join('; ');
}

export const P = (id: string): Post => ({ id, slag: 'vederlag' });
export const F = (id: string): Post => ({ id, slag: 'frist' });
export const kr = (beloep: number | null): Linje[] => [{ hvis: [], beloep }];
