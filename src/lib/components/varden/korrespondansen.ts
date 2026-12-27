/**
 * Dokumentet partene legger til i saken (OV-U150 punkt 2): feltene den felles komponenten
 * `Korrespondansen.svelte` samler (typen, datoen, sendemåten for et brev, filen og beskrivelsen), og
 * punktene med det hver part har sagt i det.
 */
import {
  VARSELSPOR,
  type HenvisningTilHendelse,
  type Korrespondansetype,
  type Part,
  type Punktart,
  type Sendemaate,
  type Spor,
  type Varselhjemmel,
} from '#kjerne/typer.ts';
import type { DokumentISaken } from '#kjerne/utledning/typer.ts';
import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import { vedleggskart, type Kjernevedlegg } from './nysak';
import { avsendereI } from './avsendere';
import { dagenSendt, erRettet, type Brevet } from './lesing';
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
 * av den, så de to stemmer (punkt 2 i #2088).
 */
export const korrespondansenoekkel = (navn: string, felt: Korrespondansefelt) => `${navn}-${felt}`;

export const tomKorrespondanse = (): Korrespondansevalg => ({
  type: null,
  sendemaate: null,
  dato: '',
  vedlegg: [],
  beskrivelse: '',
});

/** Det som mangler, felt for felt, med meldingen ved feltet. */
export function korrespondansemangler(
  v: Korrespondansevalg,
  hva: Korrespondansehva = 'varsel'
): Partial<Record<Korrespondansefelt, string>> {
  const m = KORRESPONDANSEN.mangler(hva);
  return {
    ...(v.type === null ? { type: m.type } : {}),
    ...(v.type === 'brev' && v.sendemaate === null ? { sendemaate: m.sendemaate } : {}),
    ...(!v.dato ? { dato: m.dato } : {}),
    ...(!v.vedlegg.length ? { dokument: m.dokument } : {}),
    ...(!v.beskrivelse.trim() ? { beskrivelse: m.beskrivelse } : {}),
  };
}

/** Det som mangler (`korrespondansemangler`), med nøkkelen for feltet hos kalleren. */
export const korrespondansefeilene = (
  v: Korrespondansevalg,
  navn: string,
  hva?: Korrespondansehva
): [string, string][] => {
  const mangler = korrespondansemangler(v, hva);
  return KORRESPONDANSEFELTENE.flatMap((felt) => {
    const tekst = mangler[felt];
    return tekst === undefined ? [] : [[korrespondansenoekkel(navn, felt), tekst]];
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

/**
 * OV-U131: dokumentene motparten har lagt til, som ikke er rettet, og der en av avsenderne har sagt
 * noe. Parten kan oppgi at ett av dem er samme korrespondanse. Kjernen avviser en annen (`sammeKorrespondansen`).
 */
export const motpartensKorrespondanse = (
  brev: readonly Brevet[],
  part: Part | null,
  avsendere: readonly Part[]
): Brevet[] =>
  part === null
    ? []
    : brev.filter(
        (b) =>
          b.sendt !== null &&
          b.lagtTilAv !== part &&
          !erRettet(b) &&
          avsendereI(b).some((p) => avsendere.includes(p))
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

/** Det et punkt gjelder: et av sporene, eller hele saken. */
export type Punktspor = Spor | 'saken';

/** Ett punkt i skjemaet: én ting en part har sagt i dokumentet (OV-U150 punkt 2). */
export interface Punktvalg {
  /** Skiller punktene i skjemaet. */
  noekkel: number;
  /** Punktet i dokumentet som rettes. Det beholder ID-en (`Punktutkast`). */
  id?: string;
  /** Parten som har sagt det, uten forhåndsvalg (U-2 i BF-49). */
  avsender: Part | null;
  art: Punktart | null;
  /** Sporet for alt annet enn et varsel, der bestemmelsen gir sporet. */
  spor: Punktspor;
  /** Bare for et varsel. */
  hjemmel: Varselhjemmel | null;
  svarerPaa: HenvisningTilHendelse | null;
  /** Fra dokumentet som rettes. Skjemaet spør ikke om det. */
  gjelder?: string;
}

/** Det parten har fylt ut i skjemaet for et dokument (OV-U150 punkt 2). */
export interface Lagttilvalg {
  korrespondanse: Korrespondansevalg;
  punkter: Punktvalg[];
}

/** Et nytt punkt. Sporet er det skjemaet er åpnet fra. */
export const nyttPunkt = (spor: Punktspor, foer: readonly Punktvalg[] = []): Punktvalg => ({
  noekkel: Math.max(0, ...foer.map((p) => p.noekkel)) + 1,
  avsender: null,
  art: null,
  spor,
  hjemmel: null,
  svarerPaa: null,
});

export const tomtLagtTil = (spor: Spor): Lagttilvalg => ({
  korrespondanse: tomKorrespondanse(),
  punkter: [nyttPunkt(spor)],
});

/** Skjemaet utfylt fra dokumentet `d`, som det legges til på nytt i stedet for (OV-U17). */
export const utfyltFra = (d: DokumentISaken, samme: string | undefined): Lagttilvalg => ({
  korrespondanse: {
    type: d.korrespondansetype,
    sendemaate: d.sendemaate,
    dato: d.sendt,
    // Filene er alt i saken. Størrelsen er ikke lagret med dem.
    vedlegg: d.dokumentasjon.map((v) => ({ ...v, stoerrelse: 0 })),
    beskrivelse: d.beskrivelse,
    retter: d.id,
    ...(samme ? { samme } : {}),
  },
  punkter: d.innhold.map((p, i) => ({
    noekkel: i + 1,
    id: p.id,
    avsender: p.avsender,
    art: p.art,
    spor: p.spor ?? (p.hjemmel ? VARSELSPOR[p.hjemmel] : 'saken'),
    hjemmel: p.hjemmel ?? null,
    svarerPaa: p.svarer_paa ?? null,
    ...(p.gjelder ? { gjelder: p.gjelder } : {}),
  })),
});

export type Punktfelt = 'avsender' | 'art' | 'hjemmel';
/** Nøkkelen for et felt i punktet `noekkel`. ID-en for feltet og nøkkelen for feilen bygges av den. */
export const punktfeltet = (felt: Punktfelt | 'spor' | 'svarer-paa' | 'tittel', noekkel: number) =>
  `${felt}-${noekkel}`;

/** Det som mangler i skjemaet, med nøkkelen for feltet og meldingen, i rekkefølgen feltene står. */
export function lagttilmangler(v: Lagttilvalg): [string, string][] {
  const mangler = korrespondansemangler(v.korrespondanse, 'korrespondanse');
  const flere = v.punkter.length > 1;
  const punktene = v.punkter.flatMap((p, i): [string, string][] => {
    const M = LEGG_TIL.punktMangler;
    const om = (tekst: string) => (flere ? LEGG_TIL.iPunktet(i + 1, tekst) : tekst);
    return [
      ...(p.avsender === null
        ? [[punktfeltet('avsender', p.noekkel), om(M.avsender)] satisfies [string, string]]
        : []),
      ...(p.art === null
        ? [[punktfeltet('art', p.noekkel), om(M.art)] satisfies [string, string]]
        : []),
      ...(p.art === 'varsel' && p.hjemmel === null
        ? [[punktfeltet('hjemmel', p.noekkel), om(M.hjemmel)] satisfies [string, string]]
        : []),
    ];
  });
  const felt = (f: Korrespondansefelt): [string, string][] => (mangler[f] ? [[f, mangler[f]]] : []);
  return [
    ...KORRESPONDANSEFELTENE.filter((f) => f !== 'beskrivelse').flatMap(felt),
    ...punktene,
    ...felt('beskrivelse'),
  ];
}

/** Punktet i kommandoen. Bestemmelsen følger bare et varsel, og gir sporet (VS-U146 punkt 8). */
function punktutkastet(p: Punktvalg) {
  return {
    ...(p.id ? { id: p.id } : {}),
    avsender: p.avsender!,
    art: p.art!,
    ...(p.art === 'varsel'
      ? { hjemmel: p.hjemmel!, spor: VARSELSPOR[p.hjemmel!] }
      : p.spor === 'saken'
        ? {}
        : { spor: p.spor }),
    ...(p.gjelder ? { gjelder: p.gjelder } : {}),
    ...(p.svarerPaa ? { svarer_paa: p.svarerPaa } : {}),
  };
}

/** Kommandoen som legger dokumentet til (OV-U150 punkt 2), når ingenting mangler (`lagttilmangler`). */
export const dokumentkommandoen = (v: Lagttilvalg) => ({
  type: 'registrert_brev' as const,
  innhold: v.punkter.map(punktutkastet),
  ...registreringen(v.korrespondanse),
});

/** Henvisningen til brevet eller dokumentet, med datoen kjernen har for det. */
export const henvisningen = (b: Brevet): HenvisningTilHendelse => ({
  hendelse: b.id,
  dato: dagenSendt(b),
});

/**
 * Det et punkt fra `avsender` kan svare på: brevene og dokumentene tråden viser, der den andre parten har
 * sagt noe. Henvisningen punktet alt har, står også når dokumentet den gjelder, er rettet.
 */
export const kanBesvares = (
  brev: readonly Brevet[],
  avsender: Part | null,
  { retter, valgt }: { retter?: string; valgt: HenvisningTilHendelse | null }
): Brevet[] =>
  brev.filter(
    (b) =>
      b.id === valgt?.hendelse ||
      (b.id !== retter &&
        !erRettet(b) &&
        b.vistI === null &&
        avsender !== null &&
        avsendereI(b).some((p) => p !== avsender))
  );
