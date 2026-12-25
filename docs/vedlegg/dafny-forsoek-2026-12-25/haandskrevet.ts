/** De samme reglene som Modell.dfy, skrevet for hånd i TypeScript. Bare til sammenligning av tid, størrelse og hva prøvene fanger. */
import type { Avvisning, Brev, Hendelse, Kravpost, Oppgjoer, Punkt, Svar, Tilfeller, Utfall } from './bro.ts';

type Spor = { krav: Kravpost[] | null; svar: Svar | null; godtatt: boolean };
const TOMT: Spor = { krav: null, svar: null, godtatt: false };

const naar = <T>(t: Tilfeller<T>, foererFram: ReadonlySet<Punkt>): T =>
  'alltid' in t ? t.alltid : naar(foererFram.has(t.hvis) ? t.ja : t.nei, foererFram);
const foerst = <T>(t: Tilfeller<T>): T => ('alltid' in t ? t.alltid : foerst(t.ja));
const innsigelser = <T>(t: Tilfeller<T>): Set<Punkt> =>
  'alltid' in t ? new Set() : new Set([t.hvis, ...innsigelser(t.ja), ...innsigelser(t.nei)]);
const delmengder = (l: Punkt[]): Set<Punkt>[] =>
  l.reduce<Set<Punkt>[]>((d, p) => [...d, ...d.map((s) => new Set([...s, p]))], [new Set()]);
const ikkeMer = (a: Oppgjoer, b: Oppgjoer) => !('oere' in a && 'oere' in b) || a.oere <= b.oere;
const like = (a: Oppgjoer, b: Oppgjoer) =>
  'oere' in a ? 'oere' in b && a.oere === b.oere : 'form' in b && a.form === b.form;

function leddetKanSendes(erEndring: boolean, p: Kravpost, t: Tilfeller<Oppgjoer>): boolean {
  const alle = [...innsigelser(t)];
  if (erEndring && alle.includes('34.1.2')) return false;
  const d = delmengder(alle);
  return d.every((T) => {
    const o = naar(t, T);
    return (
      ikkeMer(o, p.oppgjoer) &&
      (!T.has('34.1.2') || ('oere' in o && o.oere === 0n)) &&
      d.every((S) => ![...S].every((i) => T.has(i)) || ikkeMer(o, naar(t, S)))
    );
  });
}

const stemmer = (k: Kravpost[], s: Svar) =>
  k.length === s.length && k.every((p, i) => 'alltid' in s[i]! && like(s[i].alltid, p.oppgjoer));

function avvises(erEndring: boolean, x: Spor, b: Brev): Avvisning | null {
  if (b.foerstGitt?.some((d) => d > b.dato)) return { kode: 'DATOEN_ER_SENERE_ENN_BREVET' };
  if (b.fra === 'BH') {
    if (!x.krav) return { kode: 'INTET_KRAV_STAAR' };
    if (x.krav.length !== b.svar.length) return { kode: 'SVARET_GJELDER_IKKE_KRAVET' };
    const feil = x.krav.find((p, i) => !leddetKanSendes(erEndring, p, b.svar[i]!));
    return feil ? { kode: 'LEDDET_KAN_IKKE_SENDES', navn: feil.navn } : null;
  }
  if ('handling' in b) {
    if (b.handling === 'trekker') return x.krav ? null : { kode: 'INTET_KRAV_STAAR' };
    return x.krav && x.svar && !x.godtatt && !stemmer(x.krav, x.svar) ? null : { kode: 'INTET_AA_GODTA' };
  }
  const navn = b.krever.map((p) => p.navn);
  if (navn.length === 0) return { kode: 'KRAVET_ER_TOMT' };
  if (new Set(navn).size !== navn.length) return { kode: 'TO_KRAVPOSTER_HAR_SAMME_NAVN' };
  const utelatt = x.krav?.find((p) => !navn.includes(p.navn) && !b.trekkerKravposter.includes(p.navn));
  if (utelatt) return { kode: 'KRAVPOSTEN_ER_UTELATT', navn: utelatt.navn };
  const begge = b.trekkerKravposter.find((n) => navn.includes(n));
  return begge === undefined ? null : { kode: 'KRAVPOSTEN_KREVES_OG_TREKKES', navn: begge };
}

function virkning(x: Spor, b: Brev): Spor {
  if (b.fra === 'BH') return { ...x, svar: b.svar, godtatt: false };
  if ('krever' in b) return { krav: b.krever, svar: null, godtatt: false };
  return b.handling === 'trekker' ? TOMT : { ...x, godtatt: true };
}

export function utfallet(erEndring: boolean, hendelser: readonly Hendelse[]): Utfall {
  let x = TOMT;
  let avvist: Avvisning | null = null;
  for (const h of hendelser) {
    avvist = 'brev' in h ? avvises(erEndring, x, h.brev) : null;
    if ('brev' in h && !avvist) x = virkning(x, h.brev);
  }
  const { krav, svar, godtatt } = x;
  const enige = krav && svar && (godtatt || stemmer(krav, svar));
  return { ...x, avvist, enighet: enige ? krav.map((p, i) => ({ navn: p.navn, oppgjoer: foerst(svar[i]!) })) : null };
}
