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
  type Tittelopplysninger,
  type Vederlagsvarselhjemmel,
} from '../typer.ts';
import {
  KRAVTITTEL,
  liste,
  medHardeMellomrom,
  RETTINGSTITTEL,
  SVARET_GJELDER,
  TITLENES_ORDLYD,
  UTSAGNSTITTEL,
  VARSLENE_I_VEDERLAGSKRAVET,
  VEDERLAGSVARSLENES_NAVN,
} from './ordlyd.ts';
import { svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
import { svaretGjelderFristvarselet } from '../spor/frist/format.ts';
import { sakensKode } from './tekst.ts';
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
  TITLENES_ORDLYD.medSakskode(tittel, sakensKode(s));

/** LV-U27, LV-U48: merkingen og tittelopplysningene gjelder samme sak. */
export function ulikSakIMerkingenOgTittelen(merking: string, sak: Sakskode): boolean {
  const treff = MERKINGEN.exec(merking.slice(0, merking.lastIndexOf('-')));
  return treff !== null && `${treff[1]}-${Number(treff[2])}` !== sakensKode(sak);
}

export { KRAVTITTEL, RETTINGSTITTEL, UTSAGNSTITTEL, VEDERLAGSVARSLENES_NAVN } from './ordlyd.ts';

const svartittel = (hva: keyof typeof SVARET_GJELDER) =>
  TITLENES_ORDLYD.svar(SVARET_GJELDER[hva].tittel);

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

/** Utsagnene som gir brevet en tittel, når brevet ikke har krav eller svar. */
const UTSAGN_MED_TITTEL = ['aksept', 'trekk', 'kunnskapsdato'] as const;

/**
 * #2379, B-10: leseren godtar tittelen på forespørselen og begrunnelsen etter annet ledd b ett
 * trinn før skrivingen gir dem den, så en tilbakerulling ett trinn ikke stopper saken.
 */
const LEST_MED_TITTEL: readonly string[] = ['foresporsel', 'foresporselssvar'];

const harUtsagnstittel = (art: string): art is (typeof UTSAGN_MED_TITTEL)[number] =>
  (UTSAGN_MED_TITTEL as readonly string[]).includes(art);

/** LV-U93: tittelen på brevet med korrigeringen etter punkt 10 i MM-U59. */
export const korrigeringstittel = (felt: OppgittDatofelt): string =>
  TITLENES_ORDLYD.korrigering(DATOEN_GJELDER[felt]);

/** Om rettingen `gjelder` retter datoen for et varsel eller et krav. */
export type RettingenGjelder = (gjelder: string) => keyof typeof RETTINGSTITTEL;

/** Oppslagene tittelen trenger i saken: hva en retting retter, og sporet til kravet et trekk gjelder. */
export interface Tittelsoppslag {
  rettes: RettingenGjelder;
  trukket: (gjelder: string) => Spor;
}

/** Brevet er et innlegg (MM-U47 punkt 1–2), som står alene i brevet (`leser.ts`). */
export const erInnlegg = (d: Pick<Dokument, 'utsagn'>): boolean =>
  d.utsagn.some((x) => x.art === 'innlegg');

/**
 * Tittelen etter det brevet inneholder: «Påberopelse av <forholdet>» (GR-U31), ellers etter
 * det første svaret, kravet eller utsagnet. `null` for et brev uten slik tittel. Oppslagene trengs
 * bare for brevet med en retting eller et trekk.
 */
export function lagBrevtittel(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  oppslag?: Partial<Tittelsoppslag>
): string | null {
  const tittel = tittelen(d, paaberoptForhold(d), oppslag);
  return tittel === null ? null : medHardeMellomrom(tittel);
}

/** Titlene i brevet og tråden, med opplysningene om hva tittelen nevner (MM-U57). */
export function lagBrevetsTitler(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  sak: Sakskode,
  oppslag: Tittelsoppslag,
  partensTittel: string | null
): { brevtittel?: string; tittelopplysninger?: Tittelopplysninger; traadtittel: string } {
  const forhold = paaberoptForhold(d);
  const laget = tittelen(d, forhold, oppslag);
  const tittel = partensTittel ?? (laget === null ? null : medHardeMellomrom(laget));
  if (!tittel) return { traadtittel: tittelUtenBrevtittel(d) };
  const traadtittel =
    d.svar.length > 1
      ? TITLENES_ORDLYD.svar(
          TITLENES_ORDLYD.svarene(
            iBrevetsRekkefoelge(d.svar).map((s) =>
              s.spor === 'forhold' ? TITLENES_ORDLYD.paaberopelsen : svaretGjelder(s).tittel
            )
          )
        )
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
  if (foerste === undefined) return TITLENES_ORDLYD.utenTittel;
  if (hjemler.length === 1 && erVederlagsvarselhjemmel(foerste))
    return VEDERLAGSVARSLENES_NAVN[foerste];
  const spor = new Set(hjemler.map((h) => VARSELSPOR[h]));
  return TITLENES_ORDLYD.varsler(
    SPOR.filter((s) => spor.has(s)).map((s) => TITLENES_ORDLYD.VARSLET_I_SPORET[s])
  );
}

function tittelen(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  forhold: ReturnType<typeof paaberoptForhold>,
  oppslag: Partial<Tittelsoppslag> | undefined
): string | null {
  // LV-U80, LV-U34: tittelen nevner alle kravene brevet svarer på.
  if (d.svar.length)
    return TITLENES_ORDLYD.svar(
      liste(iBrevetsRekkefoelge(d.svar).map((s) => svaretGjelder(s).tittel))
    );
  if (forhold) return paaberopelsenAv(forhold.navn);
  if (d.krav.length) return KRAVTITTEL[d.krav[0].spor];
  for (const x of d.utsagn) {
    if (x.art === 'trekk') {
      if (!oppslag?.trukket) throw new Error('Tittelen på trekket krever kravet det gjelder.');
      return oppslag.trukket(x.gjelder) === 'forhold'
        ? UTSAGNSTITTEL.trekkAvForholdet
        : UTSAGNSTITTEL.trekk;
    }
    if (harUtsagnstittel(x.art)) return UTSAGNSTITTEL[x.art];
    if (x.art === 'korrigering') return korrigeringstittel(x.felt);
    if (x.art === 'retting') {
      if (!oppslag?.rettes)
        throw new Error('Tittelen på rettingen krever varselet eller kravet den gjelder.');
      return RETTINGSTITTEL[oppslag.rettes(x.gjelder)];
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
        harUtsagnstittel(x.art) ||
        LEST_MED_TITTEL.includes(x.art) ||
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
