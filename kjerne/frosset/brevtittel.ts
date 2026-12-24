/**
 * Tittelen på brevet løsningen sender, frosset med teksten (LV-U2, LV-U25, MM-U9, MM-U50, #1536).
 * Et registrert brev har ingen frosset tittel; visningen gir det en etikett (MM-U17).
 */

import {
  erVederlagsvarselhjemmel,
  SPOR,
  VARSELSPOR,
  type Dokument,
  type Krav,
  type OppgittDatofelt,
  type Sakskode,
  type Spor,
  type Svar,
  type Tittelopplysninger,
  type Vederlagsvarselhjemmel,
  erKravspor,
} from '../typer.ts';
import {
  KRAVTITTEL,
  liste,
  medHardeMellomrom,
  RETTINGSTITTEL,
  stor,
  SVARET_GJELDER,
  TITLENES_ORDLYD,
  UTSAGNSTITTEL,
  VARSLENE_I_VEDERLAGSKRAVET,
} from './ordlyd.ts';
import { svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
import { svaretGjelderFristvarselet } from '../spor/frist/format.ts';
import { harUtsagnstittel, sakensKode } from '../format/brevet.ts';
import { paaberopelsenAv } from '../spor/forhold/ordlyd.ts';
import { paaberopelsenAvForholdet, paaberoptForhold } from '../spor/forhold/tekst.ts';
import { DATOEN_GJELDER } from '../spor/forhold/format.ts';

/** Tittelen med sakens kode, slik skrivingen fryser den: «Krav om endring i sak KOE-17» (LV-U27). */
export const medSakskode = (tittel: string, s: Sakskode): string =>
  TITLENES_ORDLYD.medSakskode(tittel, sakensKode(s));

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
            // VS-U138: varslene etter § 34.1.2 og § 34.1.3 kan være det samme kravet.
            p.art === 'rettidighet' && (p.hjemmel === '34.1.2' || p.hjemmel === '34.1.3')
              ? [p.hjemmel]
              : 'gjelder' in p
                ? [p.gjelder]
                : []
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

/** Påberopelsen svaret på forholdet gjelder, som tittelen på en blankett nevner. */
export type Paaberopelsesoppslag = (gjelder: string) => Krav;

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
  partensTittel: string | null,
  /** Når brevet er i blankettform. */
  paaberopelsen: Paaberopelsesoppslag | null = null
): { brevtittel?: string; tittelopplysninger?: Tittelopplysninger; traadtittel: string } {
  const forhold = paaberoptForhold(d);
  const laget = tittelen(d, forhold, oppslag);
  const tittel = partensTittel ?? (laget === null ? null : medHardeMellomrom(laget));
  const iBlanketten = paaberopelsen && blankettittelen(d, forhold, paaberopelsen);
  const iBrevet = iBlanketten ? medHardeMellomrom(iBlanketten) : tittel;
  if (!iBrevet) return { traadtittel: tittelUtenBrevtittel(d) };
  const traadtittel =
    d.svar.length > 1
      ? TITLENES_ORDLYD.svar(
          TITLENES_ORDLYD.svarene(
            iBrevetsRekkefoelge(d.svar).map((s) =>
              erKravspor(s.spor) ? svaretGjelder(s).tittel : TITLENES_ORDLYD.paaberopelsen
            )
          )
        )
      : (tittel ?? tittelUtenBrevtittel(d));
  return {
    brevtittel: medSakskode(iBrevet, sak),
    tittelopplysninger: { sak, ...(forhold ? { paaberopt_forhold: forhold.kode } : {}) },
    traadtittel,
  };
}

/**
 * Tittelen på en blankett når den er en annen enn `tittelen`, ellers `null` (`brevblankett.html`):
 * svaret på forholdet nevner påberopelsen, et samlet brev nevner alle kravene, og et brev med bare
 * varsler har også en tittel.
 */
function blankettittelen(
  d: Pick<Dokument, 'krav' | 'svar' | 'utsagn'>,
  forhold: ReturnType<typeof paaberoptForhold>,
  paaberopelsen: Paaberopelsesoppslag
): string | null {
  const kravene = (spor: readonly Spor[]) =>
    TITLENES_ORDLYD.kravene(spor.map((s) => TITLENES_ORDLYD.VARSLET_I_SPORET[s]));
  if (d.svar.length) {
    const svar = iBrevetsRekkefoelge(d.svar).filter((s) => erKravspor(s.spor));
    if (!svar.length)
      return TITLENES_ORDLYD.svar(paaberopelsenAvForholdet(paaberopelsen(d.svar[0].gjelder)));
    const paaKravene = svar.every((s) => svaretGjelder(s) === SVARET_GJELDER[s.spor]);
    return TITLENES_ORDLYD.svar(
      paaKravene
        ? kravene(svar.map((s) => s.spor))
        : liste(svar.map((s) => svaretGjelder(s).tittel))
    );
  }
  const krav = iBrevetsRekkefoelge(d.krav).filter((k) => erKravspor(k.spor));
  if (krav.length) {
    const tittel = kravene(krav.map((k) => k.spor));
    return forhold ? liste([paaberopelsenAv(forhold.navn), tittel]) : stor(tittel);
  }
  return !d.krav.length && d.utsagn.some((u) => u.art === 'varsel')
    ? tittelUtenBrevtittel(d)
    : null;
}

/**
 * Tittelen i tråden på et brev med bare varsler (oppdragsgiver 18.12 i #3092 og #3120): én eller
 * to typer nevnes, i flertall når en type har flere varsler, og ellers sporene i flertall.
 * Varselet etter punkt 34.1.2 står i brevet, men ikke i tittelen, når et annet varsel følger med.
 */
function tittelUtenBrevtittel({ utsagn }: Pick<Dokument, 'utsagn'>): string {
  const alle = utsagn.flatMap((x) => (x.art === 'varsel' ? [x.hjemmel] : []));
  const hjemler = alle.some((h) => h !== '34.1.2') ? alle.filter((h) => h !== '34.1.2') : alle;
  const typene = [...new Set(hjemler)];
  if (!typene.length) return TITLENES_ORDLYD.utenTittel;
  const varslet = TITLENES_ORDLYD.VARSLET;
  if (typene.length <= 2) {
    const navnene = typene.map((h) => varslet[h]);
    return hjemler.length === typene.length
      ? TITLENES_ORDLYD.varsler(navnene)
      : TITLENES_ORDLYD.flereVarsler(navnene);
  }
  const spor = new Set(hjemler.map((h) => VARSELSPOR[h]));
  return TITLENES_ORDLYD.flereVarsler(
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
      return erKravspor(oppslag.trukket(x.gjelder))
        ? UTSAGNSTITTEL.trekk
        : UTSAGNSTITTEL.trekkAvForholdet;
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
