/**
 * TEs krav om fristforlengelse i Varden (BF-20), i kjernens format: én rad per frist i
 * kontrakten, med dagene for hver frist for seg (KA-U74), og en frist i fristtabellen for
 * prosjektet eller en frist som ikke er registrert, med nummeret og navnet (KA-U79). Skjemaet
 * sender også varselet etter punkt 33.4 alene (U-13, VS-U15, VS-U16) og svaret på byggherrens
 * forespørsel etter punkt 33.6.2 (U-11, VS-U17).
 */

import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { utgangspunktet, type Eldrekrav } from '#lib/kjernesak/eldrekrav.ts';
import { fristeneIKravetStrider, fristnoekkel } from '#lib/kjernesak/fristsvar.ts';
import { heleDager } from './fristsvar';
import { definert } from './kommandoer';
import {
  skrevet,
  korrespondansefeilene,
  registreringen,
  tomKorrespondanse,
  type Korrespondansevalg,
} from './korrespondansen';
import { vedleggskart } from './nysak';
import { FRISTKRAV } from './tekster';
import type { Mangel } from './mangler';
import type { Krav } from '#kjerne/typer.ts';
import type { Kravgrunnlag, Utkastpost } from './oppdatertkrav';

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

export interface Fristkravvalg extends Kravgrunnlag {
  /** Kravet med dagene, eller bare varselet etter punkt 33.4 (U-13). */
  hva: 'krav' | 'varsel';
  /** Varselet gitt før, utenfor løsningen (U-6), eller `null` når brevet er varselet. */
  utenfor: Korrespondansevalg | null;
  /** `utenfor` i utkastet til kravet, mens skjemaet har varselet alene (#3223). */
  utenforIKravet?: Korrespondansevalg | null;
  /** Det TE fylte ut om varselet gitt før, når valget er angret (U-8 i BF-51). Sendes ikke. */
  utenforBeholdt?: Korrespondansevalg | null;
  /**
   * Svaret på forespørselen etter punkt 33.6.2: dagene (a) eller begrunnelsen (b) (U-11), eller
   * `null` før TE har valgt (#3338).
   */
  bokstav: 'a' | 'b' | null;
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
 * Valgene fra gjeldende krav, eller én tom frist i det første kravet (U-10). Et krav sendt før det
 * siste i sporet tar utgangspunkt i den siste kravversjonen det prøves mot (OV-U118).
 */
export const startvalg = (u: Utledning, eldre: Eldrekrav | null = null): Fristkravvalg =>
  valgFraKravet(utgangspunktet(u, 'frist', eldre));

export function valgFraKravet(krav: Krav | null): Fristkravvalg {
  const felles = {
    bygger: krav?.id ?? null,
    hva: 'krav' as const,
    utenfor: null,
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
    v.bokstav,
    v.begrunnelse,
    v.grunnB,
    v.forbehold,
  ]);

/**
 * Utkastet med varselet alene i skjemaet. `registrer` gir feltene for et varsel sendt utenfor
 * løsningen, og en registrering som er påbegynt, står også uten. Det kravet har om et varsel gitt
 * før, tas vare på.
 */
export const tilVarselet = (v: Fristkravvalg, registrer: boolean): Fristkravvalg => ({
  ...v,
  hva: 'varsel',
  utenforIKravet: skrevet(
    v.hva === 'krav'
      ? v.utenfor && { ...v.utenfor, vedlegg: [...v.utenfor.vedlegg] }
      : v.utenforIKravet
  ),
  utenfor: registrer
    ? (v.utenfor ?? tomKorrespondanse())
    : v.hva === 'varsel'
      ? skrevet(v.utenfor)
      : null,
});

/**
 * Utkastet med kravet i skjemaet, med varselet gitt før. En registrering TE ikke har fylt ut,
 * blir ikke et varsel gitt før i kravet.
 */
export const tilKravet = (v: Fristkravvalg): Fristkravvalg => ({
  ...v,
  hva: 'krav',
  utenfor: skrevet(v.utenfor) ?? skrevet(v.utenforIKravet),
  utenforIKravet: undefined,
});

/** Utkastet til kravet når varselet alene er sendt, registrert eller forkastet (#3223). */
export function kravetEtterVarselet(
  v: Fristkravvalg,
  u: Utledning,
  utenfor: Korrespondansevalg | null = null
): Fristkravvalg | null {
  if (!utenfor && !skrevet(v.utenforBeholdt) && utfyllingen(v) === utfyllingen(startvalg(u)))
    return null;
  return { ...v, hva: 'krav', utenfor, utenforIKravet: undefined };
}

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
 * Kommandoen TE sender: varselet etter punkt 33.4 fra løsningen eller registrert (VS-U15,
 * VS-U16), begrunnelsen etter punkt 33.6.2 annet ledd b (VS-U17), eller kravet. Kravet er
 * varselet når saken ikke har et (`varselVedKravet` i kjernen), og et krav mens forespørselen er
 * ubesvart, svarer på den (`kommandoer/skriving.ts`). Kjernen avviser det den ikke godtar.
 */
export function fristkravet(
  v: Fristkravvalg,
  foresporsel: string | null = null
): Record<string, unknown> {
  if (v.hva === 'varsel')
    return v.utenfor
      ? { type: 'varsel', varsler: [{ hjemmel: '33.4' }], ...registreringen(v.utenfor) }
      : { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
  if (foresporsel && v.bokstav === 'b')
    return { type: 'foresporselssvar', gjelder: foresporsel, utdypning: v.grunnB };
  const trekker = v.frister.filter((p) => p.trukket && p.id).map((p) => p.id!);
  return definert({
    type: 'krav',
    spor: 'frist',
    innhold: definert({
      frister: fristene(v).map(fristen),
      trekker: trekker.length ? trekker : undefined,
    }),
    // VS-U34, C1 i #2056: kjernen skriver varselet som et eget brev med typen før kravet.
    varsel: v.utenfor ? registreringen(v.utenfor) : undefined,
    utdypning: v.begrunnelse,
    forbehold: v.forbehold.trim() || undefined,
  });
}

/** Vedleggene kommandoen viser til, så kjernen kan lage brevet før sendingen (OV-U5). */
export const vedleggIFristkravet = (v: Fristkravvalg) => vedleggskart(v.utenfor?.vedlegg ?? []);

/**
 * Det som mangler, med feltet det gjelder (`<prefiks>-<felt>`). Kjernen avviser det samme. `strid`
 * er kjernens avvisning av fristene mot de tidligere kravversjonene (`fristeneIKravetStrider`).
 */
export function manglerIFristkravet(
  v: Fristkravvalg,
  prefiks: string,
  navnet: (p: Fristpostvalg) => string,
  foresporsel: string | null = null,
  strid: ReturnType<typeof fristeneIKravetStrider> = null
): Mangel[] {
  const ut: Mangel[] = [];
  const legg = (felt: string, tekst: string, ved?: string, post?: string) =>
    ut.push({
      felt: `${prefiks}-${felt}`,
      tekst,
      ...(ved ? { ved } : {}),
      post: post ?? null,
    });
  // I skjemaets rekkefølge: fristene, varselet og begrunnelsen, og i svaret etter bokstav b
  // varselet før grunnen (U-6 i BF-20).
  const varselet = () => {
    if (v.utenfor)
      for (const [felt, tekst] of korrespondansefeilene(v.utenfor, 'utenfor')) legg(felt, tekst);
  };
  if (v.hva === 'varsel') {
    varselet();
    return ut;
  }
  if (foresporsel && v.bokstav === null) {
    legg('bokstav', FRISTKRAV.manglerKanBeregne);
    return ut;
  }
  if (foresporsel && v.bokstav === 'b') {
    varselet();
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
  varselet();
  if (!v.begrunnelse.trim()) legg('begrunnelse', FRISTKRAV.manglerBegrunnelse);
  return ut;
}
