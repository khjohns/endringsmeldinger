/**
 * Korrespondansen sendt utenfor løsningen, slik den felles komponenten `Korrespondansen.svelte`
 * samler den: typen, datoen det ble sendt, sendemåten for et brev (U-1 i BF-49), dokumentet og beskrivelsen
 * (OV-U79, VS-U34, A1 i #2056). Varselet i skjemaet for ny sak, fristkravet og vederlagskravet, og
 * kravet, svaret og aksepten som legges til (OV-U98), bruker det.
 */
import type { Korrespondansetype, Part, Sendemaate, Spor } from '#kjerne/typer.ts';
import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import { vedleggskart, type Kjernevedlegg } from './nysak';
import type { Brevet } from './lesing';
import { KORRESPONDANSEN, LEGG_TIL, type Korrespondansehva } from './tekster';

export interface Korrespondansevalg {
  type: Korrespondansetype | null;
  /** Bare for et brev (OV-U79). */
  sendemaate: Sendemaate | null;
  dato: string;
  vedlegg: Kjernevedlegg[];
  beskrivelse: string;
  /**
   * Dokumentasjonen fra samme side som korrespondansen legges til på nytt i stedet for (D-13 og
   * U-12 i BF-49, MM-U59 punkt 9).
   */
  retter?: string;
  /** OV-U130, OV-U131: motpartens registrering av samme korrespondanse. */
  samme?: string;
}

export type Korrespondansefelt = keyof ReturnType<typeof KORRESPONDANSEN.mangler>;

/** Feltene i komponenten, i rekkefølgen den viser dem. */
export const KORRESPONDANSEFELTENE = [
  'type',
  'dato',
  'sendemaate',
  'dokument',
  'beskrivelse',
] as const satisfies readonly Korrespondansefelt[];

/**
 * Nøkkelen for et felt i komponenten hos kalleren. ID-en for feltet og nøkkelen for feilen bygges
 * av den, så de to stemmer (punkt 2 i #2088). `post` skiller komponenten i hver post.
 */
export const korrespondansenoekkel = (navn: string, felt: Korrespondansefelt, post?: string) =>
  post === undefined ? `${navn}-${felt}` : `${navn}-${felt}-${post}`;

export const tomKorrespondanse = (): Korrespondansevalg => ({
  type: null,
  sendemaate: null,
  dato: '',
  vedlegg: [],
  beskrivelse: '',
});

export const erTomKorrespondanse = (v: Korrespondansevalg) =>
  v.type === null && v.sendemaate === null && !v.dato && !v.vedlegg.length && !v.beskrivelse.trim();

/** Det parten har fylt ut, eller `null` når feltene er tomme. */
export const skrevet = (v: Korrespondansevalg | null | undefined) =>
  v && !erTomKorrespondanse(v) ? v : null;

/**
 * Det som mangler, felt for felt, med meldingen ved feltet. `dokument: false` når dokumentet
 * ikke kan legges ved ennå (skjemaet for ny sak, #1488).
 */
export function korrespondansemangler(
  v: Korrespondansevalg,
  { dokument = true, hva = 'varsel' }: { dokument?: boolean; hva?: Korrespondansehva } = {}
): Partial<Record<Korrespondansefelt, string>> {
  const m = KORRESPONDANSEN.mangler(hva);
  return {
    ...(v.type === null ? { type: m.type } : {}),
    ...(v.type === 'brev' && v.sendemaate === null ? { sendemaate: m.sendemaate } : {}),
    ...(!v.dato ? { dato: m.dato } : {}),
    ...(dokument && !v.vedlegg.length ? { dokument: m.dokument } : {}),
    ...(!v.beskrivelse.trim() ? { beskrivelse: m.beskrivelse } : {}),
  };
}

/** Det som mangler (`korrespondansemangler`), med nøkkelen for feltet hos kalleren. */
export const korrespondansefeilene = (
  v: Korrespondansevalg,
  navn: string,
  { post, ...valg }: Parameters<typeof korrespondansemangler>[1] & { post?: string } = {}
): [string, string][] => {
  const mangler = korrespondansemangler(v, valg);
  return KORRESPONDANSEFELTENE.flatMap((felt) => {
    const tekst = mangler[felt];
    return tekst === undefined ? [] : [[korrespondansenoekkel(navn, felt, post), tekst]];
  });
};

/**
 * Feltene kommandoen bærer for korrespondansen (OV-U79, LV-U45). Sendemåten følger bare et brev,
 * så et valg fra før typen ble endret, ikke sendes. Kjernen avviser det som mangler; skjemaet
 * sier fra ved feltet først.
 */
export function registreringen(v: Korrespondansevalg) {
  const beskrivelse = v.beskrivelse.trim();
  return {
    sendt: v.dato,
    ...(v.type ? { korrespondansetype: v.type } : {}),
    ...(v.type === 'brev' && v.sendemaate ? { sendemaate: v.sendemaate } : {}),
    ...(beskrivelse ? { beskrivelse } : {}),
    dokumentasjon: v.vedlegg.map((x) => x.vedlegg_id),
    ...(v.retter ? { retter: v.retter } : {}),
    ...(v.samme ? { samme_korrespondanse: v.samme } : {}),
  };
}

/** Registreringen har feltene i `korrespondansemangler`, unntatt beskrivelsen. */
export const kanRegistreres = (r: ReturnType<typeof registreringen>): boolean =>
  !!r.sendt &&
  !!r.korrespondansetype &&
  (r.korrespondansetype !== 'brev' || !!r.sendemaate) &&
  r.dokumentasjon.length > 0;

/**
 * OV-U131: korrespondansen motparten har lagt til fra avsenderen, som ikke er rettet, og som parten
 * kan oppgi er samme korrespondanse. Kjernen avviser en annen (`sammeKorrespondansen`).
 */
export const motpartensKorrespondanse = (
  brev: readonly Brevet[],
  part: Part | null,
  avsender: Part | null
): Brevet[] =>
  part === null
    ? []
    : brev.filter(
        (b) =>
          b.sendt !== null &&
          b.lagtTilAv !== part &&
          b.rettetAv === null &&
          b.avsender === (avsender ?? part)
      );

/**
 * Sender kommandoen uten brevtekst. `null` når serveren lagret den, ellers det som hindret, fra kjernen
 * eller serveren.
 */
export async function leggTilISaken(
  kjernesak: Kjernesakkontekst,
  kommando: Record<string, unknown>,
  vedlegg: ReturnType<typeof vedleggskart> | undefined,
  annet: string
): Promise<string | null> {
  return (await kjernesak.send(kommando, undefined, vedlegg)) ? null : (kjernesak.feil ?? annet);
}

/** Det parten har fylt ut i skjemaet for et dokument (OV-U79, OV-U150 punkt 2). */
export interface Lagttilvalg {
  korrespondanse: Korrespondansevalg;
  /** Parten som har sagt det som står i dokumentet, uten forhåndsvalg (U-2 i BF-49). */
  avsender: Part | null;
  /** Sporene dokumentet gjelder. Tom gjelder saken (OV-U79). */
  spor: Spor[];
}

export const tomtLagtTil = (spor: Spor): Lagttilvalg => ({
  korrespondanse: tomKorrespondanse(),
  avsender: null,
  spor: [spor],
});

/** Det som mangler i skjemaet, felt for felt, med meldingen ved feltet. */
export function lagttilmangler(
  v: Lagttilvalg
): Partial<Record<Korrespondansefelt | 'avsender', string>> {
  return {
    ...korrespondansemangler(v.korrespondanse, { hva: 'korrespondanse' }),
    ...(v.avsender === null ? { avsender: LEGG_TIL.avsenderMangler } : {}),
  };
}

/**
 * Dokumentet i kommandoen (OV-U150 punkt 2), med ett punkt for hvert spor det gjelder, eller ett for saken.
 * Skjemaet spør ikke hva avsenderen har sagt, så arten er `annet`.
 */
export function dokumentasjonen(v: Lagttilvalg, avsender: Part) {
  const punkt = { avsender, art: 'annet' as const };
  return {
    type: 'registrert_brev' as const,
    innhold: v.spor.length ? v.spor.map((spor) => ({ ...punkt, spor })) : [punkt],
    ...registreringen(v.korrespondanse),
  };
}
