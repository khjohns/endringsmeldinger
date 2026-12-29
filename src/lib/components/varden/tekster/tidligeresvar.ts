/**
 * Det tidligere svaret ved byggherrens nye svar: senkningen etter HF-U29 punkt 8 og HF-U33 (S-1 i
 * #2014) og enigheten om et eldre svar etter OV-U110 (S-2 i #2014). Tekstene viser det tidligere
 * svaret og bestemmelsen, og trekker ikke konklusjonen (VS-U97). Om enigheten står, avgjør
 * løsningen ikke (MM-U50 punkt 8).
 */
import { dager, kroner } from '#kjerne/frosset/tekst.ts';
import type { Brevref } from '../lesing';
import { brevref, brevrefStor } from './felles';
import { haerdet, punkt } from './format';

/** En post eller frist svaret godkjenner mindre for, med navnet når kravet har flere. */
export interface SenketILinja {
  navn: string | null;
  /** «prinsipalt», «subsidiært» eller «videre subsidiært», og `null` når svaret har ett lag. */
  lag?: string;
  vilkaar?: string | null;
  foer: number;
  /** `null` når svaret ikke har et beløp (KA-U72) eller et antall dager (VS-U88 punkt 11) i laget. */
  naa: number | null;
}

const i = (navn: string | null) => (navn ? ` for ${navn}` : '');

export const TIDLIGERE_SVAR = haerdet({
  /** Overskriften på merknaden i «Kravet og svaret». */
  tittel: 'Det tidligere svaret',
  /**
   * Én post eller frist. `svaret` begynner setningen: «Svaret» før sendingen, og brevet med svaret
   * etter.
   */
  senket: (frist: boolean, svaret: string, s: SenketILinja, tidligere: Brevref) => {
    const lag = s.lag ? ` ${s.lag}` : '';
    const vilkaar = s.vilkaar ? ` hvis ${s.vilkaar}` : '';
    const mot = `mot ${frist ? dager(s.foer) : kroner(s.foer)} i ${brevref(tidligere)}`;
    if (s.naa === null && frist)
      return `${svaret} oppgir ikke antall dager${lag}${i(s.navn)}${vilkaar}. ${brevrefStor(tidligere)} godkjente ${dager(s.foer)}.`;
    if (s.naa === null)
      return `${svaret} tar ikke stilling til et beløp${lag}${i(s.navn)}${vilkaar}. ${brevrefStor(tidligere)} godkjente ${kroner(s.foer)}.`;
    if (s.naa === 0)
      return `${svaret} godkjenner ${frist ? 'ingen dager' : 'ikke noe beløp'}${lag}${i(s.navn)}${vilkaar}, ${mot}.`;
    return `${svaret} godkjenner${lag} ${frist ? dager(s.naa) : kroner(s.naa)}${i(s.navn)}${vilkaar}, ${mot}.`;
  },
  /**
   * HF-U32, HF-U33: svaret godtar ikke justeringen av enhetsprisene, eller godtar den bare i et
   * senere lag enn det tidligere svaret gjorde.
   */
  justering: (svaret: string, navn: string | null, tidligere: Brevref) =>
    `${svaret} godtar ikke justeringen av enhetsprisene${i(navn)} slik ${brevref(tidligere)} gjorde.`,
  /** HF-U29 punkt 8: bestemmelsen med fristen, uten konklusjonen. */
  bestemmelse: (b: '33.7' | '34.3.3') =>
    b === '33.7'
      ? `Byggherren skal svare på kravet om fristforlengelse uten ugrunnet opphold. Innsigelser som kommer for sent, kan tapes (${punkt('33.7')} annet ledd).`
      : `Byggherren skal svare på varselet om justering av enhetsprisene uten ugrunnet opphold. Innsigelser som kommer for sent, kan tapes (${punkt('34.3.3')} annet ledd).`,
  /** OV-U110: enigheten om et svar som ikke er byggherrens siste. */
  enighet: (svar: Brevref, holder: Brevref | null, etterFristen: boolean, forholdet: boolean) =>
    holder
      ? `Partene er enige om svaret i ${brevref(svar)}. Totalentreprenøren godtok det i ${brevref(holder)}${etterFristen ? ', etter akseptfristen' : ''}.`
      : `Partene er enige om svaret i ${brevref(svar)}, fordi det samsvarte med ${forholdet ? 'påberopelsen' : 'kravet'}.`,
  /**
   * KA-U88 punkt 13: det som ble sagt om det eldre svaret, når avslaget på forholdet er godtatt eller
   * kravet er falt bort. Uten å si om enigheten står.
   */
  sagtFoer: (svar: Brevref, holder: Brevref | null, etterFristen: boolean, forholdet: boolean) =>
    holder
      ? `Svaret i ${brevref(svar)} ble godtatt i ${brevref(holder)}${etterFristen ? ', etter akseptfristen' : ''}.`
      : `Svaret i ${brevref(svar)} samsvarte med ${forholdet ? 'påberopelsen' : 'kravet'}.`,
  /** VS-U146 punkt 20. */
  avslagetGodtatt: (svar: Brevref, holder: Brevref) =>
    `Avslaget i ${brevref(svar)} er godtatt i ${brevref(holder)}, og saken er avsluttet.`,
  /** HF-U29 punkt 8: det nye svaret og enigheten. `svaret` begynner setningen. */
  avviker: (svaret: string) => `${svaret} avviker fra denne enigheten.`,
  stemmer: (svaret: string) => `${svaret} stemmer med denne enigheten.`,
  /** Subjektet før sendingen hos byggherren og ved «Godta» hos totalentreprenøren. */
  svaret: 'Svaret',
  svaretDuGodtar: 'Svaret du godtar,',
});
