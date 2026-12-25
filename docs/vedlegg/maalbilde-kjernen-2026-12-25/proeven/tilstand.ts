/**
 * Alternativ 3: tilstanden føres fra brev til brev, slik modellen i Lean gjør. Et registrert dokument
 * slås opp i journalen når et brev viser til det, så funksjonen tar begge. Bare `utfallet` av brevene
 * endrer tilstanden, men det er en regel i koden og ikke i typen.
 */

import { linjene, type Stilling } from './linjene.ts';
import {
  type Brev,
  dagene,
  type DokId,
  type Dokument,
  type Innsigelse,
  type Linje,
  omfatter,
  type Post,
  type Postutfall,
  type Slag,
  type Utfall,
  type Utsagn,
  type Varsel,
  varselet,
} from './typer.ts';

type Med<A extends Utsagn['art']> = Extract<Utsagn, { art: A }>;
interface Versjon {
  dok: DokId;
  dag: string;
  u: Med<'krever'>;
  varsler: readonly Varsel[];
  svar: { dok: DokId; u: Med<'svarer'> }[];
}
interface Posttilstand {
  post: Post;
  versjoner: Versjon[];
  siste: { versjon: DokId; dok: DokId; u: Med<'svarer'> } | null;
  godtatt: readonly (readonly Innsigelse[])[] | null;
  trukket: boolean;
  henvist: readonly Varsel[] | null;
  stillinger: Map<Innsigelse, Stilling>;
}
interface Tilstand {
  paaberopt: DokId | null;
  erOrdre: boolean;
  varsler: readonly Varsel[];
  henvist: readonly Varsel[] | null;
  svaret: Record<Slag, 'ubesvart' | 'godkjent' | 'avslaatt' | 'frafalt'>;
  svarId: DokId | null;
  svarFor: Slag | null;
  avslagetGodtatt: boolean;
  paaberopelsenTrukket: boolean;
  poster: Map<string, Posttilstand>;
  /** Innsigelsene som gjelder alle kravposter, også nye. */
  forAlle: Map<Innsigelse, Stilling>;
  ordren: Record<string, number> | null;
}

export function utfalletFraTilstanden(
  brev: readonly Brev[],
  journal: readonly Dokument[]
): Utfall {
  const t: Tilstand = {
    paaberopt: null,
    erOrdre: false,
    varsler: [],
    henvist: null,
    svaret: { vederlag: 'ubesvart', frist: 'ubesvart' },
    svarId: null,
    svarFor: null,
    avslagetGodtatt: false,
    paaberopelsenTrukket: false,
    poster: new Map(),
    forAlle: new Map(),
    ordren: null,
  };
  for (const b of brev) lesBrevet(t, b, journal);
  return utfallet(t);
}

const postenI = (t: Tilstand, post: Post): Posttilstand => {
  const finnes = t.poster.get(post.id);
  if (finnes) return finnes;
  const ny: Posttilstand = {
    post,
    versjoner: [],
    siste: null,
    godtatt: null,
    trukket: false,
    henvist: null,
    stillinger: new Map(t.forAlle),
  };
  t.poster.set(post.id, ny);
  return ny;
};

const nyVersjon = (dok: DokId, dag: string, u: Med<'krever'>): Versjon => ({
  dok,
  dag,
  u,
  varsler: u.varsler,
  svar: [],
});

/** Et krav fra en eldre dag står bak det nyere. */
function settInn(x: Posttilstand, v: Versjon) {
  if (x.versjoner.some((w) => w.dok === v.dok)) return;
  const nyere = x.versjoner.findIndex((w) => w.dag > v.dag);
  x.versjoner.splice(nyere < 0 ? x.versjoner.length : nyere, 0, v);
}

function trekk(x: Posttilstand) {
  Object.assign(x, { trukket: true, godtatt: null, henvist: null });
}

function trekkPaaberopelsen(t: Tilstand) {
  Object.assign(t, { paaberopt: null, paaberopelsenTrukket: true, avslagetGodtatt: false });
  for (const x of t.poster.values()) {
    trekk(x);
    Object.assign(x, { versjoner: [], siste: null });
  }
}

function lesBrevet(t: Tilstand, b: Brev, journal: readonly Dokument[]) {
  const dokumentet = (id: DokId) => journal.find((d) => d.id === id && d.kanal === 'registrert');
  const iDokumentet = <A extends Utsagn['art']>(id: DokId, art: A, f: (u: Med<A>) => boolean) => {
    const d = dokumentet(id);
    const u = d?.utsagn.find((x): x is Med<A> => x.art === art && f(x as Med<A>));
    return d && u ? { d, u } : null;
  };
  const er = <A extends Utsagn['art']>(...arter: A[]) =>
    b.utsagn.filter((u): u is Med<A> => (arter as string[]).includes(u.art));

  // Det brevet frafaller og svarer, leses i en fast rekkefølge, så rekkefølgen i brevet ikke betyr noe.
  for (const u of er('paaberoper')) {
    Object.assign(t, {
      paaberopt: b.id,
      erOrdre: !!u.endringsordre,
      varsler: u.varsler ?? [],
      henvist: null,
      avslagetGodtatt: false,
      paaberopelsenTrukket: false,
    });
    for (const s of ['vederlag', 'frist'] as const)
      if (t.svaret[s] !== 'frafalt') t.svaret[s] = 'ubesvart';
  }
  if (er('trekker_paaberopelsen').length) trekkPaaberopelsen(t);
  for (const u of er('krever')) {
    const x = postenI(t, u.post);
    x.versjoner.push(nyVersjon(b.id, b.dag, u));
    Object.assign(x, { godtatt: null, trukket: false, henvist: null });
  }
  for (const u of er('trekker')) trekk(postenI(t, u.post));
  for (const u of er('trekker_alt'))
    for (const x of t.poster.values()) if (x.post.slag === u.slag) trekk(x);
  for (const u of er('godtar_trekket')) {
    if (u.post === 'paaberopelsen') trekkPaaberopelsen(t);
    else trekk(postenI(t, u.post));
  }
  for (const u of er('bygger_paa')) {
    if (u.ting === 'forholdet') t.henvist = u.varsler;
    else t.poster.get(u.ting)!.henvist = u.varsler;
  }

  for (const u of er('svarer_forholdet')) {
    if (u.paa !== t.paaberopt) {
      const eldre = iDokumentet(u.paa, 'paaberoper', () => true);
      if (eldre) {
        Object.assign(t, { paaberopt: u.paa, varsler: eldre.u.varsler ?? [], paaberopelsenTrukket: false });
        for (const n of ['vederlag', 'frist'] as const)
          if (t.svaret[n] !== 'frafalt') t.svaret[n] = 'ubesvart';
      } else if (u.svar !== 'frafalt') continue;
    }
    for (const s of u.for ? [u.for] : (['vederlag', 'frist'] as const)) t.svaret[s] = u.svar;
    Object.assign(t, { svarId: b.id, svarFor: u.for ?? null, avslagetGodtatt: false });
  }

  const faarSvar = (x: Posttilstand, versjon: DokId, dok: DokId, u: Med<'svarer'>) => {
    x.versjoner.find((w) => w.dok === versjon)?.svar.push({ dok, u });
    Object.assign(x, { siste: { versjon, dok, u }, godtatt: null });
  };
  for (const u of er('svarer')) {
    const x = postenI(t, u.post);
    if (!x.versjoner.some((w) => w.dok === u.krav)) {
      const k = iDokumentet(u.krav, 'krever', (y) => y.post.id === u.post.id);
      if (!k) continue;
      settInn(x, nyVersjon(k.d.id, k.d.dag, k.u));
      x.trukket = false;
    }
    faarSvar(x, u.krav, b.id, u);
    for (const i of new Set(u.linjer.flatMap((l) => l.hvis))) x.stillinger.set(i, 'aapen');
  }
  for (const u of er('om_innsigelsen')) {
    const stilling = u.staar ? 'aapen' : 'frafalt';
    if (u.for === 'alle') t.forAlle.set(u.innsigelse, stilling);
    else t.forAlle.delete(u.innsigelse);
    for (const x of t.poster.values())
      if (omfatter(u.for, x.post.id)) x.stillinger.set(u.innsigelse, stilling);
  }
  // En henvisning til et annet varsel gjelder når byggherren har svart på alle de nye (punkt 18).
  const svarer = (v: Varsel, post: string | null) =>
    er('om_innsigelsen').some(
      (u) => u.innsigelse === varselet(v) && (post === null || omfatter(u.for, post))
    );
  if (t.henvist?.every((v) => t.varsler.some((w) => w.id === v.id) || svarer(v, null)))
    Object.assign(t, { varsler: t.henvist, henvist: null });
  for (const x of t.poster.values()) {
    const naa = versjonen(x);
    if (naa && x.henvist?.every((v) => naa.varsler.some((w) => w.id === v.id) || svarer(v, x.post.id))) {
      naa.varsler = x.henvist;
      x.henvist = null;
    }
  }

  for (const u of er('godtar')) {
    const x = postenI(t, u.post);
    if (x.siste?.dok !== u.svar) {
      const s = iDokumentet(u.svar, 'svarer', (y) => y.post.id === u.post.id);
      if (!s) continue;
      if (!x.versjoner.some((w) => w.dok === s.u.krav)) {
        const k = iDokumentet(s.u.krav, 'krever', (y) => y.post.id === u.post.id);
        if (k) settInn(x, nyVersjon(k.d.id, k.d.dag, k.u));
      }
      // Punkt 5: innsigelsene i dokumentet er forutsetninger for beløpet i det.
      const linjer: Linje[] = [...s.u.linjer];
      const bygger = [...(x.versjoner.find((w) => w.dok === s.u.krav)?.varsler ?? []), dagene(s.u.krav), ...t.varsler];
      for (const y of s.d.utsagn)
        if (y.art === 'om_innsigelsen' && y.staar && omfatter(y.for, u.post.id) && bygger.some((v) => varselet(v) === y.innsigelse))
          if (!linjer.some((l) => l.hvis.includes(y.innsigelse)))
            linjer.push({ hvis: [y.innsigelse], beloep: null });
      faarSvar(x, s.u.krav, u.svar, { ...s.u, linjer });
      for (const i of new Set(linjer.flatMap((l) => l.hvis))) x.stillinger.set(i, 'aapen');
    }
    Object.assign(x, { godtatt: u.hvis ?? [[]], trukket: false });
  }
  for (const u of er('godtar_innsigelsen')) {
    const sagt = u.i ? iDokumentet(u.i, 'om_innsigelsen', (y) => y.innsigelse === u.innsigelse) : null;
    const stilling = sagt && !sagt.u.staar ? 'frafalt' : 'godtatt';
    if (u.for === 'alle') t.forAlle.set(u.innsigelse, stilling);
    for (const x of t.poster.values())
      if (omfatter(u.for, x.post.id)) x.stillinger.set(u.innsigelse, stilling);
  }
  for (const u of er('godtar_avslaget')) {
    const s = u.svar === t.svarId ? null : iDokumentet(u.svar, 'svarer_forholdet', () => true);
    if (s) Object.assign(t, { svarId: u.svar, svarFor: s.u.for ?? null });
    // Punkt 12: avslaget kan godtas også etter en ny påberopelse, og er da svaret på den.
    for (const n of t.svarFor ? [t.svarFor] : (['vederlag', 'frist'] as const)) t.svaret[n] = 'avslaatt';
    t.avslagetGodtatt = true;
  }
  for (const u of er('endringsordre'))
    t.ordren = Object.fromEntries(u.dager.map((d) => [d.post.id, d.dager]));
}

/** Versjonen som står: den godtatte, ellers den nyeste. */
const versjonen = (x: Posttilstand): Versjon | undefined =>
  x.godtatt ? x.versjoner.find((w) => w.dok === x.siste!.versjon) : x.versjoner.at(-1);

function utfallet(t: Tilstand): Utfall {
  const forholdet = (s: Slag) => (t.paaberopt && t.erOrdre ? 'endringsordre' : t.paaberopt ? t.svaret[s] : 'ubesvart');
  const poster: Record<string, Postutfall> = {};
  for (const x of t.poster.values()) {
    const { slag } = x.post;
    const hvisForholdet = ['ubesvart', 'avslaatt'].includes(forholdet(slag));
    const w = x.trukket ? undefined : versjonen(x);
    const p: Postutfall = {
      krav: w?.dok ?? null,
      krevd: w?.u.beloep ?? null,
      trukket: x.trukket,
      svar: null,
      linjer: [],
      godtatt: false,
      sammenfall: false,
      formen: false,
      hvisForholdet,
      iSummen: false,
      nyereKrav: null,
      varsler: [],
    };
    poster[x.post.id] = p;
    if (!w) continue;
    const varsler = [...w.varsler, ...(slag === 'frist' ? [dagene(w.dok)] : []), ...t.varsler];
    p.varsler = varsler.map((v) => v.id);
    const nyeste = x.versjoner.at(-1)!;
    if (nyeste !== w) p.nyereKrav = nyeste.dok;
    const s = x.godtatt ? x.siste! : w.svar.at(-1);
    if (!s) continue;
    p.svar = s.dok;
    const innsigelser = new Set([...varsler.map(varselet), ...s.u.linjer.flatMap((l) => l.hvis)]);
    const stillinger = new Map([...x.stillinger].filter(([i]) => innsigelser.has(i)));
    p.linjer = linjene(s.u.linjer, stillinger, varsler, x.godtatt ?? []);
    const [en] = p.linjer;
    const entydig = p.linjer.length === 1 && !en.hvis.length && !en.hvisIkke.length;
    p.formen = !!w.u.form && w.u.form === s.u.form;
    p.godtatt = !!x.godtatt || p.linjer.some((l) => l.godtatt);
    p.sammenfall =
      entydig &&
      en.beloep !== null &&
      (en.godtatt || (p.nyereKrav === null && en.beloep === w.u.beloep));
    p.iSummen = p.sammenfall && !hvisForholdet && slag === 'vederlag' && !t.ordren;
  }
  const alle = Object.values(poster);
  return {
    forholdet: { vederlag: forholdet('vederlag'), frist: forholdet('frist') },
    paaberopt: t.paaberopt,
    avslagetGodtatt: t.avslagetGodtatt,
    avsluttet: t.paaberopelsenTrukket || (t.avslagetGodtatt && alle.every((p) => p.trukket)),
    poster,
    sum: alle.reduce((s, p) => s + (p.iSummen ? p.linjer[0].beloep! : 0), 0),
    fristene: t.ordren ?? {},
    stengt: !!t.ordren,
  };
}
