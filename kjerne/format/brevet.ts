/**
 * Det leseren prøver i brevet løsningen har frosset: punktene den kjenner igjen, den låste
 * teksten i den lagrede inndelingen, merkingen og tittelopplysningene. Skrivingen og teksten i
 * `frosset/` lager det samme og leser det herfra, så formatet ikke når `frosset/` (#2844).
 */

import { paaberoptForholdskode } from '../spor/forhold/format.ts';
import { laastIBlanketten, tabelltekst } from './blanketten.ts';
import type { Avsnitt, Avsnittsdel, Dokument, Sakskode, Tittelopplysninger } from '../typer.ts';

/** Punktet med oversiktstabellen i svaret (OV-U73). Cellene står adskilt med tabulator. */
export const OVERSIKTEN = 'oversikt';

/** Punktet med forbeholdet i svaret etter GR-U34, sist i svaret. */
export const FORBEHOLDET = 'forbehold';

/** U-6 i BF-37: punktet for hvert varsel i et brev med flere varsler. */
export const VARSELPUNKTET = 'varsel';

/** U-3 i BF-47: punktet med forespørselen etter punkt 33.6.2. Forbeholdet står i `FORBEHOLDET`. */
export const FORESPOERSELEN = 'foresporsel';

/** EO-U49 punkt 20: punktene i brevet med endringsordren, i rekkefølgen i brevet. */
export const ENDRINGSORDREPUNKTENE = [
  'endringen',
  'sakene',
  'konsekvenser',
  'vederlag',
  'frist',
] as const;

/** Postene og avslagene, som står etter endringsordren i brevet med den (EO-U49 punkt 21 og 69). */
export const etterEndringsordren = (art: string): boolean => art === 'post' || art === 'avslag';

/** Et utsagn som bare står i brevet med endringsordren i en EO-sak (EO-U49 punkt 1, 20, 21 og 69). */
export const iEndringsordren = (art: string): boolean =>
  art === 'endringsordre' || etterEndringsordren(art);

export const tekstenIDelen = (del: Avsnittsdel): string =>
  del.art === 'tekst'
    ? del.tekst
    : (del.art === 'lagslinje' ? del.etikett : del.betegnelse) + (del.fortsettelse ?? '');

/** Den låste teksten i den lagrede inndelingen, med skilletegnene PDF-en bruker. */
export function laastMedOppbygning(
  a: Pick<Avsnitt, 'overskrift' | 'oppbygning'>
): string | undefined {
  const oppbygning = a.oppbygning;
  if (oppbygning === undefined) return undefined;
  const deler =
    oppbygning.art === 'blankett'
      ? laastIBlanketten(oppbygning)
      : oppbygning.art === 'tabell'
        ? [tabelltekst(oppbygning.rader)]
        : (oppbygning.deler ?? []).map(tekstenIDelen);
  return (a.overskrift === undefined ? deler : [a.overskrift, ...deler]).join('\n\n');
}

/** Sakens kode slik brevene omtaler saken, uten utfylling: «KOE-17» (LV-U44, LV-U45). */
export const sakensKode = (s: Sakskode): string => `${s.kode.toUpperCase()}-${s.loepenummer}`;

const utfylt = (tall: number, sifre: number) => String(tall).padStart(sifre, '0');

/** Kodene i `Sakskode`, slik merkingen og tittelen skriver dem (LV-U27, LV-U44). */
const SAKSKODENE = Object.keys({ koe: true, eo: true } satisfies Record<Sakskode['kode'], true>)
  .map((k) => k.toUpperCase())
  .join('|');

/**
 * Merkingen på et brev fra løsningen, `K201-KOE-005-03`: kontraktsforkortelsen, sakens kode,
 * minst tre sifre i løpenummeret og minst to i brevnummeret (LV-U44, LV-U48). Den står i
 * hodet og i dokumentnavnet, og et senere brev viser til brevet med den (LV-U44).
 */
export const brevmerking = (
  kontraktsforkortelse: string,
  s: Sakskode,
  brevnummer: number
): string =>
  [
    kontraktsforkortelse,
    s.kode.toUpperCase(),
    utfylt(s.loepenummer, 3),
    utfylt(brevnummer, 2),
  ].join('-');

/**
 * Hvorfor leseren ikke forstår merkingen i et brev, eller `null`. Merkingen fryses bare i et
 * brev fra løsningen, med nummeret, og slutter med det (LV-U44, LV-U48, MM-U2).
 */
export function avvikIMerkingen(
  merking: string,
  brevnummer: number | undefined,
  registrert: boolean
): string | null {
  if (registrert || brevnummer === undefined)
    return 'merkingen står bare i et brev fra løsningen, med nummeret (LV-U44)';
  if (!merking.endsWith(`-${utfylt(brevnummer, 2)}`))
    return 'merkingen slutter ikke med brevnummeret (LV-U48)';
  if (!MERKINGEN.test(merking.slice(0, merking.lastIndexOf('-'))))
    return 'merkingen har ikke formen fra brevmerking (LV-U44, LV-U48)';
  return null;
}

/**
 * Det `brevmerking` lager foran brevnummeret: kontraktsforkortelsen, som har store bokstaver
 * og sifre i katalogen, sakens kode og løpenummeret med minst tre sifre (LV-U44, LV-U48).
 */
const MERKINGEN = new RegExp(`^[A-Z0-9]+-(${SAKSKODENE})-(00[1-9]|0[1-9]\\d|[1-9]\\d{2,})$`);

/** LV-U27, LV-U48: merkingen og tittelopplysningene gjelder samme sak. */
export function ulikSakIMerkingenOgTittelen(merking: string, sak: Sakskode): boolean {
  const treff = MERKINGEN.exec(merking.slice(0, merking.lastIndexOf('-')));
  return treff !== null && `${treff[1]}-${Number(treff[2])}` !== sakensKode(sak);
}

/** Utsagnene som gir brevet en tittel, når brevet ikke har krav eller svar. */
const UTSAGN_MED_TITTEL = [
  'aksept',
  'trekk',
  'kunnskapsdato',
  'foresporsel',
  'foresporselssvar',
] as const;

export const harUtsagnstittel = (art: string): art is (typeof UTSAGN_MED_TITTEL)[number] =>
  (UTSAGN_MED_TITTEL as readonly string[]).includes(art);

/** Brevet er et innlegg (MM-U47 punkt 1–2), som står alene i brevet (`leser.ts`). */
export const erInnlegg = (d: Pick<Dokument, 'utsagn'>): boolean =>
  d.utsagn.some((x) => x.art === 'innlegg');

/** LV-U25, MM-U2: tittelopplysningene må svare til innholdet i brevet. Et varsel har tittel i en blankett. */
export function avvikITittelen(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  opplysninger: Tittelopplysninger,
  iBlankettform: boolean
): string | null {
  if (
    !d.krav.length &&
    !d.svar.length &&
    !d.utsagn.some(
      (x) =>
        harUtsagnstittel(x.art) ||
        (x.art === 'varsel' && iBlankettform) ||
        x.art === 'korrigering' ||
        x.art === 'retting' ||
        x.art === 'innlegg' ||
        x.art === 'endringsordre'
    )
  )
    return 'brevet har en tittel, men har verken krav, svar eller et utsagn med tittel (MM-U50)';
  return opplysninger.paaberopt_forhold === (paaberoptForholdskode(d) ?? undefined)
    ? null
    : 'brevtittelen nevner ikke forholdet kravet påberoper (GR-U31)';
}
