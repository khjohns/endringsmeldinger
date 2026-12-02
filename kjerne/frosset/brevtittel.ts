/**
 * Tittelen på brevet løsningen sender, frosset med teksten (LV-U2, LV-U25, MM-U9, MM-U50, #1536).
 * Et registrert brev har ingen frosset tittel; visningen gir det en etikett (MM-U17).
 */

import {
  erVederlagsvarselhjemmel,
  SPOR,
  VARSELSPOR,
  type Dokument,
  type OppgittDatofelt,
  type Sakskode,
  type Spor,
  type Svar,
  type SvarbarVarselhjemmel,
  type Tittelopplysninger,
  type Vederlagsvarselhjemmel,
} from '../typer.ts';
import { liste } from './brevdeler.ts';
import { svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
import { svaretGjelderFristvarselet } from '../spor/frist/format.ts';
import { medHardeMellomrom, sakensKode } from './tekst.ts';
import { paaberopelsenAv } from '../spor/forhold/ordlyd.ts';
import { paaberoptForhold } from '../spor/forhold/tekst.ts';
import { DATOEN_GJELDER } from '../spor/forhold/format.ts';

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

/** Tittelen med sakens kode, slik skrivingen fryser den: «Krav om endring i sak KOE-17» (LV-U27). */
export const medSakskode = (tittel: string, s: Sakskode): string =>
  `${tittel} i sak ${sakensKode(s)}`;

/** LV-U27, LV-U48: merkingen og tittelopplysningene gjelder samme sak. */
export function ulikSakIMerkingenOgTittelen(merking: string, sak: Sakskode): boolean {
  const treff = MERKINGEN.exec(merking.slice(0, merking.lastIndexOf('-')));
  return treff !== null && `${treff[1]}-${Number(treff[2])}` !== sakensKode(sak);
}

export const KRAVTITTEL: Record<Spor, string> = {
  forhold: 'Krav om endring',
  vederlag: 'Krav om vederlagsjustering',
  frist: 'Krav om fristforlengelse',
};

/**
 * Det svaret gjelder: i tittelen, «krav om …», og i overskriften på svaret og i forbeholdet når
 * brevet svarer på flere krav, «kravet om …» (LV-U80, LV-U81). Svaret på et varsel som står alene,
 * nevner varselet (VS-U87 punkt 30–32, VS-U79).
 */
const SVARET_GJELDER: Record<Spor | SvarbarVarselhjemmel, { tittel: string; del: string }> = {
  forhold: { tittel: 'forholdet', del: 'forholdet' },
  vederlag: { tittel: 'krav om vederlagsjustering', del: 'kravet om vederlagsjustering' },
  frist: { tittel: 'krav om fristforlengelse', del: 'kravet om fristforlengelse' },
  '34.1.2': { tittel: 'varsel om vederlagsjustering', del: 'varselet om vederlagsjustering' },
  '34.1.3': {
    tittel: 'varsel om særskilt vederlagsjustering',
    del: 'varselet om særskilt vederlagsjustering',
  },
  '34.3.3': {
    tittel: 'varsel om justering av enhetsprisene',
    del: 'varselet om justering av enhetsprisene',
  },
  '34.4': { tittel: 'varsel om regningsarbeid', del: 'varselet om regningsarbeid' },
  '33.4': { tittel: 'varsel om fristforlengelse', del: 'varselet om fristforlengelse' },
};

const svartittel = (hva: keyof typeof SVARET_GJELDER) => `Svar på ${SVARET_GJELDER[hva].tittel}`;

export const SVARTITTEL: Record<Spor, string> = {
  forhold: svartittel('forhold'),
  vederlag: svartittel('vederlag'),
  frist: svartittel('frist'),
};

/** Tittelen på byggherrens svar på et varsel som står alene. */
export const SVARTITTEL_PAA_VARSELET = {
  '34.1.2': svartittel('34.1.2'),
  '34.1.3': svartittel('34.1.3'),
  '34.3.3': svartittel('34.3.3'),
  '34.4': svartittel('34.4'),
  '33.4': svartittel('33.4'),
} as const;

export const svaretGjelder = (s: Pick<Svar, 'spor' | 'standpunkter' | 'bareVarselet'>) =>
  s.spor === 'frist' && svaretGjelderFristvarselet(s)
    ? SVARET_GJELDER['33.4']
    : s.bareVarselet &&
        new Set(
          s.standpunkter.flatMap((p) =>
            'gjelder' in p && (p.art !== 'rettidighet' || p.hjemmel !== '34.1.2') ? [p.gjelder] : []
          )
        ).size > 1
      ? VARSLENE_I_VEDERLAGSKRAVET
      : SVARET_GJELDER[svaretGjelderEtVarsel(s) ? varseletsHjemmel(s) : s.spor];

/**
 * VS-U96 punkt 38: svaret bare på varslene etter § 34.3.3 og § 34.4 for flere kravposter i
 * vederlagskravet. Ordlyden er design.
 */
const VARSLENE_I_VEDERLAGSKRAVET = {
  tittel: 'varslene i krav om vederlagsjustering',
  del: 'varslene i kravet om vederlagsjustering',
};

/** Svarene i rekkefølgen de står i brevet og i tittelen: forholdet først (LV-U34, LV-U80). */
export const iBrevetsRekkefoelge = <S extends Pick<Svar, 'spor'>>(svar: readonly S[]): S[] =>
  [...svar].sort((a, b) => SPOR.indexOf(a.spor) - SPOR.indexOf(b.spor));

/**
 * Bestemmelsen varselet er gitt etter: rettidigheten, ellers justeringen, som står bare etter
 * § 34.3.3.
 */
const varseletsHjemmel = (s: Pick<Svar, 'standpunkter'>): Vederlagsvarselhjemmel => {
  const p = s.standpunkter.find(
    (x) => x.art === 'rettidighet' && (x.hjemmel !== '34.1.2' || s.standpunkter.length === 1)
  );
  return p?.art === 'rettidighet' && erVederlagsvarselhjemmel(p.hjemmel) ? p.hjemmel : '34.3.3';
};

export const UTSAGNSTITTEL = {
  aksept: 'Aksept av svaret',
  trekk: 'Trekk av kravet',
  // U-5 og G-6 i BF-48 (VS-U86 punkt 14). Ordlyden er et designvalg.
  kunnskapsdato: 'Når utgiftene etter punkt 34.1.3 ble kjent',
} as const;

/** LV-U93: tittelen på brevet med korrigeringen etter punkt 10 i MM-U59. */
export const korrigeringstittel = (felt: OppgittDatofelt): string =>
  `Korrigering av datoen ${DATOEN_GJELDER[felt]}`;

/** U-3 i BF-50: tittelen på brevet med rettingen av datoen for et varsel eller et krav. Ordlyden er design. */
export const RETTINGSTITTEL = {
  varsel: 'Sendedatoen for varselet',
  krav: 'Sendedatoen for kravet',
} as const;

/** Om rettingen `gjelder` retter datoen for et varsel eller et krav. */
export type RettingenGjelder = (gjelder: string) => keyof typeof RETTINGSTITTEL;

/** Brevet er et innlegg (MM-U47 punkt 1–2), som står alene i brevet (`leser.ts`). */
export const erInnlegg = (d: Pick<Dokument, 'utsagn'>): boolean =>
  d.utsagn.some((x) => x.art === 'innlegg');

/**
 * Tittelen etter det brevet inneholder: «Påberopelse av <forholdet>» (GR-U31), ellers etter
 * det første svaret, kravet eller utsagnet. `null` for et brev uten slik tittel. `rettes` sier om
 * en retting i brevet gjelder et varsel eller et krav, og trengs bare for brevet med rettingen.
 */
export function lagBrevtittel(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  rettes?: RettingenGjelder
): string | null {
  const tittel = tittelen(d, paaberoptForhold(d), rettes);
  return tittel === null ? null : medHardeMellomrom(tittel);
}

/** Titlene i brevet og tråden, med opplysningene om hva tittelen nevner (MM-U57). */
export function lagBrevetsTitler(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  sak: Sakskode,
  rettes: RettingenGjelder,
  partensTittel: string | null
): { brevtittel?: string; tittelopplysninger?: Tittelopplysninger; traadtittel: string } {
  const forhold = paaberoptForhold(d);
  const laget = tittelen(d, forhold, rettes);
  const tittel = partensTittel ?? (laget === null ? null : medHardeMellomrom(laget));
  if (!tittel) return { traadtittel: tittelUtenBrevtittel(d) };
  const traadtittel =
    d.svar.length > 1
      ? `Svar på ${iBrevetsRekkefoelge(d.svar)
          .map((s) => (s.spor === 'forhold' ? 'påberopelsen' : svaretGjelder(s).tittel))
          .join(' og ')}`
      : tittel;
  return {
    brevtittel: medSakskode(tittel, sak),
    tittelopplysninger: { sak, ...(forhold ? { paaberopt_forhold: forhold.kode } : {}) },
    traadtittel,
  };
}

function tittelUtenBrevtittel({ utsagn }: Pick<Dokument, 'utsagn'>): string {
  const hjemler = utsagn.flatMap((x) => (x.art === 'varsel' ? [x.hjemmel] : []));
  const [foerste] = hjemler;
  if (foerste === undefined) return 'Brev';
  if (hjemler.length === 1 && erVederlagsvarselhjemmel(foerste))
    return VEDERLAGSVARSLENES_NAVN[foerste];
  const spor = new Set(hjemler.map((h) => VARSELSPOR[h]));
  const krav: Record<Spor, string> = {
    forhold: 'forholdet',
    vederlag: 'vederlagsjustering',
    frist: 'fristforlengelse',
  };
  return `Varsel om ${SPOR.filter((s) => spor.has(s))
    .map((s) => krav[s])
    .join(' og ')}`;
}

/** Navnene på varslene i vederlagskravskjemaet og på enkeltvarslene i tråden (BF-45 U-8, #2360). */
export const VEDERLAGSVARSLENES_NAVN: Record<Vederlagsvarselhjemmel, string> = {
  '34.1.2': 'Varsel om vederlagsjustering',
  '34.1.3': 'Varsel om særskilt vederlagsjustering',
  '34.3.3': 'Varsel om justering av enhetsprisene',
  '34.4': 'Varsel før regningsarbeidet settes i gang',
};

function tittelen(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  forhold: ReturnType<typeof paaberoptForhold>,
  rettes: RettingenGjelder | undefined
): string | null {
  // LV-U80, LV-U34: tittelen nevner alle kravene brevet svarer på.
  if (d.svar.length)
    return `Svar på ${liste(iBrevetsRekkefoelge(d.svar).map((s) => svaretGjelder(s).tittel))}`;
  if (forhold) return paaberopelsenAv(forhold.navn);
  if (d.krav.length) return KRAVTITTEL[d.krav[0].spor];
  for (const x of d.utsagn) {
    if (x.art === 'aksept' || x.art === 'trekk' || x.art === 'kunnskapsdato')
      return UTSAGNSTITTEL[x.art];
    if (x.art === 'korrigering') return korrigeringstittel(x.felt);
    if (x.art === 'retting') {
      if (!rettes)
        throw new Error('Tittelen på rettingen krever varselet eller kravet den gjelder.');
      return RETTINGSTITTEL[rettes(x.gjelder)];
    }
  }
  return null;
}

/** LV-U25, MM-U2: tittelopplysningene må svare til innholdet i brevet. */
export function avvikITittelen(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  opplysninger: Tittelopplysninger
): string | null {
  if (
    !d.krav.length &&
    !d.svar.length &&
    !d.utsagn.some(
      (x) =>
        x.art in UTSAGNSTITTEL ||
        x.art === 'korrigering' ||
        x.art === 'retting' ||
        x.art === 'innlegg'
    )
  )
    return 'brevet har en tittel, men har verken krav, svar eller et utsagn med tittel (MM-U50)';
  return opplysninger.paaberopt_forhold === paaberoptForhold(d)?.kode
    ? null
    : 'brevtittelen nevner ikke forholdet kravet påberoper (GR-U31)';
}
