/**
 * PDF-en av brevet (L-1c1, #371 del 2): brevets frosne tekst og tabell satt på A4-sider
 * i brevskriften til avsenderen (`BREVSKRIFT`), og teksten lest ut igjen av PDF-en, så
 * leveringen kan kontrollere at den gjengir den frosne brevteksten tro (LV-U2, merknaden
 * 12.10 i #371).
 *
 * Skriftene er bygd inn som delmengde med Identity-H (oppdragsgiver 18.10, #764 og #799).
 * Et tegn brevskriften ikke setter, settes med Noto Sans og deretter Noto Sans Math
 * (arbeidsvalget i #799). Lisensene står ved skriftene i `skrift/`.
 *
 * Lesingen følger sidetreet og leser tekstoperatorene i sideinnholdet, slik en leser
 * viser dem, og gjør glyfene om til tekst med `ToUnicode` for skriften i `Tf`. Løp med
 * samme `Tm`-høyde er én linje inntil merket for høyre referansefelt. Lesingen kjenner
 * formen `skrivBrevPdf` lager.
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import fontkit from '@pdf-lib/fontkit';
import {
  beginMarkedContent,
  degrees,
  drawSvgPath,
  endMarkedContent,
  PDFArray,
  PDFDict,
  PDFDocument,
  type PDFFont,
  PDFName,
  PDFOperator,
  PDFStream,
  PDFOperatorNames,
  type PDFPage,
  rgb,
} from 'pdf-lib';
import type { Gjengivelsesdel } from '../kjerne/frosset/brevtekst.ts';
import { deleneIBlanketten, tabelltekst } from '../kjerne/format/blanketten.ts';
import {
  type Blankettdel,
  type Blanketthode,
  blanketthodelinjene,
  blankettsluttlinjene,
  bunntekstraden,
  type Lerret,
  tegnBlanketten,
  tegnBunnteksten,
  type Tekststil,
} from './blankettpdf.ts';
import { sha256 } from './sjekksum.ts';

const A4 = [595.28, 841.89] as const;
const MARG = 56;
const DELT = 'Delt';
const HODEFELT = 'Hodefelt';
/** Ledetekstene og opplysningene under hovedlinjen i hodet. */
const DEMPET = rgb(0.4, 0.4, 0.4);
/** Brevteksten har et tegn PDF-en ikke kan sette tro: emoji, eller et usynlig tegn som U+200B. */
export class TegnUtenforSkriften extends Error {}

const MYKT_BINDESTREK = 0xad;

/** Et usynlig tegn som settes med glyfen skriften har for det, og ikke som mellomrom. */
export const settesMedGlyfen = (kode: number): boolean => kode === MYKT_BINDESTREK;

/** Parten som sender brevet. Den avgjør brevskriften (`.interface-design/system.md`, «Typografi»). */
export type Avsender = 'TE' | 'BH';

type Skriftfil = {
  /** Filnavnet, uten mappen. */
  fil: string;
  /** sha256 av fila, for brevprofilen. */
  sum: string;
  /** Skriftprogrammet som bygges inn: TrueType eller OpenType, ikke woff. */
  bytes: Uint8Array;
  /** Om skriften bygges inn som delmengde. */
  delmengde: boolean;
  tegnsett: ReturnType<typeof fontkit.create>;
};

/** Vektene en brevskrift kan ha ved siden av den vanlige. */
type Skriftvekt = 'fet' | 'medium' | 'halvfet';

type Skrift = Skriftfil & {
  /**
   * De andre vektene, som setter de samme kodepunktene med samme deling av glyfer
   * (`brevskrift`). Reserveskriftene har ingen.
   */
  vekter: Partial<Record<Skriftvekt, Skriftfil>>;
  /**
   * Kodepunktene skriften setter i et brev med tegnene `brukte`; resten går videre til neste
   * skrift. Uten `brukte` gjelder svaret et brev med alle tegnene.
   */
  setter: (kode: number, brukte?: ReadonlySet<number>) => boolean;
};

const fraPakken = (fil: string) =>
  pathToFileURL(createRequire(import.meta.url).resolve(`@oslokommune/punkt-assets/dist/${fil}`));

const lokal = (fil: string) => new URL(`./skrift/${fil}`, import.meta.url);

/**
 * Skriftene et brev kan settes i, med størrelsen i forhåndsvisningen i `Brev.svelte`
 * (`.interface-design/system.md`, «Typografi»), og den fete varianten til avsenderen og
 * mottakeren i hodet (LV-U102). Medium og halvfet brukes i blanketten (LV-U112). Oslo Sans hentes fra `@oslokommune/punkt-assets`, med fast
 * versjon, og brukes bare i byggherrens brev, på grunn av lisensen (LV-U26). IBM Plex Sans
 * 2.0.0 ligger i `skrift/` med lisensen, ikke som pakke, fordi pakken sender telemetri til IBM
 * ved installasjonen (LV-U101). Plex står
 * 5 % større enn Oslo Sans, så de ser like store ut. Source Serif 4 brukes bare for brev
 * frosset med den (LV-U58).
 *
 * Oslo Sans bygges inn hel, fra woff: delmengden fontkit lager av en CFF-skrift, kan ikke
 * leses av poppler, og woff2 bygges inn som den er (#1670). `fsType` 8 tillater innbygging.
 */
const SKRIFTER = {
  osloSans: {
    fil: () => fraPakken('fonts/OsloSans-Regular.woff'),
    fet: () => fraPakken('fonts/OsloSans-Bold.woff'),
    stoerrelse: 11,
    delmengde: false,
  },
  plexSans: {
    fil: () => lokal('IBMPlexSans-Regular.woff'),
    fet: () => lokal('IBMPlexSans-Bold.woff'),
    medium: () => lokal('IBMPlexSans-Medium.woff'),
    halvfet: () => lokal('IBMPlexSans-SemiBold.woff'),
    stoerrelse: 11.5,
    delmengde: true,
  },
  sourceSerif4: { fil: () => lokal('SourceSerif4-Regular.ttf'), stoerrelse: 12, delmengde: true },
} satisfies Record<
  string,
  { fil: () => URL; stoerrelse: number; delmengde: boolean } & Partial<
    Record<Skriftvekt, () => URL>
  >
>;

/** Navnet på en skrift i `SKRIFTER`. */
export type Skriftnavn = keyof typeof SKRIFTER;

/**
 * Hele brevet, også hodet, står i avsenderens skrift: Oslo Sans for byggherren (LV-U26) og
 * IBM Plex Sans for totalentreprenøren (LV-U101). Hodet følger brevets skrift (LV-U59).
 */
const BREVSKRIFT: Record<Avsender, Skriftnavn> = { BH: 'osloSans', TE: 'plexSans' };

/**
 * Skriftene et brev fra avsenderen kan være frosset med, den gjeldende først. Et brev frosset
 * med en tidligere skrift settes med den (LV-U26).
 */
const FROSNE_SKRIFTER: Record<Avsender, readonly Skriftnavn[]> = {
  BH: ['osloSans'],
  TE: ['plexSans', 'sourceSerif4'],
};

const LINJEHOEYDE = 1.6;
/** Avsenderens organisasjon øverst, 17 pt i byggherrens brev (LV-U102). */
const NAVN = 17 / 11;
/** Parten under avsenderen og mottakeren, ca. 10 pt (LV-U102). */
const SMAA = 10 / 11;
/** Bunnteksten, ca. 9 pt. */
const FOT = 9 / 11;
/** Linja under referansene og over bunnteksten. */
const STREK = 0.5;
const STREKFARGE = rgb(0.75, 0.75, 0.75);
/** Merket for bunnteksten, som ikke er en del av brevet (ISO 32000-1, 14.8.2.2). */
const ARTEFAKT = 'Artifact';
/** Eieren av logoen, dempet under avsenderen i bunnteksten (LV-U102). */
const LOGOENS_EIER = 'Oslo kommune';

/** Byggherrens brev får Oslo kommunes logo, totalentreprenørens ikke (LV-U25, LV-U26). */
const MED_LOGO: Record<Avsender, boolean> = { BH: true, TE: false };

/** Bredden logoen settes i, omtrent 20 mm, øverst til høyre på første side (LV-U102). */
const LOGOBREDDE = 57;

type Logo = {
  fil: string;
  sum: string;
  breddeISvg: number;
  hoeydeISvg: number;
  stier: string[];
  farge: [number, number, number];
};

let lestLogo: Logo | undefined;

/**
 * Logoen fra `@oslokommune/punkt-assets` (LV-U26), lest fra SVG-en i pakken. Lesingen kjenner
 * bare formen pakken har: stier med `fill-rule="evenodd"` og rektangler, uten transformasjon,
 * i én farge. Alt annet kaster, så en ny versjon av pakken med en annen form stopper
 * oppstarten i stedet for å gi en logo som ser annerledes ut.
 */
function logo(): Logo {
  if (lestLogo) return lestLogo;
  const url = fraPakken('logos/oslologo.svg');
  const bytes = readFileSync(url);
  const svg = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const viewBox = /<svg\b[^>]*\bviewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!viewBox) throw new Error('logoen har ikke en viewBox som begynner i 0 0');
  const stier: string[] = [];
  const farger = new Set<string>();
  for (const [, navn, attr] of svg.matchAll(/<(\w+)\b([^>]*)>/g)) {
    if (navn === 'svg') continue;
    if (/\btransform=/.test(attr)) throw new Error(`logoen har en transformasjon i <${navn}>`);
    const farge = /\bfill="var\(--fg-color, (#[0-9A-Fa-f]{6})\)"/.exec(attr)?.[1];
    if (!farge) throw new Error(`logoen har en fyllfarge i <${navn}> som ikke kan leses`);
    farger.add(farge.toLowerCase());
    const tall = (a: string) => {
      const v = new RegExp(`\\b${a}="([\\d.]+)"`).exec(attr)?.[1];
      if (v === undefined) throw new Error(`logoen mangler ${a} i <${navn}>`);
      return v;
    };
    if (navn === 'path') {
      if (!/\bfill-rule="evenodd"/.test(attr)) throw new Error('logoen har en sti uten evenodd');
      stier.push(/\bd="([^"]+)"/.exec(attr)?.[1] ?? '');
    } else if (navn === 'rect') {
      stier.push(
        `M${tall('x')} ${tall('y')}h${tall('width')}v${tall('height')}h-${tall('width')}Z`
      );
    } else throw new Error(`logoen har elementet <${navn}>, som lesingen ikke kjenner`);
  }
  if (farger.size !== 1 || !stier.length || stier.includes(''))
    throw new Error('logoen er ikke stier i én farge');
  const hex = [...farger][0];
  const kanal = (i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
  return (lestLogo = {
    fil: filnavnI(url),
    sum: sha256(bytes),
    breddeISvg: Number(viewBox[1]),
    hoeydeISvg: Number(viewBox[2]),
    stier,
    farge: [kanal(0), kanal(1), kanal(2)],
  });
}

/** Høyden logoen tar øverst på første side. */
const logohoeyde = () => (LOGOBREDDE * logo().hoeydeISvg) / logo().breddeISvg;

/**
 * Logoen øverst til høyre, fylt med evenodd som i SVG-en. Stiene når høyrekanten av
 * `viewBox`, så den synlige høyrekanten står i høyremargen.
 */
function tegnLogo(side: PDFPage): void {
  const { breddeISvg, stier, farge } = logo();
  for (const sti of stier)
    side.pushOperators(
      ...drawSvgPath(sti, {
        x: A4[0] - MARG - LOGOBREDDE,
        y: A4[1] - MARG,
        scale: LOGOBREDDE / breddeISvg,
        color: rgb(...farge),
        borderColor: undefined,
        borderWidth: 0,
      }).map((op) =>
        op.toString() === PDFOperatorNames.FillNonZero
          ? PDFOperator.of(PDFOperatorNames.FillEvenOdd)
          : op
      )
    );
}

/**
 * Reserveskriftene, i rekkefølge, for tegnene brevskriften ikke setter: myk bindestrek,
 * som Oslo Sans mangler og Source Serif 4 deler glyf med bindestrek for, og → ≥ ≤ №.
 * De avgjør alene hvilke tegn brevet kan ha (`tegnsett.ts`), så tabellen i kjernen er den
 * samme for begge avsenderne (#801).
 */
const RESERVEFILER = ['NotoSans-Regular.ttf', 'NotoSansMath-Regular.ttf'] as const;

const filnavnI = (fil: URL) => fil.pathname.split('/').at(-1)!;

/**
 * Skriftprogrammet i en woff-fil (WOFF 1.0): tabellene pakket ut med zlib og satt sammen
 * igjen med tabellkatalogen og summen for hele skriften (`checkSumAdjustment`). Kaster for en
 * fil som ikke har den formen.
 */
export function fraWoff(woff: Uint8Array): Uint8Array {
  const v = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  if (v.getUint32(0) !== 0x774f4646) throw new Error('skriftfila er ikke woff');
  const antall = v.getUint16(12);
  const tabeller = Array.from({ length: antall }, (_, i) => {
    const p = 44 + 20 * i;
    const [fra, lengde, utpakket] = [v.getUint32(p + 4), v.getUint32(p + 8), v.getUint32(p + 12)];
    const pakket = woff.subarray(fra, fra + lengde);
    const data = lengde < utpakket ? new Uint8Array(inflateSync(pakket)) : pakket;
    if (data.length !== utpakket) throw new Error('en tabell i woff-fila har feil lengde');
    return { merke: v.getUint32(p), sjekksum: v.getUint32(p + 16), data };
  });
  const katalog = 12 + 16 * antall;
  const ut = new Uint8Array(
    katalog + tabeller.reduce((sum, t) => sum + Math.ceil(t.data.length / 4) * 4, 0)
  );
  const u = new DataView(ut.buffer);
  const potens = 2 ** Math.floor(Math.log2(antall));
  u.setUint32(0, v.getUint32(4));
  u.setUint16(4, antall);
  u.setUint16(6, potens * 16);
  u.setUint16(8, Math.log2(potens));
  u.setUint16(10, antall * 16 - potens * 16);
  let fra = katalog;
  tabeller.forEach((t, i) => {
    u.setUint32(12 + 16 * i, t.merke);
    u.setUint32(16 + 16 * i, t.sjekksum);
    u.setUint32(20 + 16 * i, fra);
    u.setUint32(24 + 16 * i, t.data.length);
    ut.set(t.data, fra);
    fra += Math.ceil(t.data.length / 4) * 4;
  });
  // Katalogen har nye posisjoner, så summen for hele skriften i `head` regnes på nytt.
  const head = tabeller.findIndex((t) => t.merke === 0x68656164);
  if (head < 0 || tabeller[head].data.length < 54)
    throw new Error('skriftfila har ingen hel head-tabell');
  const justering = u.getUint32(20 + 16 * head) + 8;
  u.setUint32(justering, 0);
  let sum = 0;
  for (let i = 0; i < ut.length; i += 4) sum = (sum + u.getUint32(i)) >>> 0;
  u.setUint32(justering, (0xb1b0afba - sum) >>> 0);
  return ut;
}

const les = (fil: URL, delmengde: boolean) => {
  const filbytes = readFileSync(fil);
  const navn = filnavnI(fil);
  const bytes = navn.endsWith('.woff') ? fraWoff(filbytes) : filbytes;
  return { fil: navn, sum: sha256(filbytes), bytes, delmengde, tegnsett: fontkit.create(bytes) };
};

let lesteReserver: Skrift[] | undefined;
function reserver(): Skrift[] {
  return (lesteReserver ??= RESERVEFILER.map((fil) => {
    const s = les(lokal(fil), true);
    return { ...s, vekter: {}, setter: (kode: number) => s.tegnsett.hasGlyphForCodePoint(kode) };
  }));
}

/**
 * Brevskriften setter et tegn reserveskriftene har, bare når tegnet er det laveste
 * kodepunktet med glyfen blant tegnene brevet bruker. PDF-en gir en delt glyf tilbake som
 * det første tegnet brevet bruker den for (#801), så myk bindestrek med glyfen til
 * bindestrek ville blitt lest som bindestrek. Source Serif 4 deler også glyf mellom
 * U+02BC og apostrofen U+2019, så valget gjøres per brev (#1661). Hardt mellomrom deler
 * glyf med mellomrom og leses tilbake som mellomrom når brevskriften setter det, så for
 * mellomrommene gjelder det laveste kodepunktet i skriften.
 */
function brevskrift(navn: Skriftnavn): Skrift {
  const oppgitt: { fil: () => URL; delmengde: boolean } & Partial<Record<Skriftvekt, () => URL>> =
    SKRIFTER[navn];
  const s = les(oppgitt.fil(), oppgitt.delmengde);
  const vekter: Skrift['vekter'] = {};
  for (const vekt of ['fet', 'medium', 'halvfet'] as const) {
    const fil = oppgitt[vekt];
    if (fil) vekter[vekt] = les(fil(), oppgitt.delmengde);
  }
  const tillatt = skriftenesKodepunkter();
  const glyfene = (skrift: Skriftfil) => {
    const medGlyf = new Map<number, number[]>();
    for (const kode of [...skrift.tegnsett.characterSet].sort((a, b) => a - b)) {
      if (!tillatt.has(kode)) continue;
      const glyf = skrift.tegnsett.glyphForCodePoint(kode).id;
      medGlyf.set(glyf, [...(medGlyf.get(glyf) ?? []), kode]);
    }
    return medGlyf;
  };
  const medGlyf = glyfene(s);
  // Valget av skrift per tegn gjøres med den vanlige varianten, så de andre vektene må sette de
  // samme tegnene og dele glyfer på samme måte; ellers gir lesingen tilbake et annet tegn.
  for (const vekt of Object.values(vekter))
    if (
      !isDeepStrictEqual(
        [...medGlyf.values()].map(String).sort(),
        [...glyfene(vekt).values()].map(String).sort()
      )
    )
      throw new Error(`${vekt.fil} setter ikke de samme tegnene som ${s.fil}`);
  return {
    ...s,
    vekter,
    setter: (kode, brukte) => {
      if (!tillatt.has(kode) || !s.tegnsett.hasGlyphForCodePoint(kode)) return false;
      const alle = medGlyf.get(s.tegnsett.glyphForCodePoint(kode).id)!;
      const perBrev = brukte && !/\s/u.test(String.fromCodePoint(kode));
      return (perBrev ? alle.find((k) => k === kode || brukte.has(k)) : alle[0]) === kode;
    },
  };
}

const lesteSkrifter = new Map<Skriftnavn, Skrift[]>();

/** Brevskriften og reserveskriftene; et tegn settes med den første som setter det. */
function skrifter(navn: Skriftnavn): Skrift[] {
  let s = lesteSkrifter.get(navn);
  if (!s) lesteSkrifter.set(navn, (s = [brevskrift(navn), ...reserver()]));
  return s;
}

let kodepunkter: Set<number> | undefined;

/** Kodepunktene reserveskriftene har, for tabellen i kjernen (`tegnsett.ts`, #801). */
export function skriftenesKodepunkter(): Set<number> {
  return (kodepunkter ??= new Set(reserver().flatMap((s) => s.tegnsett.characterSet)));
}

/**
 * Kodepunktene som deler glyf med et lavere kodepunkt i reserveskriften som setter dem. PDF-en
 * gir glyfen tilbake som det første av dem brevet bruker, så bare det laveste beholdes (#801).
 * Brevskriften setter bare det laveste kodepunktet med en glyf blant tegnene brevet bruker
 * (`brevskrift`); de andre går til reserveskriftene.
 */
export function kodepunkterMedDeltGlyf(): Set<number> {
  const perGlyf = new Map<string, number[]>();
  for (const kode of [...skriftenesKodepunkter()].sort((a, b) => a - b)) {
    const skrift = reserver().findIndex((s) => s.setter(kode));
    const glyf = `${skrift}:${reserver()[skrift].tegnsett.glyphForCodePoint(kode).id}`;
    perGlyf.set(glyf, [...(perGlyf.get(glyf) ?? []), kode]);
  }
  return new Set([...perGlyf.values()].flatMap((k) => k.slice(1)));
}

/**
 * Uten substitusjonene i GSUB: en ligatur som «ﬁ» og en oppdeling i `ccmp` gir glyfer uten
 * `ToUnicode` eller med `ToUnicode` for et annet tegn, så PDF-en ikke gjengir brevet tro (#801).
 */
const UTEN_SUBSTITUSJON = { ccmp: false, liga: false, clig: false, calt: false, rlig: false };

type Delmengde = { glyf: Uint8Array[]; offset: number; _addGlyph(gid: number): number };

/**
 * Delmengden av en TrueType-skrift med hver glyf fylt til partall lengde. fontkit 1.1.1
 * skriver `loca` i delmengden med halverte forskyvninger, men fyller ikke en glyf med odde
 * lengde. Da mister glyfen den siste byten, glyfene etter den får feil start, og poppler
 * tegner dem ikke (#1672). Noto Sans og Noto Sans Math har lang `loca` og mange glyfer med
 * odde lengde. En TrueType-glyf kan ha fyllbytes etter seg. Endringen går gjennom en privat
 * del av fontkit, så delmengden kaster hvis den ikke finnes.
 */
function medPartallsglyfer(font: fontkit.Font) {
  if (!('glyf' in (font as unknown as { directory: { tables: object } }).directory.tables)) return;
  const lag = font.createSubset.bind(font);
  font.createSubset = () => {
    const delmengde = lag() as unknown as Delmengde;
    const leggTil = delmengde._addGlyph?.bind(delmengde);
    if (typeof leggTil !== 'function')
      throw new Error('delmengden fra fontkit har ikke lenger _addGlyph');
    delmengde._addGlyph = (gid) => {
      const ny = leggTil(gid);
      const glyf = delmengde.glyf[ny];
      if (glyf.length % 2) {
        // fontkit skriver bare bufferne fra sin egen Buffer-klasse.
        const fylt = (glyf.constructor as typeof Buffer).alloc(glyf.length + 1);
        fylt.set(glyf);
        delmengde.glyf[ny] = fylt;
        delmengde.offset += 1;
      }
      return ny;
    };
    return delmengde as unknown as ReturnType<typeof lag>;
  };
}

/**
 * fontkit der mykt bindestrek settes med glyfen skriften har for det, og der delmengden av en
 * TrueType-skrift har glyfer med partall lengde.
 */
function medBindestrek(data: Uint8Array) {
  const font = fontkit.create(data);
  medPartallsglyfer(font);
  const motor = (font as unknown as { _layoutEngine: { isDefaultIgnorable(k: number): boolean } })
    ._layoutEngine;
  const usynlig = motor.isDefaultIgnorable.bind(motor);
  motor.isDefaultIgnorable = (k) => !settesMedGlyfen(k) && usynlig(k);
  return font;
}

/**
 * fontkit der mykt bindestrek settes med glyfen skriften har for det, så `ToUnicode` gir
 * U+00AD tilbake (orkestratoren 18.10, #802). fontkit selv setter det som mellomrom.
 * Endringen går gjennom en privat del av fontkit, så `create` kaster hvis den ikke virker.
 * Prøven settes med en egen instans: fontkit husker glyfen med tegnet den først ble satt
 * for, og Source Serif 4 har samme glyf for bindestrek og myk bindestrek (#1658).
 */
const fontkitMedBindestrek: Parameters<PDFDocument['registerFontkit']>[0] = {
  create(data) {
    const proeve = medBindestrek(data);
    if (
      proeve.hasGlyphForCodePoint(MYKT_BINDESTREK) &&
      proeve.layout('\u00ad').glyphs[0]?.codePoints[0] !== MYKT_BINDESTREK
    )
      throw new Error('fontkit setter ikke mykt bindestrek med glyfen i skriften');
    return medBindestrek(data);
  },
};

/**
 * Kalles av `start.ts` før serveren lytter, så en skrift eller en logo som ikke kan brukes,
 * stopper oppstarten.
 */
export function kontrollerSkrifter(): void {
  try {
    logo();
    if (!reserver()[0].setter(MYKT_BINDESTREK))
      throw new Error('den første reserveskriften har ikke myk bindestrek');
    for (const navn of skriftnavn)
      for (const s of skrifter(navn))
        for (const { bytes } of [s, ...Object.values(s.vekter)]) fontkitMedBindestrek.create(bytes);
  } catch (feil) {
    throw new Error(`Skriftene til brev-PDF-en kan ikke brukes: ${(feil as Error).message}`);
  }
}

/** Skriftene i `SKRIFTER`. Tegntabellen og oppstarten prøver alle, også de som venter på et valg. */
export const skriftnavn = Object.keys(SKRIFTER) as Skriftnavn[];

const skriftPerKode = new Map<Skriftnavn, Map<number, number>>();

/**
 * Skriften for tegnet, som indeks i `skrifter(navn)`, i et brev med tegnene `brukte`. Kjernen
 * avviser tegnet før brevet skrives (`SETTBARE_TEGN` i `kjerne/format/tegnsett.ts`, #801), så
 * dette er en sikring.
 */
export function skriftFor(
  tegn: string,
  brevskrift: Skriftnavn,
  brukte?: ReadonlySet<number>
): number {
  const kode = tegn.codePointAt(0)!;
  if (!skriftPerKode.has(brevskrift)) skriftPerKode.set(brevskrift, new Map());
  const kjent = brukte ? undefined : skriftPerKode.get(brevskrift)!.get(kode);
  if (kjent !== undefined) return kjent;
  const navn = () => `U+${kode.toString(16).toUpperCase().padStart(4, '0')}`;
  const i = skrifter(brevskrift).findIndex((s) => s.setter(kode, brukte));
  if (i < 0)
    throw new TegnUtenforSkriften(
      `Brevteksten har tegnet ${navn()}, som skriftene i PDF-en ikke har`
    );
  // fontkit setter et usynlig tegn som mellomrom eller utelater det.
  if (!settesMedGlyfen(kode) && /\p{Default_Ignorable_Code_Point}/u.test(tegn))
    throw new TegnUtenforSkriften(
      `Brevteksten har det usynlige tegnet ${navn()}, som PDF-en ikke kan sette tro`
    );
  if (!brukte) skriftPerKode.get(brevskrift)!.set(kode, i);
  return i;
}

/** Teksten delt i løp med samme skrift. */
function loep(
  tekst: string,
  brevskrift: Skriftnavn,
  brukte: ReadonlySet<number>
): { tekst: string; skrift: number }[] {
  const ut: { tekst: string; skrift: number }[] = [];
  for (const tegn of tekst) {
    const skrift = skriftFor(tegn, brevskrift, brukte);
    if (ut.at(-1)?.skrift === skrift) ut.at(-1)!.tekst += tegn;
    else ut.push({ tekst: tegn, skrift });
  }
  return ut;
}

/**
 * Bryter et avsnitt på ord, så hver linje holder seg innenfor `bredde`. Et ord som er for
 * langt, deles, og delen som fortsetter på neste linje, er `delt`. Bredden av en linje er
 * summen av ordene og mellomrommene, så `maal` kalles én gang per ord og tegn den ikke
 * har sett.
 */
function linjer(
  avsnitt: string,
  bredde: number,
  maal: (t: string) => number
): { tekst: string; delt: boolean }[] {
  const ut: { tekst: string; delt: boolean }[] = [];
  let linje = '';
  let linjebredde = 0;
  for (const ord of avsnitt.split(/ +/)) {
    let rest = [...ord];
    for (;;) {
      let n = 0;
      for (let b = 0; n < rest.length && (b += maal(rest[n])) <= bredde; ) n++;
      if (n === rest.length) break;
      n = Math.max(n, 1);
      if (linje) ut.push({ tekst: linje, delt: false });
      ut.push({ tekst: rest.slice(0, n).join(''), delt: true });
      linje = '';
      linjebredde = 0;
      rest = rest.slice(n);
    }
    const resten = rest.join('');
    const ordbredde = maal(resten);
    const kandidat = linje ? linjebredde + maal(' ') + ordbredde : ordbredde;
    if (kandidat <= bredde) {
      linje = linje ? `${linje} ${resten}` : resten;
      linjebredde = kandidat;
    } else {
      ut.push({ tekst: linje, delt: false });
      linje = resten;
      linjebredde = ordbredde;
    }
  }
  ut.push({ tekst: linje, delt: false });
  return ut;
}

/**
 * Brevet som PDF. Tidspunktet i metadataene er brevets, så samme tekst gir samme fil.
 * CR settes som linjeskift, og tabulator, FF og VT som mellomrom. De lagrede cellene i
 * oversiktstabellen (OV-U73) settes i kolonner.
 * Et delt ord merkes `/Delt`, så lesingen setter delene sammen igjen.
 *
 * @throws TegnUtenforSkriften når skriftene mangler et tegn eller tegnet er usynlig (unntatt
 *   mykt bindestrek), i stedet for å sette en tom glyf eller et mellomrom
 *
 * Uten `setting` settes brevet slik brev fra avsenderen settes nå. Et frosset brev får
 * settingen fra `settingForProfil`.
 */
export async function skrivBrevPdf(
  innhold: string | Brevdel[],
  tittel: string,
  tidspunkt: Date,
  avsender: Avsender,
  hode?: BrevhodePdf | Blanketthode,
  setting?: Brevsetting
): Promise<Uint8Array> {
  return settBrevPdf(innhold, tittel, tidspunkt, setting ?? gjeldendeSetting(avsender), hode);
}

/** En del av brevet i PDF-en. En del i blankettform settes med rutene (#3166). */
export type Brevdel = Gjengivelsesdel | Blankettdel;

/** En linje i hodet. Dempet er en ledetekst eller en opplysning under hovedlinjen. */
export interface Hodelinje {
  tekst: string;
  dempet?: boolean;
  /** Mottakerens organisasjon, lett fremhevet (LV-U102). */
  fet?: boolean;
}

export interface Referansefelt {
  etikett: string;
  verdier: string[];
}

/**
 * Hodet i brevet, i rekkefølgen det står i (#1173): avsenderen i brevhodet, ved siden av
 * logoen når brevet har den (LV-U25), mottakeren, referanselinjen med én kolonne per felt og
 * ledeteksten over verdiene, emnet og tittelen. Et felt som mangler, står som en tom kolonne,
 * så de andre beholder plassen. Etter brevteksten står underskriften og kopilisten.
 */
export interface BrevhodePdf {
  avsender: Hodelinje[];
  mottaker: Hodelinje[];
  referanser: (Referansefelt | null)[];
  emne: Hodelinje[];
  tittel: string | null;
  /** Hilsenen over underskriften, slik brevet ble frosset (LV-U100). */
  hilsen: string | null;
  /** Navnet på plassen til underskriften, til underskriverne bygges (#818). */
  underskrift: Hodelinje[];
  kopi: string[];
  /**
   * Bunnteksten på hver side (LV-U102): avsenderens organisasjon, postadressen frosset med
   * brevhodet (LV-U103) og dokumentreferansen.
   */
  bunntekst: { avsender: string; adresse: string[]; referanse: string };
}

/**
 * Kolonnene i bunnteksten: avsenderen, med eieren av logoen under når brevet har den,
 * postadressen og dokumentreferansen med sidetallet. Uten `sidetall` står alle sifrene, så
 * tegnene kan velges skrift for før sidene er telt.
 */
const bunntekstlinjene = (
  hode: BrevhodePdf,
  medLogo: boolean,
  sidetall?: { side: number; av: number }
): string[][] => [
  [hode.bunntekst.avsender, ...(medLogo ? [LOGOENS_EIER] : [])],
  hode.bunntekst.adresse,
  [
    hode.bunntekst.referanse,
    sidetall ? `Side ${sidetall.side} av ${sidetall.av}` : 'Side 0123456789 av',
  ],
];

const feltlinjer = (felt: Referansefelt | null): Hodelinje[] =>
  felt ? [{ tekst: felt.etikett, dempet: true }, ...felt.verdier.map((tekst) => ({ tekst }))] : [];

/**
 * Linjene i hodet i den rekkefølgen PDF-en setter og lesingen gir dem tilbake: venstre
 * referansefelt før høyre. Ren tekst og lesekontrollen bruker den samme rekkefølgen.
 */
export const hodelinjene = (hode: BrevhodePdf | Blanketthode): string[] =>
  'ramme' in hode ? blanketthodelinjene(hode) : linjeneIHodet(hode);

const linjeneIHodet = (hode: BrevhodePdf): string[] =>
  [
    ...hode.avsender,
    ...hode.mottaker,
    ...hode.referanser.flatMap(feltlinjer),
    ...hode.emne,
    ...(hode.tittel ? [{ tekst: hode.tittel }] : []),
  ].map((l) => l.tekst);

/**
 * Linjene etter brevteksten, i rekkefølgen PDF-en setter dem: hilsenen og underskriften, når
 * brevet har en, og kopilisten.
 */
export const sluttlinjene = (hode: BrevhodePdf | Blanketthode): string[] =>
  'ramme' in hode
    ? blankettsluttlinjene(hode)
    : [
        ...(hode.hilsen ? [hode.hilsen] : []),
        ...hode.underskrift.map((l) => l.tekst),
        ...hode.kopi,
      ];

/**
 * Skriften og filene et brev fra avsenderen settes med: brevskriften, reserveskriftene og,
 * for byggherren, logoen, hver med sha256 av bytene PDF-en lages av. Oppdraget fryser den
 * (`brevprofil` i `lagOppdrag`), og `brevdokument` lager PDF-en med skriften i den, og ikke
 * når serveren mangler en av filene (`settingForProfil`), så
 * den nedlastede PDF-en blir lik den leverte (LV-U26, oppdragsgiver 07.11 i #1177).
 */
export interface Brevprofil {
  skrift: Skriftnavn;
  /** Filnavn til sha256 i heksadesimal. */
  filer: Record<string, string>;
}

/** Formen på brevet. Den følger brevtypen og avgjør profilen sammen med avsenderen (LV-U112). */
export type Brevform = 'ordinaer' | 'blankett';

/**
 * Hvordan et brev settes: skriften, om hodet har fet skrift, om brevet har logoen, og om det er en
 * blankett med vektene, margene og størrelsen den har.
 */
export interface Brevsetting {
  skrift: Skriftnavn;
  medFet: boolean;
  medLogo: boolean;
  blankett?: boolean;
}

/** Skriftfilene brevskriften bygges inn med i settingen, ved siden av den vanlige. */
const vektene = (skrift: Skrift, { medFet, blankett }: Brevsetting): Skrift['vekter'] => {
  const { fet, medium, halvfet } = skrift.vekter;
  if (blankett) return { ...(medium ? { medium } : {}), ...(halvfet ? { halvfet } : {}) };
  return medFet && fet ? { fet } : {};
};

const profilen = (setting: Brevsetting): Brevprofil => {
  const { skrift, medLogo } = setting;
  const [brevets, ...resten] = skrifter(skrift);
  const filer = [
    brevets,
    ...Object.values(vektene(brevets, setting)),
    ...resten,
    ...(medLogo ? [logo()] : []),
  ];
  return { skrift, filer: Object.fromEntries(filer.map((f) => [f.fil, f.sum])) };
};

const gjeldendeSetting = (avsender: Avsender): Brevsetting => {
  if (!Object.hasOwn(BREVSKRIFT, avsender))
    throw new Error(`Brevet har avsenderen ${String(avsender)}, som ikke har noen brevskrift`);
  const skrift = BREVSKRIFT[avsender];
  return { skrift, medFet: 'fet' in SKRIFTER[skrift], medLogo: MED_LOGO[avsender] };
};

/** Begge partenes blanketter har IBM Plex Sans og ingen logo (LV-U112, BL-9). */
const BLANKETTSETTING: Brevsetting = {
  skrift: 'plexSans',
  medFet: false,
  medLogo: false,
  blankett: true,
};

const profiler = new Map<Avsender | 'blankett', Brevprofil>();

/** Profilen et brev fra avsenderen i formen fryses med nå. */
export function brevprofil(avsender: Avsender, form: Brevform = 'ordinaer'): Brevprofil {
  const setting = gjeldendeSetting(avsender);
  const noekkel = form === 'blankett' ? form : avsender;
  let profil = profiler.get(noekkel);
  if (!profil)
    profiler.set(noekkel, (profil = profilen(form === 'blankett' ? BLANKETTSETTING : setting)));
  return profil;
}

/**
 * Settingen til et brev frosset med `profil`, når serveren har de samme filene: den gjeldende,
 * eller en tidligere skrift for avsenderen, og hodet uten fet skrift når profilen er fra før den
 * (LV-U26, LV-U101). En blankett har bare sin egen profil. `null` når profilen ikke er en av dem.
 */
export function settingForProfil(
  profil: unknown,
  avsender: Avsender,
  form: Brevform = 'ordinaer'
): Brevsetting | null {
  const { medLogo } = gjeldendeSetting(avsender);
  if (form === 'blankett')
    return isDeepStrictEqual(profil, profilen(BLANKETTSETTING)) ? BLANKETTSETTING : null;
  for (const skrift of FROSNE_SKRIFTER[avsender])
    for (const medFet of 'fet' in SKRIFTER[skrift] ? [true, false] : [false]) {
      const setting = { skrift, medFet, medLogo };
      if (isDeepStrictEqual(profil, profilen(setting))) return setting;
    }
  return null;
}

/** Margene og brødteksten i blanketten, fra prototypen: 15, 16 og 18 mm, og 10,5 pt. */
const MM = 72 / 25.4;
const BLANKETTMARG = { topp: 15 * MM, side: 16 * MM, bunn: 18 * MM };
const BLANKETTSTOERRELSE = 10.5;
/** Vinkelen på en skråstilt linje. Skriften har ingen kursiv i `skrift/`. */
const SKRAA = degrees(12);

const erBlankettdel = (del: Brevdel): del is Blankettdel =>
  typeof del !== 'string' && 'ruter' in del;

/** Ordene i delen, for valget av skrift per tegn. */
const tekstenIDelen = (del: Blankettdel): string =>
  [
    del.overskrift ?? '',
    ...deleneIBlanketten({ art: 'blankett', ruter: del.ruter }).map((d) =>
      typeof d === 'string' ? d : Array.isArray(d) ? tabelltekst(d) : d.partstekst
    ),
  ].join('\n');

/**
 * Brevet som PDF med settingen `setting`, som `skrivBrevPdf`. Tegntabellen prøver hver skrift.
 */
export async function settBrevPdf(
  innhold: string | Brevdel[],
  tittel: string,
  tidspunkt: Date,
  setting: Brevsetting,
  hodet?: BrevhodePdf | Blanketthode
): Promise<Uint8Array> {
  const { skrift: brevskrift, medLogo } = setting;
  const { stoerrelse } = SKRIFTER[brevskrift];
  const blanketthode = hodet && 'ramme' in hodet ? hodet : undefined;
  const hode = hodet && !('ramme' in hodet) ? hodet : undefined;
  if (!blanketthode !== !setting.blankett)
    throw new Error('blankettens hode og blankettens profil hører sammen');
  const pdf = await PDFDocument.create();
  pdf.setTitle(tittel);
  pdf.setProducer('Endringsmeldinger');
  pdf.setCreator('Endringsmeldinger');
  pdf.setCreationDate(tidspunkt);
  pdf.setModificationDate(tidspunkt);
  pdf.registerFontkit(fontkitMedBindestrek);
  const normaliser = (tekst: string) => tekst.replace(/\r\n?/g, '\n').replace(/[\t\f\v]/g, ' ');
  const deler = (typeof innhold === 'string' ? [innhold] : innhold).map((del) =>
    typeof del === 'string'
      ? normaliser(del)
      : Array.isArray(del)
        ? del.map((rad) => rad.map(normaliser))
        : erBlankettdel(del)
          ? del
          : { ...del, partstekst: normaliser(del.partstekst) }
  );
  const bunn = hode
    ? bunntekstlinjene(hode, medLogo)
    : blanketthode
      ? [[...blanketthode.ramme.bunntekst, 'Side 0123456789 av']]
      : [];
  const hodelinjer = hodet ? [...hodelinjene(hodet), ...sluttlinjene(hodet)] : [];
  const tegn = [...hodelinjer.map(normaliser), ...bunn.flat().map(normaliser), ...deler]
    .map((del) =>
      typeof del === 'string'
        ? del
        : Array.isArray(del)
          ? del.map((rad) => rad.join(' ')).join('\n')
          : erBlankettdel(del)
            ? normaliser(tekstenIDelen(del))
            : `${del.ledetekst ?? ''}\n${del.partstekst}`
    )
    .join('\n')
    .replace(/\n/g, '');
  const brukte = new Set([...tegn].map((t) => t.codePointAt(0)!));
  const brukt = new Set(loep(tegn, brevskrift, brukte).map((l) => l.skrift));
  // En skrift som ikke brukes, bygges ikke inn, så brev uten reservetegn er uendret.
  const bygg = (s: Skriftfil) =>
    pdf.embedFont(s.bytes, { subset: s.delmengde, features: UTEN_SUBSTITUSJON });
  const alle = skrifter(brevskrift);
  const innbygd = await Promise.all(alle.map((s, i) => (brukt.has(i) ? bygg(s) : null)));
  // Den fete står i hodet, bunnteksten og rutene i et ordinært brev, og de andre i blanketten.
  const harRuter = deler.some(erBlankettdel);
  const tykke: Partial<Record<Skriftvekt, PDFFont>> = {};
  if (brukt.has(0) && (hodet || harRuter))
    for (const [vekt, fil] of Object.entries(vektene(alle[0], setting)))
      tykke[vekt as Skriftvekt] = await bygg(fil);
  const settes = (t: string, str = stoerrelse, vekt: Skriftvekt | null = null) =>
    loep(t, brevskrift, brukte).map((l) => {
      const skrift = (l.skrift === 0 && vekt && tykke[vekt]) || innbygd[l.skrift]!;
      return { ...l, skrift, bredde: skrift.widthOfTextAtSize(l.tekst, str) };
    });
  const bredder = new Map<string, number>();
  const maal = (t: string) => {
    let b = bredder.get(t);
    if (b === undefined) bredder.set(t, (b = settes(t).reduce((sum, l) => sum + l.bredde, 0)));
    return b;
  };
  const maalMed =
    (str: number, medFetSkrift = false) =>
    (t: string) =>
      str === stoerrelse && !medFetSkrift
        ? maal(t)
        : settes(t, str, medFetSkrift ? 'fet' : null).reduce((sum, l) => sum + l.bredde, 0);
  const bredde = A4[0] - 2 * MARG;
  const linjehoeyde = stoerrelse * LINJEHOEYDE;
  // Bunnteksten står under en linje nederst på hver side, og teksten slutter en linje over den.
  const fotstoerrelse = stoerrelse * FOT;
  const fotlinjehoeyde = fotstoerrelse * LINJEHOEYDE;
  const fotbredde = (bredde - 4 * stoerrelse) / 3;
  /** Kolonnene i bunnteksten, brutt i linjer. Organisasjonen står fet, resten dempet. */
  const fotkolonner = (sidetall?: { side: number; av: number }) =>
    hode
      ? bunntekstlinjene(hode, medLogo, sidetall).map((kolonne, i) =>
          kolonne.flatMap((tekst, j) => {
            const stil = { str: fotstoerrelse, dempet: j > 0 || i > 0, fet: i === 0 && j === 0 };
            return linjer(normaliser(tekst), fotbredde, maalMed(fotstoerrelse, stil.fet)).map(
              (l) => ({ ...l, stil })
            );
          })
        )
      : [];
  // Bunnteksten er like høy som den høyeste kolonnen, og den siste linja står i bunnmargen.
  const fotlinjer = Math.max(1, ...fotkolonner().map((k) => k.length));
  const fotlinje = MARG + (fotlinjer - 1) * fotlinjehoeyde;
  const fotstrek = fotlinje + fotlinjehoeyde;
  const nederst = hode ? fotstrek + linjehoeyde : MARG;

  let side = pdf.addPage([...A4]);
  let y = A4[1] - MARG;
  if (medLogo) {
    tegnLogo(side);
    // Uten hodet, i et brev eldre enn det, står teksten under logoen.
    if (!hode) y -= logohoeyde() + 2 * linjehoeyde;
  }
  const nyLinje = (antall = 1) => {
    if (y - (antall - 1) * linjehoeyde < nederst) {
      side = pdf.addPage([...A4]);
      y = A4[1] - MARG;
    }
  };
  type Stil = { str: number; dempet: boolean; fet: boolean };
  const BROED: Stil = { str: stoerrelse, dempet: false, fet: false };
  const tegnLoep = (t: string, x: number, stil = BROED) => {
    for (const l of settes(t, stil.str, stil.fet ? 'fet' : null)) {
      side.drawText(l.tekst, {
        x,
        y,
        size: stil.str,
        font: l.skrift,
        ...(stil.dempet ? { color: DEMPET } : {}),
      });
      x += l.bredde;
    }
  };
  type Linje = ReturnType<typeof linjer>[number] & { stil?: Stil };
  const tegnLinjer = (tekstlinjer: Linje[], x: number) => {
    for (const linje of tekstlinjer) {
      const lh = (linje.stil?.str ?? stoerrelse) * LINJEHOEYDE;
      if (linje.tekst) {
        nyLinje();
        if (linje.delt) side.pushOperators(beginMarkedContent(DELT));
        tegnLoep(linje.tekst, x, linje.stil);
        if (linje.delt) side.pushOperators(endMarkedContent());
      }
      y -= lh;
    }
  };
  const tegnLinje = (tekst: string) => tegnLinjer(linjer(tekst, bredde, maal), MARG);
  const bryt = (l: Hodelinje, b: number, str = stoerrelse): Linje[] => {
    const stil = { str, dempet: l.dempet === true, fet: l.fet === true };
    return normaliser(l.tekst)
      .split('\n')
      .flatMap((del) => linjer(del, b, maalMed(str, stil.fet)))
      .map((linje) => ({ ...linje, stil }));
  };
  const tegnHodelinjer = (felt: Hodelinje[], str = stoerrelse, x = MARG) => {
    for (const l of felt) tegnLinjer(bryt(l, bredde - (x - MARG), str), x);
  };
  const tegnStrek = (hoeyde: number) =>
    side.drawLine({
      start: { x: MARG, y: hoeyde },
      end: { x: A4[0] - MARG, y: hoeyde },
      thickness: STREK,
      color: STREKFARGE,
    });
  const mellomrom = 2 * stoerrelse;
  const kolonnebredde = (antall: number) => (bredde - (antall - 1) * mellomrom) / antall;
  const tegnReferanselinjen = (felt: BrevhodePdf['referanser']) => {
    const kb = kolonnebredde(felt.length);
    const kolonner = felt.map((f) => feltlinjer(f).flatMap((l) => bryt(l, kb)));
    const plassPaaEnSide = Math.floor((A4[1] - MARG - nederst) / linjehoeyde) + 1;
    nyLinje(Math.min(Math.max(...kolonner.map((k) => k.length)), plassPaaEnSide));
    const topp = y;
    const startside = side;
    let bunn = y;
    let tegnet = false;
    for (const [i, linjene] of kolonner.entries()) {
      if (linjene.length === 0) continue;
      // En lang kolonne kan fortsette på neste side. Da fortsetter neste kolonne under den.
      if (side === startside) y = topp;
      // Merket skiller kolonnene, så lesingen ikke slår sammen løp på samme høyde.
      if (tegnet)
        side.pushOperators(
          PDFOperator.of(PDFOperatorNames.MarkedContentPoint, [PDFName.of(HODEFELT)])
        );
      tegnLinjer(linjene, MARG + i * (kb + mellomrom));
      tegnet = true;
      if (side === startside) bunn = Math.min(bunn, y);
    }
    if (side === startside) y = bunn;
  };
  // OV-U73: kolonnene får bredden til den bredeste cellen. En bred tabell settes som tekst.
  const tegnTabell = (rader: string[][]) => {
    const kolonner = rader[0].map((_, c) =>
      Math.max(...rader.map((rad) => maal(c ? ` ${rad[c] ?? ''}` : (rad[c] ?? ''))))
    );
    if (kolonner.reduce((sum, b) => sum + b + stoerrelse, 0) > bredde) {
      for (const rad of rader) tegnLinje(rad.join(' '));
      return;
    }
    for (const [foerste, ...resten] of rader) {
      nyLinje();
      tegnLoep(foerste, MARG);
      let hoeyre = MARG + kolonner[0] + stoerrelse;
      for (const [i, celle] of resten.entries()) {
        hoeyre += kolonner[i + 1] + stoerrelse;
        const tekst = ` ${celle}`;
        tegnLoep(tekst, hoeyre - stoerrelse - maal(tekst));
      }
      y -= stoerrelse * LINJEHOEYDE;
    }
  };
  if (hode) {
    // LV-U102: organisasjonen stor og fet øverst til venstre, og parten dempet og liten under.
    // Linja står til venstre for logoen.
    const navnestoerrelse = stoerrelse * NAVN;
    y -= navnestoerrelse * 0.8;
    const ved = medLogo ? LOGOBREDDE + mellomrom : 0;
    for (const l of hode.avsender)
      tegnLinjer(
        l.dempet
          ? bryt(l, bredde - ved, stoerrelse * SMAA)
          : bryt({ ...l, fet: true }, bredde - ved, navnestoerrelse),
        MARG
      );
    y = Math.min(y, A4[1] - MARG - (medLogo ? logohoeyde() : 0)) - linjehoeyde;
    for (const l of hode.mottaker) tegnHodelinjer([l], l.dempet ? stoerrelse * SMAA : stoerrelse);
    y -= linjehoeyde;
    tegnReferanselinjen(hode.referanser);
    tegnStrek(y + linjehoeyde / 4);
    y -= linjehoeyde;
    tegnHodelinjer(hode.emne);
    if (hode.tittel) {
      const str = Math.round(stoerrelse * 1.45);
      if (hode.emne.length) y -= linjehoeyde / 2 + (str - stoerrelse);
      tegnHodelinjer([{ tekst: hode.tittel }], str);
    }
  }
  /** Siden som et lerret for rutene (`blankettpdf.ts`). */
  const lerret = (
    maalene: Pick<Lerret, 'venstre' | 'bredde' | 'topp' | 'bunn' | 'stoerrelse'>
  ): Lerret => {
    const bredden = new Map<string, number>();
    const vekten = ({ vekt }: Tekststil): Skriftvekt | null =>
      vekt === 'normal' ? null : vekt === 'halvfet' && !tykke.halvfet ? 'fet' : vekt;
    let artefakt = false;
    const merket = (merke: string, tegn: () => void) => {
      side.pushOperators(beginMarkedContent(merke));
      tegn();
      side.pushOperators(endMarkedContent());
    };
    return {
      ...maalene,
      maal(tekst, stil) {
        const noekkel = `${stil.str} ${stil.vekt} ${tekst}`;
        let b = bredden.get(noekkel);
        if (b === undefined)
          bredden.set(
            noekkel,
            (b = settes(tekst, stil.str, vekten(stil)).reduce((sum, l) => sum + l.bredde, 0))
          );
        return b;
      },
      tekst(tekst, x, hoeyde, stil) {
        for (const bit of settes(tekst, stil.str, vekten(stil))) {
          side.drawText(bit.tekst, {
            x,
            y: hoeyde,
            size: stil.str,
            font: bit.skrift,
            color: rgb(stil.graa, stil.graa, stil.graa),
            ...(stil.kursiv ? { ySkew: SKRAA } : {}),
          });
          x += bit.bredde;
        }
      },
      flate(x, bunnen, b, h, graa) {
        side.drawRectangle({ x, y: bunnen, width: b, height: h, color: rgb(graa, graa, graa) });
      },
      strek([x0, y0], [x1, y1], tykkelse, graa) {
        side.drawLine({
          start: { x: x0, y: y0 },
          end: { x: x1, y: y1 },
          thickness: tykkelse,
          color: rgb(graa, graa, graa),
        });
      },
      skille() {
        side.pushOperators(
          PDFOperator.of(PDFOperatorNames.MarkedContentPoint, [PDFName.of(HODEFELT)])
        );
      },
      delt(tegn) {
        if (artefakt) return tegn();
        merket(DELT, tegn);
      },
      artefakt(tegn) {
        artefakt = true;
        merket(ARTEFAKT, tegn);
        artefakt = false;
      },
      nySide() {
        side = pdf.addPage([...A4]);
      },
    };
  };
  if (blanketthode) {
    if (!deler.every(erBlankettdel)) throw new Error('blanketten har en del uten ruter');
    const { ramme } = blanketthode;
    const l = lerret({
      venstre: BLANKETTMARG.side,
      bredde: A4[0] - 2 * BLANKETTMARG.side,
      topp: A4[1] - BLANKETTMARG.topp,
      bunn: BLANKETTMARG.bunn,
      stoerrelse: BLANKETTSTOERRELSE,
    });
    l.bunn += bunntekstraden(l, ramme, 'Side 99 av 99').hoeyde + BLANKETTSTOERRELSE;
    tegnBlanketten(l, deler, l.topp, blanketthode);
    const sider = pdf.getPages();
    for (const [n, s] of sider.entries()) {
      side = s;
      const raden = bunntekstraden(l, ramme, `Side ${n + 1} av ${sider.length}`);
      l.artefakt(() => tegnBunnteksten(l, raden, BLANKETTMARG.bunn + raden.hoeyde));
    }
  }
  for (const [i, del] of blanketthode ? [] : deler.entries()) {
    if (erBlankettdel(del)) {
      // Rutene etter hverandre i et brev med det ordinære hodet settes under ett.
      if (i > 0 && erBlankettdel(deler[i - 1])) continue;
      if (i > 0 || hode) tegnLinje('');
      const slutt = deler.findIndex((d, j) => j > i && !erBlankettdel(d));
      const l = lerret({ venstre: MARG, bredde, topp: A4[1] - MARG, bunn: nederst, stoerrelse });
      const rutene = deler.slice(i, slutt < 0 ? undefined : slutt).filter(erBlankettdel);
      y = tegnBlanketten(l, rutene, Math.min(y + stoerrelse, l.topp)) - stoerrelse / 2;
      continue;
    }
    if (i > 0 || hode) tegnLinje('');
    if (typeof del === 'string') {
      for (const linje of del.split('\n')) tegnLinje(linje);
    } else if (!Array.isArray(del)) {
      // V4 og V11 i brevform C: partens tekst i margen, under ledeteksten når den har en (#2857).
      if (del.ledetekst) {
        // Ledeteksten står ikke alene nederst på en side, uten teksten under seg.
        nyLinje(2);
        tegnHodelinjer([{ tekst: del.ledetekst, dempet: true }]);
      }
      for (const linje of del.partstekst.split('\n')) tegnLinje(linje);
    } else if (del.length > 0) {
      tegnTabell(del);
    }
  }
  if (hode) {
    // Plass til underskriften mellom hilsenen og navnet (#818).
    nyLinje(4 + hode.underskrift.length + (hode.hilsen ? 2 : 0));
    if (hode.hilsen) {
      tegnLinje('');
      tegnLinje(hode.hilsen);
    }
    y -= 3 * linjehoeyde;
    tegnHodelinjer(hode.underskrift);
  }
  if (hode?.kopi.length) {
    tegnLinje('');
    tegnHodelinjer(hode.kopi.map((tekst, i) => ({ tekst, dempet: i === 0 })));
  }
  if (hode) {
    // LV-U102: bunnteksten er en artefakt etter ISO 32000-1, 14.8.2.2, og ikke en del av
    // brevet, så lesingen tilbake hopper over den.
    const sider = pdf.getPages();
    for (const [n, s] of sider.entries()) {
      side = s;
      side.pushOperators(beginMarkedContent(ARTEFAKT));
      tegnStrek(fotstrek);
      const kolonner = fotkolonner({ side: n + 1, av: sider.length });
      for (const [i, linjene] of kolonner.entries()) {
        if (i > 0 && linjene.length)
          side.pushOperators(
            PDFOperator.of(PDFOperatorNames.MarkedContentPoint, [PDFName.of(HODEFELT)])
          );
        y = fotlinje;
        for (const linje of linjene) {
          if (linje.tekst) tegnLoep(linje.tekst, MARG + i * (fotbredde + mellomrom), linje.stil);
          y -= fotlinjehoeyde;
        }
      }
      side.pushOperators(endMarkedContent());
    }
  }
  await pdf.flush();
  const hele = [
    ...alle.map((s, i) => [s, innbygd[i]] as const),
    ...Object.entries(tykke).map(([v, f]) => [alle[0].vekter[v as Skriftvekt], f] as const),
  ];
  for (const [s, innbygget] of hele)
    if (s && innbygget && !s.delmengde && erOpenTypeMedCff(s.bytes))
      somOpenTypeMedCff(pdf, innbygget);
  return pdf.save({ useObjectStreams: false });
}

const erOpenTypeMedCff = (bytes: Uint8Array) =>
  bytes[0] === 0x4f && bytes[1] === 0x54 && bytes[2] === 0x54 && bytes[3] === 0x4f;

/**
 * Gir en hel innbygd OpenType-skrift med CFF formen i ISO 32000-1, 9.7.4 og tabell 126.
 * pdf-lib 1.17.1 kjenner ikke CFF-en igjen fra fontkit og skriver formen for TrueType (#1689).
 * En delmengde er et rent CFF-program og har en annen form.
 */
function somOpenTypeMedCff(pdf: PDFDocument, skrift: PDFFont) {
  const navn = PDFName.of;
  const type0 = pdf.context.lookup(skrift.ref, PDFDict);
  const cid = type0.lookup(navn('DescendantFonts'), PDFArray).lookup(0, PDFDict);
  const beskrivelse = cid.lookup(navn('FontDescriptor'), PDFDict);
  const program = beskrivelse.get(navn('FontFile2'));
  if (cid.get(navn('Subtype')) !== navn('CIDFontType2') || !program)
    throw new Error('pdf-lib bygger ikke lenger inn OpenType med CFF som TrueType');
  cid.set(navn('Subtype'), navn('CIDFontType0'));
  cid.delete(navn('CIDToGIDMap'));
  beskrivelse.delete(navn('FontFile2'));
  beskrivelse.set(navn('FontFile3'), program);
  pdf.context.lookup(program, PDFStream).dict.set(navn('Subtype'), navn('OpenType'));
}

const latin1 = new TextDecoder('latin1');

/** Objektene i en PDF uten objektstrømmer: nummer til ordbok og eventuell strøm. */
export function objekter(
  pdf: Uint8Array
): Map<number, { ordbok: string; stroem: Uint8Array | null }> {
  const tekst = latin1.decode(pdf);
  const ut = new Map<number, { ordbok: string; stroem: Uint8Array | null }>();
  for (const treff of tekst.matchAll(/(\d+) 0 obj\s*([\s\S]*?)endobj/g)) {
    const kropp = treff[2];
    const start = kropp.indexOf('stream');
    if (start < 0) {
      ut.set(Number(treff[1]), { ordbok: kropp, stroem: null });
      continue;
    }
    const ordbok = kropp.slice(0, start);
    const lengde = Number(/\/Length (\d+)/.exec(ordbok)?.[1]);
    const fra = treff.index + treff[0].indexOf(kropp) + start + 'stream'.length;
    const data = pdf.subarray(fra + (tekst[fra] === '\r' ? 2 : 1)).subarray(0, lengde);
    ut.set(Number(treff[1]), {
      ordbok,
      stroem: ordbok.includes('/FlateDecode') ? inflateSync(data) : data,
    });
  }
  return ut;
}

/** Glyf til tekst fra `ToUnicode`, i formen pdf-lib skriver: bare `bfchar` med UTF-16BE. */
function tilUnicode(cmap: string): Map<string, string> {
  if (/beginbfrange/.test(cmap))
    throw new Error('ToUnicode har et område, som lesingen ikke kjenner');
  const ut = new Map<string, string>();
  for (const [, blokk] of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const [, glyf, hex] of blokk.matchAll(/<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]+)>/g)) {
      const enheter = (hex.match(/..../g) ?? []).map((e) => parseInt(e, 16));
      ut.set(glyf.toLowerCase(), String.fromCharCode(...enheter));
    }
  return ut;
}

const referanse = (ordbok: string, navn: string) => {
  const r = new RegExp(`/${navn} (\\d+) 0 R`).exec(ordbok);
  if (!r) throw new Error(`PDF-en mangler /${navn}`);
  return Number(r[1]);
};

/**
 * Teksten i PDF-en, side for side og én linje per `Tm`-høyde, med et delt ord satt sammen.
 * Bunnteksten er merket som artefakt og er bare med når `artefakter` er sann.
 */
export function lesBrevPdf(pdf: Uint8Array, artefakter = false): string {
  const obj = objekter(pdf);
  const hent = (n: number) => {
    const o = obj.get(n);
    if (!o) throw new Error(`PDF-en mangler objekt ${n}`);
    return o;
  };
  const trailer = latin1.decode(pdf).split('trailer').at(-1)!;
  const sider = hent(referanse(hent(referanse(trailer, 'Root')).ordbok, 'Pages')).ordbok;
  const barn = /\/Kids \[([^\]]*)\]/.exec(sider)?.[1] ?? '';
  const tabeller = new Map<number, Map<string, string>>();
  const glyferI = (n: number) => {
    if (!tabeller.has(n)) {
      const skrift = hent(n).ordbok;
      if (!/\/Encoding\s*\/Identity-H\b/.test(skrift))
        throw new Error('Skriften er ikke kodet med Identity-H');
      const cmap = hent(referanse(skrift, 'ToUnicode')).stroem;
      if (!cmap) throw new Error('ToUnicode er ikke en strøm');
      tabeller.set(n, tilUnicode(latin1.decode(cmap)));
    }
    return tabeller.get(n)!;
  };
  const linjer: { tekst: string; delt: boolean }[] = [];
  let delt: 'ingen' | 'aapnet' | 'lest' = 'ingen';
  let artefakt = false;
  for (const [, n] of barn.matchAll(/(\d+) 0 R/g)) {
    const side = hent(Number(n));
    if (!/\/Type \/Page\b/.test(side.ordbok)) throw new Error('PDF-en har sider i flere nivåer');
    const innhold = /\/Contents (\[[^\]]*\]|\d+ 0 R)/.exec(side.ordbok)?.[1];
    if (!innhold) throw new Error('Siden har ikke noe innhold');
    const ressurser = new Map(
      [...(/\/Font\s*<<([^>]*)>>/.exec(side.ordbok)?.[1] ?? '').matchAll(/\/(\S+) (\d+) 0 R/g)].map(
        ([, navn, ref]) => [navn, Number(ref)]
      )
    );
    let glyfer: Map<string, string> | null = null;
    let hoeyde: string | null = null;
    let forrige: string | null = null;
    for (const [, m] of innhold.matchAll(/(\d+) 0 R/g)) {
      const stroem = hent(Number(m)).stroem;
      if (!stroem) throw new Error('Sideinnholdet er ikke en strøm');
      for (const [, navn, tm, merke, punkt, annet, hex, slutt] of latin1
        .decode(stroem)
        .matchAll(
          /\/([\w-]+) [\d.]+ Tf|(-?[\d.]+) Tm|\/(\w+) BMC|\/(\w+) MP|\b(BDC|MP|DP)\b|<([0-9A-Fa-f]*)> Tj|\b(EMC)\b/g
        )) {
        if (annet) throw new Error(`PDF-en har det ukjente merket ${annet}`);
        if (navn !== undefined) {
          const ref = ressurser.get(navn);
          if (ref === undefined) throw new Error(`Siden mangler skriften /${navn}`);
          glyfer = glyferI(ref);
        } else if (tm !== undefined) {
          hoeyde = tm;
        } else if (punkt !== undefined) {
          if (punkt !== HODEFELT || delt !== 'ingen')
            throw new Error(`PDF-en har merket /${punkt} der det ikke hører hjemme`);
          forrige = null;
        } else if (merke !== undefined) {
          if ((merke !== DELT && merke !== ARTEFAKT) || delt !== 'ingen' || artefakt)
            throw new Error(`PDF-en har merket /${merke} der det ikke hører hjemme`);
          if (merke === ARTEFAKT) artefakt = true;
          else delt = 'aapnet';
        } else if (slutt) {
          if (artefakt) {
            artefakt = false;
            forrige = null;
          } else {
            if (delt !== 'lest') throw new Error('PDF-en har et delt ord uten tekst');
            delt = 'ingen';
          }
        } else if (!artefakt || artefakter) {
          if (!glyfer || hoeyde === null) throw new Error('Teksten har ingen skrift eller plass');
          if (hex.length % 4) throw new Error('Teksten har en glyf som ikke er to byte');
          let t = '';
          for (const glyf of hex.toLowerCase().match(/..../g) ?? []) {
            const tegn = glyfer.get(glyf);
            if (tegn === undefined) throw new Error(`Glyfen ${glyf} står ikke i ToUnicode`);
            t += tegn;
          }
          const sist = linjer.at(-1);
          if (hoeyde === forrige && sist) {
            if (sist.delt !== (delt === 'lest'))
              throw new Error('PDF-en har en linje som er delt bare for en del');
            sist.tekst += t;
          } else {
            if (delt === 'lest') throw new Error('PDF-en har mer enn én linje i et delt ord');
            linjer.push({ tekst: t, delt: delt === 'aapnet' });
            if (delt === 'aapnet') delt = 'lest';
          }
          forrige = hoeyde;
        }
      }
    }
  }
  if (delt !== 'ingen') throw new Error('PDF-en har et delt ord som ikke er avsluttet');
  if (artefakt) throw new Error('PDF-en har en artefakt som ikke er avsluttet');
  return linjer
    .map((l) => (l.delt ? l.tekst : `${l.tekst}\n`))
    .join('')
    .replace(/\n$/, '');
}
