/** Byggherrens svar på krav om fristforlengelse, NS 8407 § 33. Port av `regler/frist.py`. */

import { mangler, type Fristresultat, type Fristvarseltype } from './typer.ts';
import { MENER_OM_VARSELET, type Fristvarselhjemmel } from '../typer.ts';
import { UgyldigVurdering } from './feil.ts';

export interface Fristkrav {
  krevd_dager: number;
  varsel_type: Fristvarseltype | null;
  er_svar_paa_foresporsel: boolean;
  viser_til_foresporsel?: boolean;
  /** VS-U146 punkt 12. Standpunktet gjelder en begrunnelse etter bokstav b. */
  har_begrunnelse_etter_b?: boolean;
  har_innsigelse_mot_varsel: boolean;
  har_tidligere_varsel_i_tide: boolean;
}

/** Byggherrens vurderinger. En vurdering som ikke er gjort, er `null` eller utelatt (KA-U4). */
export interface Fristvurdering {
  frist_varsel_ok?: boolean | null;
  spesifisert_krav_ok?: boolean | null;
  foresporsel_svar_ok?: boolean | null;
  mener_om_svaret?: unknown;
  mener_om_varselet?: unknown;
  /**
   * VS-U95: byggherren gjør gjeldende at begrunnelsen etter § 33.6.2 annet ledd b ikke er et svar
   * etter annet ledd. Med `true` står det i stedet for `foresporsel_svar_ok`.
   */
  begrunnelse_ikke_svar?: boolean | null;
  vilkar_oppfylt?: boolean | null;
  godkjent_dager?: unknown;
  blir_null?: unknown;
}

export function beregnSynlighet(krav: Fristkrav) {
  if (krav.varsel_type === 'begrunnelse_utsatt') {
    return { frist_varsel_ok: false, spesifisert_krav_ok: false, foresporsel_svar_ok: false };
  }
  let fristVarselOk: boolean;
  if (krav.er_svar_paa_foresporsel) fristVarselOk = krav.har_innsigelse_mot_varsel;
  else if (krav.varsel_type === 'varsel') fristVarselOk = true;
  else if (krav.varsel_type === 'spesifisert') fristVarselOk = !krav.har_tidligere_varsel_i_tide;
  else fristVarselOk = false;
  return {
    frist_varsel_ok: fristVarselOk,
    spesifisert_krav_ok: krav.varsel_type === 'spesifisert',
    // VS-U88 punkt 8 og 9: etter begrunnelsen tar svaret stilling til om den kom for sent.
    foresporsel_svar_ok:
      krav.viser_til_foresporsel === true ||
      krav.er_svar_paa_foresporsel ||
      krav.har_begrunnelse_etter_b === true,
  };
}

/** `blirNull`: 0 dager er det fristen skal bli, og ikke et avslag (EO-U73 ledd 2). */
export function resultatAvDager(
  hindring: boolean,
  krevd: number,
  godkjent: number,
  blirNull = false
): Fristresultat {
  if (!hindring) return 'avslaatt';
  if (krevd === 0) return 'godkjent';
  // Oppdragsgiver 04.10: 0 dager er «avslått», som 0 kr for vederlag.
  if (godkjent === 0 && !blirNull) return 'avslaatt';
  // B-13 (24.09): «godkjent» bare når hele kravet er godkjent.
  if (godkjent >= krevd) return 'godkjent';
  return 'delvis_godkjent';
}

const erHeltall = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** Et spørsmål om hele kravet byggherren tar stilling til i svaret. */
export type Fristspoersmaal =
  | 'frist_varsel_ok'
  | 'spesifisert_krav_ok'
  | 'foresporsel_svar_ok'
  | 'vilkar_oppfylt';

/**
 * Spørsmålene om hele kravet regelen krever svar på (`beregnSynlighet`, og hindringen etter
 * § 33.1 alltid), med bestemmelsen. Dagene for hver frist kreves i tillegg (`kontroller`).
 */
export function paakrevdeSpoersmaal(krav: Fristkrav): [Fristspoersmaal, string][] {
  const synlig = beregnSynlighet(krav);
  const spoersmaal: [boolean, Fristspoersmaal, string][] = [
    [synlig.frist_varsel_ok, 'frist_varsel_ok', 'punkt 33.4'],
    [synlig.spesifisert_krav_ok, 'spesifisert_krav_ok', 'punkt 33.6.1'],
    [synlig.foresporsel_svar_ok, 'foresporsel_svar_ok', 'punkt 33.6.2'],
    [true, 'vilkar_oppfylt', 'punkt 33.1'],
  ];
  return spoersmaal.filter(([gjelder]) => gjelder).map(([, felt, hjemmel]) => [felt, hjemmel]);
}

/** Kontrollen av svaret før utregningen. */
export function kontroller(v: Fristvurdering, krav: Fristkrav): void {
  const feil: Record<string, string> = {};
  const ikkeSvar = v.begrunnelse_ikke_svar === true;
  for (const [felt, hjemmel] of paakrevdeSpoersmaal(krav)) {
    if (mangler(v[felt]) && !(ikkeSvar && felt === 'foresporsel_svar_ok'))
      feil[felt] = `mangler (${hjemmel})`;
  }
  // Et svar som ikke er ja eller nei, gir ikke et standpunkt, så det avvises (#2242).
  const spoersmaalene: Fristspoersmaal[] = [
    'frist_varsel_ok',
    'spesifisert_krav_ok',
    'foresporsel_svar_ok',
    'vilkar_oppfylt',
  ];
  for (const felt of spoersmaalene)
    if (!mangler(v[felt]) && typeof v[felt] !== 'boolean')
      feil[felt] = 'er verken true eller false';
  Object.assign(feil, feilISvaretPaaForesporselen(v, !!krav.har_begrunnelse_etter_b));
  // VS-U88 punkt 8 og 9: standpunktet etter § 33.6.2 gjelder svaret eller begrunnelsen.
  if (
    !krav.viser_til_foresporsel &&
    !krav.er_svar_paa_foresporsel &&
    !krav.har_begrunnelse_etter_b &&
    !mangler(v.foresporsel_svar_ok)
  )
    feil.foresporsel_svar_ok =
      'kravet svarer ikke på en forespørsel etter punkt 33.6.2, og totalentreprenøren har ikke begrunnet etter annet ledd b';
  if (
    v.mener_om_varselet !== undefined &&
    (v.frist_varsel_ok !== false || !MENER_OM_VARSELET.some((m) => m === v.mener_om_varselet))
  )
    feil.mener_om_varselet = 'krever en innsigelse etter punkt 33.4 og hva den gjelder';
  const dager = v.godkjent_dager;
  if (mangler(dager)) feil.godkjent_dager = 'mangler (punkt 33.5)';
  else if (!erHeltall(dager)) feil.godkjent_dager = 'er ikke et helt antall dager';
  else if (dager < 0) feil.godkjent_dager = 'kan ikke være negativt';
  else if (dager > krav.krevd_dager) feil.godkjent_dager = 'er flere enn de krevde dagene';
  if (!mangler(v.blir_null) && typeof v.blir_null !== 'boolean')
    feil.blir_null = 'er verken true eller false';
  else if (v.blir_null === true && dager !== 0) feil.blir_null = 'gjelder bare 0 dager';
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

function feilISvaretPaaForesporselen(v: Fristvurdering, begrunnelse: boolean) {
  const feil: Record<string, string> = {};
  const ikkeSvar = v.begrunnelse_ikke_svar === true;
  // VS-U88 punkt 8, VS-U95: ett standpunkt etter § 33.6.2, og bare om begrunnelsen.
  if (!mangler(v.begrunnelse_ikke_svar)) {
    if (typeof v.begrunnelse_ikke_svar !== 'boolean')
      feil.begrunnelse_ikke_svar = 'er verken true eller false';
    else if (!begrunnelse)
      feil.begrunnelse_ikke_svar =
        'standpunktet gjelder ikke en begrunnelse etter punkt 33.6.2 annet ledd b';
    else if (ikkeSvar && !mangler(v.foresporsel_svar_ok))
      feil.begrunnelse_ikke_svar =
        'byggherren gjør gjeldende at begrunnelsen ikke er et svar, og tar da ikke stilling til om den kom for sent';
  }
  if (
    v.mener_om_svaret !== undefined &&
    (v.foresporsel_svar_ok !== false || !MENER_OM_VARSELET.some((m) => m === v.mener_om_svaret))
  )
    feil.mener_om_svaret =
      'krever en innsigelse (foresporsel_svar_ok må være false) og hva den gjelder';
  return feil;
}

/** VS-U146 punkt 14 og 16. Feilene står på `varselet.<felt>`. */
export function kontrollerSvaretPaaFristvarselet(
  v: Record<string, unknown>,
  hjemmel: Fristvarselhjemmel = '33.4',
  begrunnelse = false
): void {
  const tillatt =
    hjemmel === '33.4'
      ? ['varslet_i_tide', 'mener_om_varselet']
      : hjemmel === '33.6.1'
        ? ['spesifisert_krav_ok']
        : ['foresporsler', 'foresporsel_svar_ok', 'begrunnelse_ikke_svar', 'mener_om_svaret'];
  const ukjent = Object.keys(v).filter((f) => !tillatt.includes(f));
  const feil: Record<string, string> = Object.fromEntries(
    ukjent.map((f) => [`varselet.${f}`, 'kjernen leser ikke feltet i svaret på varselet'])
  );
  if (hjemmel === '33.6.2') {
    for (const [felt, grunn] of Object.entries(feilISvaretPaaForesporselen(v, begrunnelse)))
      feil['varselet.' + felt] = grunn;
  }
  if (hjemmel !== '33.4') {
    const felt = hjemmel === '33.6.1' ? 'spesifisert_krav_ok' : 'foresporsel_svar_ok';
    if (!(hjemmel === '33.6.2' && v.begrunnelse_ikke_svar === true) && typeof v[felt] !== 'boolean')
      feil['varselet.' + felt] =
        v[felt] == null ? 'mangler (punkt ' + hjemmel + ')' : 'er verken true eller false';
    if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
    return;
  }
  if (typeof v.varslet_i_tide !== 'boolean')
    feil['varselet.varslet_i_tide'] =
      v.varslet_i_tide == null
        ? 'mangler: svaret på varselet etter punkt 33.4 har bare standpunktet til varselet'
        : 'er verken true eller false';
  const mener = v.mener_om_varselet;
  if (mener !== undefined) {
    if (v.varslet_i_tide !== false)
      feil['varselet.mener_om_varselet'] =
        'gjelder bare når byggherren har en innsigelse etter punkt 33.4';
    else if (!MENER_OM_VARSELET.some((m) => m === mener))
      feil['varselet.mener_om_varselet'] = 'er ikke en gyldig innsigelse etter punkt 33.4';
  }
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}
