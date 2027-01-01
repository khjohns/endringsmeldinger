/**
 * TEs krav om fristforlengelse i Varden (BF-20), i kjernens format: én rad per frist i
 * kontrakten, med dagene for hver frist for seg (KA-U74), og en frist i fristtabellen for
 * prosjektet eller en frist som ikke er registrert, med nummeret og navnet (KA-U79). Skjemaet
 * sender også varselet etter punkt 33.4 alene (U-13, VS-U15) og svaret på byggherrens
 * forespørsel etter punkt 33.6.2 (U-11, VS-U17).
 */

import type { Tidligerevalg } from '#kjerne/kommandoer/kommando.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { fristeneIKravetStrider, fristnoekkel } from '#lib/kjernesak/fristsvar.ts';
import { fristvarslerIDokumenter, sendteFristvarsler } from '#lib/kjernesak/kravene.ts';
import { erEtterBrevet } from '#lib/kjernesak/kontekst.svelte.ts';
import { iDagIOslo } from './dagen.svelte';
import { heleDager } from './fristsvar';
import { definert } from './kommandoer';
import { FORESPORSELEN, FRISTKRAV, KORRIGERING, SKJEMA, VARSELRETTING } from './tekster';
import type { Mangel } from './mangler';
import type { Krav, Foresporselshenvisning } from '#kjerne/typer.ts';
import type { Kravgrunnlag, Utkastpost } from './oppdatertkrav';

export const aarsaksspoersmaalet = {
  spoersmaal: FRISTKRAV.sammeAarsak,
  valg: [
    { verdi: true, tekst: SKJEMA.ja },
    { verdi: false, tekst: SKJEMA.nei },
  ],
  valgfri: true,
  lett: true,
};

export function fristvarslerTilSkjemaet(u: Utledning) {
  const sendte = sendteFristvarsler(u);
  const dokumenter = fristvarslerIDokumenter(u);
  return { sendte, dokumenter, harVarslet: sendte.length > 0 || dokumenter.some((d) => d.valgt) };
}

/** Én frist i kravet, som TE har fylt den ut. */
export interface Fristpostvalg extends Utkastpost {
  /** Fristens `id` i sporet, når den sto i forrige versjon. */
  id: string | null;
  /** Fristen i fristtabellen, `'annen'` for en frist som ikke er registrert, eller `null` før valget. */
  frist: number | 'annen' | null;
  /** Nummeret og navnet kontrakten gir en frist som ikke er registrert (KA-U79). */
  nummer: string;
  navn: string;
  dager: string;
  /** En frist fra forrige versjon som TE trekker (U-10). */
  trukket: boolean;
}

type Dokumentvarsel = Extract<Tidligerevalg, { dokument: string }>;

export interface Fristkravvalg extends Kravgrunnlag {
  /** Kravet med dagene, eller bare varselet etter punkt 33.4 (U-13). */
  hva: 'krav' | 'varsel';
  /**
   * Svaret på forespørselen etter punkt 33.6.2: dagene (a) eller begrunnelsen (b) (U-11), eller
   * `null` før TE har valgt (#3338).
   */
  bokstav: 'a' | 'b' | null;
  /** Ubesvart før valget, null for nei og en liste for ja. */
  svarerPaa?: Foresporselshenvisning[] | null;
  /** Bare endringene fra forrige krav. «true» følger dokumentdatoen, en skrevet dato står fast og «null» velger bort varselet. */
  dokumentvarsler?: Record<string, string | true | null>;
  nyttVarsel?: boolean;
  /** Veiledning i utkastet, uten virkning for brevet (VS-U163 punkt 1). */
  sammeAarsak?: boolean | null;
  sammeAarsakIKravet?: boolean | null;
  frister: Fristpostvalg[];
  /** Fristene slik de sto i brevet TE sist åpnet eller sendte. Sendes ikke. */
  iBrevet?: Fristpostvalg[];
  /** Begrunnelsen, som kjernen krever (`BEGRUNNELSE_MANGLER`). */
  begrunnelse: string;
  /** Begrunnelsen etter punkt 33.6.2 annet ledd b. */
  grunnB: string;
  /** Forbeholdet i kravet (LV-U74, LV-U95). */
  forbehold: string;
}

// Unik også ved siden av nøklene i et utkast som er lagret (#3465).
const nyNoekkel = () => crypto.randomUUID();

export const nyFristpost = (): Fristpostvalg => ({
  noekkel: nyNoekkel(),
  id: null,
  frist: null,
  nummer: '',
  navn: '',
  dager: '',
  trukket: false,
});

/**
 * Valgene fra gjeldende krav, eller én tom frist i det første kravet (U-10).
 */
export const startvalg = (u: Utledning): Fristkravvalg => valgFraKravet(u.spor.frist.gjeldendeKrav);

export function valgFraKravet(krav: Krav | null): Fristkravvalg {
  const felles = {
    bygger: krav?.id ?? null,
    hva: 'krav' as const,
    bokstav: null,
    grunnB: '',
    forbehold: '',
  };
  if (!krav) return { ...felles, frister: [nyFristpost()], begrunnelse: '' };
  return {
    ...felles,
    frister: innholdIFristen(krav).frister.map((f) => ({
      noekkel: nyNoekkel(),
      id: f.id,
      frist: f.frist_id ?? 'annen',
      nummer: f.nummer ?? '',
      navn: f.navn,
      dager: String(f.dager),
      trukket: false,
    })),
    begrunnelse: '',
  };
}

/** Fristen TE har valgt. Uten fristtabell velger skjemaet `annen` for en tom frist. */
export const valgtFrist = (p: Fristpostvalg) => ({
  frist: p.frist === 'annen' && !p.nummer && !p.navn ? null : p.frist,
  nummer: p.nummer,
  navn: p.navn,
});

/** Det TE fyller ut i kravet. */
const utfyllingen = (v: Fristkravvalg) =>
  JSON.stringify([
    v.frister.map((p) => [p.id, valgtFrist(p), p.dager, p.trukket]),
    v.dokumentvarsler,
    v.nyttVarsel,
    v.bokstav,
    v.svarerPaa === undefined ? 'ubesvart' : v.svarerPaa,
    v.begrunnelse,
    v.grunnB,
    v.forbehold,
  ]);

/** Utkastet til kravet når varselet alene er sendt eller forkastet (#3223). */
export const kravetEtterVarselet = (v: Fristkravvalg, u: Utledning): Fristkravvalg | null =>
  utfyllingen(v) === utfyllingen(startvalg(u)) ? null : { ...v, hva: 'krav', sammeAarsak: null };

/** Fristene som står i kravet, uten dem TE trekker. */
export const fristene = (v: Fristkravvalg) => v.frister.filter((p) => !p.trukket);

/** Fristen i kommandoen: en frist i fristtabellen med ID-en, ellers nummeret og navnet. */
const fristen = (p: Fristpostvalg): Record<string, unknown> =>
  definert({
    id: p.id ?? undefined,
    ...(typeof p.frist === 'number'
      ? { frist_id: p.frist }
      : { nummer: p.nummer.trim() || undefined, navn: p.navn.trim() }),
    dager: heleDager(p.dager),
  });

/**
 * Kommandoen TE sender: varselet etter punkt 33.4 (VS-U15), begrunnelsen etter punkt 33.6.2 annet ledd b (VS-U17), eller kravet. Kjernen tar
 * med sendte varsler og lar kravet selv varsle uten annen kilde (VS-U163 punkt 2).
 */
export function fristkravet(
  v: Fristkravvalg,
  dokumenter: readonly Dokumentvarsel[] = []
): Record<string, unknown> {
  if (v.hva === 'varsel') return { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
  if (v.svarerPaa && v.bokstav === 'b')
    return { type: 'foresporselssvar', svarer_paa: v.svarerPaa, utdypning: v.grunnB };
  const viserTil = v.nyttVarsel ? [...dokumenter, { kravet: true }] : dokumenter;
  const trekker = v.frister.filter((p) => p.trukket && p.id).map((p) => p.id!);
  return definert({
    type: 'krav',
    spor: 'frist',
    innhold: definert({
      frister: fristene(v).map(fristen),
      svarer_paa: v.svarerPaa?.length && v.bokstav === 'a' ? v.svarerPaa : undefined,
      viser_til: viserTil.length ? viserTil : undefined,
      trekker: trekker.length ? trekker : undefined,
    }),
    utdypning: v.begrunnelse,
    forbehold: v.forbehold.trim() || undefined,
  });
}

/**
 * Det som mangler, med feltet det gjelder (`<prefiks>-<felt>`). Kjernen avviser det samme. `strid`
 * er kjernens avvisning av fristene mot de tidligere kravversjonene (`fristeneIKravetStrider`).
 */
export function manglerIFristkravet(
  v: Fristkravvalg,
  prefiks: string,
  navnet: (p: Fristpostvalg) => string,
  foresporsel: 'velg' | 'endret' | null = null,
  strid: ReturnType<typeof fristeneIKravetStrider> = null,
  dokumenter: readonly Dokumentvarsel[] = []
): Mangel[] {
  const ut: Mangel[] = [];
  const legg = (felt: string, tekst: string, ved?: string, post?: string) =>
    ut.push({
      felt: `${prefiks}-${felt}`,
      tekst,
      ...(ved ? { ved } : {}),
      post: post ?? null,
    });
  if (v.hva === 'varsel') return ut;
  if (foresporsel === 'endret' || (foresporsel && v.svarerPaa === undefined)) {
    legg('svarer', foresporsel === 'endret' ? FORESPORSELEN.endret : FRISTKRAV.manglerSvar);
    return ut;
  }
  if (v.svarerPaa && !v.svarerPaa.length) legg('foresporsler', FORESPORSELEN.manglerValg);
  if (v.svarerPaa && v.bokstav === null) {
    legg('bokstav', FRISTKRAV.manglerKanBeregne);
    return ut;
  }
  if (v.svarerPaa && v.bokstav === 'b') {
    if (!v.grunnB.trim()) legg('grunn-b', FRISTKRAV.manglerGrunnB);
    return ut;
  }
  const med = fristene(v);
  if (!med.length) legg('legg-til', FRISTKRAV.ingenFristerMangler);
  // VS-U88 punkt 12: kjernen avgjør hva som er samme frist (`fristnoekkel`). Markeringen står i
  // den siste av radene, og i raden som er lik en frist TE trekker.
  const noekkelen = (p: Fristpostvalg) => fristnoekkel(fristen(p));
  const staarAllerede = (p: Fristpostvalg) =>
    v.frister.some(
      (q, i) => q !== p && (q.trukket || i < v.frister.indexOf(p)) && noekkelen(q) === noekkelen(p)
    );
  for (const p of med) {
    const f = (felt: string, tekst: string) =>
      legg(`${felt}-${p.noekkel}`, `${navnet(p)}: ${tekst}`, tekst, p.noekkel);
    if (p.frist === null) f('frist', FRISTKRAV.manglerFrist);
    else if (typeof p.frist === 'number' && v.frister.some((q) => q !== p && q.frist === p.frist))
      f('frist', FRISTKRAV.toGanger);
    if (p.frist === 'annen') {
      if (!p.navn.trim()) f('navn', FRISTKRAV.manglerNavn);
      else if (staarAllerede(p)) f('navn', FRISTKRAV.sammeNavn);
    }
    const d = heleDager(p.dager);
    if (d === undefined) f('dager', FRISTKRAV.manglerDager);
    else if (d === 0) f('dager', FRISTKRAV.nullDager);
    // KA-U79, #2763 4b: fristen har stått i en annen rad i kravet før (`fristeneIKravetStrider`).
    const feltet = p.frist === 'annen' ? 'navn' : 'frist';
    const merket = ut.some((m) => m.felt === `${prefiks}-${feltet}-${p.noekkel}`);
    if (strid?.toGanger === med.indexOf(p) && !merket) f(feltet, FRISTKRAV.harStaattFoer);
  }
  // #2763 4b: en avvisning som ikke gjelder én rad, står ved fristene med grunnen fra kjernen, når
  // skjemaet ikke alt har markert en frist.
  if (strid?.toGanger === null && !ut.length)
    legg('legg-til', FRISTKRAV.fristeneStrider(strid.grunn));
  for (const { varsel, dato } of dokumenter) {
    if (!dato) legg(`varseldato-${varsel}`, VARSELRETTING.skrivDatoen);
    else if (erEtterBrevet(dato, iDagIOslo())) legg(`varseldato-${varsel}`, KORRIGERING.etterIdag);
  }
  if (!v.begrunnelse.trim()) legg('begrunnelse', FRISTKRAV.manglerBegrunnelse);
  return ut;
}
