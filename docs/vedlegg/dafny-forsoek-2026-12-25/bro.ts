/** Broen mellom TypeScript og JavaScript fra Dafny. Koden her er ikke bevist. */
import { BigNumber, _dafny, Modell, type Seq, type Tall, type Tegn, type Verdi } from './kjerne.mjs';

export type Punkt = '34.1.2' | '34.1.3' | '34.3.3' | '34.4';
export type Tilfeller<T> = { alltid: T } | { hvis: Punkt; ja: Tilfeller<T>; nei: Tilfeller<T> };
export type Oppgjoer = { oere: bigint } | { form: 'enhetspriser' | 'regning' };
export type Kravpost = { navn: string; oppgjoer: Oppgjoer };
export type Svar = Tilfeller<Oppgjoer>[];
type Felles = { nr: number; dato: string; foerstGitt?: string[] };
export type Brev = Felles &
  (
    | { fra: 'TE'; krever: Kravpost[]; trekkerKravposter: string[] }
    | { fra: 'TE'; handling: 'trekker' | 'godtar' }
    | { fra: 'BH'; svar: Svar }
  );
export type Hendelse = { brev: Brev } | { dokument: Brev };
export type Avvisning = { kode: string; navn?: string };
export type Utfall = {
  krav: Kravpost[] | null;
  svar: Svar | null;
  godtatt: boolean;
  enighet: Kravpost[] | null;
  avvist: Avvisning | null;
};

export class UgyldigVerdi extends Error {}

const PUNKT = { '34.1.2': 'P34__1__2', '34.1.3': 'P34__1__3', '34.3.3': 'P34__3__3', '34.4': 'P34__4' } as const;
const FORM = { enhetspriser: 'Enhetspriser', regning: 'Regning' } as const;
const DOEGN = 86_400_000;

function lag(type: Exclude<keyof typeof Modell, '__default'>, variant: string, ...felt: unknown[]): unknown {
  return Modell[type][`create_${variant}`]!(...felt);
}
const seq = <T>(verdier: readonly T[]): Seq<T> => _dafny.Seq.of(...verdier);
const tekst = (s: string): Seq<Tegn> => _dafny.Seq.UnicodeFromString(s);

/** `nat` i Dafny kontrolleres ikke i JavaScript, så broen må gjøre det. */
function nat(n: bigint | number): Tall {
  if (typeof n === 'number' && !Number.isSafeInteger(n)) throw new UgyldigVerdi(`${n} er ikke et heltall`);
  if (n < 0) throw new UgyldigVerdi(`${n} er negativt`);
  return new BigNumber(n.toString());
}
function dato(iso: string): Tall {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== iso) throw new UgyldigVerdi(`${iso} er ikke en dato`);
  return new BigNumber((ms / DOEGN).toString());
}
function tilOppgjoer(o: Oppgjoer): unknown {
  return 'oere' in o ? lag('Oppgjoer', 'Sum', nat(o.oere)) : lag('Oppgjoer', 'BareForm', lag('Form', FORM[o.form]));
}
function tilTilfeller(t: Tilfeller<Oppgjoer>): unknown {
  if ('alltid' in t) return lag('Tilfeller', 'Alltid', tilOppgjoer(t.alltid));
  // `Innsigelse` har én variant med ett felt, så Dafny bruker feltet selv.
  return lag('Tilfeller', 'Hvis', lag('Punkt', PUNKT[t.hvis]), tilTilfeller(t.ja), tilTilfeller(t.nei));
}
function tilInnhold(b: Brev): unknown {
  if (b.fra === 'BH') return lag('Innhold', 'BH', seq(b.svar.map(tilTilfeller)));
  if ('handling' in b) return lag('Innhold', 'TE', lag('Handling', b.handling === 'godtar' ? 'Godtar' : 'Trekker'));
  const krav = b.krever.map((p) => lag('Kravpost', 'Kravpost', tekst(p.navn), tilOppgjoer(p.oppgjoer)));
  return lag('Innhold', 'TE', lag('Handling', 'Krever', seq(krav), seq(b.trekkerKravposter.map(tekst))));
}
function tilHendelse(h: Hendelse): unknown {
  const b = 'brev' in h ? h.brev : h.dokument;
  const brev = lag('Brev', 'Brev', nat(b.nr), dato(b.dato), tilInnhold(b), seq((b.foerstGitt ?? []).map(dato)));
  return lag('Hendelse', 'brev' in h ? 'Brevet' : 'Dokumentet', brev);
}

const fraTekst = (s: unknown): string => [...(s as Seq<Tegn>)].map((t) => String.fromCodePoint(t.value)).join('');
const liste = <T>(s: unknown, f: (v: Verdi) => T): T[] => [...(s as Seq<Verdi>)].map(f);
const valg = <T>(v: unknown, f: (v: Verdi) => T): T | null =>
  (v as Verdi).is_Ingen ? null : f((v as Verdi).dtor_verdi as Verdi);

function fraOppgjoer(o: Verdi): Oppgjoer {
  if (o.is_Sum) return { oere: BigInt((o.dtor_oere as Tall).toFixed()) };
  return { form: (o.dtor_form as Verdi).is_Regning ? 'regning' : 'enhetspriser' };
}
function fraTilfeller(t: Verdi): Tilfeller<Oppgjoer> {
  if (t.is_Alltid) return { alltid: fraOppgjoer(t.dtor_verdi as Verdi) };
  const punkt = t.dtor_innsigelse as Verdi;
  const hvis = (Object.keys(PUNKT) as Punkt[]).find((p) => punkt[`is_${PUNKT[p]}`])!;
  return { hvis, ja: fraTilfeller(t.dtor_ja as Verdi), nei: fraTilfeller(t.dtor_nei as Verdi) };
}
function fraAvvisning(a: Verdi): Avvisning {
  const kode = String(a).replace(/^Modell\.Avvisning\.(\w+).*$/s, '$1');
  return a.dtor_navn === undefined ? { kode } : { kode, navn: fraTekst(a.dtor_navn) };
}

export function utfallet(erEndring: boolean, hendelser: readonly Hendelse[]): Utfall {
  const u = Modell.__default.Utfallet(erEndring, seq(hendelser.map(tilHendelse)));
  const spor = u.dtor_spor as Verdi;
  return {
    krav: valg(spor.dtor_krav, (k) =>
      liste(k, (p) => ({ navn: fraTekst(p.dtor_navn), oppgjoer: fraOppgjoer(p.dtor_oppgjoer as Verdi) })),
    ),
    svar: valg(spor.dtor_svar, (s) => liste(s, fraTilfeller)),
    godtatt: spor.dtor_godtatt as boolean,
    enighet: valg(u.dtor_enighet, (e) =>
      liste(e, (p) => ({ navn: fraTekst(p['0']), oppgjoer: fraOppgjoer(p['1'] as Verdi) })),
    ),
    avvist: valg(u.dtor_avvist, fraAvvisning),
  };
}
